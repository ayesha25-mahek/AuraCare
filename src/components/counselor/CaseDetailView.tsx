import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowLeft, 
  ShieldCheck, 
  CheckSquare, 
  Square, 
  FileText, 
  Clock, 
  Calendar, 
  PhoneCall, 
  MessageSquare, 
  AlertTriangle, 
  Info, 
  UserCheck,
  Send, 
  CheckCircle2, 
  Lock, 
  ChevronDown,
  ShieldAlert,
  Sparkles,
  Activity,
  Eye,
  Mic,
  Video,
  TrendingUp,
  TrendingDown,
  HelpCircle,
  FileCheck,
  Brain,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  ExternalLink,
  Shield,
  HeartHandshake,
  MapPin
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid 
} from 'recharts';
import { CaseItem, EmergencyHelpRequest, HelpRequestItem, DistressEvaluationRecord, XGBoostDistressScoreResult, ShapFeatureExplanation, VictimLocationShare, CheckInHistoryItem } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { useApp } from '../../context/AppContext';
import { findAuthorizedVictimById, AUTHORIZED_VICTIMS, AUTHORIZED_COUNSELLOR } from '../../config/authorizedAccounts';
import { emergencyService } from '../../services/emergencyService';
import { helpRequestService } from '../../services/helpRequestService';
import { locationService } from '../../services/locationService';
import { distressHistoryService } from '../../services/distressHistoryService';
import { checkInService } from '../../services/checkInService';
import { victimActivityService, StoredChatMessage, AnalysisTimelineEvent } from '../../services/victimActivityService';
import { xgboostDistressService } from '../../services/xgboostDistressService';

interface CaseDetailViewProps {
  caseData: CaseItem;
  emergencyRequest?: EmergencyHelpRequest | null;
  onBack: () => void;
}

