import React, { useState } from 'react';
import { 
  Server, 
  ShieldCheck, 
  Cpu, 
  Activity, 
  Lock, 
  RotateCcw, 
  Key, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Search,
  FileCode,
  HardDrive
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const SystemAdminDashboard: React.FC = () => {
  const { systemAdminStats } = useApp();
  const [logFilter, setLogFilter] = useState('');
  const [rollbackSuccess, setRollbackSuccess] = useState<string | null>(null);

  const filteredLogs = systemAdminStats.auditLogs.filter(l => 
    l.user.toLowerCase().includes(logFilter.toLowerCase()) ||
    l.action.toLowerCase().includes(logFilter.toLowerCase()) ||
    l.target.toLowerCase().includes(logFilter.toLowerCase())
  );

  const handleTriggerRollback = () => {
    setRollbackSuccess("Model rollback verified: Active engine pegged to v3.3.9 stable fallback container.");
    setTimeout(() => setRollbackSuccess(null), 4000);
  };

  const handleExportAuditLogs = () => {
    const jsonStr = JSON.stringify(systemAdminStats.auditLogs, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AURA_CARE_System_Audit_Log_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Server className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">
              System Operations, Security & Integrity Console
            </h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Real-time infrastructure telemetry, zero-knowledge encryption audits, and role-based operational oversight.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportAuditLogs}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Immutable Audit Log</span>
          </button>
        </div>
      </div>

      {rollbackSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{rollbackSuccess}</span>
        </div>
      )}

      {/* 4 Infrastructure Health Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Platform Uptime</span>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{systemAdminStats.uptime}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">99.98% SLA target exceeded</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">API Latency (p95)</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{systemAdminStats.latencyMs} ms</div>
          <span className="text-[11px] text-slate-400 mt-1 block">Internal Express & Vite server</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Error Rate</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{systemAdminStats.errorRate}</div>
          <span className="text-[11px] text-emerald-700 font-medium mt-1 block">Zero unhandled exceptions</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Active Sessions</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{systemAdminStats.activeSessions}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">Concurrent encrypted connections</span>
        </div>
      </div>

      {/* External Service Connectors & Model Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Service Integrations */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900">National Emergency & Integration Connectors</h3>
          <div className="space-y-3">
            {systemAdminStats.integrations.map((svc, i) => (
              <div key={i} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
                <div className="space-y-0.5">
                  <span className="font-bold text-slate-900">{svc.name}</span>
                  <div className="text-[11px] text-slate-400 font-mono">
                    Last Health Ping: {svc.lastPing}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-emerald-700 uppercase tracking-wider text-[10px]">
                    {svc.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Model Deployment & Rollback Controls */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">AI Distress Engine & Grounding Model</h3>
            <span className="text-xs text-slate-400 font-mono">v3.4.2 Production</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Model Deployment:</span>
              <span className="font-mono font-bold text-slate-800">Distress-Classifier-v3.4.2</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">RAG Vector Store:</span>
              <span className="font-mono font-bold text-slate-800">Trauma-Protocol-Embeddings-v2</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Safety Prompt Injection Guard:</span>
              <span className="font-semibold text-emerald-700">Strict Enabled</span>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between border-t border-slate-100">
            <span className="text-xs text-slate-500">Need to rollback to previous checkpoint?</span>
            <button
              onClick={handleTriggerRollback}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-300 rounded-lg text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Simulate Rollback (v3.3.9)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Immutable Audit Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">Cryptographic Platform Audit Trail</h2>

          <div className="relative max-w-xs w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              placeholder="Search audit logs..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 outline-hidden"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor / User</th>
                <th className="px-5 py-3">Action Type</th>
                <th className="px-5 py-3">Target / Scope</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-3 text-slate-500">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-800">
                    {log.user}
                  </td>
                  <td className="px-5 py-3 text-blue-700">
                    {log.action}
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {log.target}
                  </td>
                  <td className="px-5 py-3">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase">
                      {log.status}
                    </span>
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
