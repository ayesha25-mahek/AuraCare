import React from 'react';
import { TrendingDown, CheckCircle2, AlertCircle, Info, ShieldCheck, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';

export const PatternChangesView: React.FC = () => {
  const { baseline, earlyWarning, activeScenario, setActiveTab } = useApp();

  // Dynamically derive contributing signals based on current scenario/baseline
  const getSignalsList = () => {
    if (baseline.status === 'stable') {
      return [
        { label: 'Mood scale aligned with 30-day average', status: 'normal' },
        { label: 'Sleep consistency regular (7-8 hours)', status: 'normal' },
        { label: 'Response length matches personal baseline (44+ words)', status: 'normal' },
        { label: 'Check-in completion on regular daily schedule', status: 'normal' },
      ];
    }
    if (baseline.status === 'changing') {
      return [
        { label: 'Stepwise mood reduction over recent check-ins (7 → 6 → 5 → 4)', status: 'changed' },
        { label: 'Average message length decreased by 42%', status: 'changed' },
        { label: 'Check-in completion timing shifted by 8 hours', status: 'changed' },
        { label: 'Sleep quality rating shifted from 7.0 to 5.2', status: 'changed' },
      ];
    }
    return [
      { label: 'Persistent low mood ratings across 4 consecutive check-ins', status: 'concerning' },
      { label: 'Response length dropped to brief or fragmented phrases (<15 words)', status: 'concerning' },
      { label: 'Scheduled check-in windows missed in past 72 hours', status: 'concerning' },
      { label: 'Platform engagement with calming support tools reduced by 65%', status: 'concerning' },
      { label: 'Voice check-in exhibited extended pauses and lower acoustic cadence', status: 'concerning' },
    ];
  };

  const signals = getSignalsList();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <TrendingDown className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Pattern Change Detection</h1>
            <StatusBadge status={baseline.status} />
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            The Dynamic Distress Monitoring Engine examines shifts in multi-signal data compared to your personal baseline. 
            All confidence scores reflect <strong>data pattern detection</strong>, never a clinical diagnosis.
          </p>
        </div>

        <button
          onClick={() => setActiveTab('early_warning')}
          className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0"
        >
          <span>Early-Warning Window</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Primary Pattern Analysis Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Current Pattern Status:</h2>
          <div className="mt-2 text-sm text-slate-700 font-medium">
            {baseline.statusMessage}
          </div>
        </div>

        {/* Signals Checklist */}
        <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Observed Signal Contributions
            </h3>
            <span className="text-[11px] text-slate-500 font-mono">Multi-Signal Correlator</span>
          </div>

          <div className="space-y-2.5">
            {signals.map((sig, idx) => (
              <div 
                key={idx} 
                className="flex items-start gap-3 p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-800"
              >
                {sig.status === 'normal' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${
                    sig.status === 'concerning' ? 'text-rose-600' : 'text-amber-600'
                  }`} />
                )}
                <div className="flex-1">
                  <span>{sig.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Strict Medical Disclaimer */}
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 leading-relaxed">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <strong>Important Safety Standard:</strong> These observations differ from your personal baseline. 
            This does not imply or diagnose mental illness, depression, or PTSD. Human decisions are never replaced by automated algorithms.
          </div>
        </div>
      </div>
    </div>
  );
};
