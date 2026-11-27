import React, { useState } from 'react';
import { 
  Mic, MicOff, Volume2, ShieldAlert, Sparkles, Check, Edit2, 
  Radio, Play, AlertCircle, RefreshCw, Activity, CheckCircle2, Lock
} from 'lucide-react';

interface WakeWordDetectionCardProps {
  wakeWord: string;
  setCustomWakeWord: (phrase: string) => void;
  isListening: boolean;
  toggleListening: () => void;
  micActive: boolean;
  lastDetectedTranscript: string;
  detectionCount: number;
  isSupported: boolean;
  permissionError: string | null;
  onTestTrigger: () => void;
  isRecording: boolean;
}

const PRESET_PHRASES = [
  'Guardian Help',
  'Help Me',
  'Emergency SOS',
  'Code Red',
  'Guardian Save Me'
];

export const WakeWordDetectionCard: React.FC<WakeWordDetectionCardProps> = ({
  wakeWord,
  setCustomWakeWord,
  isListening,
  toggleListening,
  micActive,
  lastDetectedTranscript,
  detectionCount,
  isSupported,
  permissionError,
  onTestTrigger,
  isRecording
}) => {
  const [isEditingPhrase, setIsEditingPhrase] = useState(false);
  const [customInput, setCustomInput] = useState(wakeWord);

  const handleSavePhrase = (e: React.FormEvent) => {
    e.preventDefault();
    if (customInput.trim()) {
      setCustomWakeWord(customInput.trim());
      setIsEditingPhrase(false);
    }
  };

  return (
    <div className="bg-slate-900/60 backdrop-blur-md border border-indigo-500/30 rounded-2xl p-5 shadow-xl relative overflow-hidden space-y-4">
      
      {/* Background Accent Glow */}
      <div className={`absolute top-0 right-0 w-36 h-36 rounded-full blur-3xl pointer-events-none transition-all duration-500 ${
        isListening ? 'bg-emerald-500/10' : 'bg-indigo-500/5'
      }`}></div>

      {/* TOP HEADER & TOGGLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all ${
            isListening 
              ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-400 shadow-md shadow-emerald-950/40' 
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}>
            {isListening ? (
              <Mic className="w-5 h-5 animate-pulse" />
            ) : (
              <MicOff className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-100 text-sm">
                Hands-Free Wake Word Detection
              </h3>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                isListening 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse' 
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}>
                {isListening ? 'ACTIVE LISTENING' : 'OFFLINE'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Continuously listens for your emergency passphrase to auto-trigger SOS & evidence recording
            </p>
          </div>
        </div>

        {/* LISTENING TOGGLE SWITCH */}
        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          <button
            onClick={toggleListening}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md ${
              isListening
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/60 ring-2 ring-emerald-500/30'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950/60'
            }`}
          >
            {isListening ? (
              <>
                <Radio className="w-3.5 h-3.5 animate-spin" />
                <span>Listening Active</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                <span>Enable Wake Word</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* PERMISSION ERROR ALERT */}
      {permissionError && (
        <div className="p-3 bg-amber-950/80 border border-amber-500/50 rounded-xl text-amber-200 text-xs flex items-start gap-2 animate-shake">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-bold block text-amber-300">Microphone Notice</span>
            <span className="text-[11px] block mt-0.5">{permissionError}</span>
          </div>
        </div>
      )}

      {/* CURRENT PHRASE & EDIT FORM */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-300 font-mono uppercase tracking-wider">
            Custom Emergency Wake Word Phrase:
          </span>
          {!isEditingPhrase && (
            <button
              onClick={() => {
                setCustomInput(wakeWord);
                setIsEditingPhrase(true);
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
            >
              <Edit2 className="w-3 h-3" />
              <span>Edit Phrase</span>
            </button>
          )}
        </div>

        {isEditingPhrase ? (
          <form onSubmit={handleSavePhrase} className="flex gap-2">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="e.g. Guardian Help"
              className="flex-1 bg-slate-900 border border-indigo-500/50 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-indigo-400"
              autoFocus
            />
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={() => setIsEditingPhrase(false)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-2.5 py-1.5 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-black text-indigo-300 font-mono tracking-wide px-3 py-1 bg-indigo-950/60 border border-indigo-500/40 rounded-lg shadow-inner">
                "{wakeWord}"
              </span>
              {isListening && (
                <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span>Say it aloud now</span>
                </div>
              )}
            </div>

            {/* Test Trigger Button */}
            <button
              type="button"
              onClick={onTestTrigger}
              className="bg-rose-600/90 hover:bg-rose-500 active:scale-95 text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer"
              title="Test triggering the wake word sequence without speaking"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Simulate Voice Trigger</span>
            </button>
          </div>
        )}

        {/* PRESET CHIPS */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] text-slate-400 font-mono mr-1">Quick Presets:</span>
          {PRESET_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => {
                setCustomWakeWord(phrase);
                setCustomInput(phrase);
              }}
              className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                wakeWord.toLowerCase() === phrase.toLowerCase()
                  ? 'bg-indigo-600 text-white border-indigo-400 font-bold shadow'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
              }`}
            >
              {phrase}
            </button>
          ))}
        </div>
      </div>

      {/* AUDIO WAVE VISUALIZER & LIVE TRANSCRIPT */}
      {isListening && (
        <div className="bg-slate-950/90 border border-emerald-500/30 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-emerald-400 font-mono font-bold text-[11px]">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>MICROPHONE SENSING STREAM:</span>
            </div>
            
            {/* Visualizer bars */}
            <div className="flex items-center gap-0.5 h-3.5">
              {[60, 100, 40, 80, 50, 90, 70, 100, 40].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-emerald-400 rounded-full animate-pulse"
                  style={{
                    height: `${h}%`,
                    animationDelay: `${i * 120}ms`
                  }}
                ></div>
              ))}
            </div>
          </div>

          <div className="text-xs font-mono bg-slate-900 border border-slate-800 rounded-lg p-2 text-slate-300">
            <span className="text-slate-500 mr-2">Detected Speech:</span>
            <span className="text-slate-100 font-medium">
              {lastDetectedTranscript ? `"${lastDetectedTranscript}"` : 'Listening in silence... say phrase anytime'}
            </span>
          </div>
        </div>
      )}

      {/* AUTOMATIC ACTION DISPATCH PIPELINE INFO */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <span className="block font-bold text-slate-200">1. Instant Emergency SOS</span>
            <span className="text-[10px] text-slate-400">Initiates 10s auto-dispatch countdown</span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <span className="block font-bold text-slate-200">2. Emergency Audio Capture</span>
            <span className="text-[10px] text-slate-400">Auto-engages Evidence Vault recording</span>
          </div>
        </div>
      </div>

      {detectionCount > 0 && (
        <div className="text-[10px] font-mono text-emerald-400 flex items-center gap-1.5 pt-1">
          <CheckCircle2 className="w-3 h-3" />
          <span>Wake word triggered {detectionCount} time(s) during this session</span>
        </div>
      )}

    </div>
  );
};
