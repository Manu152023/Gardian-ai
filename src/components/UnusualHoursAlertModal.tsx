import React from 'react';
import { 
  ShieldAlert, Navigation, PhoneCall, AlertTriangle, CheckCircle, 
  X, Sparkles, Clock, ArrowRight, ShieldCheck, MapPin, Eye, Radio, Bell
} from 'lucide-react';
import { GeofenceAlertEvent, RouteModificationProposal } from '../types';

interface UnusualHoursAlertModalProps {
  alert: GeofenceAlertEvent;
  proposal: RouteModificationProposal | null;
  onAcceptReroute: (proposal: RouteModificationProposal) => void;
  onActivateEscort: () => void;
  onDismiss: () => void;
}

export const UnusualHoursAlertModal: React.FC<UnusualHoursAlertModalProps> = ({
  alert,
  proposal,
  onAcceptReroute,
  onActivateEscort,
  onDismiss
}) => {
  const isSafeZoneExit = alert.eventType === 'EXIT_SAFE_ZONE_UNUSUAL_HOURS';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header Alert Strip */}
        <div className={`p-4 text-white flex items-center justify-between ${
          isSafeZoneExit 
            ? 'bg-gradient-to-r from-amber-600 via-rose-600 to-amber-700' 
            : 'bg-gradient-to-r from-rose-600 via-amber-600 to-rose-700'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 backdrop-blur-sm flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-black uppercase tracking-widest bg-black/40 px-2 py-0.5 rounded-full inline-block text-amber-200">
                {isSafeZoneExit ? 'PROACTIVE GEOFENCE ALERT' : 'CAUTION ZONE PROXIMITY'}
              </span>
              <h3 className="text-base sm:text-lg font-black leading-tight">
                {isSafeZoneExit 
                  ? 'Safe Zone Departure at Unusual Hours' 
                  : 'Entered High-Risk Caution Zone'}
              </h3>
            </div>
          </div>
          <button 
            onClick={onDismiss}
            className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-black/20 transition-colors cursor-pointer"
            title="Dismiss alert"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-200 text-xs">
          
          {/* Situation Summary Card */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-amber-400 font-bold">
                <Clock className="w-3.5 h-3.5" />
                Detected at {alert.formattedTime}
              </span>
              <span className="bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-indigo-300">
                Zone: {alert.zoneName}
              </span>
            </div>

            <p className="text-slate-300 text-xs leading-relaxed font-sans">
              {isSafeZoneExit ? (
                <>
                  Your device left designated safe haven <strong className="text-emerald-400 font-semibold">{alert.zoneName}</strong> during late-night scheduled unusual hours. Statistical nighttime crime and transit risk is elevated.
                </>
              ) : (
                <>
                  Your device entered designated caution corridor <strong className="text-rose-400 font-semibold">{alert.zoneName}</strong>. Street lighting is minimal and past incidents have been reported nearby.
                </>
              )}
            </p>

            <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-slate-400 border-t border-slate-800/80">
              <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="truncate">{alert.address}</span>
            </div>
          </div>

          {/* AI Route Modification Recommendation Card */}
          {proposal && (
            <div className="bg-gradient-to-b from-indigo-950/40 to-slate-950/90 border border-indigo-500/40 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-100">
                      Suggested Safe Route Modification
                    </h4>
                    <span className="text-[10px] text-emerald-400 font-mono font-semibold">
                      Safety Score: {proposal.recommendedRoute.safetyScore}/100 • Lit Transit Corridor
                    </span>
                  </div>
                </div>
                <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">
                  +{proposal.recommendedRoute.estimatedMinutes} MINS ETA
                </span>
              </div>

              <p className="text-slate-300 text-xs font-sans">
                {proposal.recommendedRoute.description}
              </p>

              {/* Route Feature Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {proposal.recommendedRoute.features.map((feat, idx) => (
                  <div key={idx} className="bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 flex items-center gap-1.5 font-sans">
                    <span>{feat}</span>
                  </div>
                ))}
              </div>

              {/* Primary Action Button */}
              <button
                onClick={() => {
                  onAcceptReroute(proposal);
                  onDismiss();
                }}
                className="w-full mt-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-slate-950 font-black py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-xs shadow-lg shadow-emerald-950/50 cursor-pointer transition-all transform active:scale-98"
              >
                <Navigation className="w-4 h-4 fill-slate-950" />
                <span>Accept Route Modification & Navigate Lit Path</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Alternative Protective Actions */}
          <div className="space-y-2 pt-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
              Alternative Emergency Protections:
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => {
                  onActivateEscort();
                  onDismiss();
                }}
                className="bg-slate-950 hover:bg-indigo-950/60 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-3 text-left transition-all cursor-pointer flex items-start gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <PhoneCall className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="font-bold text-slate-100 block text-xs">Activate Escort Mode</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Start live simulated call & notify trusted contacts
                  </span>
                </div>
              </button>

              <button
                onClick={onDismiss}
                className="bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-3 text-left transition-all cursor-pointer flex items-start gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="font-bold text-slate-100 block text-xs">I am Safe / Familiar Route</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Dismiss warning and keep original trajectory
                  </span>
                </div>
              </button>
            </div>
          </div>

        </div>

        {/* Footer info note */}
        <div className="bg-slate-950 border-t border-slate-800/80 px-5 py-3 text-slate-400 font-mono text-[10px] flex items-center justify-between">
          <span>Guardian Geofence Defense v2.4</span>
          <span className="text-amber-400 font-bold">Automatic Multi-Factor Protection</span>
        </div>

      </div>
    </div>
  );
};
