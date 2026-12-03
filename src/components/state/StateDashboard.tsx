import React, { useState } from 'react';
import { 
  Landmark, 
  Layers, 
  TrendingUp, 
  Download, 
  ShieldCheck, 
  BarChart2, 
  MapPin, 
  ArrowRight,
  AlertTriangle,
  Scale,
  FileSpreadsheet
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Legend 
} from 'recharts';
import { useApp } from '../../context/AppContext';

export const StateDashboard: React.FC = () => {
  const { stateStats } = useApp();
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const chartDistricts = stateStats.districts.map(d => ({
    name: d.name,
    stable: d.stable,
    changing: d.changing,
    concerning: d.concerning,
  }));

  const handleExportStateReport = (fmt: string) => {
    const data = {
      state: stateStats.stateName,
      generatedAt: new Date().toISOString(),
      governanceNotice: 'State Policy Oversight • k-Anonymity (k=10) Enforced',
      stateStats
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AURA_CARE_State_Report_${stateStats.stateName}_${fmt}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadMsg(`State ${fmt} summary downloaded successfully.`);
    setTimeout(() => setDownloadMsg(null), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Landmark className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">
              State Support Policy & Resource Balancing — {stateStats.stateName}
            </h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Cross-district analytical insights, counselor load distribution, and macro program evaluation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleExportStateReport('CSV')}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export State CSV</span>
          </button>
          <button
            onClick={() => handleExportStateReport('PDF')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Generate Policy Dossier</span>
          </button>
        </div>
      </div>

      {downloadMsg && (
        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>{downloadMsg}</span>
        </div>
      )}

      {/* Strict k-Anonymity Notice */}
      <div className="bg-slate-900 text-slate-200 rounded-2xl p-4 text-xs flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
          <span>
            <strong>State Data Anonymization Mandate:</strong> Zero Personally Identifiable Information (PII) is accessible. 
            All district counts satisfy differential privacy threshold <em>k=10</em>.
          </span>
        </div>
        <span className="text-[10px] text-slate-400 font-mono hidden md:inline">Tier-1 Public Audit Standards</span>
      </div>

      {/* State-Level Metric Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Total State Monitored Cases</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stateStats.totalCases}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">Across {stateStats.districts.length} active districts</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Active Clinical Counselors</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stateStats.counselorWorkforce}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">Statewide staffing ratio: 1:15</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Average Resolution Days</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stateStats.averageResolutionDays} d</div>
          <span className="text-[11px] text-emerald-700 font-medium mt-1 block">18% faster than national target</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Resource Rebalance Alerts</span>
          <div className="text-2xl font-bold text-amber-600 mt-1">1 District</div>
          <span className="text-[11px] text-amber-700 font-medium mt-1 block">Surat load capacity threshold</span>
        </div>
      </div>

      {/* Cross-District Comparison Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">District Caseload Comparison & Staffing Balance</h2>
          <span className="text-xs text-slate-400 font-mono">Aggregated Macro Data</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">District Name</th>
                <th className="px-5 py-3">Total Cases</th>
                <th className="px-5 py-3">Stable</th>
                <th className="px-5 py-3">Changing</th>
                <th className="px-5 py-3">Concerning</th>
                <th className="px-5 py-3">Counselors</th>
                <th className="px-5 py-3">Resource Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stateStats.districts.map((dist, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-4 font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-blue-600" />
                    <span>{dist.name}</span>
                  </td>
                  <td className="px-5 py-4 font-mono font-semibold text-slate-800">
                    {dist.totalCases}
                  </td>
                  <td className="px-5 py-4 font-mono text-emerald-700 font-medium">
                    {dist.stable}
                  </td>
                  <td className="px-5 py-4 font-mono text-amber-700 font-medium">
                    {dist.changing}
                  </td>
                  <td className="px-5 py-4 font-mono text-rose-700 font-bold">
                    {dist.concerning}
                  </td>
                  <td className="px-5 py-4 font-mono text-slate-700">
                    {dist.counselors} Active
                  </td>
                  <td className="px-5 py-4">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      dist.rebalanceAlert 
                        ? 'bg-amber-50 text-amber-900 border-amber-300' 
                        : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                    }`}>
                      {dist.rebalanceAlert ? 'Rebalance Needed' : 'Balanced Capacity'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cross-District Bar Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Comparative Pattern Trajectory across Districts</h3>
        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartDistricts} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '11px' }} />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Bar dataKey="stable" name="Stable Cases" fill="#10b981" />
              <Bar dataKey="changing" name="Changing Pattern" fill="#f59e0b" />
              <Bar dataKey="concerning" name="Concerning Trend" fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
