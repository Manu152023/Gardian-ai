import React, { useState } from 'react';
import { Share2, Clock, MapPin, Battery, Shield, Check, Copy, ExternalLink, Send, X, Sparkles, MessageSquare, AlertCircle } from 'lucide-react';
import { DeviceTelemetry, LiveShareSession } from '../types';

interface LiveShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  telemetry: DeviceTelemetry;
  userName?: string;
  activeSession: LiveShareSession | null;
  onStartSession: (durationHours: number) => void;
  onStopSession: () => void;
}

export const LiveShareModal: React.FC<LiveShareModalProps> = ({
  isOpen,
  onClose,
  telemetry,
  userName = 'User',
  activeSession,
  onStartSession,
  onStopSession
}) => {
  const [selectedHours, setSelectedHours] = useState<number>(4);
  const [copiedToast, setCopiedToast] = useState<boolean>(false);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = activeSession
    ? activeSession.shareUrl
    : `${currentOrigin}/?track=${telemetry.deviceId || 'primary-device'}&duration=${selectedHours}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2500);
  };

  const handleStart = (hours: number) => {
    setSelectedHours(hours);
    onStartSession(hours);
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `🚨 LIVE SAFETY TRACKING ACTIVE from ${userName}:\n📍 Location: ${telemetry.address}\n🔋 Battery: ${telemetry.batteryLevel}%\n\nTrack my real-time GPS & battery status live here:\n${shareUrl}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const handleSmsShare = () => {
    const text = encodeURIComponent(
      `Guardian Safety Alert: Tracking ${userName} live (${telemetry.batteryLevel}% battery). Open link: ${shareUrl}`
    );
    window.open(`sms:?body=${text}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-slate-900 border border-indigo-500/40 rounded-3xl p-6 shadow-2xl shadow-indigo-950/80 overflow-hidden">
        
        {/* Ambient Glow */}
        <div className="absolute -top-16 -right-16 w-40 h-40 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none"></div>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white bg-slate-800/80 rounded-full transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shadow-inner shrink-0">
            <Share2 className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <span>Share Live Location & Battery</span>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400">
              Continuously stream real-time GPS coordinates & battery level to family for selected hours
            </p>
          </div>
        </div>

        {/* Active Session Status Card if active */}
        {activeSession ? (
          <div className="mb-5 p-4 bg-emerald-950/70 border border-emerald-500/50 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <span>LIVE TRACKING SESSION ACTIVE</span>
              </div>
              <span className="bg-emerald-500 text-slate-950 font-mono font-bold text-[10px] px-2 py-0.5 rounded uppercase">
                {activeSession.durationHours === 0.25 
                  ? '15 MINS' 
                  : activeSession.durationHours === 0 
                  ? 'ALWAYS-ON 24/7' 
                  : `${activeSession.durationHours} HOURS`}
              </span>
            </div>

            <div className="text-xs text-slate-200 space-y-1 font-mono">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">{telemetry.address}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Battery className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Battery Level: {telemetry.batteryLevel}% {telemetry.isCharging ? '⚡ (Charging)' : ''}</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                onClick={onStopSession}
                className="bg-rose-600/90 hover:bg-rose-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Stop Live Sharing</span>
              </button>

              <button
                onClick={handleCopy}
                className="bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition-all cursor-pointer border border-slate-700"
              >
                {copiedToast ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedToast ? 'Copied Link!' : 'Copy Link'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Duration Selector */
          <div className="mb-5 space-y-2">
            <label className="block text-xs font-bold text-slate-300 uppercase font-mono">
              Select Sharing Duration (Hours / Mins)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {[
                { h: 0.25, label: '15 Mins', sub: 'Quick Trip' },
                { h: 1, label: '1 Hr', sub: 'Short Walk' },
                { h: 4, label: '4 Hrs', sub: 'Night Out' },
                { h: 8, label: '8 Hrs', sub: 'Work/Shift' },
                { h: 24, label: '24 Hrs', sub: 'Full Day' },
                { h: 0, label: 'Continuous', sub: 'Always-On' }
              ].map(opt => (
                <button
                  key={opt.h}
                  onClick={() => handleStart(opt.h)}
                  className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                    selectedHours === opt.h
                      ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-950/60 scale-105 font-bold'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300'
                  }`}
                >
                  <span className="block text-xs font-bold">{opt.label}</span>
                  <span className="block text-[8px] text-slate-400 mt-0.5">{opt.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Live Link Input & Action Buttons */}
        <div className="space-y-3 bg-slate-950 p-3.5 border border-slate-800 rounded-2xl">
          <label className="block text-[10px] font-bold text-slate-400 font-mono uppercase">
            Shareable Live Web Link
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-indigo-300 font-mono select-all focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3 py-2 rounded-xl text-xs shrink-0 flex items-center gap-1 cursor-pointer transition-all"
            >
              {copiedToast ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedToast ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={handleWhatsAppShare}
              className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Share to WhatsApp</span>
            </button>

            <button
              onClick={handleSmsShare}
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
              <span>Send SMS Alert</span>
            </button>
          </div>
        </div>

        {/* Info Note */}
        <div className="mt-4 text-[11px] text-slate-400 bg-indigo-950/30 border border-indigo-500/20 rounded-xl p-2.5 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
          <span>
            Family members can open this link on iPhone, Android, or PC browser to watch your live street location, motion speed, and battery percentage continuously without installing any app.
          </span>
        </div>

      </div>
    </div>
  );
};
