import React from 'react';
import { Phone, ShieldAlert, X, HeartHandshake, ExternalLink } from 'lucide-react';
import { EMERGENCY_RESOURCES } from '../../data/mockData';
import { useApp } from '../../context/AppContext';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EmergencyModal: React.FC<EmergencyModalProps> = ({ isOpen, onClose }) => {
  const { triggerSafeExit } = useApp();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-xl w-full border border-rose-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-rose-600 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-white" />
            <div>
              <h2 className="text-lg font-bold">Immediate Support & Emergency Resources</h2>
              <p className="text-xs text-rose-100">Confidential, 24/7 National Helplines</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-rose-700 transition-colors"
            aria-label="Close emergency modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-900 leading-relaxed">
            <strong>Your safety is the highest priority.</strong> If you or someone you know is in immediate physical danger or experiencing severe emotional distress, please connect with authorized human assistance right away.
          </div>

          <div className="space-y-3">
            {EMERGENCY_RESOURCES.map((res, idx) => (
              <div key={idx} className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50 transition-colors">
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">{res.name}</h4>
                  <p className="text-xs text-slate-500">{res.available} • {res.note}</p>
                </div>
                <a 
                  href={`tel:${res.number.replace(/[^0-9+]/g, '')}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{res.number}</span>
                </a>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
            <button
              onClick={() => {
                onClose();
                triggerSafeExit();
              }}
              className="w-full sm:w-auto px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium rounded-lg transition-colors"
            >
              Safe Exit (Hide Screen)
            </button>
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              Return to Platform
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
