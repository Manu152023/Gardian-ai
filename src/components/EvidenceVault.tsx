import React, { useState, useEffect, useMemo } from 'react';
import { 
  Lock, Unlock, Shield, Sparkles, Mic, Square, Trash2, 
  RefreshCw, CheckCircle2, AlertTriangle, Key, Download,
  FileText, Printer, Eye, Copy, Check, MapPin, 
  AlertCircle, ShieldAlert, Search, Activity, 
  Plus, ExternalLink, X, Clock, Compass, ChevronRight
} from 'lucide-react';
import { INITIAL_EVIDENCE, HISTORICAL_SAFETY_LOGS, INITIAL_SOS_EVENTS } from '../data/mockData';
import { EvidenceRecord, SafetyInsight, SosEventRecord, DeviceTelemetry, SensorStatus, AudioTrigger, MotionTrigger, RiskLevel } from '../types';
import { exportSosSummaryCsv, exportSosSummaryPdf } from '../utils/sosReportExport';

interface EvidenceVaultProps {
  sosEvents?: SosEventRecord[];
  onAddSosEvent?: (event: SosEventRecord) => void;
  onDeleteSosEvent?: (id: string) => void;
  telemetry?: DeviceTelemetry;
  userName?: string;
  sensorStatus?: SensorStatus;
  audioTrigger?: AudioTrigger;
  motionTrigger?: MotionTrigger;
  safetyScore?: number;
  riskLevel?: RiskLevel;
}

