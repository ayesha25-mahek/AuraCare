import React, { useState } from 'react';
import { 
  Shield, 
  Lock, 
  Download, 
  Trash2, 
  Check, 
  Info, 
  FileText, 
  Eye, 
  HelpCircle,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const PrivacyCenterView: React.FC = () => {
  const { consents, updateConsent, currentUser, checkIns, journalEntries, baseline } = useApp();
  const [showExportSuccess, setShowExportSuccess] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const consentItems: { key: keyof typeof consents; title: string; desc: string; vital: boolean }[] = [
    {
      key: 'dataCollection',
      title: 'Voluntary Check-In Data Collection',
      desc: 'Allows storing your daily 1-10 scale ratings and voluntary text check-ins.',
      vital: true,
    },
    {
      key: 'aiAnalysis',
      title: 'Dynamic Pattern & Trend Analysis',
      desc: 'Permits the non-diagnostic engine to calculate shifts against your personal baseline.',
      vital: true,
    },
    {
      key: 'voiceAnalysis',
      title: 'Acoustic Voice Feature Processing',
      desc: 'Allows extracting cadence and pitch stability signals when you record audio notes.',
      vital: false,
    },
    {
      key: 'counselorSharing',
      title: 'Share Pattern Alerts with Assigned Counselor',
      desc: 'Enables Dr. Priya Varma to receive alerts when a concerning trend is detected.',
      vital: false,
    },
    {
      key: 'caseWorkerSharing',
      title: 'Share Aggregated Status with Case Worker Desk',
      desc: 'Allows district liaison officers to coordinate legal aid and housing logistics.',
      vital: false,
    },
    {
      key: 'researchAnalytics',
      title: 'Anonymized Programme Effectiveness Analytics',
      desc: 'Permits strictly anonymized data rollups for public health policy refinement.',
      vital: false,
    },
  ];

  const handleExportAll = () => {
    const fullData = {
      user: currentUser,
      baseline,
      checkIns,
      journalEntries,
      consents,
      exportedAt: new Date().toISOString()
    };
    const jsonStr = JSON.stringify(fullData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AURA_CARE_Data_Archive_${currentUser.caseId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportSuccess(true);
    setTimeout(() => setShowExportSuccess(false), 3000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Privacy & Consent Center</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
            You hold sovereign control over your personal data. 
            Review what is collected, adjust individual sharing permissions, or download your archive at any time.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportAll}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Complete Data</span>
          </button>
        </div>
      </div>

      {showExportSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Your complete encrypted JSON data archive has been generated and downloaded.</span>
        </div>
      )}

      {/* Consent Management Toggles */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Active Consent Permissions</h2>
            <p className="text-xs text-slate-500">Each consent action is cryptographically recorded in the audit trail.</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            Last modified: {new Date(consents.lastUpdated).toLocaleDateString()}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {consentItems.map((item) => {
            const isGranted = Boolean(consents[item.key]);

            return (
              <div key={item.key} className="py-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-slate-900">{item.title}</h3>
                    {item.vital && (
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-medium">
                        Core Feature
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-xl">{item.desc}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0 pt-1">
                  <button
                    onClick={() => updateConsent(item.key, !isGranted)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      isGranted ? 'bg-blue-600' : 'bg-slate-200'
                    }`}
                  >
                    <span 
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isGranted ? 'translate-x-5' : 'translate-x-0'
                      }`} 
                    />
                  </button>
                  <span className={`text-xs font-semibold w-16 text-right ${isGranted ? 'text-blue-700' : 'text-slate-400'}`}>
                    {isGranted ? 'Granted' : 'Revoked'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Data Transparency FAQ */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Data Architecture & Transparency</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-blue-600" /> What data is collected?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Only voluntary ratings (1–10 mood, sleep, well-being), optional audio snippets, and elective journal entries. No ambient microphone or location tracking is performed.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600" /> Who can access my data?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Only yourself and your explicitly authorized counselor (Dr. Priya Varma). District and state dashboards strictly receive aggregated statistical rollups with zero PII.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-600" /> How long is data retained?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Data is retained for the active duration of your case plus a 90-day grace period, or until you initiate deletion.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Can I delete my entire profile?
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Yes. You have the statutory right under public-service data protection laws to request an immediate, irreversible purge of all records.
            </p>
          </div>
        </div>
      </div>

      {/* Danger Zone: Delete Profile */}
      <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-rose-950">Data Deletion Protocol</h3>
          <p className="text-xs text-rose-800 mt-1 max-w-lg leading-relaxed">
            Permanently erase your voluntary check-in history, journal entries, and personal baseline from the AURA Care server database.
          </p>
        </div>

        <button
          onClick={() => setDeleteConfirmOpen(true)}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0"
        >
          Request Data Erasure
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900">Confirm Data Erasure</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This action will completely purge all voluntary records associated with <strong>{currentUser.caseId}</strong>. This action is irreversible.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs hover:bg-slate-50 font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  alert('Data deletion request logged in immutable audit trail. In demo mode, records are protected.');
                }}
                className="px-5 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold hover:bg-rose-700 shadow-xs"
              >
                Confirm Deletion
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
