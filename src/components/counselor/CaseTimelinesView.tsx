import React, { useState } from 'react';
import { 
  Clock, 
  Search, 
  Filter, 
  ChevronRight, 
  UserCheck, 
  ShieldAlert, 
  CheckCircle2, 
  Activity, 
  Calendar,
  Eye,
  FileText,
  User,
  Cpu
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';
import { CaseItem, CaseTimelineEvent } from '../../types';

interface CaseTimelinesViewProps {
  onSelectCase: (caseItem: CaseItem) => void;
}

interface TimelineRowItem extends CaseTimelineEvent {
  caseId: string;
  victimAlias: string;
}

export const CaseTimelinesView: React.FC<CaseTimelinesViewProps> = ({ onSelectCase }) => {
  const { cases } = useApp();
  const [selectedCaseFilter, setSelectedCaseFilter] = useState<string>('all');
  const [actorRoleFilter, setActorRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Collect all timeline events across cases
  const allTimelineEvents: TimelineRowItem[] = cases.flatMap(c => 
    (c.timeline || []).map(t => ({
      ...t,
      caseId: c.id,
      victimAlias: c.victimAlias
    }))
  ).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const filteredTimeline = allTimelineEvents.filter(event => {
    if (selectedCaseFilter !== 'all' && event.caseId !== selectedCaseFilter) {
      return false;
    }
    if (actorRoleFilter !== 'all' && event.actorRole.toLowerCase() !== actorRoleFilter.toLowerCase()) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        event.action.toLowerCase().includes(q) ||
        event.actor.toLowerCase().includes(q) ||
        event.victimAlias.toLowerCase().includes(q) ||
        event.caseId.toLowerCase().includes(q) ||
        (event.details && event.details.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Longitudinal Case Timelines</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Chronological multi-case record of check-in completions, pattern shifts, counselor outreach, 
            and clinical intervention actions.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2 text-xs font-semibold text-blue-900">
            Total Timeline Events: {allTimelineEvents.length}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-500 font-medium">Case:</span>
            <select
              value={selectedCaseFilter}
              onChange={(e) => setSelectedCaseFilter(e.target.value)}
              className="text-xs border border-slate-300 rounded-xl px-3 py-1.5 bg-white text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Complainants ({cases.length})</option>
              {cases.map(c => (
                <option key={c.id} value={c.id}>
                  {c.victimAlias} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Actor:</span>
            <select
              value={actorRoleFilter}
              onChange={(e) => setActorRoleFilter(e.target.value)}
              className="text-xs border border-slate-300 rounded-xl px-3 py-1.5 bg-white text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Actors</option>
              <option value="counselor">Counselor</option>
              <option value="system">System / Engine</option>
              <option value="victim">Complainant</option>
            </select>
          </div>
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search timeline events..."
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-xl border border-slate-300 focus:border-blue-600 outline-hidden"
          />
        </div>
      </div>

      {/* Timeline Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Chronological Event Stream</h2>
          <span className="text-xs text-slate-400 font-mono">{filteredTimeline.length} Entries</span>
        </div>

        <div className="p-6">
          {filteredTimeline.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No timeline events found matching your criteria.
            </div>
          ) : (
            <div className="relative border-l-2 border-slate-200 ml-4 space-y-6">
              {filteredTimeline.map((item) => {
                const matchedCase = cases.find(c => c.id === item.caseId);
                const isCounselor = item.actorRole.toLowerCase() === 'counselor';
                const isSystem = item.actorRole.toLowerCase() === 'system';

                return (
                  <div key={item.id} className="relative pl-6 group">
                    {/* Timeline Node Bullet */}
                    <div className={`absolute -left-2.5 top-1.5 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center shadow-xs ${
                      isCounselor 
                        ? 'bg-blue-600 text-white' 
                        : isSystem 
                        ? 'bg-purple-600 text-white' 
                        : 'bg-emerald-600 text-white'
                    }`}>
                      {isCounselor ? (
                        <User className="w-2.5 h-2.5" />
                      ) : isSystem ? (
                        <Cpu className="w-2.5 h-2.5" />
                      ) : (
                        <Activity className="w-2.5 h-2.5" />
                      )}
                    </div>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 transition-all hover:shadow-xs hover:border-slate-300">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-slate-900">{item.action}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isCounselor 
                              ? 'bg-blue-100 text-blue-800' 
                              : isSystem 
                              ? 'bg-purple-100 text-purple-800' 
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {item.actor} ({item.actorRole})
                          </span>
                          <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono font-bold">
                            {item.caseId} ({item.victimAlias})
                          </span>
                          <span className="text-[10px] bg-white border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-semibold">
                            {item.status}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(item.timestamp).toLocaleString()}
                          </span>
                          {matchedCase && (
                            <button
                              type="button"
                              onClick={() => onSelectCase(matchedCase)}
                              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-semibold px-2 py-1 bg-white hover:bg-blue-50 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View Case</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {item.details && (
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {item.details}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
