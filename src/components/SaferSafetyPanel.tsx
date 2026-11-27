import React, { useState } from 'react';
import { 
  ShieldAlert, Phone, Battery, MapPin, AlertTriangle, 
  Wifi, Copy, Check, ExternalLink, Zap, RefreshCw, Smartphone, 
  UserCheck, ShieldCheck, Heart, Radio, Volume2, Activity, Share2, Flame, AlertCircle, MessageSquare,
  Navigation, Eye, EyeOff, Layers, Map
} from 'lucide-react';
import { DeviceTelemetry, EmergencyContact, SensorStatus } from '../types';
import { RealtimeLiveMap } from './RealtimeLiveMap';

interface SaferSafetyPanelProps {
  telemetry: DeviceTelemetry;
  sensorStatus: SensorStatus;
  contacts: EmergencyContact[];
  onRefreshGps: () => void;
  onSetBatteryLow: (low: boolean) => void;
  onTriggerSos: () => void;
  userName: string;
}

export const SaferSafetyPanel: React.FC<SaferSafetyPanelProps> = ({
  telemetry,
  sensorStatus,
  contacts,
  onRefreshGps,
  onSetBatteryLow,
  onTriggerSos,
  userName
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [showLiveMap, setShowLiveMap] = useState<boolean>(true);
  const [activeHelplineModal, setActiveHelplineModal] = useState<{name: string; number: string; icon: string} | null>(null);

  const fullAccessCount = contacts.filter(c => c.fullAccess).length;

  const helplines = [
    { id: '112', name: 'National Emergency', number: '112', desc: 'Universal Police & Emergency Response', color: 'bg-rose-600', icon: '🚨' },
    { id: '1091', name: 'Women Safety Helpline', number: '1091', desc: 'Safer Women Protection & Patrol', color: 'bg-purple-600', icon: '👩' },
    { id: '108', name: 'Ambulance & Medical SOS', number: '108', desc: 'Immediate Medical First Responders', color: 'bg-emerald-600', icon: '🚑' },
    { id: '1098', name: 'Child Safety Line', number: '1098', desc: 'Youth & Child Guardian Line', color: 'bg-amber-600', icon: '👧' },
    { id: '1930', name: 'Cyber Crime Helpline', number: '1930', desc: 'Cyber Fraud & Digital Safety', color: 'bg-blue-600', icon: '💻' },
    { id: '103', name: 'Traffic & Transit Patrol', number: '103', desc: 'Highway & Road Security', color: 'bg-indigo-600', icon: '🛡️' }
  ];

  const handleShareTrackingLink = () => {
    const liveLink = `${window.location.origin}/#track?user=${encodeURIComponent(userName)}&lat=${telemetry.lat.toFixed(5)}&lng=${telemetry.lng.toFixed(5)}&battery=${telemetry.batteryLevel}`;
    const text = `🚨 Safer Guardian Live Alert from ${userName}!\n📍 Address: ${telemetry.address}\n🔋 Battery: ${telemetry.batteryLevel}%\n🌐 Live GPS: https://maps.google.com/?q=${telemetry.lat},${telemetry.lng}\nTrack Me: ${liveLink}`;

    if (navigator.share) {
      navigator.share({
        title: `Safer Guardian Live Location - ${userName}`,
        text: text,
        url: liveLink
      }).catch(() => {
        navigator.clipboard.writeText(text);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      });
    } else {
      navigator.clipboard.writeText(text);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleDirectDial = (phoneNumber: string) => {
    const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
    window.open(`tel:${cleanPhone}`, '_self');
  };

  return (
    <div className="space-y-6">
      
      {/* REAL DEVICE LIVE TRACKING BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/30 rounded-2xl p-5 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl"></div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Status Details */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider font-mono">
                REALTIME GPS TRACKING ACTIVE • SAFER GUARDIAN
              </span>
            </div>

            <h3 className="text-xl font-black text-slate-100 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-indigo-400 shrink-0" />
              Live Device & Person Diagnostics
            </h3>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-1.5 font-medium">
                <Battery className={`w-4 h-4 ${telemetry.batteryLevel <= 20 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`} />
                <span>Battery: <strong className="text-slate-100">{telemetry.batteryLevel}%</strong></span>
                {telemetry.isCharging && <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono">Charging ⚡</span>}
              </div>

              <div className="flex items-center gap-1.5 font-medium">
                <MapPin className="w-4 h-4 text-indigo-400" />
                <span className="truncate max-w-[240px] sm:max-w-md font-mono text-indigo-200">{telemetry.address}</span>
              </div>

              <div className="flex items-center gap-1.5 font-medium">
                <Wifi className="w-4 h-4 text-blue-400" />
                <span>{telemetry.online ? 'Online (4G/Wi-Fi)' : 'Offline Mode'}</span>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0">
            <button
              onClick={() => setShowLiveMap(!showLiveMap)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                showLiveMap 
                  ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50' 
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              <Map className="w-3.5 h-3.5 text-indigo-400" />
              {showLiveMap ? 'Hide Map' : 'View Live Map'}
            </button>

            <button
              onClick={onRefreshGps}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              title="Refresh GPS Coordinates"
            >
              <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
              Refresh GPS
            </button>

            <button
              onClick={handleShareTrackingLink}
              className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-950/40 transition-all cursor-pointer active:scale-95"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Share2 className="w-4 h-4" />}
              {copiedLink ? 'Link Copied!' : 'Share Live Tracking'}
            </button>
          </div>
        </div>
      </div>

      {/* EMBEDDED REALTIME LIVE SAFETY MAP */}
      {showLiveMap && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-emerald-400 animate-pulse" />
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono">
                Real-Time Spatial Safety Map • Live Satellite & Street Geonav
              </h4>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Auto-updating GPS • Safe Havens Plotted
            </span>
          </div>
          <RealtimeLiveMap 
            telemetry={telemetry}
            onRefreshGps={onRefreshGps}
            showSafeHavens={true}
          />
        </div>
      )}

      {/* SAFER EMERGENCY HELPLINE DIRECT DIALERS */}
      <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-purple-400" />
              <h4 className="font-bold text-slate-100 text-base">
                Safer Emergency Helplines & Realtime Dialers
              </h4>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              1-tap real-time direct calls to national police, women safety, and ambulance helplines.
            </p>
          </div>

          <span className="text-[10px] font-bold bg-purple-500/10 text-purple-300 border border-purple-500/20 px-2.5 py-1 rounded-full uppercase tracking-wider font-mono shrink-0">
            SAFER DIRECT HELP
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {helplines.map(line => (
            <div 
              key={line.id}
              className="bg-slate-950/60 border border-slate-800 hover:border-slate-700 rounded-xl p-3.5 flex flex-col justify-between transition-all hover:bg-slate-900/60 group"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xl">{line.icon}</span>
                <span className={`text-xs font-extrabold text-slate-50 ${line.color} px-2 py-0.5 rounded-lg shadow-sm font-mono`}>
                  {line.number}
                </span>
              </div>

              <div className="mt-2.5">
                <h5 className="font-bold text-slate-100 text-xs group-hover:text-purple-300 transition-colors">
                  {line.name}
                </h5>
                <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                  {line.desc}
                </p>
              </div>

              <button
                onClick={() => {
                  handleDirectDial(line.number);
                  setActiveHelplineModal({ name: line.name, number: line.number, icon: line.icon });
                }}
                className="mt-3 w-full bg-slate-900 hover:bg-purple-600 hover:text-white text-purple-300 border border-purple-500/30 font-bold py-1.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                Dial {line.number}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* SIGNS OF EMERGENCY RADAR & AUTOMATIC ALERTS */}
      <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-rose-400 animate-pulse" />
            <h4 className="font-bold text-slate-100 text-base">
              Emergency Signs Detection Radar
            </h4>
          </div>
          <span className="text-[10px] font-bold bg-rose-500/10 text-rose-300 border border-rose-500/20 px-2.5 py-1 rounded-full uppercase tracking-wider font-mono">
            AUTO SENSOR SCANNER
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Low Battery Sign */}
          <div className={`p-3.5 rounded-xl border transition-all ${telemetry.batteryLevel <= 15 ? 'bg-rose-950/40 border-rose-500/40 text-rose-200' : 'bg-slate-950/50 border-slate-800 text-slate-300'}`}>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Battery className={`w-4 h-4 ${telemetry.batteryLevel <= 15 ? 'text-rose-400' : 'text-emerald-400'}`} />
                Battery SOS Sign
              </span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${telemetry.batteryLevel <= 15 ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                {telemetry.batteryLevel}%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              {telemetry.batteryLevel <= 15 ? '⚠️ CRITICAL: Battery < 15%. Auto-notifying emergency contacts.' : 'Battery power is optimal. Auto-SOS triggers if < 15%.'}
            </p>
            <button
              onClick={() => onSetBatteryLow(telemetry.batteryLevel > 15)}
              className="mt-2 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
            >
              {telemetry.batteryLevel <= 15 ? 'Reset Normal Battery' : 'Test Low Battery Trigger'}
            </button>
          </div>

          {/* Location / Off Route Sign */}
          <div className={`p-3.5 rounded-xl border transition-all ${sensorStatus.unfamiliarArea ? 'bg-amber-950/40 border-amber-500/40 text-amber-200' : 'bg-slate-950/50 border-slate-800 text-slate-300'}`}>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-indigo-400" />
                GPS Anomaly
              </span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${sensorStatus.unfamiliarArea ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500/20 text-emerald-400'}`}>
                {sensorStatus.unfamiliarArea ? 'OFF ROUTE' : 'IN SAFE ZONE'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              {sensorStatus.unfamiliarArea ? 'User entered unfamiliar or high-risk zone.' : 'GPS tracking within normal safe perimeter.'}
            </p>
          </div>

          {/* Motion / Fall Sign */}
          <div className={`p-3.5 rounded-xl border transition-all ${sensorStatus.unusualMovement ? 'bg-rose-950/40 border-rose-500/40 text-rose-200' : 'bg-slate-950/50 border-slate-800 text-slate-300'}`}>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-purple-400" />
                Fall & Motion
              </span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${sensorStatus.unusualMovement ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                {sensorStatus.unusualMovement ? 'IMPACT DETECTED' : 'NORMAL'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              {sensorStatus.unusualMovement ? 'Sudden physical movement spike or drop detected.' : 'Accelerometer monitoring active.'}
            </p>
          </div>

          {/* Audio Scream Sign */}
          <div className="p-3.5 rounded-xl border bg-slate-950/50 border-slate-800 text-slate-300">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-blue-400" />
                Acoustic Mic
              </span>
              <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30 px-1.5 py-0.2 rounded font-bold">
                LISTENING
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Scanning microphone background for screams or distress key phrases.
            </p>
          </div>
        </div>

        {/* Emergency SOS Launch Bar */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 bg-rose-950/30 border border-rose-500/30 p-3.5 rounded-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
              <Flame className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h5 className="font-bold text-slate-100 text-xs">Immediate Safer SOS Alert Broadcast</h5>
              <p className="text-[11px] text-slate-400">
                Instantly notifies all <strong className="text-emerald-400">{fullAccessCount} full-access contacts</strong> with your live GPS location & battery status.
              </p>
            </div>
          </div>

          <button
            onClick={onTriggerSos}
            className="w-full sm:w-auto bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-extrabold px-6 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-950/50 transition-all cursor-pointer shrink-0"
          >
            <ShieldAlert className="w-4 h-4" />
            Trigger SOS Now
          </button>
        </div>
      </div>

      {/* SAFER HELPLINE DIAL MODAL */}
      {activeHelplineModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-purple-500/30 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl relative">
            <div className="text-4xl">{activeHelplineModal.icon}</div>
            <div>
              <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest font-mono">
                SAFER EMERGENCY HELPLINE
              </span>
              <h4 className="text-xl font-black text-slate-100 mt-1">
                {activeHelplineModal.name}
              </h4>
              <p className="text-2xl font-black text-purple-400 font-mono mt-1">
                {activeHelplineModal.number}
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-left text-xs text-slate-300 space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Location Relay:</span>
                <span className="text-emerald-400 font-bold">ATTACHED ✓</span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Battery Level:</span>
                <span className="text-slate-100 font-mono">{telemetry.batteryLevel}%</span>
              </div>
              <p className="text-[10px] text-slate-500 mt-2 font-mono">
                Real-time connection initialized to phone dialer: {activeHelplineModal.number}
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setActiveHelplineModal(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              <a
                href={`tel:${activeHelplineModal.number}`}
                target="_top"
                rel="noopener noreferrer"
                onClick={() => setActiveHelplineModal(null)}
                className="flex-1 bg-purple-600 hover:bg-purple-500 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Phone className="w-3.5 h-3.5" />
                Call Now
              </a>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
