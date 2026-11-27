import React, { useState, useEffect, useRef } from 'react';
import { Wifi, WifiOff, Cloud, CloudOff, AlertTriangle, RefreshCw, Signal, Database, Activity } from 'lucide-react';

interface NetworkMonitorProps {
  onConnectivityChange?: (isOnline: boolean) => void;
}

export function NetworkMonitor({ onConnectivityChange }: NetworkMonitorProps) {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [latency, setLatency] = useState<number | null>(null);
  const [signalStrength, setSignalStrength] = useState<'excellent' | 'good' | 'moderate' | 'poor' | 'offline'>('excellent');
  const [bars, setBars] = useState<number>(5);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline' | 'error'>('synced');
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(new Date().toLocaleTimeString());
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  // Interval references
  const pingIntervalRef = useRef<any>(null);

  // Calculate bars & qualitative signal level from raw latency
  const calculateSignal = (ms: number | null) => {
    if (ms === null) {
      setSignalStrength('offline');
      setBars(0);
      return;
    }
    if (ms < 80) {
      setSignalStrength('excellent');
      setBars(5);
    } else if (ms < 180) {
      setSignalStrength('good');
      setBars(4);
    } else if (ms < 350) {
      setSignalStrength('moderate');
      setBars(3);
    } else if (ms < 750) {
      setSignalStrength('poor');
      setBars(2);
    } else {
      setSignalStrength('poor');
      setBars(1);
    }
  };

  // Perform backend ping to verify real latency
  const checkLatency = async () => {
    if (!navigator.onLine || isSimulatedOffline) {
      setLatency(null);
      setSignalStrength('offline');
      setBars(0);
      setSyncStatus('offline');
      return;
    }

    const start = performance.now();
    try {
      setSyncStatus('syncing');
      const response = await fetch('/api/ping', {
        method: 'GET',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' }
      });
      
      if (response.ok) {
        const end = performance.now();
        const rtt = Math.round(end - start);
        setLatency(rtt);
        calculateSignal(rtt);
        setSyncStatus('synced');
        setLastSyncTime(new Date().toLocaleTimeString());
        // Randomly simulate resolving 1-2 cached offline entries if there were any
        setPendingSyncCount(prev => Math.max(0, prev - 1));
      } else {
        throw new Error('Server returned non-ok status');
      }
    } catch (e) {
      console.warn('Ping failed, setting latency to poor/error', e);
      setLatency(null);
      setSignalStrength('offline');
      setBars(0);
      setSyncStatus('error');
    }
  };

  // Listen to browser network changes & trigger updates
  useEffect(() => {
    const handleOnline = () => {
      if (!isSimulatedOffline) {
        setIsOnline(true);
        if (onConnectivityChange) onConnectivityChange(true);
        checkLatency();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      if (onConnectivityChange) onConnectivityChange(false);
      setLatency(null);
      setSignalStrength('offline');
      setBars(0);
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    checkLatency();

    // Check periodically every 6 seconds
    pingIntervalRef.current = setInterval(checkLatency, 6000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
    };
  }, [isSimulatedOffline]);

  // Handle simulation toggle for offline mode testing
  const toggleSimulation = () => {
    const nextSimState = !isSimulatedOffline;
    setIsSimulatedOffline(nextSimState);
    
    if (nextSimState) {
      setIsOnline(false);
      if (onConnectivityChange) onConnectivityChange(false);
      setLatency(null);
      setSignalStrength('offline');
      setBars(0);
      setSyncStatus('offline');
      // Set some simulated pending local telemetry queue items
      setPendingSyncCount(Math.floor(Math.random() * 4) + 3);
    } else {
      setIsOnline(navigator.onLine);
      if (onConnectivityChange) onConnectivityChange(navigator.onLine);
      setSyncStatus('syncing');
      setTimeout(() => {
        checkLatency();
      }, 500);
    }
  };

  // Color mappings
  const getSignalColor = () => {
    switch (signalStrength) {
      case 'excellent': return 'text-emerald-400';
      case 'good': return 'text-teal-400';
      case 'moderate': return 'text-amber-400';
      case 'poor': return 'text-orange-500';
      case 'offline': default: return 'text-rose-500';
    }
  };

  const getSignalBgColor = () => {
    switch (signalStrength) {
      case 'excellent': return 'bg-emerald-500/10 border-emerald-500/20';
      case 'good': return 'bg-teal-500/10 border-teal-500/20';
      case 'moderate': return 'bg-amber-500/10 border-amber-500/20';
      case 'poor': return 'bg-orange-500/10 border-orange-500/20';
      case 'offline': default: return 'bg-rose-500/10 border-rose-500/20';
    }
  };

  const activeOnline = isOnline && !isSimulatedOffline;

  return (
    <div className="w-full space-y-3" id="guardian-network-monitor">
      
      {/* OFFLINE MODE BANNER */}
      {!activeOnline && (
        <div className="bg-gradient-to-r from-rose-950/80 via-slate-900/95 to-rose-950/80 border border-rose-500/30 px-4 py-3 rounded-2xl text-xs text-slate-200 z-40 flex flex-col md:flex-row items-center justify-between gap-3 shadow-lg shadow-rose-950/20 animate-in slide-in-from-top duration-300">
          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400 shrink-0 mt-0.5">
              <WifiOff className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <span className="font-extrabold text-rose-400 tracking-wide block">
                🚨 SWITCHING TO OFFLINE MODE
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                Cloud Synchronization Suspended. Guardian Safety AI has securely engaged standalone offline telemetry. All emergency sensor heuristics, local coordinates, and ambient hazard data are cached on this device's sandboxed environment.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg text-[10px] font-mono text-amber-400 flex items-center gap-1.5">
              <Database className="w-3 h-3" />
              <span>{pendingSyncCount} cached items</span>
            </div>
            
            <button
              onClick={toggleSimulation}
              className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-slate-50 text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
            >
              🔌 Reconnect Cloud
            </button>
          </div>
        </div>
      )}

      {/* LATENCY MONITOR CARD */}
      <div className="bg-slate-900/60 border border-slate-900 rounded-2xl p-4 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          
          {/* Signal Indicator */}
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl flex items-center justify-center border transition-all ${getSignalBgColor()}`}>
              {activeOnline ? (
                <Wifi className={`w-4 h-4 ${getSignalColor()}`} />
              ) : (
                <WifiOff className="w-4 h-4 text-rose-500" />
              )}
            </div>
            
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-extrabold text-slate-200">Cloud Link Telemetry</h4>
                <div className={`flex items-end gap-0.5 h-3.5 w-6 pb-0.5 ${getSignalColor()}`}>
                  {[1, 2, 3, 4, 5].map((idx) => (
                    <div
                      key={idx}
                      className={`w-1 rounded-t-sm transition-all ${
                        idx <= bars 
                          ? activeOnline ? 'bg-current' : 'bg-rose-500' 
                          : 'bg-slate-800'
                      }`}
                      style={{ height: `${idx * 20}%` }}
                    />
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5 font-medium flex items-center gap-1">
                <Activity className="w-3 h-3 text-slate-600" />
                <span>Heuristic synchronization interface</span>
              </p>
            </div>
          </div>

          {/* Latency & Controls */}
          <div className="flex items-center gap-3">
            {/* Latency Value */}
            <div className="text-right">
              <div className="text-[10px] font-mono text-slate-400 uppercase">Latency</div>
              <div className="font-mono text-xs font-black tracking-tight mt-0.5">
                {activeOnline ? (
                  <span className={`${getSignalColor()}`}>{latency !== null ? `${latency} ms` : 'Evaluating...'}</span>
                ) : (
                  <span className="text-rose-500">OFFLINE</span>
                )}
              </div>
            </div>

            {/* Test Simulation Button */}
            <button
              onClick={toggleSimulation}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold transition-all border flex items-center gap-1 cursor-pointer ${
                isSimulatedOffline
                  ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
              title={isSimulatedOffline ? 'Click to trigger online state' : 'Click to trigger offline warning'}
            >
              {isSimulatedOffline ? '🔌 Sim Online' : '⚠️ Sim Offline'}
            </button>
          </div>

        </div>

        {/* Sync Status footer details inside card */}
        <div className="mt-3.5 pt-3 border-t border-slate-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] font-mono">
          
          <div className="flex items-center gap-1.5 text-slate-400">
            {syncStatus === 'synced' && (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Active Cloud Sync: All telemetry secure</span>
              </>
            )}
            {syncStatus === 'syncing' && (
              <>
                <RefreshCw className="w-3 h-3 text-indigo-400 animate-spin" />
                <span className="text-indigo-400">Syncing telemetry logs...</span>
              </>
            )}
            {syncStatus === 'offline' && (
              <>
                <CloudOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="text-amber-400">Sync suspended. Cached secure locally</span>
              </>
            )}
            {syncStatus === 'error' && (
              <>
                <AlertTriangle className="w-3 h-3 text-rose-500 animate-bounce" />
                <span className="text-rose-400">Connection error. Retrying...</span>
              </>
            )}
          </div>

          <div className="text-slate-500 flex items-center gap-1 sm:text-right">
            <span>Last backup:</span>
            <span className="text-slate-400 font-bold">{lastSyncTime}</span>
          </div>

        </div>

      </div>
    </div>
  );
}
