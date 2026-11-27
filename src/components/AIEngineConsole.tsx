import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, ShieldAlert, Cpu, Battery, Wifi, MapPin, 
  Activity, Mic, Volume2, AlertTriangle, Play, Sparkles, CheckCircle2, Lock, Clock,
  Heart, PhoneCall, User, MessageSquare, Edit3, Save, Phone, Plus, X, Send, Trash2, UserPlus, Radio, MicOff
} from 'lucide-react';
import { SensorStatus, AudioTrigger, MotionTrigger, RiskLevel, DeviceTelemetry, EmergencyContact } from '../types';
import { NetworkMonitor } from './NetworkMonitor';
import { SaferSafetyPanel } from './SaferSafetyPanel';
import { WakeWordDetectionCard } from './WakeWordDetectionCard';
import { BatteryHealthTripPredictor } from './BatteryHealthTripPredictor';

interface AIEngineConsoleProps {
  sensorStatus: SensorStatus;
  setSensorStatus: React.Dispatch<React.SetStateAction<SensorStatus>>;
  audioTrigger: AudioTrigger;
  setAudioTrigger: React.Dispatch<React.SetStateAction<AudioTrigger>>;
  motionTrigger: MotionTrigger;
  setMotionTrigger: React.Dispatch<React.SetStateAction<MotionTrigger>>;
  safetyScore: number;
  riskLevel: RiskLevel;
  onSosCountdownStart: () => void;
  isSilentMode: boolean;
  setIsSilentMode: (val: boolean) => void;
  isRecording: boolean;
  setIsRecording: (val: boolean) => void;
  userName: string;
  isVirtualCallIncoming: boolean;
  setIsVirtualCallIncoming: (val: boolean) => void;
  isVirtualCallConnected: boolean;
  setIsVirtualCallConnected: (val: boolean) => void;
  activePretendedCaller: 'Mom' | 'Dad' | 'Friend' | 'Safety Companion';
  setActivePretendedCaller: (val: 'Mom' | 'Dad' | 'Friend' | 'Safety Companion') => void;
  isSirenActive: boolean;
  setIsSirenActive: (val: boolean) => void;
  telemetry?: DeviceTelemetry;
  onRefreshGps?: () => void;
  onSetBatteryLow?: (low: boolean) => void;
  contacts?: EmergencyContact[];
  onUpdateContacts?: (contacts: EmergencyContact[]) => void;
  wakeWord?: string;
  setCustomWakeWord?: (phrase: string) => void;
  isWakeWordListening?: boolean;
  toggleWakeWordListening?: () => void;
  isWakeWordMicActive?: boolean;
  wakeWordTranscript?: string;
  wakeWordDetectionCount?: number;
  isWakeWordSupported?: boolean;
  wakeWordPermissionError?: string | null;
  onTestWakeWord?: () => void;
  isLowPowerMode?: boolean;
  onToggleLowPowerMode?: (enabled: boolean) => void;
  hasActiveLiveShare?: boolean;
  onCalibrateBattery?: (level: number) => void;
}

const DISTRESS_PHRASES = [
  "I'm scared. Someone is following me.",
  "Leave me alone! Stop it.",
  "Someone help me, I need assistance!",
  "I can't breathe, please call medical.",
  "Stop following me, go away!",
  "Everything is fine, I am safe." // Normal phrase for comparison
];

