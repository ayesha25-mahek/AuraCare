import React, { useState } from 'react';
import { 
  Globe, 
  ShieldCheck, 
  Scale, 
  Activity, 
  Cpu, 
  AlertOctagon, 
  Download, 
  CheckCircle2, 
  FileText,
  Search,
  Database,
  Building
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Legend,
  LineChart,
  Line
} from 'recharts';
import { useApp } from '../../context/AppContext';

export const NationalDashboard: React.FC = () => {
  const { nationalStats } = useApp();
  const [researchExportRequested, setResearchExportRequested] = useState(false);

  const modelMetricsData = [
    { month: 'Jan', sensitivity: 91.2, specificity: 94.5, falsePositive: 5.5 },
    { month: 'Feb', sensitivity: 92.4, specificity: 95.1, falsePositive: 4.9 },
    { month: 'Mar', sensitivity: 93.8, specificity: 96.0, falsePositive: 4.0 },
    { month: 'Apr', sensitivity: 94.1, specificity: 96.2, falsePositive: 3.8 },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Globe className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">
              National Oversight & Policy Analytics Council
            </h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Federated statutory monitoring, non-diagnostic AI safety verification, and cross-state research data governance.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setResearchExportRequested(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Request Anonymized Research Dataset</span>
          </button>
        </div>
      </div>

      {researchExportRequested && (
        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-xs text-emerald-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Research Export Request #RES-2024-91 logged. Dual-key ethical sign-off pending.</span>
          </div>
          <button 
            onClick={() => setResearchExportRequested(false)}
            className="text-emerald-800 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Macro Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">National Monitored Caseload</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {nationalStats.totalNationwideCases.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Across {nationalStats.participatingStates} states</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-blue-700 font-medium block">Emergency Interventions</span>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {nationalStats.safetyEventsResolved}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">100% human verified outreach</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-emerald-700 font-medium block">Safety Compliance Index</span>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {nationalStats.complianceScore}%
          </div>
          <span className="text-[11px] text-emerald-700 font-medium mt-1 block">Zero diagnostic violations</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Pattern Model Calibration</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">v3.4.2</div>
          <span className="text-[11px] text-slate-400 mt-1 block">False positive rate: 3.8%</span>
        </div>
      </div>

      {/* Grid: 1. Model Calibration Metrics | 2. Safety Events Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Model Accuracy & Calibration */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Distress Pattern Model Performance</h3>
              <p className="text-xs text-slate-500">Tracking sensitivity vs false alarm rate</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">Monthly Audit</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={modelMetricsData} margin={{ top: 10, right: 20, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Line type="monotone" dataKey="sensitivity" name="Sensitivity %" stroke="#2563eb" strokeWidth={2} />
                <Line type="monotone" dataKey="specificity" name="Specificity %" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="falsePositive" name="False Alarm %" stroke="#f43f5e" strokeWidth={2} strokeDasharray="3 3" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Safety Incidents & Critical Escalations */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-rose-600" />
              <h3 className="text-sm font-bold text-slate-900">National Safety Incident Log</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">Real-time Feed</span>
          </div>

          <div className="space-y-3">
            {nationalStats.safetyIncidents.map((inc) => (
              <div key={inc.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900">{inc.id}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    inc.severity === 'high' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {inc.severity.toUpperCase()}
                  </span>
                </div>
                <div className="font-semibold text-slate-800">{inc.type}</div>
                <div className="text-slate-500">{inc.resolution}</div>
                <div className="text-[10px] text-slate-400 font-mono pt-1">
                  {new Date(inc.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