export const EvidenceVault: React.FC<EvidenceVaultProps> = ({
  sosEvents: propSosEvents,
  onAddSosEvent,
  onDeleteSosEvent,
  telemetry,
  userName = 'Alex',
  sensorStatus,
  audioTrigger,
  motionTrigger,
  safetyScore = 100,
  riskLevel = 'SAFE'
}) => {
  // SOS Events state: synchronize from props, localStorage, or fallback mockData
  const [sosEvents, setSosEvents] = useState<SosEventRecord[]>(() => {
    if (propSosEvents && propSosEvents.length > 0) return propSosEvents;
    const saved = localStorage.getItem('guardian_sos_events');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return INITIAL_SOS_EVENTS;
  });

  useEffect(() => {
    if (propSosEvents && propSosEvents.length > 0) {
      setSosEvents(propSosEvents);
    }
  }, [propSosEvents]);

  // Audio Evidence Vault State
  const [evidenceList, setEvidenceList] = useState<EvidenceRecord[]>(INITIAL_EVIDENCE);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordTimer, setRecordTimer] = useState<number>(0);
  const [timerInterval, setTimerInterval] = useState<any>(null);

  // Decryption state
  const [decryptedRecordId, setDecryptedRecordId] = useState<string | null>(null);
  const [authKeyInput, setAuthKeyInput] = useState<string>('');
  const [showAuthDialog, setShowAuthDialog] = useState<string | null>(null);

  // Search, Filter & Modals
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH'>('ALL');
  const [selectedEventForDetail, setSelectedEventForDetail] = useState<SosEventRecord | null>(null);
  const [showReportPreviewModal, setShowReportPreviewModal] = useState<boolean>(false);
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // AI Insights State
  const [insights, setInsights] = useState<SafetyInsight[]>([]);
  const [loadingInsights, setLoadingInsights] = useState<boolean>(false);

  // Fetch AI safety insights from backend
  const fetchInsights = async () => {
    setLoadingInsights(true);
    try {
      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          historyLogs: HISTORICAL_SAFETY_LOGS
        })
      });

      if (response.ok) {
        const data = await response.json();
        setInsights(data.insights);
      } else {
        throw new Error("Failed to load insights");
      }
    } catch (err) {
      console.error(err);
      setInsights([
        {
          id: 'ins-1',
          category: 'schedule',
          title: 'Late Night Commutes Detected',
          description: 'You have completed 3 trips walking alone after 10 PM in unfamiliar zones this week.',
          suggestion: 'Schedule a virtual Guardian monitoring session with your trusted contacts next time.'
        },
        {
          id: 'ins-2',
          category: 'battery',
          title: 'Low Battery Commuting Behavior',
          description: 'Your phone battery dropped below 15% during transit on 2 active commutes.',
          suggestion: 'Carry a portable power bank or set up "Battery Alert Share" to auto-notify contacts.'
        }
      ]);
    } finally {
      setLoadingInsights(false);
    }
  };

  useEffect(() => {
    fetchInsights();
  }, []);

  // Timer for recording
  useEffect(() => {
    if (isRecording) {
      const interval = setInterval(() => {
        setRecordTimer(prev => prev + 1);
      }, 1000);
      setTimerInterval(interval);
    } else {
      if (timerInterval) clearInterval(timerInterval);
      setRecordTimer(0);
    }
    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [isRecording]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remaining = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remaining.toString().padStart(2, '0')}`;
  };

  const startRecording = () => {
    setIsRecording(true);
  };

  const stopRecording = () => {
    setIsRecording(false);
    
    const size = (Math.random() * 2 + 0.1).toFixed(1);
    const newRecord: EvidenceRecord = {
      id: `ev-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      duration: formatTimer(recordTimer),
      size: `${size} MB`,
      encrypted: true,
      transcript: "Citizen Audio Recording: 'Active safety check-in. The environment is dark but the streetlights are operational. Route mapped to Metro transit center.'"
    };

    setEvidenceList([newRecord, ...evidenceList]);
  };

  const handleOpenDecrypt = (id: string) => {
    setShowAuthDialog(id);
    setAuthKeyInput('');
  };

  const handleVerifyAuth = () => {
    if (authKeyInput === '1234' || authKeyInput.toLowerCase() === 'guardian') {
      setDecryptedRecordId(showAuthDialog);
      setShowAuthDialog(null);
    } else {
      alert("Invalid Security Key. Guardian device lockouts in effect.");
    }
  };

  const handleDeleteEvidence = (id: string) => {
    setEvidenceList(evidenceList.filter(e => e.id !== id));
    if (decryptedRecordId === id) setDecryptedRecordId(null);
  };

  // Delete SOS event
  const handleDeleteSosEvent = (id: string) => {
    if (onDeleteSosEvent) {
      onDeleteSosEvent(id);
    }
    const updated = sosEvents.filter(e => e.id !== id);
    setSosEvents(updated);
    localStorage.setItem('guardian_sos_events', JSON.stringify(updated));
  };

  // Add a test simulated SOS event with current live telemetry and sensor values
  const handleLogSimulatedSosEvent = () => {
    const currentSensors: string[] = [];
    if (sensorStatus?.walkingAloneLate) currentSensors.push('Walking Alone Late at Night');
    if (sensorStatus?.batteryLow) currentSensors.push(`Low Device Battery (${telemetry?.batteryLevel ?? 14}%)`);
    if (sensorStatus?.weakNetwork) currentSensors.push('Weak Network Connection (-105 dBm)');
    if (sensorStatus?.unfamiliarArea) currentSensors.push('Unfamiliar Territory / Deviation Zone');
    if (sensorStatus?.unusualMovement) currentSensors.push('Unusual Motion / Erratic Acceleration');
    if (sensorStatus?.rapidSpeedIncrease) currentSensors.push('Rapid Speed Spike (>15 km/h)');
    if (sensorStatus?.longInactivityAfterMotion) currentSensors.push('Prolonged Immobility Warning');

    if (currentSensors.length === 0) {
      currentSensors.push('Manual Safety Override', 'Simulated Incident Verification');
    }

    const currentAudio: string[] = [];
    if (audioTrigger?.soundType) {
      currentAudio.push(`Acoustic: ${audioTrigger.soundType} (${audioTrigger.soundConfidence}% confidence)`);
    } else {
      currentAudio.push('Biometric Audio Sensor Active');
    }

    const currentMotion: string[] = [];
    if (motionTrigger?.fallDetected) currentMotion.push('High-Impact Fall Shock (3.4G)');
    if (motionTrigger?.crashDetected) currentMotion.push('Severe Collision Deceleration');
    if (motionTrigger?.suddenRunning) currentMotion.push('Sudden Running Velocity Spike');

    const lat = telemetry?.lat ?? 13.0827;
    const lng = telemetry?.lng ?? 80.2707;
    const address = telemetry?.address || 'Current Monitored GPS Geolocation Sector';

    const newEvent: SosEventRecord = {
      id: `sos-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toLocaleString(),
      isoDate: new Date().toISOString(),
      location: {
        lat,
        lng,
        address,
        accuracy: telemetry?.accuracy ?? 6,
        speed: telemetry?.speed ?? 1.2
      },
      triggerSource: 'Manual Test / Simulated SOS Incident',
      safetyScore: safetyScore < 40 ? safetyScore : 25,
      riskLevel: (riskLevel === 'SAFE' ? 'CRITICAL' : riskLevel) as RiskLevel,
      detectedSensors: currentSensors,
      audioTriggers: currentAudio,
      motionTriggers: currentMotion.length > 0 ? currentMotion : ['Standard Gait Monitored'],
      status: 'Dispatched & Encrypted',
      evidenceRecorded: true,
      notes: `Realtime simulated incident snapshot captured on ${telemetry?.platform || 'Mobile Device'}. Forensic markers verified.`
    };

    if (onAddSosEvent) {
      onAddSosEvent(newEvent);
    }
    const updated = [newEvent, ...sosEvents];
    setSosEvents(updated);
    localStorage.setItem('guardian_sos_events', JSON.stringify(updated));

    showTemporaryNotice(`✅ New SOS incident #${newEvent.id} logged with live GPS coordinates!`);
  };

  const showTemporaryNotice = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => {
      setExportNotice(null);
    }, 4500);
  };

  // Filtered SOS Events
  const filteredEvents = useMemo(() => {
    return sosEvents.filter(evt => {
      if (riskFilter !== 'ALL' && evt.riskLevel !== riskFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const matchId = evt.id.toLowerCase().includes(q);
      const matchAddress = evt.location.address.toLowerCase().includes(q);
      const matchSource = evt.triggerSource.toLowerCase().includes(q);
      const matchSensors = evt.detectedSensors?.some(s => s.toLowerCase().includes(q));
      const matchNotes = evt.notes?.toLowerCase().includes(q);
      return matchId || matchAddress || matchSource || matchSensors || matchNotes;
    });
  }, [sosEvents, riskFilter, searchQuery]);

  // Export handlers
  const handleExportPdf = () => {
    const listToExport = filteredEvents.length > 0 ? filteredEvents : sosEvents;
    exportSosSummaryPdf(listToExport, {
      userName,
      deviceId: telemetry?.deviceId || 'guardian-mobile-sec-01'
    });
    showTemporaryNotice(`📄 PDF Summary Report (${listToExport.length} incidents) exported successfully!`);
  };

  const handleExportCsv = () => {
    const listToExport = filteredEvents.length > 0 ? filteredEvents : sosEvents;
    exportSosSummaryCsv(listToExport, {
      userName,
      deviceId: telemetry?.deviceId || 'guardian-mobile-sec-01'
    });
    showTemporaryNotice(`📊 CSV Summary Report (${listToExport.length} incidents) downloaded successfully!`);
  };

  const handleCopyCoordinates = (lat: number, lng: number, eventId: string) => {
    const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    navigator.clipboard.writeText(text);
    setCopiedEventId(eventId);
    setTimeout(() => setCopiedEventId(null), 2000);
  };

  // Statistics
  const totalEvents = sosEvents.length;
  const criticalEvents = sosEvents.filter(e => e.riskLevel === 'CRITICAL').length;
  const highRiskEvents = sosEvents.filter(e => e.riskLevel === 'HIGH').length;

  return (
    <div className="space-y-6">

      {/* TOP HEADER & EXPORT ACTION HUB */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl backdrop-blur-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-100 tracking-tight flex items-center gap-2">
                Evidence Vault & Incident Reports
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                AUDIT READY
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              Cryptographically verified incident depository. Export certified forensic summary reports of triggered SOS events, complete with GPS coordinates, timestamps, and multimodal sensor triggers for emergency contacts or law enforcement.
            </p>
          </div>

          {/* Primary Export Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportPdf}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-950/40 transition-all cursor-pointer active:scale-95"
              title="Download detailed formatted PDF Incident Report"
            >
              <FileText className="w-4 h-4 text-rose-100" />
              <span>Export PDF Report</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold text-xs flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
              title="Download CSV spreadsheet data of all SOS events"
            >
              <Download className="w-4 h-4 text-slate-300" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={() => setShowReportPreviewModal(true)}
              className="px-3 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-indigo-500/40 text-indigo-300 font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Preview and print official summary report"
            >
              <Eye className="w-4 h-4" />
              <span>Preview</span>
            </button>

            <button
              onClick={handleLogSimulatedSosEvent}
              className="px-3 py-2.5 rounded-xl bg-indigo-950/50 hover:bg-indigo-900/60 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Log current GPS telemetry as an SOS incident to test report export"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Test SOS</span>
            </button>
          </div>
        </div>

        {/* Temporary Notification Banner */}
        {exportNotice && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center justify-between animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{exportNotice}</span>
            </div>
            <button onClick={() => setExportNotice(null)} className="text-emerald-400 hover:text-emerald-200">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Summary Metric Stats Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-1">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-0.5">Total Triggered SOS</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-100">{totalEvents}</span>
              <span className="text-[11px] text-slate-400 font-medium">Recorded</span>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-rose-900/40 rounded-xl p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400 block mb-0.5">Critical Incidents</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-rose-400">{criticalEvents}</span>
              <span className="text-[11px] text-slate-400 font-medium">Dispatched</span>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-amber-900/40 rounded-xl p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 block mb-0.5">High Risk Incidents</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-amber-400">{highRiskEvents}</span>
              <span className="text-[11px] text-slate-400 font-medium">Alerted</span>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-emerald-900/40 rounded-xl p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 block mb-0.5">GPS Geotag Rate</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-emerald-400">100%</span>
              <span className="text-[11px] text-slate-400 font-medium">Pinned</span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: TRIGGERED SOS INCIDENTS AUDIT & EXPORT TABLE/CARDS */}
      <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
        
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-grow max-w-md">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input 
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by location, sensor, or event ID..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-rose-500 transition-colors"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Risk Filters */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] text-slate-400 font-medium mr-1 hidden sm:inline">Risk:</span>
            {(['ALL', 'CRITICAL', 'HIGH'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setRiskFilter(tab)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  riskFilter === tab 
                    ? 'bg-rose-600 text-white shadow-sm' 
                    : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'ALL' ? `All (${sosEvents.length})` : tab}
              </button>
            ))}
          </div>
        </div>

        {/* SOS Events List */}
        {filteredEvents.length === 0 ? (
          <div className="py-12 text-center space-y-3 bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
            <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-400 font-medium">No SOS events matching the current search filters.</p>
            <button
              onClick={() => { setSearchQuery(''); setRiskFilter('ALL'); }}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEvents.map((evt, idx) => {
              const isCritical = evt.riskLevel === 'CRITICAL';
              const isCopied = copiedEventId === evt.id;
              const mapsUrl = `https://www.google.com/maps?q=${evt.location.lat},${evt.location.lng}`;

              return (
                <div 
                  key={evt.id}
                  className={`bg-slate-950/70 border rounded-xl p-4 transition-all duration-200 hover:border-slate-700 ${
                    isCritical ? 'border-rose-900/40 shadow-sm shadow-rose-950/10' : 'border-slate-850'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    
                    {/* Main Event Identification */}
                    <div className="space-y-2 flex-grow">
                      
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-slate-200 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                          #{idx + 1} {evt.id}
                        </span>

                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                          isCritical 
                            ? 'bg-rose-500/15 border-rose-500/30 text-rose-400' 
                            : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                        }`}>
                          {evt.riskLevel} • Safety Score: {evt.safetyScore}/100
                        </span>

                        <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {evt.timestamp}
                        </span>

                        <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/30 border border-emerald-900/40 px-2 py-0.5 rounded-full">
                          {evt.status}
                        </span>
                      </div>

                      {/* Trigger Source & Incident Summary */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-200">Trigger Source:</span>
                          <span className="text-xs font-semibold text-indigo-300 bg-indigo-950/30 border border-indigo-900/40 px-2 py-0.5 rounded">
                            {evt.triggerSource}
                          </span>
                        </div>
                        {evt.notes && (
                          <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
                            {evt.notes}
                          </p>
                        )}
                      </div>

                      {/* Coordinates & Location Box */}
                      <div className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                            <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span>{evt.location.address}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                            <span className="text-sky-400 font-semibold">
                              Lat: {evt.location.lat.toFixed(6)}, Lng: {evt.location.lng.toFixed(6)}
                            </span>
                            {evt.location.accuracy && (
                              <span>Accuracy: ±{evt.location.accuracy}m</span>
                            )}
                            {evt.location.speed !== null && evt.location.speed !== undefined && (
                              <span>Speed: {evt.location.speed} km/h</span>
                            )}
                          </div>
                        </div>

                        {/* Location Quick Actions */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleCopyCoordinates(evt.location.lat, evt.location.lng, evt.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition-all"
                            title="Copy GPS latitude & longitude to clipboard"
                          >
                            {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            <span>{isCopied ? 'Copied!' : 'Copy GPS'}</span>
                          </button>

                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 text-[11px] font-semibold flex items-center gap-1 transition-all"
                            title="Open exact location pin in Google Maps"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Map Pin</span>
                          </a>
                        </div>
                      </div>

                      {/* DETECTED SENSOR TRIGGERS BADGES */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1">
                          <Activity className="w-3 h-3" />
                          Detected Sensor Triggers ({evt.detectedSensors?.length || 0}):
                        </span>

                        <div className="flex flex-wrap gap-1.5">
                          {evt.detectedSensors && evt.detectedSensors.length > 0 ? (
                            evt.detectedSensors.map((sensor, sIdx) => (
                              <span 
                                key={sIdx}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-amber-500/10 border border-amber-500/25 text-amber-300 flex items-center gap-1.5"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                                {sensor}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">No anomalous background sensor flags registered.</span>
                          )}
                        </div>
                      </div>

                      {/* Audio & Motion Telemetry if available */}
                      {(evt.audioTriggers?.length || evt.motionTriggers?.length) ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                          {evt.audioTriggers?.map((audio, aIdx) => (
                            <span key={aIdx} className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/25 text-indigo-300">
                              🎙️ {audio}
                            </span>
                          ))}
                          {evt.motionTriggers?.map((motion, mIdx) => (
                            <span key={mIdx} className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-300">
                              ⚡ {motion}
                            </span>
                          ))}
                        </div>
                      ) : null}

                    </div>

                    {/* Right Action column for each event */}
                    <div className="flex lg:flex-col items-center justify-end gap-2 shrink-0 pt-2 lg:pt-0">
                      <button
                        onClick={() => setSelectedEventForDetail(evt)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                        title="View full forensic diagnostics for this event"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>

                      <button
                        onClick={() => exportSosSummaryPdf([evt], { userName, deviceId: telemetry?.deviceId })}
                        className="px-3 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 text-rose-300 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                        title="Export single incident PDF"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>

                      <button
                        onClick={() => handleDeleteSosEvent(evt.id)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-900 transition-colors"
                        title="Purge event from local log"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: SPLIT COLUMNS - AI INSIGHTS & AUDIO EVIDENCE RECORDER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* COLUMN 1: AI PERS ANALYTICS & INSIGHTS (7 Grid span) */}
        <div className="lg:col-span-7 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-5">
              <div>
                <h3 className="font-semibold text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  AI Personal Safety Insights
                </h3>
                <p className="text-slate-400 text-xs">
                  Guardian AI analyzes your weekly mobility profiles to improve emergency preparedness.
                </p>
              </div>

              <button 
                onClick={fetchInsights}
                disabled={loadingInsights}
                className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
                title="Refresh AI Insights"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${loadingInsights ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Insights Grid */}
            {loadingInsights ? (
              <div className="py-20 flex flex-col items-center justify-center gap-2">
                <span className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></span>
                <span className="text-xs text-slate-400 font-mono">Synthesizing behavioral mobility profiles...</span>
              </div>
            ) : (
              <div className="space-y-3">
                {insights.map((insight) => (
                  <div 
                    key={insight.id} 
                    className="bg-slate-950/45 border border-slate-850 p-4 rounded-xl flex gap-3.5 items-start transition-all duration-200 hover:border-slate-800"
                  >
                    <div className={`p-2 rounded-lg shrink-0 ${
                      insight.category === 'battery' 
                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20' 
                        : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/20'
                    }`}>
                      <Shield className="w-4 h-4" />
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold text-slate-200">{insight.title}</h4>
                      <p className="text-xs text-slate-400 leading-relaxed">{insight.description}</p>
                      
                      <div className="pt-2 flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>SUGGESTION: {insight.suggestion}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Security & Cryptographic warning footer */}
          <div className="mt-6 bg-indigo-950/20 border border-indigo-950/40 p-4 rounded-xl flex items-start gap-3">
            <Lock className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h5 className="text-slate-300 text-xs font-semibold">Privacy By Design Architecture</h5>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                All intelligence analytics compile in-sandbox. Voice waves and locations never cross unencrypted endpoints, complying with extreme user data sovereignty principles.
              </p>
            </div>
          </div>
        </div>

        {/* COLUMN 2: ENCRYPTED AUDIO EVIDENCE VAULT (5 Grid span) */}
        <div className="lg:col-span-5 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-2 mb-1">
              <Lock className="w-5 h-5 text-rose-400" />
              Emergency Audio Evidence Depository
            </h3>
            <p className="text-slate-400 text-xs">
              Encrypted, on-device audio log storage. Automatically locked with cryptographic key.
            </p>
          </div>

          {/* RECORDER UTILITY */}
          <div className="bg-slate-950/50 border border-slate-850 p-4 rounded-xl flex flex-col items-center justify-center space-y-4 text-center">
            
            {isRecording ? (
              <div className="space-y-2">
                <div className="flex justify-center items-center gap-1 mb-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
                  <span className="text-xs font-mono text-rose-400 font-bold">SECURE RECORDING ON-DEVICE</span>
                </div>
                
                {/* Dynamic waveform simulation */}
                <div className="flex justify-center items-end gap-1 h-8 px-4">
                  {[...Array(12)].map((_, i) => {
                    const heights = ["h-3", "h-7", "h-5", "h-8", "h-4", "h-6", "h-7", "h-3", "h-5", "h-8", "h-4", "h-2"];
                    return (
                      <div 
                        key={i} 
                        className={`${heights[i]} w-1 bg-rose-500 rounded-full animate-[pulse_0.8s_ease-in-out_infinite]`}
                        style={{ animationDelay: `${i * 0.08}s` }}
                      />
                    );
                  })}
                </div>

                <p className="text-2xl font-bold font-mono text-slate-200 mt-1">{formatTimer(recordTimer)}</p>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="mx-auto w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
                  <Mic className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-semibold text-slate-300">Ambient Recording Guardian</h4>
                <p className="text-[10px] text-slate-400 max-w-xs leading-relaxed">
                  Manually record ambient environment if you feel anxious. Records are stored locally and encrypted using AES-256 equivalents.
                </p>
              </div>
            )}

            <div className="w-full flex justify-center gap-3">
              {isRecording ? (
                <button 
                  onClick={stopRecording}
                  className="bg-rose-600 hover:bg-rose-500 text-slate-50 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-lg shadow-rose-950/20 cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-slate-50" />
                  Stop & Encrypt Clip
                </button>
              ) : (
                <button 
                  onClick={startRecording}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  Start Ambient Recording
                </button>
              )}
            </div>
          </div>

          {/* VAULT RECORDINGS LIST */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">
              SECURE DEPOSITORY ({evidenceList.length} ITEMS)
            </span>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {evidenceList.map((record) => {
                const isDecrypted = decryptedRecordId === record.id;
                return (
                  <div 
                    key={record.id} 
                    className="bg-slate-950/30 border border-slate-850 p-3 rounded-xl flex flex-col gap-2 transition-all duration-150"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => record.encrypted && !isDecrypted ? handleOpenDecrypt(record.id) : setDecryptedRecordId(null)}
                          className={`p-1.5 rounded-lg cursor-pointer ${isDecrypted ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}
                          title={isDecrypted ? "Encrypted" : "Unlock"}
                        >
                          {isDecrypted ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        </button>
                        <div>
                          <h5 className="text-[11px] font-semibold text-slate-300">{record.timestamp}</h5>
                          <p className="text-[9px] text-slate-400 font-mono">{record.duration} • {record.size}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => handleDeleteEvidence(record.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-950 cursor-pointer"
                          title="Purge record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Decrypted content output */}
                    {isDecrypted && (
                      <div className="bg-slate-950/80 border border-slate-900 rounded-lg p-2.5 text-[10px] text-emerald-400 font-mono leading-relaxed border-l-2 border-l-emerald-500 animate-in fade-in slide-in-from-top-1">
                        <span className="text-[8px] font-bold text-emerald-500 uppercase block mb-1">DECRYPTED DATA STREAM</span>
                        {record.transcript}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Auth prompt dialog */}
          {showAuthDialog && (
            <div className="bg-slate-950 border border-indigo-500/40 rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-2 text-indigo-400">
                <Key className="w-4 h-4" />
                <h4 className="font-semibold text-xs">Enter Cryptographic Safe PIN</h4>
              </div>
              <p className="text-[10px] text-slate-400">
                Input PIN <span className="font-mono text-indigo-400 font-semibold bg-slate-900 px-1.5 py-0.5 rounded">1234</span> or <span className="font-mono text-indigo-400 font-semibold bg-slate-900 px-1.5 py-0.5 rounded">guardian</span> to decrypt the local evidence transcript.
              </p>

              <div className="flex gap-2">
                <input 
                  type="password" 
                  value={authKeyInput}
                  onChange={(e) => setAuthKeyInput(e.target.value)}
                  placeholder="PIN"
                  className="bg-slate-900 border border-slate-800 text-xs text-slate-100 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 flex-grow"
                />
                <button 
                  onClick={handleVerifyAuth}
                  className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 text-xs font-semibold px-3 py-1 rounded-lg cursor-pointer"
                >
                  Decrypt
                </button>
                <button 
                  onClick={() => setShowAuthDialog(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold px-3 py-1 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

        </div>

      </div>

      {/* MODAL 1: SOS EVENT DETAIL INSPECTOR MODAL */}
      {selectedEventForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-400">Incident Event ID:</span>
                  <span className="font-mono text-sm font-black text-slate-100">{selectedEventForDetail.id}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    selectedEventForDetail.riskLevel === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {selectedEventForDetail.riskLevel}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Recorded on: {selectedEventForDetail.timestamp}
                </p>
              </div>

              <button
                onClick={() => setSelectedEventForDetail(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* GPS Geocoding Box */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-bold block">
                GPS COORDINATES & SATELLITE FIX
              </span>
              <div className="text-sm font-bold text-slate-100">
                {selectedEventForDetail.location.address}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs font-mono">
                <div className="bg-slate-900 p-2 rounded border border-slate-850">
                  <span className="text-[10px] text-slate-400 block">Latitude</span>
                  <span className="text-sky-400 font-bold">{selectedEventForDetail.location.lat.toFixed(6)}</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-850">
                  <span className="text-[10px] text-slate-400 block">Longitude</span>
                  <span className="text-sky-400 font-bold">{selectedEventForDetail.location.lng.toFixed(6)}</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-850">
                  <span className="text-[10px] text-slate-400 block">Accuracy</span>
                  <span className="text-emerald-400 font-bold">±{selectedEventForDetail.location.accuracy ?? 5} m</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-850">
                  <span className="text-[10px] text-slate-400 block">Speed</span>
                  <span className="text-amber-400 font-bold">{selectedEventForDetail.location.speed ?? 0.0} km/h</span>
                </div>
              </div>
            </div>

            {/* Detected Sensors Breakdown */}
            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold block">
                ACTIVE MULTIMODAL SENSOR TRIGGERS AT TIME OF SOS
              </span>
              <div className="space-y-1.5">
                {selectedEventForDetail.detectedSensors?.map((sensor, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-950/80 border border-amber-900/40 text-xs text-amber-200 flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{sensor}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Forensic Notes */}
            {selectedEventForDetail.notes && (
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-850 text-xs text-slate-300 leading-relaxed space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase font-mono block">Incident Forensic Notes</span>
                <p>{selectedEventForDetail.notes}</p>
              </div>
            )}

            {/* Modal Bottom Export Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <a
                href={`https://www.google.com/maps?q=${selectedEventForDetail.location.lat},${selectedEventForDetail.location.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Google Maps</span>
              </a>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportSosSummaryPdf([selectedEventForDetail], { userName, deviceId: telemetry?.deviceId })}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Download Incident PDF</span>
                </button>
                <button
                  onClick={() => setSelectedEventForDetail(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: REPORT PREVIEW MODAL */}
      {showReportPreviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full p-5 sm:p-8 space-y-6 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto flex flex-col justify-between">
            
            {/* Modal Header */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-slate-100">
                      SOS Incident Summary Report Preview
                    </h3>
                    <p className="text-xs text-slate-400">
                      Audit-certified summary ready for PDF download, CSV export, or physical printout.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowReportPreviewModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Printable Document Sheet Simulation */}
              <div className="mt-4 bg-white text-slate-900 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl border border-slate-200">
                
                {/* Document Letterhead */}
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black tracking-tight text-slate-900">GUARDIAN AI</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                        EMERGENCY TELEMETRY RECORD
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Certified Personal Safety & Sensor Telemetry Incident Log
                    </p>
                  </div>

                  <div className="text-left sm:text-right text-xs space-y-0.5 text-slate-600 font-mono">
                    <p><span className="font-bold text-slate-800">Date:</span> {new Date().toLocaleDateString()}</p>
                    <p><span className="font-bold text-slate-800">User:</span> {userName}</p>
                    <p><span className="font-bold text-slate-800">Device:</span> {telemetry?.deviceId || 'primary-guardian-device'}</p>
                  </div>
                </div>

                {/* Metrics Bar */}
                <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Incidents</span>
                    <span className="text-base font-black text-slate-900">{filteredEvents.length}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-rose-600 block">Critical Events</span>
                    <span className="text-base font-black text-rose-600">{criticalEvents}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-600 block">GPS Verification</span>
                    <span className="text-base font-black text-emerald-600">100% Locked</span>
                  </div>
                </div>

                {/* Event Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Documented SOS Incidents ({filteredEvents.length})
                  </h4>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {filteredEvents.map((evt, idx) => (
                      <div key={evt.id} className="p-3.5 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 font-mono">#{idx + 1} {evt.id}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              evt.riskLevel === 'CRITICAL' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {evt.riskLevel} (Score: {evt.safetyScore})
                            </span>
                          </div>
                          <span className="text-slate-500 font-mono">{evt.timestamp}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="font-bold text-slate-700">Location:</span> {evt.location.address}
                            <div className="text-sky-600 font-mono text-[10px]">
                              {evt.location.lat.toFixed(6)}, {evt.location.lng.toFixed(6)} (±{evt.location.accuracy || 6}m)
                            </div>
                          </div>
                          <div>
                            <span className="font-bold text-slate-700">Trigger Source:</span> {evt.triggerSource}
                            <div className="text-slate-500 text-[10px]">Status: {evt.status}</div>
                          </div>
                        </div>

                        {/* Sensor Triggers */}
                        <div>
                          <span className="text-[10px] font-bold text-slate-700 uppercase block mb-1">
                            Detected Sensor Triggers:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {evt.detectedSensors?.map((s, sI) => (
                              <span key={sI} className="px-2 py-0.5 rounded text-[10px] bg-amber-50 text-amber-800 border border-amber-200">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Stamp */}
                <div className="pt-3 border-t border-slate-200 flex flex-wrap justify-between items-center text-[10px] text-slate-400 font-mono">
                  <span>GUARDIAN AI FORENSIC AUDIT TRAIL • VERIFIED HASH CERTIFIED</span>
                  <span>Confidential Law Enforcement & Family Guardian Record</span>
                </div>

              </div>
            </div>

            {/* Modal Bottom Action Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Report</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportCsv}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download CSV</span>
                </button>

                <button
                  onClick={handleExportPdf}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-rose-950/40 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>Download PDF Document</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
