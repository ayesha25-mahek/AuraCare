import React, { useState } from 'react';
import { 
  ListOrdered, 
  Search, 
  Filter, 
  ChevronRight, 
  AlertTriangle, 
  ShieldAlert, 
  Clock, 
  Flame,
  Activity
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';
import { CaseItem } from '../../types';
import { EmergencyMonitoringPanel } from './EmergencyMonitoringPanel';

interface PriorityQueueViewProps {
  onSelectCase: (caseItem: CaseItem, emergencyReq?: any) => void;
}

export const PriorityQueueView: React.FC<PriorityQueueViewProps> = ({ onSelectCase }) => {
  const { cases } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'urgent' | 'concerning' | 'changing'>('all');

  const urgentCases = cases.filter(c => c.urgentEscalation || (c.patternStatus || c.status) === 'concerning_trend');
  const changingCases = cases.filter(c => (c.patternStatus || c.status) === 'changing');

  const sortedAndFilteredCases = cases
    .filter(c => {
      const currentStat = c.patternStatus || c.status || 'stable';
      const matchesSearch = c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.victimAlias.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.district.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;

      if (filterMode === 'urgent') return c.urgentEscalation;
      if (filterMode === 'concerning') return currentStat === 'concerning_trend';
      if (filterMode === 'changing') return currentStat === 'changing';
      return true;
    })
    .sort((a, b) => {
      // Prioritize urgent escalations, then concerning trends, then changing, then priorityScore
      if (a.urgentEscalation && !b.urgentEscalation) return -1;
      if (!a.urgentEscalation && b.urgentEscalation) return 1;
      const priority: Record<string, number> = { concerning_trend: 3, changing: 2, stable: 1 };
      const statA = a.patternStatus || a.status || 'stable';
      const statB = b.patternStatus || b.status || 'stable';
      if (priority[statB] !== priority[statA]) {
        return (priority[statB] || 0) - (priority[statA] || 0);
      }
      return (b.priorityScore || 0) - (a.priorityScore || 0);
    });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ListOrdered className="w-6 h-6 text-rose-600" />
            <h1 className="text-xl font-bold text-slate-950">Priority Triage & Urgency Queue</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Prioritized clinical casework feed sorting active cases by safety urgency, emergency fast-path requests, 
            and multi-signal baseline divergence.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2 text-xs font-semibold text-rose-900 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-rose-600" />
            <span>High Priority Attention: {urgentCases.length} Cases</span>
          </div>
        </div>
      </div>

      {/* Emergency Fast-Path Alerts Casework Panel */}
      <EmergencyMonitoringPanel cases={cases} onSelectCase={onSelectCase} />

      {/* Filter Tabs & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterMode === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Priority Queue ({cases.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('urgent')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              filterMode === 'urgent'
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            Urgent Escalations ({cases.filter(c => c.urgentEscalation).length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('concerning')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterMode === 'concerning'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            Concerning Trends ({cases.filter(c => (c.patternStatus || c.status) === 'concerning_trend').length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('changing')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterMode === 'changing'
                ? 'bg-blue-600 text-white'
                : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200'
            }`}
          >
            Changing Baseline ({changingCases.length})
          </button>
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search priority queue..."
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-xl border border-slate-300 focus:border-blue-600 outline-hidden"
          />
        </div>
      </div>

      {/* Priority Triage Casework Queue Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Priority Clinical Triage Casework Queue</h2>
            <p className="text-xs text-slate-500">Ordered strictly by multi-signal risk severity and time-critical needs</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">Sorted by Clinical Urgency</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Anonymous Case ID</th>
                <th className="px-5 py-3">Complainant Alias</th>
                <th className="px-5 py-3">Pattern Status</th>
                <th className="px-5 py-3">Priority Score</th>
                <th className="px-5 py-3">Last Check-In</th>
                <th className="px-5 py-3">Correlated Shift Signals</th>
                <th className="px-5 py-3 text-right">Human Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedAndFilteredCases.map((c) => (
                <tr 
                  key={c.id} 
                  onClick={() => onSelectCase(c)}
                  className={`hover:bg-slate-50/80 cursor-pointer transition-colors ${
                    c.urgentEscalation ? 'bg-rose-50/40' : ''
                  }`}
                >
                  <td className="px-5 py-4 font-mono font-bold text-slate-900 flex items-center gap-2">
                    <span>{c.id}</span>
                    {c.urgentEscalation && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white px-2 py-0.5 rounded-full animate-pulse">
                        URGENT
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 font-semibold text-slate-800">
                    {c.victimAlias}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={c.patternStatus || c.status || 'stable'} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div 
                          className={`h-full ${
                            c.priorityScore > 70 ? 'bg-rose-500' : c.priorityScore > 40 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(c.priorityScore, 100)}%` }}
                        />
                      </div>
                      <span className="font-bold text-slate-700">{c.priorityScore}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {new Date(c.lastCheckInDate || c.lastCheckIn || new Date().toISOString()).toLocaleDateString([], { month: 'short', day: 'numeric' })} • {new Date(c.lastCheckInDate || c.lastCheckIn || new Date().toISOString()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {(c.signalsObserved || []).slice(0, 2).map((sig, i) => (
                        <span key={i} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                          {sig}
                        </span>
                      ))}
                      {(c.signalsObserved || []).length > 2 && (
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1 py-0.5 rounded">
                          +{(c.signalsObserved || []).length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCase(c);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      <span>Review Case</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
