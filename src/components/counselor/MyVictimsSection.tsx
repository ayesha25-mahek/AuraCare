import React, { useState, useMemo, useEffect } from 'react';
import { 
  Users, 
  UserCheck, 
  ShieldAlert, 
  ArrowLeft, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Activity, 
  Lock, 
  PhoneCall, 
  MessageSquare,
  ChevronRight,
  Info,
  Send,
  User,
  Bot
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AUTHORIZED_VICTIMS, AuthorizedVictim, findAuthorizedVictimById } from '../../config/authorizedAccounts';
import { victimActivityService, StoredChatMessage, AnalysisTimelineEvent } from '../../services/victimActivityService';
import { XGBoostDistressScoreResult } from '../../types';

export const MyVictimsSection: React.FC = () => {
  const { currentRole, caseload, cases } = useApp();
  const [selectedVictim, setSelectedVictim] = useState<AuthorizedVictim | null>(null);

  // Derive active assigned victims for the authenticated counselor
  const assignedVictims: AuthorizedVictim[] = useMemo(() => {
    const activeAssignments = caseload.filter(c => c.status === 'active');
    
    return activeAssignments.map(assignment => {
      const vId = assignment.victimId;
      const authV = findAuthorizedVictimById(vId);
      if (authV) return authV;

      const caseMatch = cases.find(c => 
        c.id.toLowerCase() === vId.toLowerCase() || 
        c.victimAlias.toLowerCase() === vId.toLowerCase()
      );

      return {
        id: vId,
        name: caseMatch?.victimAlias || `Victim (${vId.slice(0, 6)})`,
        email: `${vId.slice(0, 8)}@auracare.org`,
        role: 'victim' as const,
        category: ((caseMatch as any)?.category || 'Category A') as 'Category A' | 'Category B' | 'Category C',
        caseId: caseMatch?.caseId || `CASE-${vId.slice(0, 6).toUpperCase()}-01`
      };
    });
  }, [caseload, cases]);

  // Load chat messages and timeline events for the selected victim
  const victimChatMessages: StoredChatMessage[] = useMemo(() => {
    if (!selectedVictim) return [];
    return victimActivityService.getChatMessages(selectedVictim.id);
  }, [selectedVictim]);

  const victimTimelineEvents: AnalysisTimelineEvent[] = useMemo(() => {
    if (!selectedVictim) return [];
    return victimActivityService.getTimelineEvents(selectedVictim.id);
  }, [selectedVictim]);

  const victimDistressScore: XGBoostDistressScoreResult = useMemo(() => {
    if (selectedVictim) {
      return victimActivityService.evaluateVictimDistress(selectedVictim.id);
    }
    if (assignedVictims.length > 0) {
      return victimActivityService.evaluateVictimDistress(assignedVictims[0].id);
    }
    return victimActivityService.evaluateVictimDistress(AUTHORIZED_VICTIMS[0]?.id || '');
  }, [selectedVictim, assignedVictims]);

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

  const formatEventTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} • ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return isoString;
    }
  };

  // If a victim is selected, render the VICTIM ANALYSIS VIEW
  if (selectedVictim) {
    const isHighOrCritical = victimDistressScore.riskLevel === 'CRITICAL' || victimDistressScore.riskLevel === 'HIGH';
    const lastEvalTime = victimTimelineEvents[0]?.time || new Date().toISOString();

    return (
      <div className="space-y-6 animate-in fade-in duration-200">
        {/* Back Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSelectedVictim(null)}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Victims List</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Authorized Counselor Clinical Analysis</span>
          </div>
        </div>

        {/* Selected Victim Header Summary Card */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-950">
                  Victim Analysis — {selectedVictim.name}
                </h1>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                  {selectedVictim.category}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold font-mono">
                  {selectedVictim.caseId}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Email: <strong className="text-slate-700">{selectedVictim.email}</strong> • Authenticated Supabase UUID: <span className="font-mono text-slate-600">{selectedVictim.id}</span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-3 py-1 rounded-lg border ${getRiskBadgeClasses(victimDistressScore.riskLevel)}`}>
                {victimDistressScore.riskLevel} RISK
              </span>
            </div>
          </div>

          {/* 4 Summary Status Indicators */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium block">Current Distress Score</span>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {victimDistressScore.distressScore} <span className="text-xs font-normal text-slate-400">/ 100</span>
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">XGBoost statistical score</span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium block">Human Review Status</span>
              <div className="mt-1">
                {isHighOrCritical ? (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-700 text-xs">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    Human review required
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Routine monitoring
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">Clinical governance</span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium block">Urgent Support Status</span>
              <div className="mt-1">
                {isHighOrCritical ? (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-700 text-xs">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                    Urgent human support recommended
                  </span>
                ) : (
                  <span className="text-slate-700 font-medium text-xs">
                    No immediate crisis detected
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">Safety-risk protocol</span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium block">Last Evaluated</span>
              <div className="mt-1 text-xs font-bold text-slate-900 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>{formatEventTime(lastEvalTime)}</span>
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">Session timestamp</span>
            </div>
          </div>

          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>Non-Diagnostic Governance Directive:</strong> AI observations are statistical indicators. All clinical decisions require verified human review.
            </span>
          </div>
        </div>

        {/* Live Chat Transcript Section */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {selectedVictim.name}'s Conversation History with AURA AI
                </h2>
                <p className="text-xs text-slate-500">
                  Direct encrypted transcripts linked to Supabase User UUID: {selectedVictim.id}
                </p>
              </div>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {victimChatMessages.length} message{victimChatMessages.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="p-4 space-y-3 max-h-80 overflow-y-auto bg-slate-50/30">
            {victimChatMessages.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No chat messages recorded yet for {selectedVictim.name}.
              </p>
            ) : (
              victimChatMessages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex items-start gap-2.5 text-xs ${
                    msg.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.sender === 'aura' && (
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div className={`max-w-[75%] rounded-xl p-3 space-y-1 ${
                    msg.sender === 'user' 
                      ? 'bg-blue-600 text-white rounded-tr-xs' 
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-xs shadow-xs'
                  }`}>
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-75">
                      <span className="font-semibold">
                        {msg.sender === 'user' ? selectedVictim.name : 'AURA CARE'}
                      </span>
                      <span>{msg.timestamp}</span>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    {msg.groundedSource && msg.sender === 'aura' && (
                      <span className="text-[10px] text-slate-400 block pt-1 border-t border-slate-100">
                        Source: {msg.groundedSource}
                      </span>
                    )}
                  </div>

                  {msg.sender === 'user' && (
                    <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                      {selectedVictim.name.charAt(0)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chronological Analysis Timeline Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Longitudinal Interaction & Analysis Timeline — {selectedVictim.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Chronological record of voice calls, chat sessions, check-ins, and safety evaluations.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono">Newest events first</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Risk Level</th>
                  <th className="px-4 py-3">Distress Score</th>
                  <th className="px-4 py-3 min-w-[280px]">AI Summary</th>
                  <th className="px-4 py-3">Urgent Support</th>
                  <th className="px-4 py-3">Human Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {victimTimelineEvents.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5 font-mono text-slate-600 whitespace-nowrap">
                      {formatEventTime(evt.time)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                        evt.source === 'VOICE' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                        evt.source === 'CHAT' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                        evt.source === 'CHECK_IN' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {evt.source === 'VOICE' && <PhoneCall className="w-2.5 h-2.5" />}
                        {evt.source === 'CHAT' && <MessageSquare className="w-2.5 h-2.5" />}
                        {evt.source === 'CHECK_IN' && <CheckCircle2 className="w-2.5 h-2.5" />}
                        {evt.source === 'DISTRESS_EVAL' && <Activity className="w-2.5 h-2.5" />}
                        {evt.source}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getRiskBadgeClasses(evt.riskLevel)}`}>
                        {evt.riskLevel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-slate-800">
                      {evt.distressScore} <span className="text-[10px] text-slate-400 font-normal">/ 100</span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 leading-relaxed">
                      <div className="space-y-0.5">
                        <p className="font-sans text-xs">"{evt.aiSummary}"</p>
                        <span className="text-[10px] text-slate-400 italic block">
                          AI-generated summary
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {evt.urgentSupport ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          YES
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">No</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {evt.humanReview ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                          <UserCheck className="w-3 h-3 text-rose-600" />
                          YES
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">No</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Default: Render "MY VICTIMS" Table View
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden space-y-4">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 border border-blue-100 rounded-xl text-blue-600">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              My Victims
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Authorized Counselor Caseload. Click a victim to inspect their live conversation, activity timeline, and distress analysis.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono bg-white px-3 py-1.5 rounded-xl border border-slate-200">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>Role-Protected Counselor Access Active</span>
        </div>
      </div>

      {/* Victims Table */}
      <div className="p-5 pt-0">
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Victim Name</th>
                <th className="px-5 py-3.5">Case Category</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Password Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignedVictims.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    <p className="font-semibold text-slate-700">No victims currently assigned to your active caseload</p>
                    <p className="text-[11px] text-slate-400 mt-1">Select a victim in Check-In Monitoring and click "Add victim" to add them to your caseload.</p>
                  </td>
                </tr>
              ) : (
                assignedVictims.map((victim) => (
                  <tr 
                    key={victim.id} 
                    onClick={() => setSelectedVictim(victim)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors group"
                  >
                    <td className="px-5 py-4 font-bold text-slate-900 group-hover:text-blue-700 transition-colors flex items-center gap-2">
                      <span className="underline decoration-slate-300 underline-offset-2 group-hover:decoration-blue-600">
                        {victim.name}
                      </span>
                      <span className="text-[10px] bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded-md font-sans">
                        {victim.caseId}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium text-[11px]">
                        {victim.category}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-600 font-medium">
                      {victim.email}
                    </td>
                    <td className="px-5 py-4 font-mono text-slate-400">
                      ••••••••
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVictim(victim);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                      >
                        <span>View Analysis</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
