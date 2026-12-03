import React, { useState, useMemo, useEffect } from 'react';
import { 
  Activity, 
  Brain, 
  ChevronDown, 
  ChevronUp, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ShieldAlert, 
  UserCheck, 
  ArrowUpRight, 
  ArrowDownRight, 
  Minus,
  ExternalLink,
  TrendingUp,
  TrendingDown,
  History
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { xgboostDistressService } from '../../services/xgboostDistressService';
import { distressHistoryService } from '../../services/distressHistoryService';
import { 
  CaseItem, 
  XGBoostDistressScoreResult, 
  ShapFeatureExplanation, 
  DistressEvaluationRecord,
  DistressTrendAnalysis,
  DistressTrend 
} from '../../types';

interface XGBoostDistressMonitoringPanelProps {
  onSelectCase?: (caseItem: CaseItem) => void;
  standaloneCase?: CaseItem;
}

export const XGBoostDistressMonitoringPanel: React.FC<XGBoostDistressMonitoringPanelProps> = ({
  onSelectCase,
  standaloneCase
}) => {
  const { cases, currentRole } = useApp();
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(standaloneCase?.id || null);
  const [historyMap, setHistoryMap] = useState<Map<string, DistressEvaluationRecord[]>>(new Map());

  // Restrict to authorized counselor and support staff roles
  if (currentRole !== 'counselor' && currentRole !== 'support_staff') {
    return null;
  }

  // Active cases to monitor
  const targetCases: CaseItem[] = standaloneCase ? [standaloneCase] : cases;

  // Initialize and seed baseline histories for demo cases
  useEffect(() => {
    // Seed initial case historical trajectories
    distressHistoryService.seedDemoCaseHistory('CASE-AYESHA-01', [32, 29, 28, 28]);
    distressHistoryService.seedDemoCaseHistory('CASE-MARIYA-02', [38, 44, 48, 52]);
    distressHistoryService.seedDemoCaseHistory('CASE-ADIBA-03', [26, 24, 22, 22]);
    distressHistoryService.seedDemoCaseHistory('CASE-NAZNEEN-04', [48, 62, 70, 74]);

    const loadAllHistories = async () => {
      const newMap = new Map<string, DistressEvaluationRecord[]>();
      for (const c of targetCases) {
        const hist = await distressHistoryService.getDistressEvaluationHistory(c.id, 10);
        newMap.set(c.id, hist);
      }
      setHistoryMap(newMap);
    };

    void loadAllHistories();
  }, [targetCases]);

  // Calculate live XGBoost + SHAP evaluation & longitudinal trends for each case
  const evaluations = useMemo(() => {
    const map = new Map<string, { 
      result: XGBoostDistressScoreResult; 
      trendAnalysis: DistressTrendAnalysis;
      evaluatedAt: string;
    }>();

    for (const c of targetCases) {
      // Extract case signals safely from structured case data
      const moodVal = typeof c.recentMoodAverage === 'number' ? c.recentMoodAverage : (c.baselineMood || 7);
      const sleepVal = typeof c.recentSleepAverage === 'number' ? c.recentSleepAverage : (c.baselineSleep || 7);
      const wellbeingVal = Math.max(1, Math.min(10, Math.round((moodVal + sleepVal) / 2)));
      
      const signals = c.signalsObserved || [];
      const hasMissed = signals.some(s => s.toLowerCase().includes('missed'));
      const missedCount = hasMissed ? 2 : 0;

      const isConcerning = (c.patternStatus || c.status) === 'concerning_trend';
      const isChanging = (c.patternStatus || c.status) === 'changing';
      
      const engagement = isConcerning ? 25 : isChanging ? 55 : 85;
      const responseLen = signals.some(s => s.toLowerCase().includes('response length: 8')) ? 8 : (isConcerning ? 18 : isChanging ? 40 : 80);
      const patternChange = isConcerning ? 85 : isChanging ? 45 : 12;
      const cadence = signals.some(s => s.toLowerCase().includes('pause rate') || s.toLowerCase().includes('acoustic')) ? 80 : 120;

      const result = xgboostDistressService.evaluateDistress({
        mood: moodVal,
        sleep: sleepVal,
        wellbeing: wellbeingVal,
        missedCheckIns: missedCount,
        engagementScore: engagement,
        responseLength: responseLen,
        recentPatternChanges: patternChange,
        voiceCadence: cadence
      });

      const evaluatedAt = c.lastCheckInDate || c.lastCheckIn || new Date().toISOString();
      const caseHistory = historyMap.get(c.id) || [];
      const trendAnalysis = distressHistoryService.calculateDistressTrend(caseHistory, result);

      map.set(c.id, { result, trendAnalysis, evaluatedAt });
    }

    return map;
  }, [targetCases, historyMap]);

  const toggleExpand = (caseId: string) => {
    setExpandedCaseId(prev => (prev === caseId ? null : caseId));
  };

  const getRiskBadgeClasses = (risk: string) => {
    switch (risk) {
      case 'CRITICAL':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      case 'HIGH':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'MODERATE':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'LOW':
      default:
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    }
  };

  const getTrendBadge = (trend: DistressTrend, scoreChange: number | null) => {
    switch (trend) {
      case 'INCREASING_DISTRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <TrendingUp className="w-3.5 h-3.5 text-rose-600" />
            <span>INCREASING_DISTRESS {scoreChange !== null && `(+${scoreChange})`}</span>
          </span>
        );
      case 'IMPROVING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-600" />
            <span>IMPROVING {scoreChange !== null && `(${scoreChange})`}</span>
          </span>
        );
      case 'STABLE':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <Minus className="w-3.5 h-3.5 text-slate-500" />
            <span>STABLE {scoreChange !== null && scoreChange !== 0 ? `(${scoreChange > 0 ? '+' : ''}${scoreChange})` : ''}</span>
          </span>
        );
    }
  };

  const getDirectionBadge = (direction: string) => {
    switch (direction) {
      case 'INCREASES_DISTRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <ArrowUpRight className="w-3 h-3 text-rose-600" />
            INCREASES_DISTRESS
          </span>
        );
      case 'REDUCES_DISTRESS':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ArrowDownRight className="w-3 h-3 text-emerald-600" />
            REDUCES_DISTRESS
          </span>
        );
      case 'NEUTRAL':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-50 text-slate-600 border border-slate-200">
            <Minus className="w-3 h-3 text-slate-400" />
            NEUTRAL
          </span>
        );
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-4">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-indigo-50 border border-indigo-100 rounded-xl text-indigo-700">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                XGBoost Distress Monitoring & Longitudinal History
              </h2>
              <span className="text-[10px] bg-indigo-100 text-indigo-800 font-semibold px-2 py-0.5 rounded-full">
                TreeSHAP + Trend
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Longitudinal tracking of gradient boosted distress scores and Shapley feature attributions.
            </p>
          </div>
        </div>

        <div className="text-[11px] font-medium bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shrink-0">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span>AI-generated, non-diagnostic signal. Requires authorized human review.</span>
        </div>
      </div>

      {/* Case List or Single Case Display */}
      <div className="p-5 pt-0 space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span className="font-semibold text-slate-700">
            Assigned Caseload Longitudinal Evaluations ({targetCases.length})
          </span>
          <span className="text-[11px] text-slate-400">
            Persisted in Supabase & live-derived trend comparison
          </span>
        </div>

        <div className="space-y-3">
          {targetCases.map((c) => {
            const evalData = evaluations.get(c.id);
            if (!evalData) return null;
            const { result, trendAnalysis, evaluatedAt } = evalData;
            const isExpanded = expandedCaseId === c.id;

            // Sort SHAP explanations by highest absolute contribution first (strongest drivers at top)
            const sortedShap: ShapFeatureExplanation[] = [...result.shapExplanations].sort(
              (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)
            );

            return (
              <div 
                key={c.id} 
                className={`border rounded-xl transition-all ${
                  isExpanded 
                    ? 'border-indigo-300 bg-indigo-50/20 shadow-xs' 
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {/* Summary Row */}
                <div 
                  onClick={() => toggleExpand(c.id)}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer select-none"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="font-mono font-bold text-slate-900 text-xs">
                      {c.id}
                      <span className="text-[11px] font-normal text-slate-500 ml-2">
                        ({c.district})
                      </span>
                    </div>

                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getRiskBadgeClasses(result.riskLevel)}`}>
                      {result.riskLevel} RISK
                    </span>

                    {/* Trend Badge */}
                    {getTrendBadge(trendAnalysis.trend, trendAnalysis.scoreChange)}

                    {result.requiresHumanReview ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md">
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        Human Review: Yes
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-50 text-slate-600 border border-slate-200 px-2 py-0.5 rounded-md">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Human Review: No
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    {/* Score comparison */}
                    <div className="text-right">
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="text-[10px] text-slate-400">Current Score</div>
                          <div className="text-sm font-extrabold text-slate-900">
                            {result.distressScore}<span className="text-[10px] text-slate-400 font-normal"> / 100</span>
                          </div>
                        </div>

                        {trendAnalysis.previousScore !== null && (
                          <div className="border-l border-slate-200 pl-2 text-left">
                            <div className="text-[10px] text-slate-400">Previous</div>
                            <div className="text-xs font-semibold text-slate-600">
                              {trendAnalysis.previousScore}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-14 bg-slate-100 h-2 rounded-full overflow-hidden hidden sm:block">
                      <div 
                        className={`h-full rounded-full ${
                          result.distressScore >= 80 ? 'bg-rose-500' :
                          result.distressScore >= 60 ? 'bg-orange-500' :
                          result.distressScore >= 35 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, result.distressScore))}%` }}
                      />
                    </div>

                    <div className="text-[11px] text-slate-500 hidden sm:flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{new Date(evaluatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                    </div>

                    <button 
                      type="button"
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                      aria-label="Toggle SHAP breakdown"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded "Why this score?" / SHAP & Longitudinal History Breakdown */}
                {isExpanded && (
                  <div className="p-4 pt-0 border-t border-slate-100 space-y-4">
                    {/* Longitudinal Risk History Timeline */}
                    {trendAnalysis.riskHistory.length > 0 && (
                      <div className="mt-3 p-3 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <History className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Recent Longitudinal Evaluation History</span>
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {trendAnalysis.riskHistory.length} recorded session(s)
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {trendAnalysis.riskHistory.map((item, idx) => (
                            <div 
                              key={idx}
                              className={`px-2.5 py-1 rounded-lg border text-xs font-mono flex items-center gap-1.5 bg-white ${
                                idx === 0 ? 'border-indigo-400 ring-1 ring-indigo-200 shadow-2xs font-bold' : 'border-slate-200 text-slate-600'
                              }`}
                            >
                              <span>{item.distressScore}/100</span>
                              <span className={`text-[9px] px-1.5 py-0.2 rounded font-sans font-semibold ${getRiskBadgeClasses(item.riskLevel)}`}>
                                {item.riskLevel}
                              </span>
                              <span className="text-[9px] text-slate-400 font-sans">
                                {new Date(item.evaluatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                              </span>
                              {idx === 0 && <span className="text-[9px] text-indigo-600 font-sans font-bold">(Latest)</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-indigo-600" />
                        <h3 className="text-xs font-bold text-slate-900">
                          Why this score? — SHAP Feature Attribution Breakdown
                        </h3>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Ordered by strongest contributing driver
                      </span>
                    </div>

                    {/* SHAP Feature Contribution List */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {sortedShap.map((item) => (
                        <div 
                          key={item.feature}
                          className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">
                              {item.displayName || item.feature}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-mono font-bold ${
                                item.contribution > 0 ? 'text-rose-600' :
                                item.contribution < 0 ? 'text-emerald-600' : 'text-slate-500'
                              }`}>
                                {item.contribution > 0 ? `+${item.contribution}` : item.contribution}
                              </span>
                              {getDirectionBadge(item.direction)}
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            "{item.explanation}"
                          </p>

                          {item.rawValue && item.baselineValue && (
                            <div className="text-[10px] text-slate-400 font-mono pt-0.5 flex items-center justify-between border-t border-slate-50">
                              <span>Observed: <strong>{item.rawValue}</strong></span>
                              <span>Baseline: <strong>{item.baselineValue}</strong></span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Recommended Casework Action & Human Verification Hook */}
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-800 block">
                          Model Casework Recommendation:
                        </span>
                        <p className="text-slate-600">
                          {result.recommendedAction}
                        </p>
                      </div>

                      {onSelectCase && (
                        <button
                          type="button"
                          onClick={() => onSelectCase(c)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg text-xs shrink-0 transition-colors shadow-xs"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Open Case Detail & Verification</span>
                          <ExternalLink className="w-3 h-3 ml-0.5 text-slate-400" />
                        </button>
                      )}
                    </div>

                    {/* Non-diagnostic model transparency disclaimer */}
                    <p className="text-[10px] text-slate-400 leading-relaxed italic">
                      Note: {result.modelMetadata.disclaimer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
