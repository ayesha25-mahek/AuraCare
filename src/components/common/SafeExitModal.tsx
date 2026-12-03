import React from 'react';
import { CloudSun, RefreshCw, ArrowLeft } from 'lucide-react';

interface SafeExitModalProps {
  onReturn: () => void;
}

export const SafeExitModal: React.FC<SafeExitModalProps> = ({ onReturn }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-100 text-slate-800 flex flex-col overflow-y-auto">
      {/* Top Disguised Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CloudSun className="w-6 h-6 text-blue-600" />
          <span className="font-semibold text-lg text-slate-800 tracking-tight">
            National Meteorological Department - Public Weather Portal
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">Live Forecast Data • Auto-Refresh On</span>
          <button 
            onClick={onReturn}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 border border-slate-200 hover:border-slate-300 rounded px-2.5 py-1 transition-colors"
            title="Resume session"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Workspace</span>
          </button>
        </div>
      </header>

      {/* Disguised Weather Content */}
      <main className="max-w-5xl mx-auto w-full p-6 space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Regional Weather Summary</h1>
              <p className="text-sm text-slate-500">Updated: Today, 08:30 IST • Station Index #4210</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
                Air Quality: Moderate (AQI 112)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Current Temperature</span>
              <div className="text-3xl font-bold text-slate-900 mt-2">28.4°C</div>
              <p className="text-xs text-slate-600 mt-1">Humidity: 62% • Wind: 9 km/h NW</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Precipitation Index</span>
              <div className="text-3xl font-bold text-slate-900 mt-2">15% Chance</div>
              <p className="text-xs text-slate-600 mt-1">Expected: Clear to partly cloudy skies</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Barometric Pressure</span>
              <div className="text-3xl font-bold text-slate-900 mt-2">1013.2 hPa</div>
              <p className="text-xs text-slate-600 mt-1">Trend: Steady • Dew Point: 20°C</p>
            </div>
          </div>
        </div>

        {/* 5-day Outlook */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">5-Day Meteorological Outlook</h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday'].map((day, idx) => (
              <div key={day} className="border border-slate-200 rounded-lg p-3 text-center bg-slate-50">
                <span className="text-xs font-medium text-slate-600">{day}</span>
                <div className="my-2 text-xl font-bold text-slate-800">{29 - idx}° / {22 - idx}°</div>
                <span className="text-[11px] text-slate-500">Partly Sunny</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 bg-slate-200 rounded-lg text-center text-xs text-slate-600 flex items-center justify-center gap-2">
          <span>Official Public Forecast Archive • Government Meteorological Services</span>
        </div>
      </main>
    </div>
  );
};
