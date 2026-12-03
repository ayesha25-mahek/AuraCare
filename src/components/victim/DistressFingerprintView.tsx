import React from 'react';
import { 
  Fingerprint, 
  Smile, 
  Moon, 
  MessageSquare, 
  Mic, 
  Activity, 
  CalendarCheck, 
  Info,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';

export const DistressFingerprintView: React.FC = () => {
  const { fingerprint } = useApp();

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'Mood': return Smile;
      case 'Sleep': return Moon;
      case 'Text': return MessageSquare;
      case 'Voice': return Mic;
      case 'Engagement': return Activity;
      default: return CalendarCheck;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Fingerprint className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">My Distress Fingerprint</h1>
            <StatusBadge status={fingerprint.overallStatus} />
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            This is a personalized pattern representation based on your previous voluntary check-ins and interactions. 
            It is <strong>not a medical diagnosis</strong>.
          </p>
        </div>

        <div className="text-xs text-slate-400 font-mono text-right">
          Last recalibrated:<br />{new Date(fingerprint.updatedAt).toLocaleDateString()}
        </div>
      </div>

      {/* Explanatory Note Callout */}
      <div className="bg-slate-900 text-white rounded-xl p-4 text-xs leading-relaxed flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-blue-200 block mb-1">How This Fingerprint Works:</span>
          {fingerprint.explanatoryNote}
        </div>
      </div>

      {/* Multi-Signal Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fingerprint.signals.map((sig, idx) => {
          const Icon = getCategoryIcon(sig.category);
          let badgeColor = 'bg-emerald-50 text-emerald-800 border-emerald-200';
          if (sig.status === 'changing') badgeColor = 'bg-amber-50 text-amber-900 border-amber-200';
          if (sig.status === 'divergent') badgeColor = 'bg-rose-50 text-rose-900 border-rose-200';

          return (
            <div key={idx} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">{sig.name}</h3>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                      Category: {sig.category}
                    </span>
                  </div>
                </div>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${badgeColor} capitalize`}>
                  {sig.status === 'divergent' ? 'Divergent Pattern' : sig.status}
                </span>
              </div>

              {/* Meter bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                  <span>Divergence from Baseline</span>
                  <span className="font-semibold font-mono">{sig.score}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      sig.score > 60 ? 'bg-rose-500' : sig.score > 30 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${sig.score}%` }}
                  />
                </div>
              </div>

              <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                {sig.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