export const AIEngineConsole: React.FC<AIEngineConsoleProps> = ({
  sensorStatus,
  setSensorStatus,
  audioTrigger,
  setAudioTrigger,
  motionTrigger,
  setMotionTrigger,
  safetyScore,
  riskLevel,
  onSosCountdownStart,
  isSilentMode,
  setIsSilentMode,
  isRecording,
  setIsRecording,
  userName,
  isVirtualCallIncoming,
  setIsVirtualCallIncoming,
  isVirtualCallConnected,
  setIsVirtualCallConnected,
  activePretendedCaller,
  setActivePretendedCaller,
  isSirenActive,
  setIsSirenActive,
  telemetry,
  onRefreshGps = () => {},
  onSetBatteryLow = () => {},
  contacts = [],
  onUpdateContacts,
  wakeWord = 'Guardian Help',
  setCustomWakeWord = () => {},
  isWakeWordListening = false,
  toggleWakeWordListening = () => {},
  isWakeWordMicActive = false,
  wakeWordTranscript = '',
  wakeWordDetectionCount = 0,
  isWakeWordSupported = true,
  wakeWordPermissionError = null,
  onTestWakeWord = () => {},
  isLowPowerMode = false,
  onToggleLowPowerMode = () => {},
  hasActiveLiveShare = false,
  onCalibrateBattery
}) => {
  const [inputText, setInputText] = useState('');
  const [analyzingAudio, setAnalyzingAudio] = useState(false);

  // Real-time Live Microphone Ambient Decibel Monitor
  const [isLiveMicMeasuring, setIsLiveMicMeasuring] = useState(false);
  const [liveDbLevel, setLiveDbLevel] = useState<number>(38);
  const [micFrequencyBars, setMicFrequencyBars] = useState<number[]>([12, 18, 25, 30, 22, 15, 8]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const toggleLiveMicMeasuring = async () => {
    if (isLiveMicMeasuring) {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(t => t.stop());
        micStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        try { audioContextRef.current.close(); } catch(e){}
      }
      setIsLiveMicMeasuring(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        audioContextRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyserRef.current = analyser;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);

        setIsLiveMicMeasuring(true);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          // Approximate decibel scale 30 - 100 dB
          const db = Math.round(30 + (avg / 255) * 65);
          setLiveDbLevel(db);

          const sampleBars = [
            Math.max(6, Math.round(dataArray[1] / 3.5)),
            Math.max(8, Math.round(dataArray[3] / 3.5)),
            Math.max(12, Math.round(dataArray[5] / 3.5)),
            Math.max(14, Math.round(dataArray[8] / 3.5)),
            Math.max(10, Math.round(dataArray[12] / 3.5)),
            Math.max(8, Math.round(dataArray[16] / 3.5)),
            Math.max(6, Math.round(dataArray[20] / 3.5))
          ];
          setMicFrequencyBars(sampleBars);

          if (db > 82) {
            setAudioTrigger(prev => ({
              ...prev,
              soundType: 'screaming',
              soundConfidence: Math.min(95, db)
            }));
          }

          animationFrameRef.current = requestAnimationFrame(updateMeter);
        };
        updateMeter();
      } catch (err) {
        console.warn("Could not access microphone for live decibel meter", err);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        try { audioContextRef.current.close(); } catch(e){}
      }
    };
  }, []);

  // Emergency Contact Persisted States
  const [contact, setContact] = useState<{name: string; relationship: string; phone: string}>(() => {
    const saved = localStorage.getItem('guardian_emergency_contact');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      name: 'Sarah Carter',
      relationship: 'Spouse',
      phone: '+1 (555) 019-2831'
    };
  });

  const [isEditingContact, setIsEditingContact] = useState(false);
  const [editName, setEditName] = useState(contact.name);
  const [editRelationship, setEditRelationship] = useState(contact.relationship);
  const [editPhone, setEditPhone] = useState(contact.phone);

  // Manual Lifeline Contact Add State
  const [showAddContactForm, setShowAddContactForm] = useState(false);
  const [newAddName, setNewAddName] = useState('');
  const [newAddRelation, setNewAddRelation] = useState('');
  const [newAddPhone, setNewAddPhone] = useState('');
  const [addError, setAddError] = useState('');

  const handleAddNewContact = () => {
    if (!newAddName.trim() || !newAddRelation.trim() || !newAddPhone.trim()) {
      setAddError('Please fill in Name, Relation, and Phone Number.');
      return;
    }

    const newContactItem: EmergencyContact = {
      id: `contact-${Date.now()}`,
      name: newAddName.trim(),
      relation: newAddRelation.trim(),
      phone: newAddPhone.trim(),
      isTrusted: true,
      fullAccess: true,
      avatarColor: 'bg-indigo-600',
      sharingPreference: 'Always-On',
      permissions: {
        location: true,
        battery: true,
        autoSos: true,
        audioTriggers: true
      }
    };

    const updated = [newContactItem, ...contacts];
    if (onUpdateContacts) {
      onUpdateContacts(updated);
    } else {
      localStorage.setItem('guardian_contacts', JSON.stringify(updated));
    }

    // Also update current primary contact display
    const newPrimary = { name: newAddName.trim(), relationship: newAddRelation.trim(), phone: newAddPhone.trim() };
    setContact(newPrimary);
    localStorage.setItem('guardian_emergency_contact', JSON.stringify(newPrimary));

    setNewAddName('');
    setNewAddRelation('');
    setNewAddPhone('');
    setAddError('');
    setShowAddContactForm(false);
  };

  const handleDeleteContact = (contactId: string) => {
    const updated = contacts.filter(c => c.id !== contactId);
    if (onUpdateContacts) {
      onUpdateContacts(updated);
    } else {
      localStorage.setItem('guardian_contacts', JSON.stringify(updated));
    }
  };

  const [isCallingContact, setIsCallingContact] = useState(false);
  const [callTimer, setCallTimer] = useState(0);
  const [isCallMuted, setIsCallMuted] = useState(false);
  const [isCallSpeaker, setIsCallSpeaker] = useState(false);
  const [isMessagingContact, setIsMessagingContact] = useState(false);
  const [smsMessageText, setSmsMessageText] = useState('');
  const [smsSuccessMessage, setSmsSuccessMessage] = useState(false);

  // Trigger web audio ringback sound when call starts
  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    let osc1: OscillatorNode | null = null;
    let osc2: OscillatorNode | null = null;
    let gainNode: GainNode | null = null;

    if (isCallingContact) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          audioCtx = new AudioContextClass();
          osc1 = audioCtx.createOscillator();
          osc2 = audioCtx.createOscillator();
          gainNode = audioCtx.createGain();

          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(440, audioCtx.currentTime); // US ringback low freq
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(480, audioCtx.currentTime); // US ringback high freq

          gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);

          osc1.connect(gainNode);
          osc2.connect(gainNode);
          gainNode.connect(audioCtx.destination);

          osc1.start();
          osc2.start();

          // Stop ringback after 2.5s (when call connects)
          setTimeout(() => {
            if (audioCtx && audioCtx.state !== 'closed') {
              audioCtx.close();
            }
          }, 2500);
        }
      } catch (e) {
        console.warn("Audio Context not allowed without user gesture", e);
      }
    }

    return () => {
      if (audioCtx && audioCtx.state !== 'closed') {
        try { audioCtx.close(); } catch(e){}
      }
    };
  }, [isCallingContact]);

  // Auto-update edit form states when contact is edited or loaded
  useEffect(() => {
    setEditName(contact.name);
    setEditRelationship(contact.relationship);
    setEditPhone(contact.phone);
  }, [contact]);

  // Outgoing Call Simulated Timer
  useEffect(() => {
    let interval: any = null;
    if (isCallingContact) {
      setCallTimer(0);
      interval = setInterval(() => {
        setCallTimer(p => p + 1);
      }, 1000);
    } else {
      setCallTimer(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isCallingContact]);

  // Web Audio Context for Outgoing Lifeline Dialing Ringback simulation
  useEffect(() => {
    let audioCtx: any = null;
    let ringInterval: any = null;

    if (isCallingContact && callTimer < 3) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new AudioContextClass();
        const gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime); // Gentle dialing volume
        gainNode.connect(audioCtx.destination);

        const playRingback = () => {
          if (!audioCtx || !gainNode) return;
          const now = audioCtx.currentTime;
          
          const osc1 = audioCtx.createOscillator();
          const osc2 = audioCtx.createOscillator();
          osc1.type = 'sine';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(440, now);
          osc2.frequency.setValueAtTime(480, now);
          
          osc1.connect(gainNode);
          osc2.connect(gainNode);
          
          osc1.start(now);
          osc2.start(now);
          
          osc1.stop(now + 1.2);
          osc2.stop(now + 1.2);
        };

        playRingback();
        ringInterval = setInterval(playRingback, 3000);

      } catch (err) {
        console.warn("Audio Context issue for dialing:", err);
      }
    }

    return () => {
      if (ringInterval) clearInterval(ringInterval);
      if (audioCtx) {
        try { audioCtx.close(); } catch (e) {}
      }
    };
  }, [isCallingContact, callTimer]);

  const formatCallDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Trigger SMS dynamic preset compilation
  const openSmsModal = () => {
    const coords = "37.7749° N, 122.4194° W"; // San Francisco center mock coordinates
    const text = `Guardian Alert! I am currently out and sharing my real-time safety tracking with you. Here are my current safety companion details:
- User: ${userName}
- Safety Score: ${safetyScore}% (${riskLevel} Risk)
- Active Alerts: ${sensorStatus.batteryLow ? 'Low Battery' : 'None'}
- Simulated Coordinates: ${coords}
- Real-time Companion active. Please keep an eye on my status!`;
    setSmsMessageText(text);
    setSmsSuccessMessage(false);
    setIsMessagingContact(true);
  };

  const handleConnectivityChange = (isOnline: boolean) => {
    setSensorStatus(prev => ({
      ...prev,
      weakNetwork: !isOnline
    }));
  };
  const [analysisResult, setAnalysisResult] = useState<{
    confidenceScore: number;
    threatCategory: string;
    analysis: string;
    isSimulated?: boolean;
  } | null>(null);

  // Auto-fill speech helper
  const handleSelectPhrase = (phrase: string) => {
    setInputText(phrase);
  };

  // Submit speech analysis to backend
  const handleAnalyzeSpeech = async (customText?: string) => {
    const textToAnalyze = customText || inputText;
    if (!textToAnalyze.trim() && !audioTrigger.soundType) return;

    setAnalyzingAudio(true);
    setAnalysisResult(null);

    try {
      const response = await fetch('/api/analyze-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          speechText: textToAnalyze,
          soundType: audioTrigger.soundType,
          language: 'English'
        })
      });

      if (response.ok) {
        const data = await response.json();
        setAnalysisResult(data);
        
        // Update audio triggers state with Gemini output
        setAudioTrigger(prev => ({
          ...prev,
          speechConfidence: data.confidenceScore,
          lastDetectedSpeech: textToAnalyze,
          soundConfidence: audioTrigger.soundType ? Math.max(prev.soundConfidence, data.confidenceScore - 10) : 0
        }));

        // If the speech triggers a high emergency response, alert user
        if (data.confidenceScore >= 75) {
          // Trigger countdown if critical
          if (data.confidenceScore >= 85) {
            onSosCountdownStart();
          }
        }
      }
    } catch (err) {
      console.error("Failed to analyze audio:", err);
    } finally {
      setAnalyzingAudio(false);
    }
  };

  const toggleSensor = (key: keyof SensorStatus) => {
    setSensorStatus(prev => {
      const updated = { ...prev, [key]: !prev[key] };
      // Rapid speed increase or long inactivity after motion resets normal indicators
      return updated;
    });
  };

  const triggerSound = (type: AudioTrigger['soundType']) => {
    setAudioTrigger(prev => {
      const nextType = prev.soundType === type ? null : type;
      const confidence = nextType ? 80 : 0;
      
      const updated = {
        ...prev,
        soundType: nextType,
        soundConfidence: confidence
      };
      
      // Auto analyze when a critical sound is toggled
      if (nextType) {
        setTimeout(() => {
          handleAnalyzeSpeech(inputText);
        }, 100);
      }
      return updated;
    });
  };

  const toggleMotion = (key: keyof MotionTrigger) => {
    setMotionTrigger(prev => {
      const nextVal = !prev[key];
      const updated = { ...prev, [key]: nextVal };
      
      // If a major impact occurs (fall/crash), trigger a countdown
      if (nextVal && (key === 'fallDetected' || key === 'crashDetected')) {
        setTimeout(() => {
          onSosCountdownStart();
        }, 1000);
      }
      return updated;
    });
  };

  // Safe color mappings
  const getScoreColors = () => {
    if (safetyScore >= 80) return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', fill: '#10b981' };
    if (safetyScore >= 50) return { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', fill: '#f59e0b' };
    if (safetyScore >= 30) return { bg: 'bg-orange-500/10', border: 'border-orange-500/30', text: 'text-orange-400', fill: '#f97316' };
    return { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', fill: '#f43f5e' };
  };

  const scoreColor = getScoreColors();

  return (
    <div className="space-y-6">
      {/* SAFER SAFETY & DEVICE TRACKING PANEL */}
      {telemetry && (
        <SaferSafetyPanel 
          telemetry={telemetry}
          sensorStatus={sensorStatus}
          contacts={contacts}
          onRefreshGps={onRefreshGps}
          onSetBatteryLow={onSetBatteryLow}
          onTriggerSos={onSosCountdownStart}
          userName={userName}
        />
      )}

      {/* DEVICE BATTERY HEALTH & TRIP SUFFICIENCY PREDICTOR */}
      {telemetry && (
        <BatteryHealthTripPredictor
          telemetry={telemetry}
          isLowPowerMode={isLowPowerMode}
          onToggleLowPowerMode={onToggleLowPowerMode}
          onCalibrateBattery={onCalibrateBattery}
          hasActiveLiveShare={hasActiveLiveShare}
        />
      )}

      {/* WELCOMING & QUICK ACTIONS BANNER */}
      <div className="bg-gradient-to-r from-indigo-900/40 via-slate-900/60 to-indigo-950/40 border border-indigo-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        {/* Subtle decorative background circles */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl animate-pulse"></div>
        <div className="absolute bottom-0 left-1/3 w-24 h-24 bg-rose-500/5 rounded-full blur-xl"></div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-600/10 text-indigo-400">
                <Heart className="w-5 h-5 fill-indigo-400 text-indigo-400" />
              </span>
              <h2 className="text-xl font-bold tracking-tight text-slate-100">
                Hi, {userName}! Guardian is looking out for you.
              </h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              We connect smart background safety checks, live family links, and easy supportive tools so everyone can feel secure. Test our interactive safety features below!
            </p>
          </div>

          {/* Quick Active Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Call Pretender Setup */}
            <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80 flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Caller:</span>
              <select
                value={activePretendedCaller}
                onChange={(e) => setActivePretendedCaller(e.target.value as any)}
                className="bg-slate-900 border border-slate-700/60 rounded px-2 py-0.5 text-xs text-indigo-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
              >
                <option value="Mom">Mom</option>
                <option value="Dad">Dad</option>
                <option value="Friend">Friend</option>
                <option value="Safety Companion">Safety Companion</option>
              </select>
              
              <button
                onClick={() => setIsVirtualCallIncoming(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-md cursor-pointer transition-all active:scale-95 shrink-0"
                title="Trigger a virtual call so you can pretend you're talking to someone."
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Simulate Call
              </button>
            </div>

            {/* Siren Alarm Trigger */}
            <button
              onClick={() => setIsSirenActive(!isSirenActive)}
              className={`font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer transition-all active:scale-95 text-xs border ${
                isSirenActive 
                  ? 'bg-rose-500/20 border-rose-500 text-rose-300' 
                  : 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-slate-300'
              }`}
              title="Triggers a loud siren noise from your phone to alert helpers."
            >
              <Volume2 className={`w-4 h-4 ${isSirenActive ? 'animate-ping' : ''}`} />
              {isSirenActive ? 'Siren Active' : 'Trigger Siren'}
            </button>

            {/* Simulated 1-Tap Check-In */}
            <button
              onClick={() => {
                alert("Simulated Safety Ping sent to family circle!\n'Hi, I'm Alex. I am currently safe and sharing my real-time path with you.'");
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-50 font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer transition-all active:scale-95 text-xs"
              title="Send a quick 1-tap notification to your family circle letting them know you are safe."
            >
              <CheckCircle2 className="w-4 h-4" />
              1-Tap Check-In
            </button>
          </div>
        </div>
      </div>

      <div id="ai-engine-console" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* LEFT PANEL: Safety Score Radial & Status Overview */}
      <div className="lg:col-span-5 bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-400 animate-pulse" />
              <h3 className="font-semibold text-slate-100 tracking-tight">Safety Intelligence Score</h3>
            </div>
            <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded">
              ON-DEVICE SENSOR FUSION
            </span>
          </div>

          {/* Radial Safety Score Display */}
          <div className="relative flex flex-col items-center justify-center py-6">
            <svg className="w-44 h-44 transform -rotate-90">
              {/* Background Circle */}
              <circle
                cx="88"
                cy="88"
                r="74"
                className="stroke-slate-800"
                strokeWidth="10"
                fill="transparent"
              />
              {/* Value Circle */}
              <circle
                cx="88"
                cy="88"
                r="74"
                stroke={scoreColor.fill}
                strokeWidth="12"
                fill="transparent"
                strokeDasharray={465}
                strokeDashoffset={465 - (465 * safetyScore) / 100}
                className="transition-all duration-700 ease-out"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-slate-50 tracking-tight">{safetyScore}</span>
              <span className={`text-xs font-bold uppercase tracking-wider ${scoreColor.text} mt-1`}>
                {riskLevel} RISK
              </span>
            </div>
          </div>

          <div className="space-y-3 mt-2">
            <p className="text-slate-400 text-xs leading-relaxed text-center">
              The AI continually fuses spatial environment, movement velocity, acoustical waves, and system diagnostics to estimate crisis probability.
            </p>
            
            {/* Quick Status Badges */}
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="flex items-center justify-between bg-slate-950/40 border border-slate-800/50 p-2 rounded-lg">
                <span className="text-slate-500">Silent Mode</span>
                <button 
                  onClick={() => setIsSilentMode(!isSilentMode)}
                  className={`px-2 py-0.5 rounded text-[10px] ${isSilentMode ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-400'}`}
                >
                  {isSilentMode ? 'SILENT' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between bg-slate-950/40 border border-slate-800/50 p-2 rounded-lg">
                <span className="text-slate-500">Record Guard</span>
                <button 
                  onClick={() => setIsRecording(!isRecording)}
                  className={`px-2 py-0.5 rounded text-[10px] ${isRecording ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-400'}`}
                >
                  {isRecording ? 'ACTIVE' : 'IDLE'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Predictive Suggestions Footer */}
        <div className={`mt-6 border p-4 rounded-xl transition-all duration-300 ${scoreColor.bg} ${scoreColor.border}`}>
          <div className="flex gap-3">
            {safetyScore >= 80 ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className={`w-5 h-5 ${scoreColor.text} shrink-0 animate-bounce`} />
            )}
            <div>
              <h4 className="text-slate-200 text-xs font-semibold">AI Preventive Suggestions</h4>
              <p className="text-slate-300 text-xs mt-1 leading-relaxed">
                {safetyScore >= 85 && "Status safe. You are in a highly visible neighborhood. Baseline active tracking engaged."}
                {safetyScore >= 60 && safetyScore < 85 && "Elevated risk commute detected. We recommend switching to the 'Safest Route' and ensuring your battery remains plugged in."}
                {safetyScore >= 35 && safetyScore < 60 && "High risk alert: Walking alone late near dark canal zones. Consider starting silent recording or pre-notifying David Carter."}
                {safetyScore < 35 && "CRITICAL DANGER: Threat indicators exceed safety baseline. Initializing SOS sequence countdown immediately."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Interactive Sensor Fusion Control Console */}
      <div className="lg:col-span-7 space-y-6">
        
        {/* Dedicated Network Latency & Cloud Synchronization Monitor */}
        <NetworkMonitor onConnectivityChange={handleConnectivityChange} />
        
        {/* QUICK-CONNECT PRIMARY EMERGENCY LIFELINE */}
        <div className="bg-slate-900/50 backdrop-blur-md border border-indigo-500/20 rounded-2xl p-6 relative overflow-hidden shadow-xl space-y-4">
          {/* Decorative background glow */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl"></div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Phone className="w-5 h-5 text-indigo-400" />
              <div>
                <h4 className="font-bold text-slate-100 text-sm">
                  Quick-Connect Lifeline Contacts
                </h4>
                <p className="text-[11px] text-slate-400">
                  Manage built-in or custom emergency contacts. Add or delete numbers anytime.
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setShowAddContactForm(!showAddContactForm)}
                className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                {showAddContactForm ? <X className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                {showAddContactForm ? 'Cancel Add' : 'Add Number'}
              </button>

              {!isEditingContact && (
                <button 
                  onClick={() => setIsEditingContact(!isEditingContact)}
                  className="text-xs text-indigo-300 hover:text-white font-semibold flex items-center gap-1 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Primary Config
                </button>
              )}
            </div>
          </div>

          {/* MANUAL ADD NEW CONTACT FORM */}
          {showAddContactForm && (
            <div className="bg-slate-950/80 p-4 rounded-xl border border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" />
                  Add Manual Emergency Lifeline
                </h5>
                <span className="text-[10px] text-slate-500">Saved to Local Device Storage</span>
              </div>

              {addError && (
                <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-500/30 px-3 py-1.5 rounded-lg">
                  {addError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-400 font-medium mb-1">CONTACT NAME *</label>
                  <input 
                    type="text" 
                    value={newAddName}
                    onChange={(e) => setNewAddName(e.target.value)}
                    placeholder="e.g. John Doe / Patrol"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-medium mb-1">RELATIONSHIP *</label>
                  <input 
                    type="text" 
                    value={newAddRelation}
                    onChange={(e) => setNewAddRelation(e.target.value)}
                    placeholder="e.g. Brother, Guard, Doctor"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-medium mb-1">PHONE NUMBER *</label>
                  <input 
                    type="text" 
                    value={newAddPhone}
                    onChange={(e) => setNewAddPhone(e.target.value)}
                    placeholder="e.g. +1 555-019-9988"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button 
                  type="button"
                  onClick={() => setShowAddContactForm(false)}
                  className="bg-slate-900 hover:bg-slate-800 text-slate-400 px-3 py-1.5 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button 
                  type="button"
                  onClick={handleAddNewContact}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-1.5 rounded-lg text-xs flex items-center gap-1.5 shadow-md"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save New Lifeline
                </button>
              </div>
            </div>
          )}

          {/* PRIMARY CONTACT EDIT FORM */}
          {isEditingContact ? (
            <div className="space-y-3 bg-slate-950/40 p-4 rounded-xl border border-slate-850">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                Configure Primary Emergency Contact
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-400 font-medium mb-1">CONTACT NAME</label>
                  <input 
                    type="text" 
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="e.g. Sarah Carter"
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-medium mb-1">RELATIONSHIP</label>
                  <input 
                    type="text" 
                    value={editRelationship}
                    onChange={(e) => setEditRelationship(e.target.value)}
                    placeholder="e.g. Spouse, Parent"
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-medium mb-1">PHONE NUMBER</label>
                  <input 
                    type="text" 
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="e.g. +1 (555) 019-2831"
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800/40">
                <button 
                  onClick={() => setIsEditingContact(false)}
                  className="bg-slate-900 hover:bg-slate-850 text-slate-400 hover:text-slate-200 px-3 py-1 rounded text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    const trimmedName = editName.trim() || 'Sarah Carter';
                    const trimmedRel = editRelationship.trim() || 'Spouse';
                    const trimmedPhone = editPhone.trim() || '+1 (555) 019-2831';
                    
                    const newContact = { name: trimmedName, relationship: trimmedRel, phone: trimmedPhone };
                    setContact(newContact);
                    localStorage.setItem('guardian_emergency_contact', JSON.stringify(newContact));
                    setIsEditingContact(false);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 font-bold px-4 py-1.5 rounded text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Contact
                </button>
              </div>
            </div>
          ) : (
            /* ALL ACTIVE LIFELINE CONTACTS LIST */
            <div className="space-y-3">
              {contacts.length === 0 ? (
                <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-6 text-center space-y-2">
                  <User className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-xs text-slate-300 font-bold">No Lifeline Contacts Added</p>
                  <p className="text-[11px] text-slate-500">
                    Click "Add Number" above to add your manual emergency contacts.
                  </p>
                  <button
                    onClick={() => setShowAddContactForm(true)}
                    className="mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Emergency Contact
                  </button>
                </div>
              ) : (
                contacts.map((c) => {
                  const isPrimary = c.name.toLowerCase() === contact.name.toLowerCase();
                  const cleanPhone = c.phone.replace(/[^0-9+]/g, '');

                  return (
                    <div 
                      key={c.id} 
                      className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-all ${
                        isPrimary ? 'bg-indigo-950/30 border-indigo-500/40 shadow-md' : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {/* Contact Info */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 ${c.avatarColor || 'bg-indigo-600'}`}>
                          {c.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-100 text-xs truncate">{c.name}</span>
                            <span className="text-[9px] bg-slate-800 text-indigo-300 border border-slate-700 px-2 py-0.2 rounded-full font-semibold uppercase font-mono">
                              {c.relation}
                            </span>
                            {isPrimary && (
                              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-bold font-mono">
                                PRIMARY
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">{c.phone}</p>
                        </div>
                      </div>

                      {/* Action Buttons: Dial, SMS, Delete */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Make Primary Button */}
                        {!isPrimary && (
                          <button
                            onClick={() => {
                              const newPrimary = { name: c.name, relationship: c.relation, phone: c.phone };
                              setContact(newPrimary);
                              localStorage.setItem('guardian_emergency_contact', JSON.stringify(newPrimary));
                            }}
                            className="text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-1 rounded-lg border border-slate-700 cursor-pointer"
                            title="Set as Primary Quick-Connect Contact"
                          >
                            Set Primary
                          </button>
                        )}

                        {/* 1-Tap Realtime Call */}
                        <button 
                          onClick={() => {
                            if (cleanPhone) {
                              window.open(`tel:${cleanPhone}`, '_self');
                            }
                            setIsCallingContact(true);
                          }}
                          className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-slate-50 font-bold px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1 shadow transition-all cursor-pointer"
                          title={`Dial ${c.name} instantly`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Call
                        </button>

                        {/* 1-Tap Realtime SMS */}
                        <button 
                          onClick={() => {
                            const addr = telemetry?.address || 'Live Coordinates';
                            const bat = telemetry?.batteryLevel || 88;
                            const bodyText = `🚨 Safer Guardian Alert! Hi ${c.name}, I am sharing my live location: ${addr}, Battery: ${bat}%, Safety Level: ${safetyScore}%.`;
                            if (cleanPhone) {
                              window.open(`sms:${cleanPhone}?body=${encodeURIComponent(bodyText)}`, '_self');
                            }
                            openSmsModal();
                          }}
                          className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-slate-50 font-bold px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1 shadow transition-all cursor-pointer"
                          title={`Send real-time SMS to ${c.name}`}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          SMS
                        </button>

                        {/* Delete Contact Button */}
                        <button
                          onClick={() => handleDeleteContact(c.id)}
                          className="p-1.5 bg-slate-900 hover:bg-rose-600 text-slate-400 hover:text-white border border-slate-800 hover:border-rose-500 rounded-lg transition-all cursor-pointer"
                          title={`Delete ${c.name} from Lifeline`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
          
          <p className="text-[10px] text-slate-500 font-mono text-center sm:text-left leading-relaxed">
            💡 Add, edit, or delete any lifeline numbers anytime. Clicking "Call" or "SMS" triggers direct real-time connections on your device.
          </p>
        </div>
        
        {/* PHYSICAL SENSORS TRIGGER */}
        <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-semibold text-slate-200 text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Interactive Sensor Fusion Console (Simulate Input)
            </h4>
            <span className="text-[10px] bg-slate-800 text-slate-400 border border-slate-700/60 px-2 py-0.5 rounded font-mono">
              MANUAL RIG
            </span>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {/* Walking alone late */}
            <button
              onClick={() => toggleSensor('walkingAloneLate')}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all duration-300 ${
                sensorStatus.walkingAloneLate 
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-950/20' 
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">Alone Late</p>
                <p className="text-[10px] text-slate-500 font-mono">{sensorStatus.walkingAloneLate ? 'Active (+15)' : 'Inactive'}</p>
              </div>
            </button>

            {/* Battery below 10% */}
            <button
              onClick={() => toggleSensor('batteryLow')}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all duration-300 ${
                sensorStatus.batteryLow 
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-950/20' 
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Battery className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">Low Battery</p>
                <p className="text-[10px] text-slate-500 font-mono">{sensorStatus.batteryLow ? 'Active (+15)' : 'Inactive'}</p>
              </div>
            </button>

            {/* Weak Network */}
            <button
              onClick={() => toggleSensor('weakNetwork')}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all duration-300 ${
                sensorStatus.weakNetwork 
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-950/20' 
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Wifi className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">Weak Network</p>
                <p className="text-[10px] text-slate-500 font-mono">{sensorStatus.weakNetwork ? 'Active (+10)' : 'Inactive'}</p>
              </div>
            </button>

            {/* Unfamiliar Area */}
            <button
              onClick={() => toggleSensor('unfamiliarArea')}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all duration-300 ${
                sensorStatus.unfamiliarArea 
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-950/20' 
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">Unfamiliar Zone</p>
                <p className="text-[10px] text-slate-500 font-mono">{sensorStatus.unfamiliarArea ? 'Active (+15)' : 'Inactive'}</p>
              </div>
            </button>

            {/* Unusual Movement Patterns */}
            <button
              onClick={() => toggleSensor('unusualMovement')}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all duration-300 ${
                sensorStatus.unusualMovement 
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-950/20' 
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">Odd Movement</p>
                <p className="text-[10px] text-slate-500 font-mono">{sensorStatus.unusualMovement ? 'Active (+15)' : 'Inactive'}</p>
              </div>
            </button>

            {/* Sudden Speed Spike */}
            <button
              onClick={() => toggleSensor('rapidSpeedIncrease')}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all duration-300 ${
                sensorStatus.rapidSpeedIncrease 
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-950/20' 
                  : 'bg-slate-950/20 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0 text-amber-400 animate-pulse" />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">Speed Surge</p>
                <p className="text-[10px] text-slate-500 font-mono">{sensorStatus.rapidSpeedIncrease ? 'Active (+20)' : 'Inactive'}</p>
              </div>
            </button>
          </div>

          {/* MOTION CLASSIFICATION: CRITICAL IMPACTS */}
          <div className="mt-5 pt-4 border-t border-slate-800/60">
            <h5 className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-3">
              Motion Intelligence (Severe Impacts)
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Simulate Hard Fall */}
              <button
                onClick={() => toggleMotion('fallDetected')}
                className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all duration-300 ${
                  motionTrigger.fallDetected 
                    ? 'bg-rose-600/20 border-rose-500 text-rose-300 shadow-lg shadow-rose-950/40' 
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-rose-500" />
                  <div>
                    <p className="text-xs font-semibold">Simulate Hard Fall</p>
                    <p className="text-[10px] text-slate-500">Acceleration drop + sudden impact</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[9px] font-mono ${motionTrigger.fallDetected ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-800 text-slate-400'}`}>
                  {motionTrigger.fallDetected ? 'TRIGGERED (+40)' : 'OFF'}
                </span>
              </button>

              {/* Simulate Vehicle Crash */}
              <button
                onClick={() => toggleMotion('crashDetected')}
                className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all duration-300 ${
                  motionTrigger.crashDetected 
                    ? 'bg-rose-600/20 border-rose-500 text-rose-300 shadow-lg shadow-rose-950/40' 
                    : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-rose-500 animate-ping" />
                  <div>
                    <p className="text-xs font-semibold">Vehicle Crash Impact</p>
                    <p className="text-[10px] text-slate-500">Rapid deceleration fusion</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[9px] font-mono ${motionTrigger.crashDetected ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-800 text-slate-400'}`}>
                  {motionTrigger.crashDetected ? 'TRIGGERED (+50)' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* HANDS-FREE EMERGENCY WAKE WORD DETECTION (E.G. 'GUARDIAN HELP') */}
        <WakeWordDetectionCard
          wakeWord={wakeWord}
          setCustomWakeWord={setCustomWakeWord}
          isListening={isWakeWordListening}
          toggleListening={toggleWakeWordListening}
          micActive={isWakeWordMicActive}
          lastDetectedTranscript={wakeWordTranscript}
          detectionCount={wakeWordDetectionCount}
          isSupported={isWakeWordSupported}
          permissionError={wakeWordPermissionError}
          onTestTrigger={onTestWakeWord}
          isRecording={isRecording}
        />

        {/* AI VOICE & SOUND ANALYSIS */}
        <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-slate-200 text-sm flex items-center gap-2">
              <Mic className="w-4 h-4 text-indigo-400" />
              AI Voice & Acoustic Sound Intelligence
            </h4>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleLiveMicMeasuring}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                  isLiveMicMeasuring
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
                }`}
              >
                {isLiveMicMeasuring ? <Radio className="w-3 h-3 text-emerald-400" /> : <Mic className="w-3 h-3 text-indigo-400" />}
                {isLiveMicMeasuring ? 'LIVE MIC ON' : 'MEASURE LIVE DB'}
              </button>
              <span className="text-[10px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-mono hidden sm:inline">
                ACOUSTIC SENSING
              </span>
            </div>
          </div>

          {/* REAL HARDWARE MICROPHONE DECIBEL HUD */}
          {isLiveMicMeasuring && (
            <div className="bg-slate-950/70 border border-emerald-500/40 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="font-mono text-slate-200 font-bold">
                    Ambient Sound: <strong className={liveDbLevel > 80 ? 'text-rose-400' : 'text-emerald-400'}>{liveDbLevel} dB SPL</strong>
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {liveDbLevel < 50 ? 'Quiet Room' : liveDbLevel < 75 ? 'Normal Speech' : '⚠️ Elevated Ambient Noise'}
                </span>
              </div>

              {/* Dynamic Equalizer Waveform Bars */}
              <div className="flex items-end justify-between h-8 gap-1.5 px-2 bg-slate-900/60 rounded-lg py-1">
                {micFrequencyBars.map((barHeight, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${Math.min(100, Math.max(15, barHeight * 1.5))}%` }}
                    className={`flex-1 rounded-sm transition-all duration-75 ${
                      liveDbLevel > 80 
                        ? 'bg-rose-500' 
                        : liveDbLevel > 65 
                        ? 'bg-amber-400' 
                        : 'bg-emerald-400'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Quick Acoustic triggers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['screaming', 'glass_break', 'smoke_alarm', 'crash'] as const).map((sound) => {
              const active = audioTrigger.soundType === sound;
              const labels: Record<string, string> = {
                screaming: 'Screaming (+25)',
                glass_break: 'Glass Break (+20)',
                smoke_alarm: 'Smoke Alarm (+30)',
                crash: 'Loud Crash (+40)'
              };
              return (
                <button
                  key={sound}
                  onClick={() => triggerSound(sound)}
                  className={`flex items-center justify-center p-2 rounded-lg border text-xs font-medium font-mono transition-all duration-200 ${
                    active 
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300' 
                      : 'bg-slate-950/30 border-slate-800/60 text-slate-500 hover:text-slate-400'
                  }`}
                >
                  <Volume2 className="w-3 h-3 mr-1 shrink-0" />
                  {labels[sound]}
                </button>
              );
            })}
          </div>

          {/* Speech transcription analyser */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-400 font-semibold">Simulated Speech Transcript</label>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                <span>Multi-lingual Support: EN, HI, TE, TA, MR, KN</span>
              </div>
            </div>

            <div className="relative">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type or click a preset distress phrase below..."
                className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 pr-12"
              />
              <button
                onClick={() => handleAnalyzeSpeech()}
                disabled={analyzingAudio}
                className="absolute right-2 top-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-slate-100 font-medium px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 transition-all duration-150"
              >
                {analyzingAudio ? (
                  <span className="w-3.5 h-3.5 border-2 border-slate-300 border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Analyze
                  </>
                )}
              </button>
            </div>

            {/* Quick Distress Presets */}
            <div className="flex flex-wrap gap-1.5">
              {DISTRESS_PHRASES.map((phrase, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectPhrase(phrase)}
                  className={`text-[10px] px-2 py-1 rounded border transition-all duration-150 ${
                    inputText === phrase 
                      ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300' 
                      : 'bg-slate-950/30 border-slate-800/80 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  "{phrase.slice(0, 30)}..."
                </button>
              ))}
            </div>

            {/* Analysis Result Display */}
            {analysisResult && (
              <div className="bg-slate-950/75 border border-slate-850/80 rounded-xl p-4 mt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono text-slate-400">
                    AI INTELLIGENCE REPORT
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded">
                      Model: gemini-3.5-flash
                    </span>
                    {analysisResult.isSimulated && (
                      <span className="text-[10px] font-mono bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded">
                        Simulated
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${
                    analysisResult.confidenceScore >= 75 
                      ? 'bg-rose-500/20 text-rose-300' 
                      : analysisResult.confidenceScore >= 40 
                        ? 'bg-amber-500/20 text-amber-300' 
                        : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-200">
                        Threat Category: <span className="uppercase">{analysisResult.threatCategory}</span>
                      </span>
                      <span className="text-xs text-slate-400 font-mono">
                        ({analysisResult.confidenceScore}% Confidence)
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 italic">
                      "{analysisResult.analysis}"
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* OUTGOING SIMULATED PHONE CALL MODAL OVERLAY */}
      {isCallingContact && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center space-y-6 shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Soft glowing circles */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl"></div>

            <div className="relative space-y-4">
              {/* Dialing Pulsing Ring */}
              <div className="relative mx-auto w-24 h-24 rounded-full flex items-center justify-center bg-slate-950 border border-slate-800">
                <span className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping duration-1000"></span>
                <span className="absolute inset-2 rounded-full bg-emerald-500/10 animate-ping duration-1000 delay-300"></span>
                <div className="w-16 h-16 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Phone className="w-8 h-8 animate-pulse" />
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono">
                  {callTimer < 3 ? "DIALING LIFELINE CONTACT..." : "LIFELINE CALL CONNECTED"}
                </span>
                <h3 className="text-2xl font-black text-slate-50 tracking-tight mt-1">
                  {contact.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {contact.relationship} • {contact.phone}
                </p>
              </div>

              {/* Call Timer & Speech Wave simulation */}
              {callTimer >= 3 ? (
                <div className="space-y-4 py-2">
                  <div className="text-3xl font-extrabold font-mono text-emerald-400 tracking-wider">
                    {formatCallDuration(callTimer - 3)}
                  </div>
                  
                  {/* Wave effect */}
                  <div className="flex justify-center items-center gap-1.5 h-6">
                    {[0.5, 0.9, 1.4, 0.7, 1.2, 0.4, 0.8].map((delay, i) => (
                      <span 
                        key={i} 
                        className="w-1 bg-emerald-500 rounded-full animate-[bounce_1.2s_infinite] h-3"
                        style={{ animationDelay: `${delay}s` }}
                      ></span>
                    ))}
                  </div>

                  <p className="text-[11px] text-slate-400 italic">
                    "Line secure. Simulated on-device tracking is fully active."
                  </p>
                </div>
              ) : (
                <div className="py-4 text-xs text-slate-400 leading-relaxed max-w-xs mx-auto animate-pulse">
                  Establishing secure audio channel with satellite node...
                </div>
              )}

              {/* Call Control Dashboard */}
              <div className="grid grid-cols-3 gap-2 pt-2 text-slate-400 text-xs">
                <button 
                  onClick={() => setIsCallMuted(!isCallMuted)}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isCallMuted ? 'bg-rose-500/20 text-rose-300 border-rose-500/40' : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span className="p-2 bg-slate-900 rounded-full border border-slate-800">
                    <Mic className={`w-4 h-4 ${isCallMuted ? 'text-rose-400' : 'text-slate-400'}`} />
                  </span>
                  {isCallMuted ? 'Muted' : 'Mute'}
                </button>

                <button 
                  onClick={() => setIsCallSpeaker(!isCallSpeaker)}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isCallSpeaker ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span className="p-2 bg-slate-900 rounded-full border border-slate-800">
                    <Volume2 className={`w-4 h-4 ${isCallSpeaker ? 'text-emerald-400' : 'text-slate-400'}`} />
                  </span>
                  {isCallSpeaker ? 'Speaker On' : 'Speaker'}
                </button>

                <a 
                  href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
                  target="_top"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 p-2.5 bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-600/30 rounded-xl transition-all cursor-pointer"
                  title="Open native device dialer app"
                >
                  <span className="p-2 bg-slate-900 rounded-full border border-indigo-500/40">
                    <PhoneCall className="w-4 h-4 text-indigo-400" />
                  </span>
                  Dialer App
                </a>
              </div>

              {/* Native Phone Dialer Link Banner */}
              <div className="bg-slate-950/80 border border-indigo-500/30 p-2.5 rounded-xl text-[11px] text-slate-300 flex items-center justify-between gap-2">
                <span className="text-left font-mono">
                  📱 Launch Phone Dialer: <strong className="text-indigo-300">{contact.phone}</strong>
                </span>
                <a
                  href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
                  target="_top"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-2.5 py-1 rounded-lg text-[10px] shrink-0 uppercase tracking-wider shadow cursor-pointer"
                >
                  Dial Now
                </a>
              </div>

              {/* Red Hang Up button */}
              <div className="pt-4">
                <button
                  onClick={() => setIsCallingContact(false)}
                  className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-slate-50 font-black px-12 py-3.5 rounded-full text-xs shadow-lg transition-all flex items-center justify-center gap-2 mx-auto cursor-pointer"
                >
                  <X className="w-4 h-4 shrink-0" />
                  Hang Up
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* OUTGOING SIMULATED SMS LIFELINE MODAL */}
      {isMessagingContact && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-5 shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Glow backdrop */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl"></div>

            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2 text-indigo-400">
                <MessageSquare className="w-5 h-5" />
                <h3 className="text-md font-bold text-slate-100">Send simulated SMS Alert</h3>
              </div>
              <button 
                onClick={() => setIsMessagingContact(false)}
                className="text-slate-500 hover:text-slate-300 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {smsSuccessMessage ? (
              <div className="text-center py-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-slate-100 font-bold text-sm">SMS Lifeline Sent!</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    A high-priority simulated text alert has been transmitted to {contact.name}.
                  </p>
                </div>
                
                {/* Bubble Preview */}
                <div className="bg-slate-950/60 border border-slate-850 p-3.5 rounded-xl text-left font-mono text-[11px] text-slate-300 max-w-xs mx-auto leading-relaxed whitespace-pre-line">
                  <span className="text-[10px] text-indigo-400 font-bold uppercase block mb-1">💬 Preview Sent:</span>
                  "{smsMessageText}"
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => setIsMessagingContact(false)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 font-bold px-6 py-2 rounded-xl text-xs transition-all cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-850 text-xs">
                  <p className="font-semibold text-slate-300">Recipient:</p>
                  <p className="text-indigo-300 font-mono font-medium mt-0.5">{contact.name} ({contact.phone})</p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-400 font-semibold">Message Body</label>
                  <textarea
                    rows={5}
                    value={smsMessageText}
                    onChange={(e) => setSmsMessageText(e.target.value)}
                    className="w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed font-mono"
                  />
                </div>

                <p className="text-[10px] text-slate-500 font-mono leading-relaxed">
                  ⚠️ Note: Clicking "Send Alert" initiates a high-fidelity simulated transmission. In production, this relays via Twilio API proxy to keep keys secure.
                </p>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setIsMessagingContact(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setSmsSuccessMessage(true);
                    }}
                    className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 font-bold px-5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Alert SMS
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
    </div>
  );
};
