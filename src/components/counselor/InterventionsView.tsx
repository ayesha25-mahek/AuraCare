import React, { useState } from 'react';
import { 
  FileText, 
  Plus, 
  Clock, 
  UserCheck, 
  ShieldCheck, 
  CheckCircle2, 
  HeartHandshake, 
  ChevronRight, 
  Eye, 
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CaseItem } from '../../types';

interface InterventionsViewProps {
  onSelectCase: (caseItem: CaseItem) => void;
}

export const InterventionsView: React.FC<InterventionsViewProps> = ({ onSelectCase }) => {
  const { cases, recordIntervention, currentUser } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state
  const [selectedCaseId, setSelectedCaseId] = useState(cases[0]?.id || 'CASE-AYESHA-01');
  const [actionCategory, setActionCategory] = useState('Telephonic Welfare Outreach');
  const [clinicalNotes, setClinicalNotes] = useState('');

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicalNotes.trim()) return;

    recordIntervention(selectedCaseId, actionCategory, clinicalNotes.trim());
    setClinicalNotes('');
    setShowAddModal(false);
  };

  // Collect all recorded interventions across cases
  const allInterventions = cases.flatMap(c => 
    (c.timeline || [])
      .filter(t => t.actorRole.toLowerCase() === 'counselor' || t.action.toLowerCase().includes('follow-up') || t.action.toLowerCase().includes('referral') || t.action.toLowerCase().includes('intervention'))
      .map(t => ({
        ...t,
        caseId: c.id,
        victimAlias: c.victimAlias,
        district: c.district
      }))
  ).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FileText className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Intervention Records & Clinical Actions</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Immutable log of verified human-in-the-loop counselor actions, safe housing referrals, 
            legal aid coordination, and psycho-social interventions.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Clinical Intervention</span>
          </button>
        </div>
      </div>

      {/* Record Intervention Form Modal */}
      {showAddModal && (
        <div className="bg-blue-50/50 border-2 border-blue-300 rounded-2xl p-6 shadow-xs animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-blue-600" />
              <span>Log Clinical Action / Supportive Intervention</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="text-slate-400 hover:text-slate-600 text-xs font-semibold px-2 py-1"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleRecord} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Complainant Case</label>
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                >
                  {cases.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.victimAlias} ({c.id}) - {c.district}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Intervention Category</label>
                <select
                  value={actionCategory}
                  onChange={(e) => setActionCategory(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                >
                  <option value="Telephonic Welfare Outreach">Telephonic Welfare Outreach & Check-in</option>
                  <option value="Legal Aid & Advocate Referral">Legal Aid & Advocate Referral (NALSA)</option>
                  <option value="Witness Protection Coordination">Witness Protection & Safe Housing Request</option>
                  <option value="Grounding & Emotional Regulation Session">Grounding & Emotional Regulation Session</option>
                  <option value="Court Accompaniment Planning">Court Accompaniment Planning</option>
                  <option value="Emergency Medical Consultation">Emergency Medical Consultation Referral</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Clinical Rationale & Action Details</label>
              <textarea
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                rows={3}
                placeholder="Document the exact clinical observation, communication with complainant, actions executed, and next review milestone..."
                className="w-full text-xs border border-slate-300 rounded-xl p-3 bg-white text-slate-800"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                Save Intervention
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interventions Records Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Executed Clinical Interventions Feed</h2>
            <p className="text-xs text-slate-500">Verified counselor actions logged with non-diagnostic rationale</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">{allInterventions.length} Documented</span>
        </div>

        <div className="divide-y divide-slate-100">
          {allInterventions.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No clinical interventions recorded yet.
            </div>
          ) : (
            allInterventions.map((item) => {
              const matchedCase = cases.find(c => c.id === item.caseId);
              return (
                <div key={item.id} className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                        {item.caseId}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        ({item.victimAlias})
                      </span>
                      <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-bold">
                        {item.actor} (Counselor)
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        {item.status}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900">{item.action}</h3>
                    {item.details && (
                      <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                        {item.details}
                      </p>
                    )}

                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Logged at: {new Date(item.timestamp).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {matchedCase && (
                      <button
                        type="button"
                        onClick={() => onSelectCase(matchedCase)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Open Case File</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
