import React, { useState, useEffect, useRef } from 'react';
import { 
  Zap, Share2, Volume2, VolumeX, Mic, MicOff, ShieldAlert, 
  PhoneCall, X, ChevronUp, Radio, AlertTriangle, Check, MapPin, 
  Sparkles, Lock, ExternalLink
} from 'lucide-react';
import { LiveShareSession } from '../types';

interface QuickActionsFloatingButtonProps {
  onShareLocation: () => void;
  isLocationSharingActive: boolean;
  activeShareSession?: LiveShareSession | null;
  onToggleAlarm: () => void;
  isSirenActive: boolean;
  onToggleRecording: () => void;
  isRecording: boolean;
  onTriggerSos: () => void;
  onTriggerFakeCall?: () => void;
  onToggleWakeWord?: () => void;
  isWakeWordListening?: boolean;
  wakeWordPhrase?: string;
  onTriggerWakeWordTest?: () => void;
}

export const QuickActionsFloatingButton: React.FC<QuickActionsFloatingButtonProps> = ({
  onShareLocation,
  isLocationSharingActive,
  activeShareSession,
  onToggleAlarm,
  isSirenActive,
  onToggleRecording,
  isRecording,
  onTriggerSos,
  onTriggerFakeCall,
  onToggleWakeWord,
  isWakeWordListening = false,
  wakeWordPhrase = 'Guardian Help',
  onTriggerWakeWordTest
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 2500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Calculate number of actively engaged emergency actions
  const activeCount = (isLocationSharingActive ? 1 : 0) + (isSirenActive ? 1 : 0) + (isRecording ? 1 : 0) + (isWakeWordListening ? 1 : 0);

  const handleAction = (callback: () => void, message?: string) => {
    callback();
    if (message) {
      setToastMessage(message);
    }
  };

  return (
    <div 
      ref={containerRef}
      className={`fixed right-4 sm:right-8 z-50 transition-all duration-300 ${
        isSirenActive ? 'bottom-20' : 'bottom-6'
      }`}
    >
      {/* ACTION FEEDBACK TOAST */}
      {toastMessage && (
        <div className="absolute bottom-full right-0 mb-3 w-64 bg-slate-900/95 border border-indigo-500/50 rounded-2xl p-2.5 text-xs text-white shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-indigo-600/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Check className="w-3.5 h-3.5" />
          </div>
          <span className="font-medium text-slate-100">{toastMessage}</span>
        </div>
      )}

      {/* EXPANDED SPEED DIAL MENU */}
      {isOpen && (
        <div className="absolute bottom-full right-0 mb-3 w-80 sm:w-88 bg-slate-900/95 border border-indigo-500/40 rounded-3xl p-4 shadow-2xl shadow-indigo-950/90 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
          
          {/* Header */}
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-100 uppercase tracking-wider font-mono">
                  Quick Safety Actions
                </h4>
                <p className="text-[10px] text-slate-400">1-tap instant safety controls</p>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Action Buttons Grid / List */}
          <div className="space-y-2">
            
            {/* 1. SHARE LOCATION */}
            <button
              onClick={() => {
                handleAction(onShareLocation, isLocationSharingActive ? 'Opened Live Share Settings' : 'Opening Live Location Sharing...');
                setIsOpen(false);
              }}
              className={`w-full p-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer border ${
                isLocationSharingActive 
                  ? 'bg-emerald-950/60 border-emerald-500/50 hover:bg-emerald-900/60' 
                  : 'bg-slate-950 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isLocationSharingActive 
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/60' 
                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                }`}>
                  <Share2 className={`w-5 h-5 ${isLocationSharingActive ? 'animate-pulse' : ''}`} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-100">Share Location</span>
                    {isLocationSharingActive && (
                      <span className="text-[9px] font-bold font-mono px-1.5 py-0.2 rounded bg-emerald-500 text-slate-950">
                        STREAMING
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isLocationSharingActive 
                      ? 'Live GPS stream active • Tap to manage' 
                      : 'Stream real-time GPS & battery to family'}
                  </p>
                </div>
              </div>
              <span className="text-xs text-slate-400 font-mono">1-tap</span>
            </button>

            {/* 2. SOUND ALARM */}
            <button
              onClick={() => {
                handleAction(onToggleAlarm, isSirenActive ? 'Siren Alarm Deactivated' : '🚨 High-Frequency Siren Activated!');
              }}
              className={`w-full p-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer border ${
                isSirenActive 
                  ? 'bg-rose-950/70 border-rose-500 text-rose-200 animate-pulse' 
                  : 'bg-slate-950 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isSirenActive 
                    ? 'bg-rose-600 text-white shadow-lg shadow-rose-950/60' 
                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  {isSirenActive ? <VolumeX className="w-5 h-5 animate-bounce" /> : <Volume2 className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-100">
                      {isSirenActive ? 'Stop Siren Alarm' : 'Sound Alarm'}
                    </span>
                    {isSirenActive && (
                      <span className="text-[9px] font-bold font-mono px-1.5 py-0.2 rounded bg-rose-600 text-white animate-ping">
                        LOUD
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isSirenActive 
                      ? 'Emitting piercing tones • Tap to stop' 
                      : 'Trigger audible distress siren on phone'}
                  </p>
                </div>
              </div>
              <span className={`text-xs font-mono font-bold ${isSirenActive ? 'text-rose-400' : 'text-slate-400'}`}>
                {isSirenActive ? 'STOP' : '1-tap'}
              </span>
            </button>

            {/* 3. START RECORDING */}
            <button
              onClick={() => {
                handleAction(onToggleRecording, isRecording ? 'Evidence Recording Stopped' : '🎙️ Recording Engaged & Bound to Vault');
              }}
              className={`w-full p-3 rounded-2xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer border ${
                isRecording 
                  ? 'bg-rose-950/60 border-rose-500/70 hover:bg-rose-900/60' 
                  : 'bg-slate-950 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isRecording 
                    ? 'bg-rose-600 text-white shadow-lg shadow-rose-950/60' 
                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                }`}>
                  <Mic className={`w-5 h-5 ${isRecording ? 'animate-pulse' : ''}`} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-100">
                      {isRecording ? 'Stop Recording' : 'Start Recording'}
                    </span>
                    {isRecording && (
                      <span className="flex h-2 w-2 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isRecording 
                      ? 'Capturing audio into encrypted Evidence Vault' 
                      : 'Securely record ambient audio & sensor log'}
                  </p>
                </div>
              </div>
              <span className={`text-xs font-mono font-bold ${isRecording ? 'text-rose-400' : 'text-slate-400'}`}>
                {isRecording ? 'STOP' : '1-tap'}
              </span>
            </button>

            {/* 4. WAKE WORD DETECTION TOGGLE */}
            {onToggleWakeWord && (
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleAction(onToggleWakeWord, isWakeWordListening ? 'Wake Word Detection Paused' : `🎙️ Listening for "${wakeWordPhrase}"`);
                  }}
                  className="w-full flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isWakeWordListening 
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/60' 
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      <Mic className={`w-5 h-5 ${isWakeWordListening ? 'animate-pulse' : ''}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-100">
                          {isWakeWordListening ? 'Wake Word: Listening' : 'Enable Wake Word'}
                        </span>
                        {isWakeWordListening && (
                          <span className="text-[9px] font-bold font-mono px-1.5 py-0.2 rounded bg-emerald-500 text-slate-950">
                            ON
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isWakeWordListening 
                          ? `Listens for "${wakeWordPhrase}" • Tap to pause` 
                          : `Hands-free auto-SOS for "${wakeWordPhrase}"`}
                      </p>
                    </div>
                  </div>
                  <span className={`text-xs font-mono font-bold ${isWakeWordListening ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {isWakeWordListening ? 'ACTIVE' : 'OFF'}
                  </span>
                </button>

                {onTriggerWakeWordTest && (
                  <button
                    type="button"
                    onClick={() => {
                      handleAction(onTriggerWakeWordTest, `Simulating "${wakeWordPhrase}" detection!`);
                      setIsOpen(false);
                    }}
                    className="w-full py-1.5 px-3 rounded-xl bg-indigo-950/70 hover:bg-indigo-900/80 border border-indigo-500/30 text-[11px] text-indigo-300 font-mono font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>⚡ Test Say "{wakeWordPhrase}"</span>
                  </button>
                )}
              </div>
            )}

            {/* 4. EMERGENCY SOS */}
            <button
              onClick={() => {
                handleAction(onTriggerSos, '🚨 Quick SOS Countdown Activated!');
                setIsOpen(false);
              }}
              className="w-full p-2.5 rounded-2xl bg-rose-600/10 hover:bg-rose-600/20 border border-rose-500/30 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-rose-300">Quick SOS Alert</span>
                  <p className="text-[10px] text-slate-400">10s auto-dispatch to family</p>
                </div>
              </div>
              <span className="text-[10px] font-mono text-rose-400 font-bold">EMERGENCY</span>
            </button>

            {/* 5. FAKE ESCAPE CALL (If supported) */}
            {onTriggerFakeCall && (
              <button
                onClick={() => {
                  handleAction(onTriggerFakeCall, '📞 Ringing simulated escape call...');
                  setIsOpen(false);
                }}
                className="w-full p-2.5 rounded-2xl bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <PhoneCall className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-indigo-300">Fake Escape Call</span>
                    <p className="text-[10px] text-slate-400">Simulate incoming rescue ring</p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-indigo-400 font-bold">DECOY</span>
              </button>
            )}

          </div>

          {/* Quick status bar at bottom of menu */}
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 font-mono">
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-emerald-400" />
              <span>Hardware-Bound Triggers</span>
            </span>
            <span>Always reachable</span>
          </div>

        </div>
      )}

      {/* MAIN FLOATING TRIGGER BUTTON */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Quick Safety Actions"
        aria-expanded={isOpen}
        className={`group relative flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full shadow-2xl transition-all duration-200 active:scale-95 cursor-pointer border ${
          isOpen
            ? 'bg-slate-900 border-indigo-400 text-white ring-4 ring-indigo-500/30'
            : isSirenActive
            ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white ring-4 ring-rose-500/40 animate-pulse'
            : isRecording
            ? 'bg-rose-700 hover:bg-rose-600 border-rose-400 text-white ring-4 ring-rose-500/30'
            : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400/50 text-white shadow-indigo-950/80 ring-2 ring-indigo-500/20 hover:shadow-indigo-600/30'
        }`}
      >
        {/* Glow halo */}
        <div className={`absolute -inset-1 rounded-full blur-md opacity-50 group-hover:opacity-100 transition duration-300 pointer-events-none ${
          isSirenActive || isRecording ? 'bg-rose-500' : 'bg-indigo-500'
        }`}></div>

        {/* Icon */}
        <div className="relative flex items-center justify-center">
          {isOpen ? (
            <X className="w-5 h-5 text-white transition-transform duration-200 rotate-90" />
          ) : (
            <Zap className={`w-5 h-5 text-white transition-transform duration-200 group-hover:scale-110 ${
              isSirenActive ? 'animate-bounce' : ''
            }`} />
          )}

          {/* Active Status Badge if features running */}
          {!isOpen && activeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
          )}
        </div>

        {/* Text Label */}
        <div className="relative text-left leading-none">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-black tracking-wide uppercase font-sans">
              {isOpen ? 'Close Actions' : 'Quick Actions'}
            </span>
            {!isOpen && activeCount > 0 && (
              <span className="text-[9px] font-mono font-bold bg-white text-indigo-950 px-1.5 py-0.2 rounded-full">
                {activeCount} active
              </span>
            )}
          </div>
          <span className="text-[9px] opacity-80 font-mono block mt-0.5">
            {isSirenActive ? '🚨 Alarm Active' : isRecording ? '🔴 Recording' : '1-Tap Safety'}
          </span>
        </div>

        {/* Indicator Arrow */}
        <div className="relative">
          <ChevronUp className={`w-3.5 h-3.5 text-white/80 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`} />
        </div>
      </button>

    </div>
  );
};
