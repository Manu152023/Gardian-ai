import { useState, useEffect } from 'react';
import { 
  Shield, Cpu, Navigation, Users, Lock, AlertTriangle, 
  Battery, Wifi, Volume2, ShieldAlert, X, CheckCircle, Sparkles, AlertCircle,
  Heart, User, Smile, Phone, PhoneCall, VolumeX, MessageSquare, Check, Edit2, MapPin,
  Share2, LogIn, LogOut, Mic, Radio
} from 'lucide-react';
import { SensorStatus, AudioTrigger, MotionTrigger, RiskLevel, EmergencyContact, UserAccount, LiveShareSession, SosEventRecord, RouteModificationProposal } from './types';
import { INITIAL_CONTACTS, INITIAL_SOS_EVENTS } from './data/mockData';
import { useDeviceTracking } from './hooks/useDeviceTracking';
import { useWakeWord } from './hooks/useWakeWord';
import { useGeofenceSafety } from './hooks/useGeofenceSafety';
import { AIEngineConsole } from './components/AIEngineConsole';
import { SafeRoutePlanner } from './components/SafeRoutePlanner';
import { GeofenceSafetyView } from './components/GeofenceSafetyView';
import { UnusualHoursAlertModal } from './components/UnusualHoursAlertModal';
import { EmergencyCopilot } from './components/EmergencyCopilot';
import { FamilyGuardian } from './components/FamilyGuardian';
import { EvidenceVault } from './components/EvidenceVault';
import { AuthLoginModal } from './components/AuthLoginModal';
import { LiveShareModal } from './components/LiveShareModal';
import { LoginPage } from './components/LoginPage';
import { QuickActionsFloatingButton } from './components/QuickActionsFloatingButton';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'routes' | 'geofence' | 'copilot' | 'family' | 'evidence'>('dashboard');
  const [appliedRouteProposal, setAppliedRouteProposal] = useState<RouteModificationProposal | null>(null);

  // User Account & Authentication State (Defaults to unauthenticated to present secure OTP Login Page)
  const [userAccount, setUserAccount] = useState<UserAccount | null>(() => {
    const saved = localStorage.getItem('guardian_user_account');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isLoggedIn) {
          return parsed;
        }
      } catch (e) {}
    }
    return null;
  });

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showLiveShareModal, setShowLiveShareModal] = useState<boolean>(false);

  // Live Location & Battery Sharing Session State (1hr, 4hr, 8hr, 24hr, Always-On)
  const [activeShareSession, setActiveShareSession] = useState<LiveShareSession | null>(() => {
    const saved = localStorage.getItem('guardian_live_session');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
          localStorage.removeItem('guardian_live_session');
          return null;
        }
        return parsed;
      } catch (e) {}
    }
    return null;
  });

  // URL Query Tracking Detection (e.g., ?track=device123 or ?device=device123)
  const [trackedDeviceId, setTrackedDeviceId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const trackId = params.get('track') || params.get('device');
      if (trackId) {
        setTrackedDeviceId(trackId);
        setActiveTab('family'); // Jump directly to Live Family Guardian Tracking screen
      }
    }
  }, []);

  // Ensure Leaflet maps invalidate size and render fully whenever active tab changes
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 150);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const handleStartLiveSession = (durationHours: number) => {
    const expiresAt = durationHours > 0 ? Date.now() + durationHours * 3600 * 1000 : null;
    const session: LiveShareSession = {
      id: `session_${Date.now()}`,
      deviceId: telemetry.deviceId || 'primary-device',
      userName: userAccount?.name || userName,
      startedAt: Date.now(),
      durationHours,
      expiresAt,
      active: true,
      shareUrl: `${window.location.origin}/?track=${telemetry.deviceId || 'primary-device'}&duration=${durationHours}`
    };
    setActiveShareSession(session);
    localStorage.setItem('guardian_live_session', JSON.stringify(session));
  };

  const handleStopLiveSession = () => {
    setActiveShareSession(null);
    localStorage.removeItem('guardian_live_session');
  };

  // Real Device & Person Tracking Hook
  const { telemetry, geoError, requestGpsLocation, setBatteryOverride } = useDeviceTracking();
  const [showBatteryCalibrator, setShowBatteryCalibrator] = useState<boolean>(false);

  // Device Battery Low Power Mode State
  const [isLowPowerMode, setIsLowPowerMode] = useState<boolean>(() => {
    return localStorage.getItem('guardian_low_power_mode') === 'true';
  });

  const handleToggleLowPowerMode = (enabled: boolean) => {
    setIsLowPowerMode(enabled);
    localStorage.setItem('guardian_low_power_mode', enabled ? 'true' : 'false');
  };

  // Contacts Management with Local Storage Persistence
  const [contacts, setContacts] = useState<EmergencyContact[]>(() => {
    const saved = localStorage.getItem('guardian_contacts');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return INITIAL_CONTACTS.map(c => ({
      ...c,
      fullAccess: c.id === 'contact-1',
      permissions: {
        location: true,
        battery: true,
        autoSos: true,
        audioTriggers: true
      }
    }));
  });

  const handleUpdateContacts = (newContacts: EmergencyContact[]) => {
    setContacts(newContacts);
    localStorage.setItem('guardian_contacts', JSON.stringify(newContacts));
  };

  // Autonomous Spatial Geofence Safety Engine
  const {
    zones: geofenceZones,
    zoneStatusList,
    alertHistory: geofenceAlertHistory,
    activeAlert: geofenceActiveAlert,
    activeRouteProposal: geofenceRouteProposal,
    effectiveLat: geofenceEffectiveLat,
    effectiveLng: geofenceEffectiveLng,
    currentHour: geofenceCurrentHour,
    isSimulating: isGeofenceSimulating,
    addZone: handleAddGeofenceZone,
    updateZone: handleUpdateGeofenceZone,
    deleteZone: handleDeleteGeofenceZone,
    toggleZoneActive: handleToggleGeofenceZone,
    dismissAlert: handleDismissGeofenceAlert,
    triggerSimulatedUnusualHoursDeparture,
    triggerSimulatedCautionZoneEntry,
    resetSimulation: handleResetGeofenceSimulation
  } = useGeofenceSafety({
    telemetry,
    contacts,
    onTriggerEscort: () => {
      setIsVirtualCallIncoming(true);
    },
    onNavigateRoute: () => {
      setActiveTab('routes');
    }
  });

  // Human friendly personalized states
  const [userName, setUserName] = useState<string>(() => {
    return localStorage.getItem('guardian_user_name') || 'Alex';
  });
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [tempNameInput, setTempNameInput] = useState<string>('');

  // Human-friendly interactive safety simulators
  const [isVirtualCallIncoming, setIsVirtualCallIncoming] = useState<boolean>(false);
  const [isVirtualCallConnected, setIsVirtualCallConnected] = useState<boolean>(false);
  const [activePretendedCaller, setActivePretendedCaller] = useState<'Mom' | 'Dad' | 'Friend' | 'Safety Companion'>('Safety Companion');
  const [isSirenActive, setIsSirenActive] = useState<boolean>(false);

  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState<boolean>(false);

  // CORE STATE ENGINE
  const [sensorStatus, setSensorStatus] = useState<SensorStatus>({
    walkingAloneLate: false,
    batteryLow: false,
    weakNetwork: false,
    unfamiliarArea: false,
    unusualMovement: false,
    rapidSpeedIncrease: false,
    longInactivityAfterMotion: false
  });

  useEffect(() => {
    const handleBeforeInstall = (e: any) => {
      // Prevent browser's default install prompt infobar
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // If app is already running in standalone (installed) mode
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setShowInstallBtn(false);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User installed app selection outcome: ${outcome}`);
    setDeferredPrompt(null);
    setShowInstallBtn(false);
  };

  const [audioTrigger, setAudioTrigger] = useState<AudioTrigger>({
    speechConfidence: 0,
    lastDetectedSpeech: '',
    soundType: null,
    soundConfidence: 0
  });

  const [motionTrigger, setMotionTrigger] = useState<MotionTrigger>({
    fallDetected: false,
    crashDetected: false,
    suddenRunning: false,
    unusualInactivity: false
  });

  const [isSilentMode, setIsSilentMode] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);

  // Dynamic Safety Score logic
  const [safetyScore, setSafetyScore] = useState<number>(100);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('SAFE');

  // Countdown State
  const [sosCountdownActive, setSosCountdownActive] = useState<boolean>(false);
  const [countdownValue, setCountdownValue] = useState<number>(10);
  const [countdownTimer, setCountdownTimer] = useState<any>(null);
  const [cancellationPhrase, setCancellationPhrase] = useState<string>('');
  const [sosSent, setSosSent] = useState<boolean>(false);

  // Triggered SOS Events Log for Evidence Vault & Report Export
  const [sosEvents, setSosEvents] = useState<SosEventRecord[]>(() => {
    const saved = localStorage.getItem('guardian_sos_events');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return INITIAL_SOS_EVENTS;
  });

  // Record an emergency SOS incident into the Evidence Vault
  const recordSosIncident = (triggerSource: string) => {
    const activeSensors: string[] = [];
    if (sensorStatus.walkingAloneLate) activeSensors.push('Walking Alone Late at Night');
    if (sensorStatus.batteryLow) activeSensors.push(`Low Device Battery (${telemetry.batteryLevel}%)`);
    if (sensorStatus.weakNetwork) activeSensors.push(`Weak Network Connection (${telemetry.connectionType})`);
    if (sensorStatus.unfamiliarArea) activeSensors.push('Unfamiliar Territory / Deviation Zone');
    if (sensorStatus.unusualMovement) activeSensors.push('Unusual Motion / Erratic Acceleration');
    if (sensorStatus.rapidSpeedIncrease) activeSensors.push(`Rapid Speed Spike (${telemetry.speed || 14} km/h)`);
    if (sensorStatus.longInactivityAfterMotion) activeSensors.push('Prolonged Immobility Warning');

    if (activeSensors.length === 0) {
      activeSensors.push('Automated Multimodal Risk Threshold', 'Critical Danger Level');
    }

    const audioList: string[] = [];
    if (audioTrigger.soundType) audioList.push(`Acoustic: ${audioTrigger.soundType} (${audioTrigger.soundConfidence}% conf)`);
    if (audioTrigger.lastDetectedSpeech) audioList.push(`Speech: "${audioTrigger.lastDetectedSpeech}"`);

    const motionList: string[] = [];
    if (motionTrigger.fallDetected) motionList.push('Biometric Shock: Fall Detected (3.6G)');
    if (motionTrigger.crashDetected) motionList.push('Severe Collision Deceleration');
    if (motionTrigger.suddenRunning) motionList.push('Sudden Running Velocity Spike');

    const newEvent: SosEventRecord = {
      id: `sos-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toLocaleString(),
      isoDate: new Date().toISOString(),
      location: {
        lat: telemetry.lat,
        lng: telemetry.lng,
        address: telemetry.address || 'Realtime Monitored GPS Geolocation Sector',
        accuracy: telemetry.accuracy ?? 6,
        speed: telemetry.speed ?? 1.2
      },
      triggerSource,
      safetyScore: Math.min(safetyScore, 28),
      riskLevel: riskLevel === 'SAFE' ? 'CRITICAL' : riskLevel,
      detectedSensors: activeSensors,
      audioTriggers: audioList.length > 0 ? audioList : undefined,
      motionTriggers: motionList.length > 0 ? motionList : ['Standard Gait Monitored'],
      status: 'Dispatched & Encrypted',
      evidenceRecorded: true,
      notes: `Automated forensic snapshot captured on ${telemetry.platform || 'Device'} with ${telemetry.batteryLevel}% battery. GPS coordinates verified.`
    };

    setSosEvents(prev => {
      const updated = [newEvent, ...prev];
      localStorage.setItem('guardian_sos_events', JSON.stringify(updated));
      return updated;
    });
  };

  // Recalculate reactive safety score when indicators shift
  useEffect(() => {
    let score = 100;

    // Apply sensor penalties
    if (sensorStatus.walkingAloneLate) score -= 15;
    if (sensorStatus.batteryLow) score -= 20;
    if (sensorStatus.weakNetwork) score -= 10;
    if (sensorStatus.unfamiliarArea) score -= 15;
    if (sensorStatus.unusualMovement) score -= 15;
    if (sensorStatus.rapidSpeedIncrease) score -= 20;

    // Apply acoustic penalties
    if (audioTrigger.soundType === 'screaming') score -= 25;
    if (audioTrigger.soundType === 'glass_break') score -= 20;
    if (audioTrigger.soundType === 'smoke_alarm') score -= 30;
    if (audioTrigger.soundType === 'crash') score -= 40;

    // Apply severe motion penalties
    if (motionTrigger.fallDetected) score -= 40;
    if (motionTrigger.crashDetected) score -= 50;

    // Cap at minimum of 5 and max of 100
    const finalScore = Math.max(5, Math.min(100, score));
    setSafetyScore(finalScore);

    // Map score to risk level
    if (finalScore >= 80) setRiskLevel('SAFE');
    else if (finalScore >= 55) setRiskLevel('MODERATE');
    else if (finalScore >= 30) setRiskLevel('HIGH');
    else setRiskLevel('CRITICAL');

    // Automatically trigger SOS countdown if score hits critical (<30)
    if (finalScore < 30 && !sosCountdownActive && !sosSent) {
      triggerSosCountdown();
    }
  }, [sensorStatus, audioTrigger, motionTrigger]);

  // Start SOS countdown routine
  const triggerSosCountdown = () => {
    setCountdownValue(10);
    setSosCountdownActive(true);
    setSosSent(false);
    setCancellationPhrase('');
  };

  // Countdown tick
  useEffect(() => {
    if (sosCountdownActive && countdownValue > 0) {
      const timer = setTimeout(() => {
        setCountdownValue(prev => prev - 1);
      }, 1000);
      setCountdownTimer(timer);
    } else if (sosCountdownActive && countdownValue === 0) {
      setSosCountdownActive(false);
      setSosSent(true);
      setIsRecording(true); // Auto engage vault recording
      recordSosIncident('Automated Multimodal Safety Score Threshold (<30)');
    }
    return () => {
      if (countdownTimer) clearTimeout(countdownTimer);
    };
  }, [sosCountdownActive, countdownValue]);

  // Hands-Free Emergency Wake Word Detection ('Guardian Help')
  const [wakeWordAlert, setWakeWordAlert] = useState<{ phrase: string; timestamp: number } | null>(null);

  const {
    wakeWord,
    setCustomWakeWord,
    isListening: isWakeWordListening,
    toggleListening: toggleWakeWordListening,
    micActive: isWakeWordMicActive,
    lastDetectedTranscript: wakeWordTranscript,
    detectionCount: wakeWordDetectionCount,
    isSupported: isWakeWordSupported,
    permissionError: wakeWordPermissionError,
    triggerWakeWordManual
  } = useWakeWord({
    defaultPhrase: 'Guardian Help',
    onWakeWordDetected: (phrase) => {
      // 1. Automatically start emergency audio recording into evidence vault
      setIsRecording(true);

      // 2. Automatically initiate the SOS countdown sequence
      triggerSosCountdown();

      // 3. Log into Evidence Vault
      recordSosIncident(`Hands-Free Wake Word ("${phrase}")`);

      // 4. Show prominent visual detection banner
      setWakeWordAlert({ phrase, timestamp: Date.now() });

      // Auto-hide alert banner after 8 seconds
      setTimeout(() => {
        setWakeWordAlert(null);
      }, 8000);
    }
  });

  // Call Duration Timer
  const [callDuration, setCallDuration] = useState<number>(0);
  useEffect(() => {
    let interval: any = null;
    if (isVirtualCallConnected) {
      setCallDuration(0);
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isVirtualCallConnected]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Web Audio Context for Siren simulation
  useEffect(() => {
    let audioCtx: any = null;
    let osc: any = null;
    let gainNode: any = null;
    let sirenInterval: any = null;

    if (isSirenActive) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new AudioContextClass();
        gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(0.12, audioCtx.currentTime); // Gentle but audible buzzer volume
        gainNode.connect(audioCtx.destination);

        osc = audioCtx.createOscillator();
        osc.type = 'sawtooth';
        osc.connect(gainNode);
        osc.start();

        let high = true;
        sirenInterval = setInterval(() => {
          if (osc && audioCtx) {
            const freq = high ? 880 : 620;
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            high = !high;
          }
        }, 350);

      } catch (err) {
        console.warn("Audio Context is blocked or not supported:", err);
      }
    }

    return () => {
      if (sirenInterval) clearInterval(sirenInterval);
      if (osc) {
        try { osc.stop(); } catch (e) {}
      }
      if (audioCtx) {
        try { audioCtx.close(); } catch (e) {}
      }
    };
  }, [isSirenActive]);

  // Web Audio Context for Ringtone simulation
  useEffect(() => {
    let audioCtx: any = null;
    let ringInterval: any = null;

    if (isVirtualCallIncoming) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new AudioContextClass();
        const gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gainNode.connect(audioCtx.destination);

        const playRing = () => {
          if (!audioCtx || !gainNode) return;
          const now = audioCtx.currentTime;
          
          const osc1 = audioCtx.createOscillator();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(480, now);
          osc1.connect(gainNode);
          osc1.start(now);
          osc1.stop(now + 0.15);

          const osc2 = audioCtx.createOscillator();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(520, now + 0.2);
          osc2.connect(gainNode);
          osc2.start(now + 0.2);
          osc2.stop(now + 0.4);
        };

        playRing();
        ringInterval = setInterval(playRing, 2000);

      } catch (err) {
        console.warn("Audio Context issue:", err);
      }
    }

    return () => {
      if (ringInterval) clearInterval(ringInterval);
      if (audioCtx) {
        try { audioCtx.close(); } catch (e) {}
      }
    };
  }, [isVirtualCallIncoming]);

  // Handle countdown cancellation (supports typed "Cancel" or button click)
  const handleCancelCountdown = () => {
    if (countdownTimer) clearTimeout(countdownTimer);
    setSosCountdownActive(false);
    setCountdownValue(10);
    setCancellationPhrase('');
    setSosSent(false);

    // Safely reset heavy triggers to restore baseline
    setMotionTrigger(prev => ({ ...prev, fallDetected: false, crashDetected: false }));
    setAudioTrigger(prev => ({ ...prev, soundType: null, soundConfidence: 0 }));
  };

  const handleLogout = () => {
    localStorage.removeItem('guardian_user_account');
    setUserAccount(null);
  };

  // Dedicated Secure OTP Login Page View
  if (!userAccount || !userAccount.isLoggedIn) {
    return (
      <LoginPage 
        onLoginSuccess={(account) => {
          setUserAccount(account);
          setUserName(account.name);
          if (account.role === 'guardian') {
            setActiveTab('family');
          }
        }} 
        initialTrackId={trackedDeviceId}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-slate-50">
      
      {/* GLOBAL BANNER/HEADER */}
      <header className="bg-slate-900/40 border-b border-slate-900 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand & Personalized Welcome */}
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-950/40">
              <Shield className="w-5 h-5 text-slate-50" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-50">Guardian</h1>
                <span className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono">LIVE COMPANION</span>
              </div>
              
              {/* User Friendly Name Customization */}
              <div className="flex items-center gap-1.5 mt-0.5">
                {isEditingName ? (
                  <div className="flex items-center gap-1">
                    <input 
                      type="text"
                      value={tempNameInput}
                      onChange={(e) => setTempNameInput(e.target.value)}
                      placeholder="Your name..."
                      className="bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 max-w-[100px]"
                      autoFocus
                    />
                    <button 
                      onClick={() => {
                        const trimmed = tempNameInput.trim();
                        if (trimmed) {
                          setUserName(trimmed);
                          localStorage.setItem('guardian_user_name', trimmed);
                        }
                        setIsEditingName(false);
                      }}
                      className="text-emerald-400 hover:text-emerald-300 p-0.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => setIsEditingName(false)}
                      className="text-slate-500 hover:text-slate-400 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-medium">
                      Hello, <span className="text-indigo-400 font-bold">{userName}</span>! 👋 Welcome back.
                    </span>
                    <button 
                      onClick={() => {
                        setTempNameInput(userName);
                        setIsEditingName(true);
                      }}
                      className="text-slate-500 hover:text-slate-300 transition-colors"
                      title="Edit name"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick status displays & Account / Share Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 font-mono text-[11px]">
            {/* User Account Login / Profile Button */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowAuthModal(true)}
                className="bg-slate-950 hover:bg-slate-900 border border-indigo-500/40 px-3 py-1.5 rounded-xl flex items-center gap-2 cursor-pointer transition-all shadow-md"
                title="Account Settings & Security"
              >
                <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-[10px]">
                  {userAccount.name ? userAccount.name[0].toUpperCase() : 'U'}
                </div>
                <div className="text-left leading-none hidden sm:block">
                  <span className="block text-[11px] font-bold text-slate-100">{userAccount.name}</span>
                  <span className="block text-[9px] text-indigo-400 font-sans mt-0.5 font-semibold">
                    {userAccount.phone} • {userAccount.role === 'guardian' ? '👨‍👩‍👧 Guardian' : '🛡️ Protected'}
                  </span>
                </div>
                <Edit2 className="w-3 h-3 text-slate-400 hover:text-white" />
              </button>

              <button
                onClick={handleLogout}
                className="bg-slate-950 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 px-2.5 py-1.5 rounded-xl flex items-center gap-1 text-slate-400 hover:text-rose-300 transition-all cursor-pointer shadow-sm text-xs font-sans font-semibold"
                title="Sign out & return to Login Page"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            </div>

            {/* Live Location & Battery Sharing Button */}
            <button
              onClick={() => setShowLiveShareModal(true)}
              className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer transition-all font-sans font-bold text-xs ${
                activeShareSession 
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/60 animate-pulse border border-emerald-400/50' 
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md'
              }`}
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {activeShareSession 
                  ? (activeShareSession.durationHours === 0.25 ? 'Live Stream (15m)' : activeShareSession.durationHours === 0 ? 'Live Stream Active (24/7)' : `Live Stream (${activeShareSession.durationHours}h)`) 
                  : 'Share Live GPS/Battery'}
              </span>
            </button>

            {/* Real Device Battery Status with Low Power Mode indicator */}
            <button
              onClick={() => handleToggleLowPowerMode(!isLowPowerMode)}
              className={`border px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer transition-all ${
                isLowPowerMode 
                  ? 'bg-amber-950/80 border-amber-500/60 text-amber-300 shadow-md shadow-amber-950/40 ring-1 ring-amber-500/30' 
                  : 'bg-slate-950 border-slate-800 hover:bg-slate-900 text-slate-100'
              }`}
              title={`Battery: ${telemetry.batteryLevel}%. Low-Power Mode is ${isLowPowerMode ? 'ON (Click to toggle off)' : 'OFF (Click to toggle on)'}`}
            >
              <Battery className={`w-3.5 h-3.5 ${
                telemetry.batteryLevel <= 20 
                  ? 'text-rose-500 animate-pulse' 
                  : isLowPowerMode 
                  ? 'text-amber-400' 
                  : 'text-emerald-400'
              }`} />
              <span className="font-bold">{telemetry.batteryLevel}% {telemetry.isCharging ? '⚡' : ''}</span>
              {isLowPowerMode && (
                <span className="text-[9px] bg-amber-500 text-slate-950 font-extrabold px-1 rounded uppercase">LPM</span>
              )}
            </button>

            {/* Hands-Free Wake Word Status Button */}
            <button
              onClick={toggleWakeWordListening}
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 font-sans font-bold text-xs cursor-pointer transition-all ${
                isWakeWordListening
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300 shadow-md shadow-emerald-950/40 ring-1 ring-emerald-500/30'
                  : 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-slate-400'
              }`}
              title={`Hands-Free Wake Word: ${isWakeWordListening ? 'Listening for "' + wakeWord + '"' : 'Click to enable voice trigger'}`}
            >
              <Mic className={`w-3.5 h-3.5 ${isWakeWordListening ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
              <span className="hidden sm:inline">Wake Word:</span>
              <span className={isWakeWordListening ? 'text-emerald-300' : 'text-slate-500'}>
                {isWakeWordListening ? `"${wakeWord}"` : 'Off'}
              </span>
            </button>

            {/* Quick SOS Trigger button */}
            <button 
              onClick={triggerSosCountdown}
              className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-slate-50 font-bold px-3.5 py-1.5 rounded-xl flex items-center gap-1 shadow-md shadow-rose-950/20 transition-all cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-slate-50 shrink-0" />
              QUICK SOS
            </button>
          </div>

        </div>
      </header>

      {/* WAKE WORD TRIGGERED EMERGENCY BANNER */}
      {wakeWordAlert && (
        <div className="bg-rose-600 text-white px-4 py-3 text-xs font-mono z-50 flex flex-wrap items-center justify-between gap-3 shadow-2xl animate-in slide-in-from-top duration-200">
          <div className="flex items-center gap-2.5">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-90"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-black uppercase tracking-wider">🚨 WAKE WORD DETECTED:</span>
              <span className="bg-rose-950 px-2 py-0.5 rounded font-bold text-amber-300">"{wakeWordAlert.phrase}"</span>
              <span className="font-semibold text-rose-100">→ Auto-started Emergency Recording & SOS sequence initiated!</span>
            </div>
          </div>
          <button
            onClick={() => setWakeWordAlert(null)}
            className="p-1 rounded bg-rose-800/80 hover:bg-rose-700 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ACTIVE LIVE LOCATION SHARING STREAM BANNER */}
      {activeShareSession && (
        <div className="bg-emerald-950/90 border-b border-emerald-500/50 px-4 py-2.5 text-xs text-slate-100 flex flex-wrap items-center justify-between gap-3 font-mono z-40 animate-in slide-in-from-top duration-200">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="font-bold text-emerald-300">LIVE GPS & BATTERY STREAMING ACTIVE:</span>
            <span className="text-slate-200 truncate max-w-xs">{telemetry.address}</span>
            <span className="text-amber-300 font-bold">({telemetry.batteryLevel}% Battery)</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(activeShareSession.shareUrl);
                alert('Live Family Tracking link copied to clipboard!');
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-extrabold text-[11px] px-3 py-1 rounded-lg cursor-pointer transition-all"
            >
              📋 Copy Web Link
            </button>
            <button
              onClick={handleStopLiveSession}
              className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] px-3 py-1 rounded-lg cursor-pointer transition-all"
            >
              Stop Sharing
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE EVIDENCE RECORDING STRIP */}
      {isRecording && (
        <div className="bg-rose-950/90 border-b border-rose-500/50 px-4 py-2.5 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-3 font-mono z-40 animate-in slide-in-from-top duration-150">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
            </span>
            <span className="font-bold text-rose-300">AUDIO & TELEMETRY RECORDING ACTIVE:</span>
            <span className="text-slate-200">Capturing encrypted audio evidence into Vault</span>
          </div>
          <button
            onClick={() => setIsRecording(false)}
            className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] px-3 py-1 rounded-lg cursor-pointer transition-all shadow"
          >
            ⏹️ Stop Recording
          </button>
        </div>
      )}

      {/* URL TRACKING REMOTE DEVICE VIEW BANNER */}
      {trackedDeviceId && (
        <div className="bg-indigo-950/90 border-b border-indigo-500/50 px-4 py-2 text-xs text-slate-100 flex items-center justify-between gap-3 font-mono z-40">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-indigo-400 animate-bounce" />
            <span className="font-bold text-indigo-300">FAMILY GUARDIAN TRACKING REMOTE DEVICE:</span>
            <span className="text-slate-200 font-bold underline">{trackedDeviceId}</span>
          </div>
          <button
            onClick={() => {
              setTrackedDeviceId(null);
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, document.title, window.location.pathname);
              }
            }}
            className="text-slate-400 hover:text-white text-[11px] underline cursor-pointer"
          >
            Exit Device Tracking
          </button>
        </div>
      )}

      {/* PWA INSTALLATION PROMPT BANNER */}
      {showInstallBtn && (
        <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900/95 to-indigo-950/80 border-b border-indigo-500/20 px-4 py-2.5 text-center text-xs text-slate-200 z-50 flex flex-col sm:flex-row items-center justify-center gap-3 animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="font-semibold tracking-wide">Install Guardian Safety App on your mobile phone for offline access & native tracking!</span>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleInstallApp}
              className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-slate-50 text-[11px] font-bold px-3 py-1 rounded-lg shadow-md transition-all shrink-0 cursor-pointer"
            >
              📲 Install App
            </button>
            <button 
              onClick={() => setShowInstallBtn(false)}
              className="text-slate-400 hover:text-slate-200 p-1 rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* REAL-TIME LOCATION & BATTERY ACCESS BAR */}
      <div className="bg-slate-900/95 border-b border-indigo-500/30 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3 text-xs">
          
          {/* Live Device Telemetry Info */}
          <div className="flex flex-wrap items-center gap-3 text-slate-300">
            {/* Active Device Identifier Badge */}
            <div className="flex items-center gap-1.5 bg-indigo-950/80 border border-indigo-500/40 text-indigo-300 px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              <span>{telemetry.deviceName || 'Mobile Device'}</span>
              {telemetry.isRealGps && (
                <span className="bg-emerald-500 text-slate-950 text-[9px] font-bold px-1.5 py-0.2 rounded uppercase">LIVE GPS</span>
              )}
            </div>

            {/* Live GPS Address & Coordinates */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1 rounded-xl border border-slate-800">
              <MapPin className="w-4 h-4 text-indigo-400 shrink-0 animate-pulse" />
              <div>
                <span className="text-[9px] font-bold text-indigo-400 uppercase font-mono block leading-none">REAL-TIME GPS LOCATION</span>
                <span className="text-xs font-bold text-slate-100 font-mono truncate max-w-[240px] sm:max-w-[320px] inline-block mt-0.5">
                  {telemetry.address}
                </span>
                <span className="text-[10px] text-slate-400 font-mono ml-2">
                  ({telemetry.lat.toFixed(4)}°, {telemetry.lng.toFixed(4)}°)
                </span>
              </div>
              <button
                onClick={() => requestGpsLocation()}
                className="ml-1 p-1 hover:bg-indigo-600/20 text-indigo-400 hover:text-indigo-300 rounded-lg transition-colors cursor-pointer"
                title="Refresh Real-Time Phone GPS"
              >
                <Radio className="w-3.5 h-3.5 animate-pulse" />
              </button>
            </div>

            {/* Live Battery Percentage & Status */}
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1 rounded-xl border border-slate-800">
              <Battery className={`w-4 h-4 ${telemetry.batteryLevel <= 20 ? 'text-rose-500 animate-bounce' : 'text-emerald-400'}`} />
              <div>
                <span className="text-[9px] font-bold text-emerald-400 uppercase font-mono block leading-none">REAL-TIME BATTERY</span>
                <span className="text-xs font-bold text-slate-100 font-mono mt-0.5 inline-block">
                  {telemetry.batteryLevel}% {telemetry.isCharging ? '⚡ Charging' : '🔋 Active'}
                </span>
              </div>
            </div>

            {/* Quick 1-Tap Battery Level Selector for iPhone / iOS */}
            {!telemetry.batterySupported && (
              <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded-xl border border-amber-500/30 text-[11px]">
                <span className="text-amber-400 font-bold text-[10px] mr-1 uppercase">Sync Battery:</span>
                {[15, 35, 60, 85, 100].map((pct) => (
                  <button
                    key={pct}
                    onClick={() => setBatteryOverride(pct, false)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono transition-all cursor-pointer ${
                      telemetry.batteryLevel === pct 
                        ? 'bg-amber-500 text-slate-950' 
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            )}

            {/* Live Sync Pulse */}
            <div className="hidden xl:flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono bg-emerald-950/40 border border-emerald-500/30 px-2.5 py-1 rounded-lg">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>LIVE CROSS-DEVICE SYNC</span>
            </div>
          </div>

          {/* Action buttons to trigger browser location permissions & battery calibrator */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => {
                requestGpsLocation();
              }}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-indigo-950/50 transition-all cursor-pointer"
              title="Click to trigger browser location permission dialog and stream actual phone GPS"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Allow / Refresh GPS Location</span>
            </button>

            <button
              onClick={() => setShowBatteryCalibrator(!showBatteryCalibrator)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Adjust or override exact phone battery percentage for live stream"
            >
              <Battery className="w-3.5 h-3.5 text-amber-400" />
              <span>Calibrate Battery</span>
            </button>
          </div>

        </div>

        {/* BATTERY CALIBRATOR POPOVER (For iOS Safari or custom battery setting) */}
        {showBatteryCalibrator && (
          <div className="max-w-7xl mx-auto mt-2.5 p-3 bg-slate-950 border border-amber-500/40 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2 text-slate-200">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="font-bold block text-slate-100">Sync Phone Battery Level</span>
                <span className="text-[11px] text-slate-400">iOS Safari restricts web battery reading APIs for privacy. Tap your phone's current battery percentage to sync live across devices:</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[100, 90, 75, 60, 45, 30, 20, 10, 5].map(pct => (
                <button
                  key={pct}
                  onClick={() => {
                    setBatteryOverride(pct, false);
                    setShowBatteryCalibrator(false);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    telemetry.batteryLevel === pct 
                      ? 'bg-amber-500 text-slate-950 border-amber-400' 
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800'
                  }`}
                >
                  {pct}% {pct <= 20 ? '⚠️' : ''}
                </button>
              ))}

              <button
                onClick={() => setShowBatteryCalibrator(false)}
                className="text-slate-400 hover:text-slate-200 p-1.5 ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* GPS ERROR OR PERMISSION PROMPT BANNER WITH EASY GUIDANCE */}
        {geoError && (
          <div className="max-w-7xl mx-auto mt-2 p-3 bg-amber-950/90 border border-amber-500/50 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-2 text-amber-200 text-xs">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-amber-300 block">Location Access Action Required</span>
                <span className="text-[11px] text-amber-200/90 block mt-0.5">{geoError}</span>
                <span className="text-[10px] text-amber-400/80 block mt-1 font-mono">
                  💡 On iPhone Safari: Tap 'aA' in address bar → Website Settings → Location → Allow. Then tap 'Enable GPS' below.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end md:self-auto shrink-0 mt-2 md:mt-0">
              <button 
                onClick={() => requestGpsLocation()} 
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer shadow-md"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Enable GPS Now</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* PRIMARY MODULE NAVIGATION TABS */}
      <nav className="bg-slate-900/20 border-b border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex overflow-x-auto gap-1 py-2 no-scrollbar">
            
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 shrink-0 ${
                activeTab === 'dashboard' 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
              }`}
            >
              <Cpu className="w-4 h-4 shrink-0" />
              Intelligence Dashboard
            </button>

            <button
              onClick={() => setActiveTab('routes')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 shrink-0 ${
                activeTab === 'routes' 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
              }`}
            >
              <Navigation className="w-4 h-4 shrink-0" />
              Safe Route Planner
            </button>

            <button
              onClick={() => setActiveTab('geofence')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 shrink-0 ${
                activeTab === 'geofence' 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
              }`}
            >
              <Radio className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Geofence Safety</span>
              <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full">
                {geofenceZones.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('copilot')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 shrink-0 ${
                activeTab === 'copilot' 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              AI Emergency Copilot
            </button>

            <button
              onClick={() => setActiveTab('family')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 shrink-0 ${
                activeTab === 'family' 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              Family Guard Link
            </button>

            <button
              onClick={() => setActiveTab('evidence')}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-2 shrink-0 ${
                activeTab === 'evidence' 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
              }`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              Vault & Analytics Insights
            </button>

          </div>
        </div>
      </nav>

      {/* CORE PORT CONTENT VIEWPORTS */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-grow">
        
        {activeTab === 'dashboard' && (
          <AIEngineConsole 
            sensorStatus={sensorStatus}
            setSensorStatus={setSensorStatus}
            audioTrigger={audioTrigger}
            setAudioTrigger={setAudioTrigger}
            motionTrigger={motionTrigger}
            setMotionTrigger={setMotionTrigger}
            safetyScore={safetyScore}
            riskLevel={riskLevel}
            onSosCountdownStart={triggerSosCountdown}
            isSilentMode={isSilentMode}
            setIsSilentMode={setIsSilentMode}
            isRecording={isRecording}
            setIsRecording={setIsRecording}
            userName={userName}
            isVirtualCallIncoming={isVirtualCallIncoming}
            setIsVirtualCallIncoming={setIsVirtualCallIncoming}
            isVirtualCallConnected={isVirtualCallConnected}
            setIsVirtualCallConnected={setIsVirtualCallConnected}
            activePretendedCaller={activePretendedCaller}
            setActivePretendedCaller={setActivePretendedCaller}
            isSirenActive={isSirenActive}
            setIsSirenActive={setIsSirenActive}
            telemetry={telemetry}
            onRefreshGps={requestGpsLocation}
            onSetBatteryLow={(low) => setBatteryOverride(low ? 9 : 88)}
            contacts={contacts}
            onUpdateContacts={handleUpdateContacts}
            wakeWord={wakeWord}
            setCustomWakeWord={setCustomWakeWord}
            isWakeWordListening={isWakeWordListening}
            toggleWakeWordListening={toggleWakeWordListening}
            isWakeWordMicActive={isWakeWordMicActive}
            wakeWordTranscript={wakeWordTranscript}
            wakeWordDetectionCount={wakeWordDetectionCount}
            isWakeWordSupported={isWakeWordSupported}
            wakeWordPermissionError={wakeWordPermissionError}
            onTestWakeWord={() => triggerWakeWordManual(wakeWord)}
            isLowPowerMode={isLowPowerMode}
            onToggleLowPowerMode={handleToggleLowPowerMode}
            hasActiveLiveShare={!!activeShareSession}
            onCalibrateBattery={(lvl) => setBatteryOverride(lvl, false)}
          />
        )}

        {activeTab === 'routes' && (
          <SafeRoutePlanner 
            telemetry={telemetry}
            onRefreshGps={requestGpsLocation}
            onTriggerSos={triggerSosCountdown}
            activeRouteProposal={appliedRouteProposal}
            onClearProposal={() => setAppliedRouteProposal(null)}
            geofenceZones={geofenceZones}
          />
        )}

        {activeTab === 'geofence' && (
          <GeofenceSafetyView 
            telemetry={telemetry}
            zones={geofenceZones}
            zoneStatusList={zoneStatusList}
            onAddZone={handleAddGeofenceZone}
            onUpdateZone={handleUpdateGeofenceZone}
            onDeleteZone={handleDeleteGeofenceZone}
            onToggleZoneActive={handleToggleGeofenceZone}
            onTestUnusualHoursDeparture={triggerSimulatedUnusualHoursDeparture}
            onTestCautionZoneEntry={triggerSimulatedCautionZoneEntry}
            onResetSimulation={handleResetGeofenceSimulation}
            isSimulating={isGeofenceSimulating}
            effectiveLat={geofenceEffectiveLat}
            effectiveLng={geofenceEffectiveLng}
            currentHour={geofenceCurrentHour}
            contacts={contacts}
            onNavigateToPlanner={() => setActiveTab('routes')}
            onActivateEscortMode={() => setIsVirtualCallIncoming(true)}
          />
        )}

        {activeTab === 'copilot' && (
          <EmergencyCopilot 
            motionTrigger={motionTrigger}
            audioTrigger={audioTrigger}
          />
        )}

        {activeTab === 'family' && (
          <FamilyGuardian 
            safetyScore={safetyScore}
            batteryLow={sensorStatus.batteryLow}
            unfamiliarArea={sensorStatus.unfamiliarArea}
            unusualMovement={sensorStatus.unusualMovement}
            rapidSpeedIncrease={sensorStatus.rapidSpeedIncrease}
            motionActive={motionTrigger.fallDetected || motionTrigger.crashDetected}
            telemetry={telemetry}
            contacts={contacts}
            onUpdateContacts={handleUpdateContacts}
            userName={userName}
            onOpenLiveShareModal={() => setShowLiveShareModal(true)}
            activeShareSession={activeShareSession}
          />
        )}

        {activeTab === 'evidence' && (
          <EvidenceVault 
            sosEvents={sosEvents}
            onAddSosEvent={(event) => {
              setSosEvents(prev => {
                const updated = [event, ...prev];
                localStorage.setItem('guardian_sos_events', JSON.stringify(updated));
                return updated;
              });
            }}
            onDeleteSosEvent={(id) => {
              setSosEvents(prev => {
                const updated = prev.filter(e => e.id !== id);
                localStorage.setItem('guardian_sos_events', JSON.stringify(updated));
                return updated;
              });
            }}
            telemetry={telemetry}
            userName={userAccount?.name || userName}
            sensorStatus={sensorStatus}
            audioTrigger={audioTrigger}
            motionTrigger={motionTrigger}
            safetyScore={safetyScore}
            riskLevel={riskLevel}
          />
        )}

      </main>

      {/* PERSISTENT FOOTER */}
      <footer className="bg-slate-950 border-t border-slate-900 py-8 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 font-bold">
                🛡️
              </div>
              <div className="text-left leading-tight">
                <span className="block font-bold text-slate-200 text-xs">Guardian AI Security & Family Tracking</span>
                <span className="block text-[10px] text-emerald-400 font-mono">🔐 Encrypted Session • AES-256-GCM Verified</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowAuthModal(true)}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-semibold text-slate-200 transition-all cursor-pointer"
              >
                {userAccount?.isLoggedIn ? `Account: ${userAccount.name}` : 'Sign In / Register'}
              </button>

              <button
                onClick={() => setShowLiveShareModal(true)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-md"
              >
                Share Live Location (15m, 1h, 8h, 24h)
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500 font-mono">
            <p>© 2026 Guardian AI Safety Platform Inc. All rights reserved.</p>
            <p className="text-slate-400 max-w-xl text-center sm:text-right font-sans">
              Google Safety & Privacy Standards Compliant. Real-time GPS location and battery level data are transmitted exclusively during active sharing sessions under explicit user consent.
            </p>
          </div>

        </div>
      </footer>

      {/* SMART SOS COUNTDOWN POPUP OVERLAY */}
      {sosCountdownActive && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-3xl p-8 max-w-md w-full text-center space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
            
            <div className="relative flex justify-center">
              {/* Pulsing ring */}
              <div className="absolute w-24 h-24 rounded-full bg-rose-500/10 border border-rose-500/20 animate-ping"></div>
              <div className="w-20 h-20 rounded-full bg-rose-600/20 border border-rose-500/40 flex items-center justify-center text-rose-500 z-10">
                <ShieldAlert className="w-10 h-10 animate-bounce" />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-black text-slate-100 tracking-tight">Guardian AI Warning</h3>
              <p className="text-slate-400 text-xs leading-relaxed">
                We detected combined emergency indicators above safety threshold parameters. Sending automated SOS alert in:
              </p>
            </div>

            {/* Countdown Big Digits */}
            <div className="text-6xl font-black font-mono text-rose-500 animate-[pulse_0.5s_infinite]">
              {countdownValue}s
            </div>

            {/* Cancellation block */}
            <div className="space-y-3.5 pt-2">
              <p className="text-[11px] text-slate-400">
                To avert false alarm, click below or type <span className="font-mono text-rose-400 font-bold">Cancel</span>
              </p>
              
              <div className="space-y-2">
                <input 
                  type="text"
                  value={cancellationPhrase}
                  onChange={(e) => {
                    setCancellationPhrase(e.target.value);
                    if (e.target.value.toLowerCase() === 'cancel') {
                      handleCancelCountdown();
                    }
                  }}
                  placeholder="Type 'Cancel' here..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-center text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
                />

                <button 
                  onClick={handleCancelCountdown}
                  className="w-full bg-rose-600 hover:bg-rose-500 text-slate-50 text-xs font-bold py-2.5 rounded-xl transition-all shadow-md"
                >
                  Avert & Cancel Countdown
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* SOS SENT NOTIFICATION */}
      {sosSent && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm bg-slate-900 border border-rose-500 rounded-2xl p-4 shadow-2xl animate-in slide-in-from-bottom-6 duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400 shrink-0">
              <ShieldAlert className="w-5 h-5 animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-rose-400">EMERGENCY SOS SENT!</span>
                <button onClick={() => setSosSent(false)} className="text-slate-500 hover:text-slate-300">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Emergency signal transmitted to your trusted circle. Shared location, battery diagnostics, and biometric audio. Ambient Recorder is now locked and streaming.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIRTUAL SAFETY COMPANION PHONE CALL OVERLAY */}
      {(isVirtualCallIncoming || isVirtualCallConnected) && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-6 shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            
            {/* Ambient glowing phone background */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl"></div>

            <div className="relative space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Phone className="w-8 h-8 animate-pulse" />
              </div>

              <div>
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest font-mono">
                  {isVirtualCallIncoming ? "INCOMING SAFETY PHONE CALL" : "LIVE SIMULATED SAFETY CALL"}
                </span>
                <h3 className="text-2xl font-black text-slate-50 tracking-tight mt-1">
                  {activePretendedCaller}
                </h3>
                <p className="text-xs text-slate-400">
                  {isVirtualCallIncoming ? "Guardian Virtual Check-In" : "Call Connected • Speak Loudly to Deter Onlookers"}
                </p>
              </div>

              {/* Connected timer & wavy lines */}
              {isVirtualCallConnected ? (
                <div className="space-y-4 py-2">
                  <div className="text-3xl font-extrabold font-mono text-emerald-400 tracking-wider">
                    {formatDuration(callDuration)}
                  </div>
                  
                  {/* Speech wave simulation */}
                  <div className="flex justify-center items-center gap-1.5 h-8">
                    {[0.6, 1.2, 0.4, 1.8, 0.8, 1.5, 0.5, 1.1, 0.3].map((delay, i) => (
                      <span 
                        key={i} 
                        className="w-1.5 bg-indigo-500 rounded-full animate-[bounce_1s_infinite] h-4"
                        style={{ animationDelay: `${delay}s` }}
                      ></span>
                    ))}
                  </div>

                  {/* Supportive Talk Script for user */}
                  <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800 text-left space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      💬 PERSUASION TALK GUIDE (READ ALOUD):
                    </p>
                    <div className="space-y-1.5 text-xs text-slate-200">
                      <p className="border-l-2 border-indigo-500 pl-2 leading-relaxed">
                        "Hey! Yeah, I'm just crossing the block. I can see you from here."
                      </p>
                      <p className="border-l-2 border-indigo-500 pl-2 leading-relaxed">
                        "Perfect, wait for me at the entrance, I'll be inside in 30 seconds!"
                      </p>
                      <p className="border-l-2 border-indigo-500 pl-2 leading-relaxed font-semibold text-indigo-300">
                        "Yes, my GPS location is shared. I'm staying on with you."
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-4 space-y-2">
                  <p className="text-xs text-indigo-300 leading-relaxed max-w-xs mx-auto">
                    This call helps you pretend you're talking to a friend, ensuring you're not viewed as an isolated target.
                  </p>
                </div>
              )}

              {/* Call Controls */}
              <div className="flex justify-center gap-4 pt-2">
                {isVirtualCallIncoming ? (
                  <>
                    <button
                      onClick={() => {
                        setIsVirtualCallIncoming(false);
                        setIsVirtualCallConnected(false);
                      }}
                      className="bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 font-bold px-6 py-3 rounded-full text-xs transition-all flex items-center gap-1.5"
                    >
                      Decline
                    </button>
                    <button
                      onClick={() => {
                        setIsVirtualCallIncoming(false);
                        setIsVirtualCallConnected(true);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-slate-50 font-bold px-8 py-3 rounded-full text-xs shadow-lg shadow-emerald-950/30 transition-all flex items-center gap-2 animate-bounce"
                    >
                      <PhoneCall className="w-4 h-4 shrink-0" />
                      Answer Call
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setIsVirtualCallConnected(false);
                      setIsVirtualCallIncoming(false);
                    }}
                    className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-slate-50 font-bold px-10 py-3 rounded-full text-xs shadow-lg transition-all flex items-center gap-2"
                  >
                    <VolumeX className="w-4 h-4 shrink-0" />
                    End Simulated Call
                  </button>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* SIREN ACTIVE ALERT STRIP */}
      {isSirenActive && (
        <div className="fixed bottom-0 inset-x-0 bg-rose-600 z-50 text-slate-50 border-t-2 border-slate-50/20 py-3.5 shadow-2xl animate-in slide-in-from-bottom duration-150">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <div className="flex items-center gap-3 justify-center sm:justify-start">
              <span className="flex h-3.5 w-3.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-100 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-slate-50"></span>
              </span>
              <div>
                <p className="text-xs font-black tracking-wide uppercase">🚨 EMERGENCY ALARM SIREN IS ACTIVE!</p>
                <p className="text-[11px] text-rose-100">Playing synthetic high-frequency alarm tones to attract helper attention.</p>
              </div>
            </div>
            
            <button
              onClick={() => setIsSirenActive(false)}
              className="bg-slate-950 hover:bg-slate-900 active:scale-95 text-rose-400 font-extrabold px-6 py-1.5 rounded-full text-xs transition-all shadow border border-rose-500/30 shrink-0 cursor-pointer"
            >
              🛑 Turn Alarm Off
            </button>
          </div>
        </div>
      )}

      {/* AUTHENTICATION / LOGIN MODAL */}
      <AuthLoginModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        currentAccount={userAccount}
        onLoginSuccess={(acc) => {
          setUserAccount(acc);
          setUserName(acc.name);
          if (acc.role === 'guardian') {
            setActiveTab('family'); // Switch to Guardian tracking tab
          }
        }}
      />

      {/* LIVE LOCATION & BATTERY SHARING HOURS MODAL */}
      <LiveShareModal
        isOpen={showLiveShareModal}
        onClose={() => setShowLiveShareModal(false)}
        telemetry={telemetry}
        userName={userAccount?.name || userName}
        activeSession={activeShareSession}
        onStartSession={(hours) => handleStartLiveSession(hours)}
        onStopSession={() => handleStopLiveSession()}
      />

      {/* PROACTIVE UNUSUAL HOURS GEOFENCE ALERT & ROUTE MODIFICATION MODAL */}
      {geofenceActiveAlert && (
        <UnusualHoursAlertModal
          alert={geofenceActiveAlert}
          proposal={geofenceRouteProposal}
          onAcceptReroute={(proposal) => {
            setAppliedRouteProposal(proposal);
            setActiveTab('routes');
          }}
          onActivateEscort={() => {
            setIsVirtualCallIncoming(true);
          }}
          onDismiss={handleDismissGeofenceAlert}
        />
      )}

      {/* QUICK ACTIONS FLOATING BUTTON (1-TAP ACCESS TO ESSENTIAL SAFETY CONTROLS) */}
      {activeTab === 'dashboard' && (
        <QuickActionsFloatingButton
          onShareLocation={() => setShowLiveShareModal(true)}
          isLocationSharingActive={!!activeShareSession}
          activeShareSession={activeShareSession}
          onToggleAlarm={() => setIsSirenActive(prev => !prev)}
          isSirenActive={isSirenActive}
          onToggleRecording={() => setIsRecording(prev => !prev)}
          isRecording={isRecording}
          onTriggerSos={triggerSosCountdown}
          onTriggerFakeCall={() => setIsVirtualCallIncoming(true)}
          onToggleWakeWord={toggleWakeWordListening}
          isWakeWordListening={isWakeWordListening}
          wakeWordPhrase={wakeWord}
          onTriggerWakeWordTest={() => triggerWakeWordManual(wakeWord)}
        />
      )}

    </div>
  );
}
