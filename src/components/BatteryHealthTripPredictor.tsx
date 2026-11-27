import React, { useState, useMemo } from 'react';
import { 
  Battery, BatteryCharging, BatteryWarning, Zap, Clock, TrendingDown, 
  AlertTriangle, CheckCircle2, ShieldAlert, Sparkles, Sliders, ChevronRight,
  Activity, ArrowDownRight, Compass, Navigation, Info, Power
} from 'lucide-react';
import { DeviceTelemetry } from '../types';

interface BatteryHealthTripPredictorProps {
  telemetry: DeviceTelemetry;
  isLowPowerMode: boolean;
  onToggleLowPowerMode: (enabled: boolean) => void;
  onCalibrateBattery?: (level: number) => void;
  hasActiveLiveShare?: boolean;
}

interface HistoricalPoint {
  hoursAgo: number;
  timeLabel: string;
  level: number;
  activity: string;
}

export const BatteryHealthTripPredictor: React.FC<BatteryHealthTripPredictorProps> = ({
  telemetry,
  isLowPowerMode,
  onToggleLowPowerMode,
  onCalibrateBattery,
  hasActiveLiveShare = false
}) => {
  // Current expected trip remaining in hours (default 2.5 hours)
  const [tripHours, setTripHours] = useState<number>(2.5);
  const [activeTab, setActiveTab] = useState<'prediction' | 'history' | 'health'>('prediction');

  const currentLevel = telemetry.batteryLevel;
  const isCharging = telemetry.isCharging;

  // Base hourly drain rates (% per hour)
  // Live GPS stream drains faster (~8.5%/hr), normal idle is ~4.5%/hr, low-power mode cuts drain to ~2.8%/hr
  const standardDrainRate = hasActiveLiveShare ? 8.5 : 5.0;
  const lowPowerDrainRate = hasActiveLiveShare ? 4.8 : 2.8;

  // Effective drain rate depending on current Low-Power Mode state
  const currentDrainRate = isCharging ? 0 : isLowPowerMode ? lowPowerDrainRate : standardDrainRate;

  // Predictions for the current trip
  const projectedDrainNormal = tripHours * standardDrainRate;
  const projectedDrainLPM = tripHours * lowPowerDrainRate;
  
  const projectedEndingNormal = Math.max(0, Math.round(currentLevel - projectedDrainNormal));
  const projectedEndingLPM = Math.max(0, Math.round(currentLevel - projectedDrainLPM));
  const currentProjectedEnding = isLowPowerMode ? projectedEndingLPM : projectedEndingNormal;

  // Calculate estimated time until 0% battery (hours)
  const hoursUntilEmpty = currentDrainRate > 0 ? (currentLevel / currentDrainRate) : 99;

  // Determine sufficiency status
  const isSufficient = isCharging || (currentProjectedEnding >= 20);
  const isMarginal = !isCharging && (currentProjectedEnding > 0 && currentProjectedEnding < 20);
  const isDeficit = !isCharging && (currentProjectedEnding <= 0);

  // Time until depletion during trip if it runs out
  const hoursToDeplete = currentDrainRate > 0 ? (currentLevel / currentDrainRate) : tripHours;

  // Simulated realistic historical discharge data points for the past 8 hours
  const historicalData: HistoricalPoint[] = useMemo(() => {
    const nowLevel = currentLevel;
    return [
      { hoursAgo: 8, timeLabel: '8h ago', level: Math.min(100, Math.round(nowLevel + 34)), activity: 'Idle Standby' },
      { hoursAgo: 6, timeLabel: '6h ago', level: Math.min(100, Math.round(nowLevel + 26)), activity: 'Normal Usage' },
      { hoursAgo: 4, timeLabel: '4h ago', level: Math.min(100, Math.round(nowLevel + 18)), activity: 'Navigation' },
      { hoursAgo: 2, timeLabel: '2h ago', level: Math.min(100, Math.round(nowLevel + 9)), activity: hasActiveLiveShare ? 'Live GPS Stream' : 'Sensor Fusion' },
      { hoursAgo: 1, timeLabel: '1h ago', level: Math.min(100, Math.round(nowLevel + 4)), activity: 'Active Commute' },
      { hoursAgo: 0, timeLabel: 'Now', level: nowLevel, activity: isCharging ? 'Charging' : (isLowPowerMode ? 'Low-Power Mode' : 'Standard Monitoring') }
    ];
  }, [currentLevel, hasActiveLiveShare, isCharging, isLowPowerMode]);

  // Format hours and mins
  const formatTripDuration = (hrs: number) => {
    const wholeHours = Math.floor(hrs);
    const mins = Math.round((hrs - wholeHours) * 60);
    if (wholeHours === 0) return `${mins}m`;
    if (mins === 0) return `${wholeHours}h`;
    return `${wholeHours}h ${mins}m`;
  };

  return (
    <div className="bg-slate-900/60 backdrop-blur-md border border-indigo-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden space-y-6">
      
      {/* Background Ambience */}
      <div className={`absolute top-0 right-0 w-48 h-48 rounded-full blur-3xl pointer-events-none transition-all duration-500 ${
        isDeficit 
          ? 'bg-rose-500/10' 
          : isMarginal 
          ? 'bg-amber-500/10' 
          : 'bg-emerald-500/10'
      }`}></div>

      {/* TOP HEADER: STATUS & LOW POWER MODE TOGGLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border shadow-inner shrink-0 ${
            currentLevel <= 20 
              ? 'bg-rose-500/20 border-rose-500/50 text-rose-400' 
              : currentLevel <= 50 
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-400' 
              : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
          }`}>
            {isCharging ? (
              <BatteryCharging className="w-6 h-6 animate-pulse" />
            ) : currentLevel <= 20 ? (
              <BatteryWarning className="w-6 h-6 animate-bounce" />
            ) : (
              <Battery className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-100 text-base">
                Battery Health & Trip Sufficiency Predictor
              </h3>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border uppercase ${
                currentLevel <= 20
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : currentLevel <= 50
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              }`}>
                {currentLevel}% {isCharging ? '• CHARGING' : '• REMAINING'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Historical discharge rate analytics, expected trip duration modeling, and low-power recommendations
            </p>
          </div>
        </div>

        {/* LOW-POWER MODE 1-TAP SWITCH */}
        <div className="flex items-center gap-2.5 self-start sm:self-center shrink-0">
          <button
            onClick={() => onToggleLowPowerMode(!isLowPowerMode)}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-md ${
              isLowPowerMode
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-950/40 ring-2 ring-amber-400/40'
                : 'bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300'
            }`}
            title="Toggle Low-Power Mode to throttle non-critical sensors and extend battery duration"
          >
            <Power className={`w-3.5 h-3.5 ${isLowPowerMode ? 'animate-pulse' : ''}`} />
            <span>Low-Power Mode: {isLowPowerMode ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* QUICK SUB-NAVIGATION TABS */}
      <div className="flex gap-2 border-b border-slate-800/80 pb-2 text-xs font-mono">
        <button
          onClick={() => setActiveTab('prediction')}
          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'prediction'
              ? 'bg-indigo-600 text-white font-bold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Trip Predictor</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-indigo-600 text-white font-bold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <TrendingDown className="w-3.5 h-3.5" />
          <span>Discharge Patterns</span>
        </button>

        <button
          onClick={() => setActiveTab('health')}
          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'health'
              ? 'bg-indigo-600 text-white font-bold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Battery Health Details</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* VIEW 1: TRIP DURATION & BATTERY SUFFICIENCY PREDICTOR     */}
      {/* ========================================================= */}
      {activeTab === 'prediction' && (
        <div className="space-y-5">
          
          {/* TRIP DURATION CONTROLS */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-200 uppercase font-mono tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Expected Commute / Trip Remainder:
                </label>
                <span className="text-[11px] text-slate-400">
                  Select remaining travel duration to simulate power sufficiency
                </span>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-indigo-300 font-mono bg-indigo-950/60 border border-indigo-500/30 px-3 py-1 rounded-xl shadow-inner">
                  {formatTripDuration(tripHours)}
                </span>
              </div>
            </div>

            {/* Slider */}
            <div className="space-y-1">
              <input
                type="range"
                min={0.25}
                max={8}
                step={0.25}
                value={tripHours}
                onChange={(e) => setTripHours(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>15m</span>
                <span>2h</span>
                <span>4h</span>
                <span>6h</span>
                <span>8h</span>
              </div>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] text-slate-400 font-mono mr-1">Presets:</span>
              {[
                { h: 0.5, label: '30m (Walk)' },
                { h: 1, label: '1h (Transit)' },
                { h: 2, label: '2h (Commute)' },
                { h: 4, label: '4h (Night Out)' },
                { h: 6, label: '6h (Shift)' },
                { h: 8, label: '8h (Full Day)' }
              ].map(p => (
                <button
                  key={p.h}
                  onClick={() => setTripHours(p.h)}
                  className={`text-[10px] font-mono px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                    tripHours === p.h 
                      ? 'bg-indigo-600 text-white border-indigo-400 font-bold shadow' 
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* DYNAMIC SUFFICIENCY VERDICT BANNER */}
          <div className={`p-4 rounded-2xl border transition-all duration-300 ${
            isDeficit 
              ? 'bg-rose-950/80 border-rose-500 text-rose-200' 
              : isMarginal 
              ? 'bg-amber-950/80 border-amber-500 text-amber-200' 
              : 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
          }`}>
            <div className="flex items-start gap-3">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                isDeficit 
                  ? 'bg-rose-600 text-white' 
                  : isMarginal 
                  ? 'bg-amber-500 text-slate-950' 
                  : 'bg-emerald-600 text-white'
              }`}>
                {isDeficit ? (
                  <ShieldAlert className="w-5 h-5 animate-bounce" />
                ) : isMarginal ? (
                  <AlertTriangle className="w-5 h-5 animate-pulse" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>

              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-extrabold text-sm uppercase tracking-wide font-mono">
                    {isCharging 
                      ? 'DEVICE IS CURRENTLY CHARGING' 
                      : isDeficit 
                      ? '🚨 BATTERY DEPLETION WARNING: INSUFFICIENT FOR TRIP' 
                      : isMarginal 
                      ? '⚠️ MARGINAL BATTERY: LOW-POWER MODE RECOMMENDED' 
                      : '✅ BATTERY IS SUFFICIENT FOR TRIP'}
                  </h4>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-black/40">
                    Est. Arrival Level: ~{currentProjectedEnding}%
                  </span>
                </div>

                <p className="text-xs opacity-90 leading-relaxed">
                  {isCharging && "Phone is plugged into power source. Battery level will increase throughout commute."}
                  {!isCharging && isDeficit && (
                    <>
                      At your current discharge rate ({currentDrainRate}%/hr), your battery is projected to reach <span className="font-bold underline text-white">0% in approx {formatTripDuration(hoursToDeplete)}</span>, before reaching your destination. Enable Low-Power Mode immediately or connect a portable charger.
                    </>
                  )}
                  {!isCharging && isMarginal && (
                    <>
                      Battery will drop below the safe 20% emergency reserve by trip end (projected arrival: <span className="font-bold text-white">~{currentProjectedEnding}%</span>). Switching to Low-Power Mode will preserve an extra <span className="font-bold underline text-emerald-300">+{projectedEndingLPM - projectedEndingNormal}%</span> charge.
                    </>
                  )}
                  {!isCharging && isSufficient && (
                    <>
                      Battery capacity is healthy and expected to remain above emergency thresholds throughout the {formatTripDuration(tripHours)} trip. Projected level at destination: <span className="font-bold text-emerald-300">~{currentProjectedEnding}%</span>.
                    </>
                  )}
                </p>

                {/* 1-Tap Action Recommendation */}
                {!isCharging && !isLowPowerMode && (isDeficit || isMarginal) && (
                  <div className="pt-2">
                    <button
                      onClick={() => onToggleLowPowerMode(true)}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer active:scale-95"
                    >
                      <Zap className="w-3.5 h-3.5 fill-current" />
                      <span>Enable Low-Power Mode Now (Extend to ~{projectedEndingLPM}%)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SIDE-BY-SIDE PROJECTION COMPARISON GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Standard Mode Card */}
            <div className={`p-4 rounded-xl border space-y-2 ${
              !isLowPowerMode 
                ? 'bg-indigo-950/40 border-indigo-500/50 shadow-md ring-1 ring-indigo-500/20' 
                : 'bg-slate-950/60 border-slate-800 opacity-75'
            }`}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  Standard Monitoring Mode
                </span>
                {!isLowPowerMode && (
                  <span className="text-[9px] font-mono bg-indigo-500/20 text-indigo-300 px-1.5 py-0.2 rounded font-bold">
                    CURRENT
                  </span>
                )}
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Drain Rate:</span>
                  <span className="font-bold">~{standardDrainRate}% / hr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Projected Trip Burn:</span>
                  <span className="text-rose-400">-{Math.round(projectedDrainNormal)}%</span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-1">
                  <span className="text-slate-300 font-bold">Expected at Arrival:</span>
                  <span className={`font-bold ${projectedEndingNormal <= 20 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {projectedEndingNormal}%
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 leading-tight">
                Full-rate acoustic spectral analysis and continuous GPS sampling.
              </p>
            </div>

            {/* Low-Power Mode Card */}
            <div className={`p-4 rounded-xl border space-y-2 ${
              isLowPowerMode 
                ? 'bg-amber-950/40 border-amber-500/50 shadow-md ring-1 ring-amber-500/20' 
                : 'bg-slate-950/60 border-slate-800'
            }`}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Power className="w-3.5 h-3.5 text-amber-400" />
                  Intelligent Low-Power Mode
                </span>
                {isLowPowerMode && (
                  <span className="text-[9px] font-mono bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded font-bold">
                    ACTIVE
                  </span>
                )}
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Drain Rate:</span>
                  <span className="font-bold text-emerald-400">~{lowPowerDrainRate}% / hr (-45%)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Projected Trip Burn:</span>
                  <span className="text-emerald-400">-{Math.round(projectedDrainLPM)}%</span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-1">
                  <span className="text-slate-300 font-bold">Expected at Arrival:</span>
                  <span className={`font-bold ${projectedEndingLPM <= 20 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {projectedEndingLPM}% (+{projectedEndingLPM - projectedEndingNormal}%)
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 leading-tight">
                Batched GPS pings and optimized sensor intervals while preserving SOS & crash triggers.
              </p>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================= */}
      {/* VIEW 2: HISTORICAL DISCHARGE PATTERNS (PAST 8 HOURS)      */}
      {/* ========================================================= */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-200 uppercase font-mono flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-indigo-400" />
              Historical Discharge Curve (Past 8 Hours)
            </h4>
            <span className="text-[11px] text-slate-400 font-mono">
              Avg Burn: <span className="text-slate-200 font-bold">4.2% / hr</span>
            </span>
          </div>

          {/* SVG TIMELINE DISCHARGE VISUALIZER */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="h-36 w-full relative flex items-end justify-between gap-2 pt-6">
              
              {/* Horizontal Reference Lines */}
              <div className="absolute inset-x-0 top-6 border-b border-slate-800/60 text-[9px] text-slate-600 font-mono">
                100%
              </div>
              <div className="absolute inset-x-0 top-16 border-b border-slate-800/60 text-[9px] text-slate-600 font-mono">
                50%
              </div>
              <div className="absolute inset-x-0 bottom-6 border-b border-rose-900/30 text-[9px] text-rose-500/50 font-mono">
                20% (Emergency Reserve)
              </div>

              {/* Data Bars */}
              {historicalData.map((pt, idx) => {
                const heightPct = Math.max(10, pt.level);
                const isNow = idx === historicalData.length - 1;
                return (
                  <div key={pt.hoursAgo} className="flex-1 flex flex-col items-center gap-1.5 z-10">
                    <span className="text-[10px] font-mono font-bold text-slate-300">
                      {pt.level}%
                    </span>
                    <div 
                      className={`w-full max-w-[38px] rounded-t-lg transition-all duration-500 relative group cursor-pointer ${
                        isNow
                          ? 'bg-gradient-to-t from-indigo-600 to-indigo-400 ring-2 ring-indigo-400/40'
                          : pt.level <= 20
                          ? 'bg-rose-500/80'
                          : pt.level <= 50
                          ? 'bg-amber-500/70'
                          : 'bg-emerald-500/60'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    >
                      {/* Tooltip on hover */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block bg-slate-900 border border-slate-700 text-[10px] text-white rounded px-2 py-1 whitespace-nowrap shadow-lg z-30">
                        {pt.activity}: {pt.level}%
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-[48px]">
                      {pt.timeLabel}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-400 font-mono">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                <span>Normal (&gt;50%)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                <span>Moderate (21-50%)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                <span>Critical Reserve (&le;20%)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
                <span>Live State</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* VIEW 3: BATTERY HEALTH DETAILS & DIAGNOSTICS             */}
      {/* ========================================================= */}
      {activeTab === 'health' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          
          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-400 text-[11px]">Maximum Capacity</span>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-emerald-400 font-mono">96%</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded font-bold">
                OPTIMAL
              </span>
            </div>
            <p className="text-[10px] text-slate-500">Low cell degradation detected.</p>
          </div>

          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-400 text-[11px]">Operating Temperature</span>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-slate-100 font-mono">29.4°C</span>
              <span className="text-[10px] text-slate-400 font-mono">(84.9°F)</span>
            </div>
            <p className="text-[10px] text-slate-500">Thermal envelope is safe & stable.</p>
          </div>

          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-400 text-[11px]">Estimated Cycle Count</span>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-slate-100 font-mono">148</span>
              <span className="text-[10px] text-slate-400 font-mono">/ 500 rating</span>
            </div>
            <p className="text-[10px] text-slate-500">70% cycle lifespan remaining.</p>
          </div>

          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-400 text-[11px]">Current Voltage Stability</span>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-indigo-400 font-mono">3.88 V</span>
              <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.2 rounded font-bold">
                NORMAL
              </span>
            </div>
            <p className="text-[10px] text-slate-500">Consistent power rail delivery.</p>
          </div>

        </div>
      )}

      {/* QUICK FOOTER: LOW-POWER MODE RECOMMENDATION SUMMARY */}
      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>
            {isLowPowerMode 
              ? 'Low-Power Mode active: Background GPS polling throttled to save power.'
              : isDeficit 
              ? 'Trip exceeds current charge: Enable Low-Power Mode to avoid depletion.'
              : 'Discharge is tracked locally on-device. No telemetry is transmitted externally.'}
          </span>
        </div>

        {onCalibrateBattery && (
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-mono text-slate-500">Test Level:</span>
            {[15, 45, 80].map(lvl => (
              <button
                key={lvl}
                onClick={() => onCalibrateBattery(lvl)}
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded cursor-pointer ${
                  currentLevel === lvl 
                    ? 'bg-amber-500 text-slate-950 font-bold' 
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {lvl}%
              </button>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