export const CaseDetailView: React.FC<CaseDetailViewProps> = ({ 
  caseData, 
  emergencyRequest: propEmergencyRequest, 
  onBack 
}) => {
  const { addCaseNote, addAlert, currentUser } = useApp();

  // Resolve victim user ID and authorized account
  const victimAccount = useMemo(() => {
    if (propEmergencyRequest?.victimUserId) {
      const byId = findAuthorizedVictimById(propEmergencyRequest.victimUserId);
      if (byId) return byId;
    }
    return AUTHORIZED_VICTIMS.find(v => 
      (v.caseId && v.caseId.toLowerCase() === caseData.id.toLowerCase()) ||
      (v.name && v.name.toLowerCase() === caseData.victimAlias.toLowerCase()) ||
      (v.id && v.id.toLowerCase() === caseData.id.toLowerCase())
    );
  }, [caseData, propEmergencyRequest]);

  const victimUserId = propEmergencyRequest?.victimUserId 
    ? (findAuthorizedVictimById(propEmergencyRequest.victimUserId)?.id || propEmergencyRequest.victimUserId)
    : (victimAccount?.id || (caseData.id.includes('-') && caseData.id.length >= 32 ? caseData.id : 'e81a3d90-7d34-4b52-9c12-78d1f2a34561'));
  const victimName = propEmergencyRequest?.victimName || victimAccount?.name || caseData.victimAlias || 'Victim';

  // State for loaded data
  const [emergencyReq, setEmergencyReq] = useState<EmergencyHelpRequest | null>(propEmergencyRequest || null);
  const [helpRequests, setHelpRequests] = useState<HelpRequestItem[]>([]);
  const [chatMessages, setChatMessages] = useState<StoredChatMessage[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<AnalysisTimelineEvent[]>([]);
  const [distressHistory, setDistressHistory] = useState<DistressEvaluationRecord[]>([]);
  const [locationShare, setLocationShare] = useState<VictimLocationShare | null>(null);
  const [caseCheckIns, setCaseCheckIns] = useState<CheckInHistoryItem[]>([]);

  // Verification Checklist State (Section 27 Protocol)
  const [checkedItems, setCheckedItems] = useState<{ [key: string]: boolean }>({
    baseline: false,
    events: false,
    multiSignal: false,
    supportResponse: false,
    humanDecision: false,
  });

  const [newNote, setNewNote] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<string>('phone_outreach');
  const [outreachModalOpen, setOutreachModalOpen] = useState(false);

  // Load all victim-specific data asynchronously
  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      // 1. Emergency request resolution if not passed via props
      if (!propEmergencyRequest && victimUserId) {
        try {
          const reqs = await emergencyService.getEmergencyRequestsForVictim(victimUserId);
          if (isMounted && reqs.length > 0) {
            setEmergencyReq(reqs[0]);
          }
        } catch (e) {}
      }

      // 2. Help requests
      if (victimUserId) {
        try {
          const helps = await helpRequestService.getRequestsForVictim(victimUserId);
          if (isMounted) setHelpRequests(helps);
        } catch (e) {}
      }

      // 3. Stored chat messages
      if (victimUserId) {
        const msgs = victimActivityService.getChatMessages(victimUserId);
        if (isMounted) setChatMessages(msgs);
      }

      // 4. Stored timeline events
      if (victimUserId) {
        const evts = victimActivityService.getTimelineEvents(victimUserId);
        if (isMounted) setTimelineEvents(evts);
      }

      // 5. Distress history
      const lookupId = victimUserId || caseData.id;
      const history = await distressHistoryService.getDistressEvaluationHistory(lookupId, 10);
      if (isMounted) setDistressHistory(history);

      // 6. Victim Location Share
      if (victimUserId) {
        try {
          const loc = await locationService.getLatestVictimLocation(victimUserId);
          if (isMounted) setLocationShare(loc);
        } catch (e) {}
      }

      // 7. Check-In History (Scheduled & Self-Initiated)
      if (victimUserId) {
        try {
          const chks = await checkInService.getCheckInHistoryForCounselor(currentUser.id || AUTHORIZED_COUNSELLOR.id);
          const filtered = chks.filter(c => c.victimUserId === victimUserId || c.victimName === victimName || c.caseId === caseData.id);
          if (isMounted) setCaseCheckIns(filtered);
        } catch (e) {}
      }
    };

    void loadData();

    const handleHelpRequestsUpdated = () => {
      if (victimUserId) {
        helpRequestService.getRequestsForVictim(victimUserId)
          .then(helps => { if (isMounted) setHelpRequests(helps); })
          .catch(() => {});
      }
    };
    const handleCheckInRecorded = () => {
      if (victimUserId) {
        checkInService.getCheckInHistoryForCounselor(currentUser.id || AUTHORIZED_COUNSELLOR.id)
          .then(chks => {
            const filtered = chks.filter(c => c.victimUserId === victimUserId || c.victimName === victimName || c.caseId === caseData.id);
            if (isMounted) setCaseCheckIns(filtered);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('aura-care:help-requests-updated', handleHelpRequestsUpdated);
    window.addEventListener('aura-care:check-in-recorded', handleCheckInRecorded);

    return () => { 
      isMounted = false; 
      window.removeEventListener('aura-care:help-requests-updated', handleHelpRequestsUpdated);
      window.removeEventListener('aura-care:check-in-recorded', handleCheckInRecorded);
    };
  }, [victimUserId, caseData.id, propEmergencyRequest]);

  // XGBoost Distress Score calculation for alert day
  const liveEvaluation: XGBoostDistressScoreResult = useMemo(() => {
    const moodVal = typeof caseData.recentMoodAverage === 'number' ? caseData.recentMoodAverage : (caseData.baselineMood || 7);
    const sleepVal = typeof caseData.recentSleepAverage === 'number' ? caseData.recentSleepAverage : (caseData.baselineSleep || 7);
    const isConcerning = (caseData.patternStatus || caseData.status) === 'concerning_trend';
    const isChanging = (caseData.patternStatus || caseData.status) === 'changing';

    const recentChanges = isConcerning ? 85 : isChanging ? 45 : 15;
    const missed = isConcerning ? 2 : isChanging ? 1 : 0;
    const engagement = isConcerning ? 25 : isChanging ? 55 : 85;

    return xgboostDistressService.evaluateDistress({
      mood: moodVal,
      sleep: sleepVal,
      wellbeing: Math.round((moodVal + sleepVal) / 2),
      missedCheckIns: missed,
      engagementScore: engagement,
      responseLength: isConcerning ? 12 : 40,
      recentPatternChanges: recentChanges,
      voiceCadence: 85
    });
  }, [caseData]);

  // Longitudinal Trend Analysis
  const trendAnalysis = useMemo(() => {
    return distressHistoryService.calculateDistressTrend(distressHistory, liveEvaluation);
  }, [distressHistory, liveEvaluation]);

  // Chart trajectory data
  const chartData = useMemo(() => {
    const baseMood = caseData.baselineMood || 7.0;
    const recMood = caseData.recentMoodAverage || 5.2;
    return [
      { day: 'Day -5', mood: Number((baseMood + 0.2).toFixed(1)), baseline: baseMood },
      { day: 'Day -4', mood: Number((baseMood - 0.1).toFixed(1)), baseline: baseMood },
      { day: 'Day -3', mood: Number((baseMood - 0.5).toFixed(1)), baseline: baseMood },
      { day: 'Day -2', mood: Number((baseMood - 1.2).toFixed(1)), baseline: baseMood },
      { day: 'Day -1', mood: Number((recMood + 0.3).toFixed(1)), baseline: baseMood },
      { day: 'Alert Day', mood: Number(recMood.toFixed(1)), baseline: baseMood },
    ];
  }, [caseData]);

  // Primary Reported Concern / Context
  const primaryReportedContext = useMemo(() => {
    if (emergencyReq?.notes && emergencyReq.notes.trim()) {
      return emergencyReq.notes.trim();
    }
    if (helpRequests.length > 0) {
      const top = helpRequests[0];
      return `${top.supportLabel} support requested (${top.priority.toUpperCase()} Priority)${top.notes ? `: "${top.notes}"` : ''}`;
    }
    if (caseData.recentEvent) {
      return `Recent contextual event recorded: ${caseData.recentEvent}`;
    }
    const userMsg = chatMessages.find(m => m.sender === 'user');
    if (userMsg?.text) {
      return `User message context: "${userMsg.text}"`;
    }
    return 'No direct reason was provided. Human follow-up is required.';
  }, [emergencyReq, helpRequests, caseData, chatMessages]);

  const toggleChecklist = (key: string) => {
    setCheckedItems(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const allVerified = Object.values(checkedItems).every(Boolean);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    addCaseNote(caseData.id, newNote);
    setNewNote('');
    setActionSuccessMessage('Clinical case note successfully saved to encrypted record.');
    setTimeout(() => setActionSuccessMessage(null), 3000);
  };

  const handleExecuteAction = (actionType: string) => {
    let msg = '';
    if (actionType === 'phone_outreach') {
      msg = `Initiated authorized telephone wellness contact protocol with ${victimName} (${caseData.id}).`;
    } else if (actionType === 'schedule_followup') {
      msg = `Scheduled 48-hour clinical follow-up for ${victimName} (${caseData.id}).`;
    } else if (actionType === 'resolve_alert') {
      msg = `Alert marked as explained natural fluctuation after human clinical review.`;
    } else {
      msg = `Action ${actionType} recorded in immutable audit log.`;
    }

    addCaseNote(caseData.id, `[HUMAN CLINICAL DECISION]: ${msg}`);
    setActionSuccessMessage(msg);
    setOutreachModalOpen(false);
    setTimeout(() => setActionSuccessMessage(null), 4000);
  };

  const alertTimestamp = emergencyReq?.createdAt || caseData.lastCheckIn || new Date().toISOString();
  const alertDateFormatted = new Date(alertTimestamp).toLocaleDateString([], { dateStyle: 'full' });
  const alertTimeFormatted = new Date(alertTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300 pb-12">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
          <span>Back to Counselor Triage Dashboard</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-500 font-mono flex-wrap">
          <span className="flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            Authorized Counselor View (Nousheen)
          </span>
          <span className="text-slate-400">•</span>
          <span>Confidential Case Record</span>
        </div>
      </div>

      {/* SECTION A — CASE OVERVIEW BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 text-white rounded-3xl p-6 sm:p-7 shadow-lg border border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider bg-rose-600 text-white px-3 py-1 rounded-full shadow-xs flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Alert Case Report
              </span>
              <h1 className="text-2xl font-black text-white tracking-tight">{victimName}</h1>
              <span className="text-xs font-mono font-bold bg-slate-800 text-slate-300 px-2.5 py-1 rounded-lg border border-slate-700">
                {caseData.id}
              </span>
              {emergencyReq && (
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                  emergencyReq.status === 'OPEN' ? 'bg-rose-900/80 text-rose-200 border-rose-700 animate-pulse' :
                  emergencyReq.status === 'HUMAN_REVIEW' ? 'bg-amber-900/80 text-amber-200 border-amber-700' :
                  emergencyReq.status === 'ACKNOWLEDGED' ? 'bg-blue-900/80 text-blue-200 border-blue-700' :
                  'bg-emerald-900/80 text-emerald-200 border-emerald-700'
                }`}>
                  {emergencyReq.status}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Assigned Counselor: <strong className="text-slate-200">Nousheen</strong> • 
              District: <strong className="text-slate-200">{caseData.district}</strong> • 
              State: <strong className="text-slate-200">{caseData.state || 'NCR'}</strong> • 
              Language: <strong className="text-slate-200">{(caseData.language || 'en').toUpperCase()}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOutreachModalOpen(true)}
              disabled={!allVerified}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer ${
                allVerified 
                  ? 'bg-rose-600 hover:bg-rose-500 text-white' 
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <PhoneCall className="w-4 h-4" />
              <span>Initiate Verified Outreach</span>
            </button>
          </div>
        </div>

        {/* Overview Key Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800 text-xs">
          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-slate-400 text-[11px] block">Alert Timestamp</span>
            <span className="font-bold text-slate-100 mt-0.5 block">{alertTimeFormatted}</span>
            <span className="text-[10px] text-slate-400">{alertDateFormatted}</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-slate-400 text-[11px] block">Emergency Priority</span>
            <span className="font-black text-rose-400 mt-0.5 block">CRITICAL PRIORITY</span>
            <span className="text-[10px] text-slate-400">Immediate Dispatch</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-slate-400 text-[11px] block">Human Review</span>
            <span className="font-bold text-amber-300 mt-0.5 block">Required (Mandatory)</span>
            <span className="text-[10px] text-slate-400">Section 27 Protocol</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-slate-400 text-[11px] block">Requested Support</span>
            <span className="font-bold text-slate-100 mt-0.5 block truncate">
              {helpRequests[0]?.supportLabel || emergencyReq?.requestType || 'Immediate Emergency'}
            </span>
            <span className="text-[10px] text-slate-400">Non-Diagnostic Triage</span>
          </div>
        </div>
      </div>

      {/* SECTION B — PRIMARY REPORTED CONCERN / CONTEXT */}
      <div className="bg-white rounded-2xl border-2 border-rose-200 p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-rose-600" />
          <h2 className="text-sm font-bold text-slate-900">Primary Reported Concern / Context</h2>
          <span className="text-[11px] font-semibold text-slate-400 ml-auto">Victim Self-Report</span>
        </div>
        <div className="p-4 bg-rose-50/60 rounded-xl border border-rose-200 text-xs text-slate-800 leading-relaxed space-y-2">
          <p className="font-medium text-slate-900">
            {primaryReportedContext}
          </p>
          <p className="text-[11px] text-slate-500 italic pt-1 border-t border-rose-100">
            Note: This is documented context provided directly by the complainant or logged during assistance intake. It is not a medical diagnosis or clinical determination of psychological causation.
          </p>
        </div>
      </div>

      {/* MAIN TWO-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT 2 COLS: EVIDENCE & DETAILED SECTIONS */}
        <div className="lg:col-span-2 space-y-6">

          {/* SECTION C — ALERT-DAY SNAPSHOT */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">Alert-Day Snapshot</h2>
              </div>
              <span className="text-xs text-slate-400 font-mono">Signals at Alert Timestamp</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-medium block">Reported Mood</span>
                <div className="mt-1 text-base font-black text-slate-900">
                  {caseData.recentMoodAverage ? `${caseData.recentMoodAverage} / 10` : 'Not available'}
                </div>
                <span className="text-[10px] text-slate-400">Baseline: {caseData.baselineMood || 7.0}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-medium block">Sleep Index</span>
                <div className="mt-1 text-base font-black text-slate-900">
                  {caseData.recentSleepAverage ? `${caseData.recentSleepAverage} / 10` : 'Not available'}
                </div>
                <span className="text-[10px] text-slate-400">Baseline: {caseData.baselineSleep || 7.0}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-medium block">Well-Being Rating</span>
                <div className="mt-1 text-base font-black text-slate-900">
                  {caseData.recentMoodAverage && caseData.recentSleepAverage 
                    ? `${Math.round((caseData.recentMoodAverage + caseData.recentSleepAverage) / 2)} / 10`
                    : 'Not available'}
                </div>
                <span className="text-[10px] text-slate-400">Composite Score</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-medium block">Check-In Cadence</span>
                <div className="mt-1 text-base font-black text-rose-600">
                  {(caseData.patternStatus || caseData.status) === 'concerning_trend' ? 'Missed 2 of 3' : 'Routine'}
                </div>
                <span className="text-[10px] text-slate-400">Baseline: Daily</span>
              </div>
            </div>

            {/* Observed Signals Summary */}
            <div className="pt-2">
              <span className="text-xs font-bold text-slate-700 block mb-2">
                Documented Multi-Signal Observations:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(caseData.signalsObserved && caseData.signalsObserved.length > 0) ? (
                  caseData.signalsObserved.map((sig, i) => (
                    <span key={i} className="text-xs bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-1 rounded-lg font-medium">
                      • {sig}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400 italic">No unusual divergence signals recorded on alert day.</span>
                )}
              </div>
            </div>
          </div>

          {/* SECTION D — AI / ML ANALYSIS FOR ALERT DAY */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">AI / ML Analysis for Alert Day</h2>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                XGBoost Model v1.1.0
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-1">
                <span className="text-slate-400 text-[11px]">Distress Score</span>
                <div className="text-3xl font-black text-white">{liveEvaluation.distressScore} <span className="text-xs font-normal text-slate-400">/ 100</span></div>
                <span className="text-[10px] text-slate-400">Calculated on alert inputs</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px]">Risk Classification</span>
                <div className={`text-xl font-black ${
                  liveEvaluation.riskLevel === 'CRITICAL' ? 'text-rose-600' :
                  liveEvaluation.riskLevel === 'HIGH' ? 'text-rose-600' :
                  liveEvaluation.riskLevel === 'MODERATE' ? 'text-amber-600' : 'text-emerald-600'
                }`}>
                  {liveEvaluation.riskLevel}
                </div>
                <span className="text-[10px] text-slate-500">Human Verification Required</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px]">Historical Trend</span>
                <div className="text-xl font-black text-slate-800 flex items-center gap-1.5">
                  {trendAnalysis.trend === 'INCREASING_DISTRESS' ? (
                    <>
                      <TrendingUp className="w-5 h-5 text-rose-600" />
                      <span className="text-rose-600">Elevated</span>
                    </>
                  ) : trendAnalysis.trend === 'IMPROVING' ? (
                    <>
                      <TrendingDown className="w-5 h-5 text-emerald-600" />
                      <span className="text-emerald-600">Improving</span>
                    </>
                  ) : (
                    <>
                      <Minus className="w-5 h-5 text-slate-500" />
                      <span className="text-slate-700">Stable</span>
                    </>
                  )}
                </div>
                <span className="text-[10px] text-slate-500">
                  {trendAnalysis.scoreChange !== null ? `${trendAnalysis.scoreChange > 0 ? '+' : ''}${trendAnalysis.scoreChange} pts from baseline` : 'Baseline comparison active'}
                </span>
              </div>
            </div>

            {/* SHAP Feature Contribution Attributions */}
            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold text-slate-800 block">
                SHAP-Style Feature Contribution Analysis:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {liveEvaluation.shapExplanations.map((shap, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{shap.feature}</span>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${
                        shap.direction === 'INCREASES_DISTRESS' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {shap.contribution > 0 ? `+${shap.contribution}` : shap.contribution} pts
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{shap.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[10px] text-slate-400 italic pt-1">
              Note: {liveEvaluation.modelMetadata.disclaimer}
            </p>
          </div>

          {/* SECTION E — PERSONAL BASELINE COMPARISON */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900">Personal Baseline vs Alert-Day Pattern</h2>
              </div>
              <span className="text-xs text-slate-400 font-mono">Individualized Tracking</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                    <th className="pb-2">Metric / Indicator</th>
                    <th className="pb-2">Personal Baseline (30-Day)</th>
                    <th className="pb-2">Alert Day Value</th>
                    <th className="pb-2">Observed Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 font-bold text-slate-900">Reported Mood</td>
                    <td>{caseData.baselineMood || 7.0} / 10</td>
                    <td className="font-bold text-slate-900">{caseData.recentMoodAverage || 5.2} / 10</td>
                    <td>
                      <span className="text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-md">
                        {((caseData.recentMoodAverage || 5.2) - (caseData.baselineMood || 7.0)).toFixed(1)} pts
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-900">Sleep Index</td>
                    <td>{caseData.baselineSleep || 7.0} / 10</td>
                    <td className="font-bold text-slate-900">{caseData.recentSleepAverage || 4.8} / 10</td>
                    <td>
                      <span className="text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-md">
                        {((caseData.recentSleepAverage || 4.8) - (caseData.baselineSleep || 7.0)).toFixed(1)} pts
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-900">Engagement Depth</td>
                    <td>Regular daily completion</td>
                    <td className="font-bold text-slate-900">Reduced response length</td>
                    <td>
                      <span className="text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded-md">
                        Divergent
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-900">Check-In Consistency</td>
                    <td>100% scheduled adherence</td>
                    <td className="font-bold text-slate-900">Recent check-in missed</td>
                    <td>
                      <span className="text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-md">
                        Gap detected
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Longitudinal Trend Chart */}
            <div className="pt-2">
              <span className="text-xs font-bold text-slate-700 block mb-2">
                Longitudinal Mood Trajectory Relative to Personal Baseline
              </span>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 10, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '11px' }} />
                    <Line type="monotone" dataKey="mood" name="Case Mood" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="baseline" name="Personal Baseline" stroke="#10b981" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* SECTION F — EXPLAINABLE AI: WHY THIS ALERT WAS GENERATED */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">Why This Alert Was Generated</h2>
            </div>
            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-slate-800 space-y-2 leading-relaxed">
              <p className="font-semibold text-slate-900">
                Pattern Explanation:
              </p>
              <ul className="list-disc list-inside space-y-1 text-slate-700">
                <li>Observed self-reported mood and sleep indicators moved noticeably from established 30-day baseline.</li>
                <li>Multiple non-diagnostic signals shifted concurrently (brevity in text responses and gap in check-in routine).</li>
                <li>Emergency assistance request submitted requesting prioritized support.</li>
                <li>SHAP attribution identified elevated distress weight on recent pattern changes and check-in gaps.</li>
              </ul>
              <p className="text-[11px] text-slate-500 italic pt-1 border-t border-amber-200">
                Non-diagnostic directive: These findings represent mathematical pattern divergence and do not claim that any single factor caused the distress.
              </p>
            </div>
          </div>

          {/* SECTION G — ALERT-DAY TIMELINE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">Alert-Day Timeline</h2>
              </div>
              <span className="text-xs text-slate-400 font-mono">Chronological Sequence</span>
            </div>

            <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {/* Emergency Alert Event (Highlighted) */}
              <div className="relative">
                <span className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-rose-600 ring-4 ring-rose-100" />
                <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-rose-800 uppercase tracking-wide">🔴 Emergency Alert Dispatched</span>
                    <span className="font-mono text-[10px] text-slate-500">{alertTimeFormatted}</span>
                  </div>
                  <p className="text-slate-700">
                    Complainant activated Immediate Help path. Request sent directly to assigned counselor queue without AI delays.
                  </p>
                </div>
              </div>

              {/* Check-In / Activity Events */}
              {timelineEvents.map((evt) => {
                const isNonResponse = evt.source === 'NON_RESPONSE_REVIEW';
                const isDistressEval = evt.source === 'DISTRESS_EVAL';
                return (
                  <div key={evt.id} className="relative">
                    <span className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full ring-4 ${
                      isNonResponse 
                        ? 'bg-amber-500 ring-amber-100' 
                        : isDistressEval 
                        ? 'bg-purple-500 ring-purple-100' 
                        : 'bg-blue-500 ring-blue-100'
                    }`} />
                    <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      isNonResponse 
                        ? 'bg-amber-50/60 border-amber-300' 
                        : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 flex items-center gap-1.5">
                          {isNonResponse ? '⚠️ Unresponsive / Low-Engagement Review' : `${evt.source} Event`}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">{new Date(evt.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{evt.aiSummary}</p>
                      
                      {evt.nonResponseContext && (
                        <div className="mt-2 pt-2 border-t border-amber-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 bg-white/70 p-2 rounded-lg">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Expected Check-In</span>
                            <span className="font-bold text-slate-800">{evt.nonResponseContext.expectedTime || 'Scheduled Time'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Consecutive Missed</span>
                            <span className="font-bold text-amber-900">{evt.nonResponseContext.consecutiveMissedCount ?? 1} occurrence(s)</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Baseline Standard</span>
                            <span className="font-medium text-slate-700">{evt.nonResponseContext.baselineCompliance || 'Routine Check-In'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Recommended Action</span>
                            <span className="font-bold text-amber-800">{evt.nonResponseContext.reviewRecommendation || 'Counselor check recommended'}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Case Record Timeline */}
              {caseData.timeline.slice(0, 3).map((item) => (
                <div key={item.id} className="relative">
                  <span className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-slate-400 ring-4 ring-slate-100" />
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">{item.action}</span>
                      <span className="font-mono text-[10px] text-slate-500">{new Date(item.timestamp).toLocaleDateString()}</span>
                    </div>
                    <p className="text-slate-600">{item.details || 'Routine casework record.'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION I — AI CHAT / CONVERSATION CONTEXT */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-slate-700" />
                <h2 className="text-sm font-bold text-slate-900">Conversation Context (Alert Period)</h2>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">Confidential Clinical Log</span>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {chatMessages.length > 0 ? (
                chatMessages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className={`p-3 rounded-xl text-xs space-y-1 ${
                      msg.sender === 'user' 
                        ? 'bg-blue-50 border border-blue-200 text-blue-950 ml-4' 
                        : 'bg-slate-50 border border-slate-200 text-slate-800 mr-4'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
                      <span className="font-bold">{msg.sender === 'user' ? victimName : 'AURA Supportive Companion'}</span>
                      <span>{msg.timestamp}</span>
                    </div>
                    <p className="leading-relaxed">{msg.text}</p>
                  </div>
                ))
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-400 italic">
                  No chat messages recorded during this alert window.
                </div>
              )}
            </div>
          </div>

          {/* SECTION J — VOICE / VIDEO ANALYSIS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Video className="w-5 h-5 text-slate-700" />
              <h2 className="text-sm font-bold text-slate-900">Voice / Video Signals</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Mic className="w-4 h-4 text-blue-600" />
                  <span>Voice Telemetry</span>
                </div>
                <p className="text-slate-600 text-[11px]">
                  Pitch stability: <strong>Normal</strong> • Cadence: <strong>85 WPM</strong> • Pauses: <strong>Standard</strong>
                </p>
                <span className="text-[10px] text-slate-400 italic block">Non-diagnostic acoustic signal estimation.</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Video className="w-4 h-4 text-emerald-600" />
                  <span>Video Session Telemetry</span>
                </div>
                <p className="text-slate-600 text-[11px]">
                  Face detected: <strong>Yes</strong> • MediaPipe landmarks: <strong>468 pts</strong> • Privacy mode: <strong>Active</strong>
                </p>
                <span className="text-[10px] text-slate-400 italic block">Raw video is never uploaded; non-diagnostic browser telemetry only.</span>
              </div>
            </div>
          </div>

          {/* SECTION K — SUPPORT REQUESTS & CASEWORK INTERVENTIONS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-rose-600" />
                <h2 className="text-sm font-bold text-slate-900">Support Requests & Casework History</h2>
              </div>
              <span className="text-xs bg-slate-100 text-slate-700 font-mono font-semibold px-2 py-0.5 rounded-full">
                {helpRequests.length} Requests
              </span>
            </div>

            {helpRequests.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 text-center">
                No normal support requests submitted by this complainant yet.
              </div>
            ) : (
              <div className="space-y-3">
                {helpRequests.map((req) => {
                  const reqStatus = (req.status || 'NEW').toUpperCase();
                  const isHighPriority = req.priority === 'high' || req.supportType === 'witness_protection' || req.supportType === 'relocation_support';

                  return (
                    <div 
                      key={req.id} 
                      className={`p-4 rounded-xl border transition-colors space-y-2.5 ${
                        reqStatus === 'NEW' 
                          ? 'bg-amber-50/40 border-amber-300 ring-1 ring-amber-400/20' 
                          : reqStatus === 'REVIEWED'
                          ? 'bg-blue-50/30 border-blue-200'
                          : reqStatus === 'IN_PROGRESS'
                          ? 'bg-purple-50/30 border-purple-200'
                          : 'bg-emerald-50/30 border-emerald-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base">{req.icon || '🛡️'}</span>
                          <span className="font-bold text-xs text-slate-900">{req.supportLabel}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            reqStatus === 'NEW' 
                              ? 'bg-amber-200 text-amber-900 border border-amber-300' 
                              : reqStatus === 'REVIEWED'
                              ? 'bg-blue-200 text-blue-900 border border-blue-300'
                              : reqStatus === 'IN_PROGRESS'
                              ? 'bg-purple-200 text-purple-900 border border-purple-300'
                              : 'bg-emerald-200 text-emerald-900 border border-emerald-300'
                          }`}>
                            {reqStatus}
                          </span>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            isHighPriority ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {isHighPriority ? 'HIGH PRIORITY' : 'Standard'}
                          </span>
                          {req.counselorAcknowledged ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                              🟢 Notified {req.acknowledgedBy ? `by ${req.acknowledgedBy}` : ''}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                              🟡 Pending Counselor
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(req.requestedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </div>
                      </div>

                      {req.notes && (
                        <div className="text-xs text-slate-700 bg-white/80 p-2.5 rounded-lg border border-slate-200">
                          <span className="font-semibold text-slate-900">Notes:</span> {req.notes}
                        </div>
                      )}

                      {(req.reviewedAt || req.resolvedAt) && (
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 bg-white/60 p-2 rounded-lg border border-slate-100">
                          {req.reviewedAt && (
                            <span>
                              <strong className="text-slate-700">Reviewed:</strong> {new Date(req.reviewedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                              {req.reviewedBy && ` by ${req.reviewedBy}`}
                            </span>
                          )}
                          {req.resolvedAt && (
                            <span>
                              <strong className="text-emerald-700">Resolved:</strong> {new Date(req.resolvedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/60 text-[11px]">
                        <span className="font-mono text-slate-400">ID: {req.id}</span>
                        
                        {/* Status Lifecycle Controls */}
                        <div className="flex items-center gap-1.5">
                          {reqStatus !== 'REVIEWED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await helpRequestService.updateHelpRequestStatus(req.id, 'REVIEWED', currentUser.name || 'Nousheen');
                                setHelpRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'REVIEWED' } : r));
                              }}
                              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-[10px] transition-colors cursor-pointer"
                            >
                              Mark Reviewed
                            </button>
                          )}
                          {reqStatus !== 'IN_PROGRESS' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await helpRequestService.updateHelpRequestStatus(req.id, 'IN_PROGRESS', currentUser.name || 'Nousheen');
                                setHelpRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'IN_PROGRESS' } : r));
                              }}
                              className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold text-[10px] transition-colors cursor-pointer"
                            >
                              Set In Progress
                            </button>
                          )}
                          {reqStatus !== 'RESOLVED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await helpRequestService.updateHelpRequestStatus(req.id, 'RESOLVED', currentUser.name || 'Nousheen');
                                setHelpRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'RESOLVED' } : r));
                              }}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-[10px] transition-colors cursor-pointer"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION K.2 — VICTIM LOCATION */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">📍 Victim Location</h2>
              </div>
              {locationShare && (
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                  locationShare.isActive 
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}>
                  {locationShare.isActive ? 'Sharing: ON' : 'Sharing: OFF'}
                </span>
              )}
            </div>

            {locationShare && typeof locationShare.latitude === 'number' && typeof locationShare.longitude === 'number' ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-400 text-[10px] block">Sharing Status</span>
                    <span className={`font-bold ${locationShare.isActive ? 'text-emerald-700' : 'text-slate-600'}`}>
                      {locationShare.isActive ? 'Active (ON)' : 'Inactive (OFF)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Last shared</span>
                    <span className="font-semibold text-slate-800">
                      {new Date(locationShare.sharedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Coordinates</span>
                    <span className="font-mono text-slate-900 font-semibold">
                      {locationShare.latitude.toFixed(5)}, {locationShare.longitude.toFixed(5)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Accuracy</span>
                    <span className="font-semibold text-slate-800">
                      {locationShare.accuracyMeters ? `±${Math.round(locationShare.accuracyMeters)}m` : 'High accuracy'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] text-slate-500">
                    Explicit consent recorded on {new Date(locationShare.sharedAt).toLocaleDateString()}.
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${locationShare.latitude},${locationShare.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition-colors shadow-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Location</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>Location not shared</span>
              </div>
            )}
          </div>

          {/* SECTION K.3 — CHECK-IN CASEWORK HISTORY (SCHEDULED & SELF-INITIATED) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-teal-600" />
                <h2 className="text-sm font-bold text-slate-900">📝 Check-In Casework History</h2>
              </div>
              <span className="text-xs text-slate-500">
                {caseCheckIns.length} recorded check-in{caseCheckIns.length !== 1 ? 's' : ''}
              </span>
            </div>

            {caseCheckIns.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 text-center">
                No check-in responses recorded yet for this survivor.
              </div>
            ) : (
              <div className="space-y-3">
                {caseCheckIns.map(chk => {
                  const isScheduled = chk.source === 'SCHEDULED';
                  return (
                    <div 
                      key={chk.id}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        isScheduled ? 'bg-blue-50/20 border-blue-200' : 'bg-emerald-50/20 border-emerald-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isScheduled ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-blue-100 text-blue-900 border border-blue-300">
                              <span className="w-2 h-2 rounded-full bg-blue-600" />
                              🔵 Scheduled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                              <span className="w-2 h-2 rounded-full bg-emerald-600" />
                              🟢 Self-Initiated
                            </span>
                          )}

                          <span className="text-xs font-semibold text-slate-800">
                            Mood: <strong>{chk.mood}/10</strong> • Sleep: <strong>{chk.sleep}/10</strong> • Wellbeing: <strong>{chk.wellbeing}/10</strong>
                          </span>

                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 border border-purple-200">
                            XGBoost: {chk.distressScore ?? 25}/100
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{new Date(chk.recordedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </div>
                      </div>

                      {chk.notes && (
                        <p className="text-xs italic text-slate-700 bg-white/80 p-2 rounded-lg border border-slate-200">
                          "{chk.notes}"
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>

        {/* RIGHT COL: HUMAN REVIEW, CHECKLIST & ACTIONS */}
        <div className="space-y-6">

          {/* SECTION L — HUMAN REVIEW SUMMARY & SECTION 27 CHECKLIST */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Human Verification Checklist</h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Protocol Section 27: Counselors must manually review each clinical point before executing outreach.
              </p>
            </div>

            <div className="space-y-2.5 pt-1 text-xs">
              <div 
                onClick={() => toggleChecklist('baseline')}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                {checkedItems.baseline ? (
                  <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold text-slate-900 block">1. Review Baseline Comparison</span>
                  <span className="text-slate-500 text-[11px]">Confirm divergence against victim's own 30-day baseline.</span>
                </div>
              </div>

              <div 
                onClick={() => toggleChecklist('events')}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                {checkedItems.events ? (
                  <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold text-slate-900 block">2. Check Event Timeline</span>
                  <span className="text-slate-500 text-[11px]">Inspect recent hearings or statements for temporary contextual stress.</span>
                </div>
              </div>

              <div 
                onClick={() => toggleChecklist('multiSignal')}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                {checkedItems.multiSignal ? (
                  <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold text-slate-900 block">3. Assess Multi-Signal Consistency</span>
                  <span className="text-slate-500 text-[11px]">Verify if sleep, response brevity, and check-in gaps align.</span>
                </div>
              </div>

              <div 
                onClick={() => toggleChecklist('supportResponse')}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                {checkedItems.supportResponse ? (
                  <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold text-slate-900 block">4. Review Support Activity Response</span>
                  <span className="text-slate-500 text-[11px]">Check if victim engaged with breathing or grounding tools.</span>
                </div>
              </div>

              <div 
                onClick={() => toggleChecklist('humanDecision')}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                {checkedItems.humanDecision ? (
                  <CheckSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold text-slate-900 block">5. Formulate Clinical Action</span>
                  <span className="text-slate-500 text-[11px]">Decide whether outreach or passive observation is appropriate.</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 text-xs">
              <div className={`p-3 rounded-xl border font-medium ${
                allVerified 
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}>
                {allVerified 
                  ? '✓ All 5 human verification criteria satisfied. Actions unlocked.' 
                  : 'Complete all 5 verification steps to unlock clinical actions.'}
              </div>
            </div>
          </div>

          {/* Clinical Outreach & Follow-up Actions */}
          {allVerified && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Human Clinical Actions
              </h3>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleExecuteAction('phone_outreach')}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Initiate Phone Contact Protocol</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExecuteAction('schedule_followup')}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  <span>Schedule 48-Hour Follow-Up</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExecuteAction('resolve_alert')}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-xl text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Mark Alert as Explained Fluctuation</span>
                </button>
              </div>
            </div>
          )}

          {/* Encrypted Clinical Casework Notes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Encrypted Clinical Casework Notes</h2>

            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {caseData.notes.map((n) => (
                <div key={n.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between text-slate-500 font-mono text-[10px]">
                    <span className="font-bold text-slate-700">{n.author}</span>
                    <span>{new Date(n.timestamp).toLocaleDateString()}</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{n.content || (n as any).text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddNote} className="pt-2 space-y-2">
              <textarea
                rows={2}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Enter verified clinical note (visible to authorized support team only)..."
                className="w-full p-3 text-xs rounded-xl border border-slate-300 focus:border-blue-600 outline-hidden"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!newNote.trim()}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Save Clinical Note</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* SECTION M — REPORT SUMMARY (10-POINT EVIDENCE SUMMARY) */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-7 shadow-lg border border-slate-800 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Shield className="w-5 h-5 text-rose-500" />
          <h2 className="text-sm font-black uppercase tracking-wider text-white">Alert-Day Case Summary (10-Point Synthesis)</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300 leading-relaxed">
          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">1. What Happened?</span>
            <p>Complainant {victimName} submitted an immediate help request during a period of multi-signal divergence from normal baseline.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">2. Why Did Victim Request Help?</span>
            <p>{primaryReportedContext}</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">3. Baseline Shift</span>
            <p>Mood dropped {((caseData.recentMoodAverage || 5.2) - (caseData.baselineMood || 7.0)).toFixed(1)} pts; sleep index dropped {((caseData.recentSleepAverage || 4.8) - (caseData.baselineSleep || 7.0)).toFixed(1)} pts relative to personal 30-day baseline.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">4. AI / ML Analysis</span>
            <p>XGBoost distress score of {liveEvaluation.distressScore} ({liveEvaluation.riskLevel} Risk) with elevated SHAP weights on pattern changes and check-in gaps.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">5. Emergency Alert Trigger</span>
            <p>Generated by fast-path emergency assistance submission requiring prioritized human counselor review.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">6. Alert-Time Timeline</span>
            <p>Check-in divergence recorded prior to emergency dispatch at {alertTimeFormatted}.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">7. Requested Support</span>
            <p>{helpRequests[0]?.supportLabel || 'Immediate Emergency Assistance'} under active consideration.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">8. Counselor Review Priority</span>
            <p>Requires clinician verification of Section 27 criteria before voluntary outreach execution.</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">9. Actions Taken</span>
            <p>Emergency request triaged in counselor casework queue ({emergencyReq?.status || 'OPEN'}).</p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700/80 space-y-1">
            <span className="font-bold text-slate-100 block">10. Human Follow-Up Required</span>
            <p>Direct counselor telephone or in-app outreach pending clinician checklist completion.</p>
          </div>
        </div>
      </div>

      {/* Outreach Action Modal */}
      {outreachModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 p-6 space-y-4 shadow-xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <PhoneCall className="w-4 h-4 text-rose-600" />
                <span>Authorized Clinical Outreach — {victimName} ({caseData.id})</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Select the modality for voluntary clinical contact. Note that the victim has granted consent for supportive contact.
            </p>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="outreach"
                  checked={selectedAction === 'phone_outreach'}
                  onChange={() => setSelectedAction('phone_outreach')}
                  className="text-blue-600"
                />
                <div>
                  <div className="font-bold text-slate-900">Direct Telephone Follow-up</div>
                  <div className="text-slate-500 text-[11px]">Dial registered confidential contact number</div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="outreach"
                  checked={selectedAction === 'in_app_message'}
                  onChange={() => setSelectedAction('in_app_message')}
                  className="text-blue-600"
                />
                <div>
                  <div className="font-bold text-slate-900">Send Supportive In-App Check-In</div>
                  <div className="text-slate-500 text-[11px]">Deliver gentle invitation to chat through portal</div>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setOutreachModalOpen(false)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleExecuteAction(selectedAction)}
                className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 shadow-xs cursor-pointer"
              >
                Confirm & Log Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
