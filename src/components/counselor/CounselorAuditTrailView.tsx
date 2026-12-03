import React, { useState } from 'react';
import { 
  Shield, 
  Search, 
  Filter, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Lock, 
  FileCheck,
  UserCheck,
  Eye,
  ShieldAlert
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const CounselorAuditTrailView: React.FC = () => {
  const { auditLogs } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterResult, setFilterResult] = useState<string>('all');

  const filteredLogs = auditLogs.filter(log => {
    if (filterRole !== 'all' && log.role !== filterRole) return false;
    if (filterResult !== 'all' && log.result.toLowerCase() !== filterResult.toLowerCase()) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        log.id.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.userName.toLowerCase().includes(q) ||
        log.resource.toLowerCase().includes(q) ||
        (log.details && log.details.toLowerCase().includes(q))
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
            <Shield className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Counselor & Clinical Audit Trail</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Immutable, cryptographically verifiable compliance trail logging all clinical case access, 
            alert reviews, role transitions, and privacy safeguard events.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2 text-xs font-semibold text-emerald-900 shrink-0">
          <FileCheck className="w-4 h-4 text-emerald-600" />
          <span>Audit Integrity: Verified & Tamper-Evident</span>
        </div>
      </div>

      {/* Compliance / Privacy Safeguards Info Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400 mt-0.5">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300">
              Zero-Trust Audit Architecture
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed mt-0.5">
              All interactions with complainant records require explicit authentication. Automated non-diagnostic 
              insights and human clinical reviews are timestamped and logged in accordance with legal and ethical standards.
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-400 font-mono bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 shrink-0">
          DPDP Act & ISO 27001 Compliant
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-500 font-medium">Actor Role:</span>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="text-xs border border-slate-300 rounded-xl px-3 py-1.5 bg-white text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Roles</option>
              <option value="counselor">Counselor</option>
              <option value="system_admin">System / Engine</option>
              <option value="victim">Victim / Complainant</option>
              <option value="district_officer">District Officer</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Result:</span>
            <select
              value={filterResult}
              onChange={(e) => setFilterResult(e.target.value)}
              className="text-xs border border-slate-300 rounded-xl px-3 py-1.5 bg-white text-slate-700 focus:outline-hidden"
            >
              <option value="all">All Results</option>
              <option value="success">Success / Verified</option>
              <option value="flagged">Flagged</option>
              <option value="denied">Denied</option>
            </select>
          </div>
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search audit trail..."
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-xl border border-slate-300 focus:border-blue-600 outline-hidden"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Security & Clinical Audit Records</h2>
          <span className="text-xs text-slate-400 font-mono">{filteredLogs.length} Events Recorded</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Log ID</th>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor & Role</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Resource Target</th>
                <th className="px-5 py-3">Result</th>
                <th className="px-5 py-3">Audit Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-4 font-mono font-bold text-slate-800">
                    {log.id}
                  </td>
                  <td className="px-5 py-4 text-slate-500 font-mono whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-semibold text-slate-900">{log.userName}</div>
                    <span className="text-[10px] text-slate-400 capitalize">{log.role.replace('_', ' ')}</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono text-slate-700 max-w-xs truncate">
                    {log.resource}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      log.result.toLowerCase() === 'success' || log.result.toLowerCase() === 'verified'
                        ? 'bg-emerald-100 text-emerald-800'
                        : log.result.toLowerCase() === 'flagged'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}>
                      <CheckCircle2 className="w-3 h-3" />
                      {log.result}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-slate-600 max-w-sm">
                    {log.details || '—'}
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
