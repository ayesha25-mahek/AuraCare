import React, { useMemo } from 'react';
import { 
  AlertTriangle, 
  ShieldCheck, 
  Clock, 
  UserCheck, 
  Sparkles, 
  Info, 
  HeartHandshake,
  CheckCircle2,
  PhoneCall,
  TrendingDown,
  TrendingUp,
  Minus,
  Activity,
  Brain,
  Smile,
  Moon,
  Heart,
  BarChart3,
  Calendar,
  Layers
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';
import { xgboostDistressService } from '../../services/xgboostDistressService';

export const EarlyWarningView: React.FC = () => {
  const { earlyWarning, baseline, checkIns, setActiveTab, setEmergencyModalOpen } = useApp();

  let stateTheme = {
    bg: 'bg-emerald-50 border-emerald-200',
    headerBg: 'bg-emerald-700 text-white',
    icon: ShieldCheck,
  };

  if (earlyWarning.state === 'changing') {
    stateTheme = {
      bg: 'bg-amber-50 border-amber-200',
      headerBg: 'bg-amber-700 text-white',
      icon: AlertTriangle,
    };
  } else if (earlyWarning.state === 'concerning_trend') {
    stateTheme = {
      bg: 'bg-rose-50 border-rose-200',
      headerBg: 'bg-rose-700 text-white',
      icon: AlertTriangle,
    };
  }

  const HeaderIcon = stateTheme.icon;

  const latestCheckIn = checkIns[0] || null;
  const currentMood = latestCheckIn ? latestCheckIn.mood : baseline.recentMoodAverage;
  const currentSleep = latestCheckIn ? latestCheckIn.sleep : baseline.recentSleepAverage;
  const currentWellbeing = latestCheckIn ? latestCheckIn.wellbeing : baseline.recentWellbeingAverage;

  const moodDelta = Number((currentMood - baseline.moodAverage).toFixed(1));
  const sleepDelta = Number((currentSleep - baseline.sleepAverage).toFixed(1));
  const wellbeingDelta = Number((currentWellbeing - baseline.wellbeingAverage).toFixed(1));

  // XGBoost live evaluation with explainable SHAP weights
  const distressResult = useMemo(() => {
    return xgboostDistressService.evaluateDistress({
      mood: currentMood,
      sleep: currentSleep,
      wellbeing: currentWellbeing,
      missedCheckIns: 0,
      engagementScore: 75,
      responseLength: baseline.avgResponseLength || 40,
      recentPatternChanges: baseline.status === 'stable' ? 10 : (baseline.status === 'changing' ? 45 : 75),
      voiceCadence: 80
    });
  }, [currentMood, currentSleep, currentWellbeing, baseline]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <HeaderIcon className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Early-Warning Window</h1>
            <StatusBadge status={earlyWarning.state} />
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Continuous non-diagnostic monitoring to identify early pattern shifts before distress escalates. 
            Designed to empower you and facilitate timely, voluntary human support.
          </p>
        </div>
      </div>

      {/* Main Early-Warning State Box */}
      <div className={`rounded-2xl border ${stateTheme.bg} overflow-hidden shadow-xs`}>
        {/* Header Bar */}
        <div className={`${stateTheme.headerBg} px-6 py-4 flex items-center justify-between`}>
          <div className="flex items-center gap-2.5">
            <HeaderIcon className="w-5 h-5 text-white" />
            <h2 className="text-base font-bold">{earlyWarning.stateTitle}</h2>
          </div>
          <span className="text-xs font-mono bg-black/20 px-2.5 py-1 rounded-md text-white font-medium">
            Observation Period: {earlyWarning.observationPeriod}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 bg-white">
          <p className="text-sm text-slate-800 leading-relaxed font-medium">
            {earlyWarning.description}
          </p>

          {/* Observed Signals List */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Correlated Multi-Signal Observations
            </h3>
            <div className="space-y-1.5">
              {earlyWarning.observedSignals.map((sig, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                  <span>{sig}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Pattern Confidence & Clarification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 block text-[11px] uppercase font-bold tracking-wider">
                Pattern Detection Confidence
              </span>
              <div className="text-base font-bold text-slate-900 mt-1">
                {earlyWarning.patternConfidence} Confidence
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Refers strictly to statistical divergence from your personal baseline.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 block text-[11px] uppercase font-bold tracking-wider">
                Human Review Status
              </span>
              <div className="text-base font-bold text-slate-900 mt-1">
                {earlyWarning.requiresHumanReview ? 'Authorized Review Recommended' : 'Routine Monitoring Active'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Human decision is required for any supportive outreach.
              </p>
            </div>
          </div>

          {/* Recommended Next Step Box */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-slate-900 block">Recommended Supportive Action:</span>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {earlyWarning.recommendedSupport}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => setActiveTab('mood_support')}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open Mood Support Zone</span>
              </button>

              <button
                onClick={() => setEmergencyModalOpen(true)}
                className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-600" />
                <span>Connect with Authorized Counselor</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION: PERSONAL BASELINE COMPARISON */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-950">Personal Baseline Comparison</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Individualized pattern comparison comparing current check-ins against your established normal baseline.
            </p>
          </div>
          <span className="text-[11px] font-mono bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-lg self-start sm:self-center">
            30-Day Window Baseline
          </span>
        </div>

        {/* AI-Generated Non-Diagnostic Pattern Interpretation */}
        <div className={`p-4 rounded-xl border flex items-start gap-3 text-xs leading-relaxed ${
          baseline.status === 'stable'
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            : baseline.status === 'changing'
              ? 'bg-amber-50/70 border-amber-200 text-amber-950'
              : 'bg-rose-50/80 border-rose-200 text-rose-950'
        }`}>
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-700" />
          <div className="space-y-1">
            <span className="font-bold block uppercase tracking-wider text-[10px] text-slate-600">
              Pattern Interpretation
            </span>
            <p className="font-semibold text-sm">
              {baseline.status === 'stable'
                ? "Recent responses match your established personal baseline standard."
                : "Recent responses differ from the victim's established personal baseline."}
            </p>
            <p className="text-[11px] text-slate-600">
              {baseline.statusMessage}
            </p>
            <div className="text-[10px] text-slate-500 pt-1 font-medium">
              ⚠️ Possible concerning pattern detected • AI-generated signal; not a medical diagnosis
            </div>
          </div>
        </div>

        {/* Comparative Metric Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Metric 1: Mood */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold flex items-center gap-1.5">
                <Smile className="w-4 h-4 text-amber-500" />
                Mood Level
              </span>
              <span className="font-mono text-[10px]">Scale 1-10</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold text-slate-900">{currentMood}</span>
                <span className="text-xs text-slate-400"> / 10</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">Baseline</span>
                <span className="text-xs font-bold text-slate-700">{baseline.moodAverage} / 10</span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">Observed Shift:</span>
              <span className={`font-semibold inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] ${
                moodDelta < 0 ? 'bg-rose-100 text-rose-800' : moodDelta > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }`}>
                {moodDelta < 0 ? <TrendingDown className="w-3 h-3" /> : moodDelta > 0 ? <TrendingUp className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {moodDelta > 0 ? `+${moodDelta}` : moodDelta} pts
              </span>
            </div>
          </div>

          {/* Metric 2: Sleep */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold flex items-center gap-1.5">
                <Moon className="w-4 h-4 text-indigo-500" />
                Sleep Quality
              </span>
              <span className="font-mono text-[10px]">Scale 1-10</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold text-slate-900">{currentSleep}</span>
                <span className="text-xs text-slate-400"> / 10</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">Baseline</span>
                <span className="text-xs font-bold text-slate-700">{baseline.sleepAverage} / 10</span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">Observed Shift:</span>
              <span className={`font-semibold inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] ${
                sleepDelta < 0 ? 'bg-rose-100 text-rose-800' : sleepDelta > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }`}>
                {sleepDelta < 0 ? <TrendingDown className="w-3 h-3" /> : sleepDelta > 0 ? <TrendingUp className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {sleepDelta > 0 ? `+${sleepDelta}` : sleepDelta} pts
              </span>
            </div>
          </div>

          {/* Metric 3: Wellbeing */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-500" />
                Overall Wellbeing
              </span>
              <span className="font-mono text-[10px]">Scale 1-10</span>
            </div>
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold text-slate-900">{currentWellbeing}</span>
                <span className="text-xs text-slate-400"> / 10</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">Baseline</span>
                <span className="text-xs font-bold text-slate-700">{baseline.wellbeingAverage} / 10</span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">Observed Shift:</span>
              <span className={`font-semibold inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] ${
                wellbeingDelta < 0 ? 'bg-rose-100 text-rose-800' : wellbeingDelta > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }`}>
                {wellbeingDelta < 0 ? <TrendingDown className="w-3 h-3" /> : wellbeingDelta > 0 ? <TrendingUp className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {wellbeingDelta > 0 ? `+${wellbeingDelta}` : wellbeingDelta} pts
              </span>
            </div>
          </div>
        </div>

        {/* Trend Across Previous Check-Ins */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              Trend Across Previous Check-Ins
            </h3>
            <span className="text-[11px] text-slate-400">Recent History ({checkIns.length} recorded)</span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Mood</th>
                  <th className="py-2.5 px-3">Sleep</th>
                  <th className="py-2.5 px-3">Wellbeing</th>
                  <th className="py-2.5 px-3">Baseline Comparison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {checkIns.slice(0, 5).map((chk) => {
                  const shift = Number((chk.mood - baseline.moodAverage).toFixed(1));
                  return (
                    <tr key={chk.id} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-mono text-slate-700">
                        {new Date(chk.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">{chk.mood} / 10</td>
                      <td className="py-2 px-3 text-slate-700">{chk.sleep} / 10</td>
                      <td className="py-2 px-3 text-slate-700">{chk.wellbeing} / 10</td>
                      <td className="py-2 px-3">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                          shift < -1 ? 'bg-rose-100 text-rose-800' : shift > 1 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {shift < 0 ? `↓ ${Math.abs(shift)} below baseline` : shift > 0 ? `↑ ${shift} above baseline` : 'On baseline'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Distress Scoring & Explainable AI Info */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-purple-600" />
              <span className="text-xs font-bold text-slate-900">Explainable AI: Distress Scoring & Signal Attribution</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Distress Score:</span>
              <span className="text-sm font-black text-slate-900 font-mono">{distressResult.distressScore} / 100</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                distressResult.riskLevel === 'CRITICAL' ? 'bg-rose-200 text-rose-900' :
                distressResult.riskLevel === 'HIGH' ? 'bg-rose-100 text-rose-800' :
                distressResult.riskLevel === 'MODERATE' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {distressResult.riskLevel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {distressResult.shapExplanations.slice(0, 4).map((sig, idx) => (
              <div key={idx} className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{sig.feature}</span>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    sig.direction === 'INCREASES_DISTRESS' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                  }`}>
                    {sig.contribution > 0 ? `+${sig.contribution}` : sig.contribution} pts
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">{sig.explanation}</p>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-200">
            Note: SHAP-based feature attribution illustrates statistical divergence from baseline patterns. It does not constitute a clinical or medical diagnosis.
          </p>
        </div>
      </div>
    </div>
  );
};
