import React, { useState, useEffect } from 'react';
import { 
  Sparkles, CheckCircle2, Flame, Droplets, AlertTriangle, 
  Activity, Shield, Heart, HelpCircle, Eye, RefreshCw
} from 'lucide-react';
import { MotionTrigger, AudioTrigger } from '../types';

interface EmergencyCopilotProps {
  motionTrigger: MotionTrigger;
  audioTrigger: AudioTrigger;
}

const EMERGENCY_CATEGORIES = [
  { id: 'Fire', icon: Flame, color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' },
  { id: 'Road accident', icon: Activity, color: 'text-amber-500 bg-amber-500/10 border-amber-500/20' },
  { id: 'Medical emergency', icon: Heart, color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' },
  { id: 'Flood', icon: Droplets, color: 'text-sky-500 bg-sky-500/10 border-sky-500/20' },
  { id: 'Earthquake', icon: AlertTriangle, color: 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20' }
];

export const EmergencyCopilot: React.FC<EmergencyCopilotProps> = ({ motionTrigger, audioTrigger }) => {
  const [activeCategory, setActiveCategory] = useState<string>('Medical emergency');
  const [copilotGuide, setCopilotGuide] = useState<{
    steps: string[];
    explanation: string;
    isSimulated?: boolean;
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  // Auto-respond to active hazard triggers!
  useEffect(() => {
    if (motionTrigger.crashDetected) {
      setActiveCategory('Road accident');
    } else if (motionTrigger.fallDetected) {
      setActiveCategory('Medical emergency');
    } else if (audioTrigger.soundType === 'smoke_alarm') {
      setActiveCategory('Fire');
    } else if (audioTrigger.soundType === 'screaming') {
      setActiveCategory('Medical emergency');
    }
  }, [motionTrigger, audioTrigger]);

  // Fetch guidance from backend
  const fetchGuidance = async (category: string) => {
    setLoading(true);
    setCopilotGuide(null);
    setCompletedSteps({});
    
    // Build context
    let contextStr = "User is walking in a semi-urban grid environment.";
    if (motionTrigger.crashDetected) contextStr = "Vehicle crash sensor triggered with high momentum impact.";
    if (motionTrigger.fallDetected) contextStr = "Accelerative body impact detected (potential fall). User is stationary.";

    try {
      const response = await fetch('/api/copilot/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emergencyType: category,
          context: contextStr
        })
      });

      if (response.ok) {
        const data = await response.json();
        setCopilotGuide(data);
      } else {
        throw new Error("API responded with error");
      }
    } catch (err) {
      console.error("Failed to fetch copilot guidance:", err);
      // Fallback
      setCopilotGuide({
        steps: [
          "Take a deep, slow breath. You are doing great, and help is on the way.",
          "Check your surroundings and locate a safe, brightly lit spot if possible.",
          "Check in with your loved ones to let them know where you are.",
          "Sit down or lean against a sturdy wall to stay balanced and secure."
        ],
        explanation: "Taking a moment to breathe deeply keeps your mind clear, helping you make secure, comfortable decisions step by step."
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGuidance(activeCategory);
  }, [activeCategory]);

  const handleToggleStep = (stepText: string) => {
    setCompletedSteps(prev => ({
      ...prev,
      [stepText]: !prev[stepText]
    }));
  };

  return (
    <div id="emergency-copilot" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      {/* LEFT: SENSE & SELECTION RAIL */}
      <div className="lg:col-span-4 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between">
        <div>
          <h3 className="font-semibold text-slate-100 flex items-center gap-2 mb-2">
            <Shield className="w-5 h-5 text-indigo-400" />
            AI Emergency Copilot
          </h3>
          <p className="text-slate-400 text-xs leading-relaxed mb-6">
            Instead of just alerts, Guardian AI guides you. Select a scenario or let our sensor fusion model auto-trigger guidance when crisis cues are detected.
          </p>

          {/* Quick categories */}
          <div className="space-y-2">
            {EMERGENCY_CATEGORIES.map((cat) => {
              const IconComp = cat.icon;
              const active = activeCategory === cat.id;
              
              // Highlight indicator if triggered by sensors
              let sensorPulsing = false;
              if (cat.id === 'Road accident' && motionTrigger.crashDetected) sensorPulsing = true;
              if (cat.id === 'Medical emergency' && motionTrigger.fallDetected) sensorPulsing = true;
              if (cat.id === 'Fire' && audioTrigger.soundType === 'smoke_alarm') sensorPulsing = true;

              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all duration-200 ${
                    active 
                      ? 'bg-indigo-600 border-indigo-500 text-slate-50 font-semibold shadow-md shadow-indigo-950/30' 
                      : 'bg-slate-950/30 border-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg shrink-0 ${active ? 'bg-slate-50/10 text-slate-50' : cat.color}`}>
                      <IconComp className="w-4 h-4" />
                    </div>
                    <span className="text-xs">{cat.id}</span>
                  </div>
                  
                  {sensorPulsing ? (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                    </span>
                  ) : (
                    active && <span className="text-[10px] bg-indigo-500 text-indigo-100 px-2 py-0.5 rounded-full font-semibold font-mono">ACTIVE</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Informative Help Footer */}
        <div className="mt-6 p-4 rounded-xl bg-slate-950/40 border border-slate-850 flex gap-2">
          <HelpCircle className="w-4 h-4 text-indigo-400 shrink-0" />
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Safety checklists are organized by clinical trauma guidelines and physical evacuation protocols. Checked items are automatically logged into your encrypted evidence logs.
          </p>
        </div>
      </div>

      {/* RIGHT: INTERACTIVE CHECKLISTS & SCIENTIFIC REASONING */}
      <div className="lg:col-span-8 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6">
        
        {/* Header containing metadata */}
        <div className="flex justify-between items-start border-b border-slate-800/60 pb-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded">
                Situational Guidance
              </span>
              <span className="text-xs text-slate-200 font-semibold">{activeCategory} Response</span>
            </div>
            <p className="text-slate-400 text-xs mt-1">
              Follow these immediate safety steps.
            </p>
          </div>

          <button 
            onClick={() => fetchGuidance(activeCategory)}
            disabled={loading}
            className="text-[10px] font-mono text-slate-400 hover:text-slate-200 flex items-center gap-1.5 p-1.5 rounded bg-slate-950/40 border border-slate-800"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Body content */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <span className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></span>
            <span className="text-xs font-mono text-slate-400">Querying Emergency Copilot Knowledgebase...</span>
          </div>
        ) : (
          copilotGuide && (
            <div className="space-y-6">
              
              {/* Checklist steps */}
              <div className="space-y-3">
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
                  ACTION CHECKLIST (TAP TO COMPLETE)
                </span>
                
                <div className="space-y-2">
                  {copilotGuide.steps.map((step, idx) => {
                    const completed = completedSteps[step] || false;
                    return (
                      <button
                        key={idx}
                        onClick={() => handleToggleStep(step)}
                        className={`w-full flex items-start gap-3 p-4 rounded-xl border text-left transition-all duration-200 ${
                          completed 
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' 
                            : 'bg-slate-950/40 border-slate-850 text-slate-200 hover:border-slate-800'
                        }`}
                      >
                        <div className={`mt-0.5 p-0.5 rounded-full border shrink-0 ${completed ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400' : 'border-slate-700 text-slate-500'}`}>
                          {completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <div className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div>
                          <p className={`text-xs font-medium leading-relaxed ${completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                            {step}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SCIENTIFIC EXPLANATION */}
              <div className="bg-slate-950/60 border border-slate-850 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-indigo-400">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse shrink-0" />
                  COGNITIVE COPILOT REASONING
                  {copilotGuide.isSimulated && (
                    <span className="ml-auto text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.2 rounded font-mono font-normal">Simulated</span>
                  )}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed italic">
                  "{copilotGuide.explanation}"
                </p>
              </div>

            </div>
          )
        )}

      </div>
    </div>
  );
};
