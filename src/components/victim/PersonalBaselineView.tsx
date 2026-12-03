import React from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Legend,
  BarChart,
  Bar
} from 'recharts';
import { ShieldCheck, Info, Sparkles, TrendingUp, Calendar, Clock, Award } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';

export const PersonalBaselineView: React.FC = () => {
  const { baseline, checkIns, activeScenario } = useApp();

  // Prepare chart data chronologically
  const chartData = [...checkIns].reverse().map((chk, index) => ({
    date: new Date(chk.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' }),
    mood: chk.mood,
    sleep: chk.sleep,
    wellbeing: chk.wellbeing,
    baselineMood: baseline.moodAverage,
  }));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl font-bold text-slate-950">My Personal Baseline</h1>
            <StatusBadge status={baseline.status} />
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Your personal baseline reflects your own historical normal pattern over a 30-day window. 
            AURA Care compares recent check-ins strictly against <strong>your own past responses</strong>, never against other individuals.
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-900 shrink-0">
          <div className="font-semibold mb-0.5">Reference Rule:</div>
          <div>You are your own control standard.</div>
        </div>
      </div>

      {/* Primary Pattern Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Personal Mood Baseline</span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900">{baseline.moodAverage}</span>
            <span className="text-xs text-slate-400">/ 10</span>
          </div>
          <div className="mt-2 text-xs flex items-center justify-between border-t border-slate-100 pt-2">
            <span className="text-slate-500">Recent Average:</span>
            <span className={`font-semibold ${
              baseline.recentMoodAverage < baseline.moodAverage - 1 ? 'text-amber-700' : 'text-slate-900'
            }`}>
              {baseline.recentMoodAverage} / 10
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Sleep Quality Index</span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900">{baseline.sleepAverage}</span>
            <span className="text-xs text-slate-400">/ 10</span>
          </div>
          <div className="mt-2 text-xs flex items-center justify-between border-t border-slate-100 pt-2">
            <span className="text-slate-500">Recent Average:</span>
            <span className={`font-semibold ${
              baseline.recentSleepAverage < baseline.sleepAverage - 1 ? 'text-amber-700' : 'text-slate-900'
            }`}>
              {baseline.recentSleepAverage} / 10
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Check-In Frequency</span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900">Every 1.0</span>
            <span className="text-xs text-slate-400">Days</span>
          </div>
          <div className="mt-2 text-xs flex items-center justify-between border-t border-slate-100 pt-2">
            <span className="text-slate-500">Consistency Score:</span>
            <span className="font-semibold text-emerald-700">92%</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Average Response Length</span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900">{baseline.avgResponseLength}</span>
            <span className="text-xs text-slate-400">Words</span>
          </div>
          <div className="mt-2 text-xs flex items-center justify-between border-t border-slate-100 pt-2">
            <span className="text-slate-500">Recent Length:</span>
            <span className="font-semibold text-slate-800">{baseline.recentAvgResponseLength} Words</span>
          </div>
        </div>
      </div>

      {/* Observation Callout */}
      <div className={`p-4 rounded-xl border flex items-start gap-3 ${
        baseline.status === 'stable' 
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
          : baseline.status === 'changing'
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-rose-50 border-rose-200 text-rose-950'
      }`}>
        <Info className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <span className="font-bold block mb-0.5">Baseline Observation:</span>
          {baseline.statusMessage}
        </div>
      </div>

      {/* Main Longitudinal Comparison Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Check-In Ratings vs. Personal Baseline</h3>
            <p className="text-xs text-slate-500">Tracking daily voluntary reports over time</p>
          </div>
          <div className="text-xs text-slate-400 font-mono">
            30-Day Floating Baseline
          </div>
        </div>

        <div className="h-72 w-full pt-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px', border: 'none' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Line 
                type="monotone" 
                dataKey="mood" 
                name="Reported Mood" 
                stroke="#2563eb" 
                strokeWidth={2.5} 
                dot={{ r: 4, fill: '#2563eb' }} 
              />
              <Line 
                type="monotone" 
                dataKey="sleep" 
                name="Sleep Restoration" 
                stroke="#6366f1" 
                strokeWidth={2} 
                strokeDasharray="4 4"
                dot={{ r: 3, fill: '#6366f1' }} 
              />
              <Line 
                type="monotone" 
                dataKey="baselineMood" 
                name="Personal Baseline Target (7.2)" 
                stroke="#10b981" 
                strokeWidth={1.5} 
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
