import React from 'react';
import { X, Cpu, Database, Server, Smartphone, Laptop, ShieldCheck, HeartPulse, BarChart3, Lock, Users } from 'lucide-react';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArchitectureModal: React.FC<ArchitectureModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-6 h-6 text-blue-400" />
            <div>
              <h2 className="text-lg font-bold">AURA CARE Technical Architecture</h2>
              <p className="text-xs text-slate-400">End-to-End Multi-Signal Monitoring & Non-Diagnostic Support Pipeline</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Flow Diagram */}
          <div className="space-y-4">
            {/* Step 1: Client Systems */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" /> Client Systems
                </span>
                <span className="text-xs text-slate-500">Cross-Platform Ingress</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center font-medium text-slate-800">
                  Android Mobile App
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center font-medium text-slate-800">
                  Web Browser
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center font-medium text-slate-800">
                  Laptop / Desktop
                </div>
              </div>
            </div>

            <div className="flex justify-center text-slate-400 text-lg">↓</div>

            {/* Step 2: React Web Portal */}
            <div className="border border-blue-200 rounded-xl p-4 bg-blue-50/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                  <Laptop className="w-4 h-4" /> React Web Portal & UI Component Layer
                </span>
                <span className="text-xs text-blue-600 font-semibold">Vite • React • Tailwind • Recharts</span>
              </div>
              <p className="text-xs text-slate-600">
                Responsive interface with role guards, audio waveform recorder (WebRTC), high-contrast accessible cards, Safe Exit, and dynamic language toggle (English, Hindi, Telugu, Urdu).
              </p>
            </div>

            <div className="flex justify-center text-slate-400 text-lg">↓</div>

            {/* Step 3: Secure Login */}
            <div className="border border-emerald-200 rounded-xl p-4 bg-emerald-50/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                  <Lock className="w-4 h-4" /> Secure Authentication & RBAC Layer
                </span>
                <span className="text-xs text-emerald-600 font-semibold">Case ID + OTP + JWT Session</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-[11px] text-center">
                <div className="bg-white p-2 rounded border border-emerald-200 text-slate-800 font-medium">Victim / Complainant</div>
                <div className="bg-white p-2 rounded border border-emerald-200 text-slate-800 font-medium">Counselor / Case Worker</div>
                <div className="bg-white p-2 rounded border border-emerald-200 text-slate-800 font-medium">District Officer</div>
                <div className="bg-white p-2 rounded border border-emerald-200 text-slate-800 font-medium">State Officer</div>
                <div className="bg-white p-2 rounded border border-emerald-200 text-slate-800 font-medium">National Admin</div>
                <div className="bg-white p-2 rounded border border-emerald-200 text-slate-800 font-medium">System Admin</div>
              </div>
            </div>

            <div className="flex justify-center text-slate-400 text-lg">↓</div>

            {/* Step 4: AURA Server */}
            <div className="border border-slate-300 rounded-xl p-4 bg-slate-900 text-white">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                  <Server className="w-4 h-4" /> AURA Server & Intelligence Services
                </span>
                <span className="text-xs text-slate-400">FastAPI / Express Microservice Architecture</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mt-3">
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <h4 className="font-semibold text-blue-300 mb-1">Conversational AI + Grounded RAG</h4>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    Configurable AI Service (Gemini / Groq / Ollama / Mistral / Mock) grounded strictly in approved National Guidelines with pgvector semantic similarity.
                  </p>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <h4 className="font-semibold text-emerald-300 mb-1">Signal Processing Pipelines</h4>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    Text Sentiment & Emotion, Librosa/OpenSMILE Acoustic Feature Extraction (pitch stability, pause interval, cadence), and behavioral engagement signals.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-center text-slate-400 text-lg">↓</div>

            {/* Step 5: Dynamic Distress Monitoring Engine */}
            <div className="border border-indigo-200 rounded-xl p-4 bg-indigo-50/60">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <HeartPulse className="w-4 h-4" /> Dynamic Distress Monitoring Engine
                </span>
                <span className="text-xs text-indigo-700 font-semibold">Non-Diagnostic Multi-Signal Correlator</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs py-2">
                <span className="px-2.5 py-1 bg-white rounded-md border border-indigo-200 text-slate-800 font-medium">Personal Baseline</span>
                <span>→</span>
                <span className="px-2.5 py-1 bg-white rounded-md border border-indigo-200 text-slate-800 font-medium">Multi-Signal Analysis</span>
                <span>→</span>
                <span className="px-2.5 py-1 bg-white rounded-md border border-indigo-200 text-slate-800 font-medium">Pattern Change Detection</span>
                <span>→</span>
                <span className="px-2.5 py-1 bg-white rounded-md border border-indigo-200 text-slate-800 font-medium">Explainable Alert</span>
                <span>→</span>
                <span className="px-2.5 py-1 bg-white rounded-md border border-indigo-200 text-slate-800 font-medium">Human Review</span>
              </div>
            </div>

            <div className="flex justify-center text-slate-400 text-lg">↓</div>

            {/* Step 6: Dashboards & Outcomes */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4" /> Dashboards & Outcome Metrics
                </span>
                <span className="text-xs text-slate-500">Tiered Administrative Visibility</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-center">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 font-medium text-slate-700">Victim Support Zone</div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 font-medium text-slate-700">Counselor Priority Queue</div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 font-medium text-slate-700">District Aggregates</div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 font-medium text-slate-700">National Policy Insights</div>
              </div>
            </div>

            <div className="flex justify-center text-slate-400 text-lg">↓</div>

            {/* Step 7: Secure Data Layer */}
            <div className="border border-slate-300 rounded-xl p-4 bg-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Database className="w-4 h-4" /> Secure Data Layer (Supabase PostgreSQL + pgvector)
                </span>
                <span className="text-xs text-slate-600 font-semibold">Row Level Security • Explicit Consent • Immutable Audit</span>
              </div>
              <p className="text-xs text-slate-600">
                Encrypted sensitive journal records, versioned knowledge documents, consent log tracking, and anonymized district/state data rollups.
              </p>
            </div>
          </div>

          {/* Safety Rule Callout */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 leading-relaxed">
            <strong>Key Platform Integrity Principle:</strong> AURA Care does not provide clinical or psychiatric diagnoses. All indicators describe divergence from an individual's self-established baseline, and any actionable escalation is channeled exclusively to qualified, authorized human professionals.
          </div>
        </div>
      </div>
    </div>
  );
};
