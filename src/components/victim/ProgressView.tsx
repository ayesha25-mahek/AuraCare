import React from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Legend,
  AreaChart,
  Area
} from 'recharts';
import { Activity, CheckCircle2, Heart, Award, ArrowUpRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ProgressView: React.FC = () => {
  const { checkIns, activityFeedback, baseline } = useApp();

  const formattedCheckIns = [...checkIns].reverse().map((c) => ({
    date: new Date(c.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' }),
    mood: c.mood,
    sleep: c.sleep,
    wellbeing: c.wellbeing,
  }));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">My Progress & Consistency</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
            Review your voluntary check-in consistency and support activity feedback over time.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-center">
            <span className="text-[10px] text-slate-400 font-bold uppercase">Total Check-Ins</span>
            <div className="text-xl font-bold text-slate-900">{checkIns.length}</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-center">
            <span className="text-[10px] text-slate-400 font-bold uppercase">Activities Used</span>
            <div className="text-xl font-bold text-slate-900">{activityFeedback.length}</div>
          </div>
        </div>
      </div>

      {/* Primary Longitudinal Area Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Well-being Trends Over Time</h3>
        <div className="h-72 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={formattedCheckIns} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
              <defs>
                <linearGradient id="colorMood" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorSleep" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px', border: 'none' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Area 
                type="monotone" 
                dataKey="mood" 
                name="Reported Mood" 
                stroke="#2563eb" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorMood)" 
              />
              <Area 
                type="monotone" 
                dataKey="sleep" 
                name="Sleep Restoration" 
                stroke="#6366f1" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorSleep)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Check-In History Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Check-In History</h3>
        <div className="divide-y divide-slate-100">
          {checkIns.map((chk) => (
            <div key={chk.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {new Date(chk.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                  <span className="text-slate-400 font-mono">
                    {new Date(chk.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {chk.notes && (
                  <p className="text-slate-500 italic mt-0.5">"{chk.notes}"</p>
                )}
                {chk.signalsObserved && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {chk.signalsObserved.map((sig, i) => (
                      <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded">
                        {sig}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-slate-600">Mood: <strong className="text-slate-900">{chk.mood}/10</strong></span>
                <span className="text-slate-600">Sleep: <strong className="text-slate-900">{chk.sleep}/10</strong></span>
                <span className="text-slate-600">Energy: <strong className="text-slate-900">{chk.wellbeing}/10</strong></span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
