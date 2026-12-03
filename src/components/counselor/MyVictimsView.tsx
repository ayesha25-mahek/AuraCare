import React from 'react';
import { Users, Lock, ShieldCheck, HeartHandshake } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MyVictimsSection } from './MyVictimsSection';
import { CheckInMonitoringPanel } from './CheckInMonitoringPanel';

export const MyVictimsView: React.FC = () => {
  const { currentUser, caseload } = useApp();
  const activeCount = caseload.filter(c => c.status === 'active').length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Top Banner Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-xs">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900">
                Assign Victim
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
                {activeCount} Active Assignment{activeCount === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Caseload victim assignment, check-in scheduling, and cautious well-being signal monitoring for caseworker <strong className="text-slate-700">{currentUser?.name || 'Counselor'}</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 shrink-0 self-start md:self-auto">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>Role-Protected Caseload Isolated</span>
        </div>
      </div>

      {/* Managed Care Protocols & Check-In Monitoring */}
      <CheckInMonitoringPanel />

      {/* Assigned Victims Caseload Table & Clinical Analysis */}
      <MyVictimsSection />
    </div>
  );
};
