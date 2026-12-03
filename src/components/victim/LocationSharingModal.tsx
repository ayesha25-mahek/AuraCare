import React, { useState, useEffect } from 'react';
import { 
  X, 
  MapPin, 
  ShieldCheck, 
  AlertTriangle, 
  Loader2, 
  Info,
  CheckCircle2,
  StopCircle,
  Radio,
  Clock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { locationService, GeolocationError } from '../../services/locationService';
import { VictimLocationShare } from '../../types';

interface LocationSharingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (share: VictimLocationShare | null) => void;
}

export const LocationSharingModal: React.FC<LocationSharingModalProps> = ({ 
  isOpen, 
  onClose, 
  onSuccess 
}) => {
  const { currentUser } = useApp();
  const { user, session } = useAuth();

  const [isLoading, setIsLoading] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeShare, setActiveShare] = useState<VictimLocationShare | null>(null);

  const authUserId = user?.id || session?.user?.id || currentUser.id;

  const loadStatus = async () => {
    if (!authUserId) return;
    try {
      const latest = await locationService.getLatestVictimLocation(authUserId);
      setActiveShare(latest && latest.isActive ? latest : null);
    } catch (err) {
      console.warn('Error fetching location status in modal:', err);
    }
  };

  useEffect(() => {
    if (isOpen && authUserId) {
      loadStatus();
    }
  }, [isOpen, authUserId]);

  if (!isOpen) return null;

  const handleShareLocation = async () => {
    if (isLoading || isStopping) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const share = await locationService.startLocationSharing(authUserId);
      setActiveShare(share);
      onSuccess?.(share);
    } catch (err: any) {
      if (err instanceof GeolocationError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(err?.message || 'Unable to share location. Please check your browser permissions.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopLocation = async () => {
    if (isStopping || isLoading) return;
    setIsStopping(true);
    setErrorMessage(null);

    try {
      await locationService.stopLocationSharing(authUserId, activeShare?.id);
      setActiveShare(null);
      onSuccess?.(null);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to stop location sharing.');
    } finally {
      setIsStopping(false);
    }
  };

  const handleClose = () => {
    setErrorMessage(null);
    onClose();
  };

  const isCurrentlyActive = activeShare && activeShare.isActive;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              isCurrentlyActive ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-600'
            }`}>
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900">Location Sharing</h2>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  isCurrentlyActive 
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                    : 'bg-slate-200 text-slate-700'
                }`}>
                  {isCurrentlyActive ? 'ACTIVE (ON)' : 'INACTIVE (OFF)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Explicit consent-based GPS coordinate sharing</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Location Service Notice</p>
                <p className="text-[11px] mt-0.5 text-rose-700">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* ACTIVE STATE VIEW */}
          {isCurrentlyActive ? (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                  <span className="text-emerald-950 font-semibold flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
                    Live Location Sharing is ON
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                    Live
                  </span>
                </div>

                <div className="space-y-1.5 text-emerald-900 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-700">Last Updated:</span>
                    <span className="font-semibold">
                      {new Date(activeShare.sharedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true })}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-emerald-700">GPS Accuracy:</span>
                    <span className="font-semibold">
                      {activeShare.accuracyMeters ? `±${Math.round(activeShare.accuracyMeters)}m` : 'High accuracy'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-emerald-700">Coordinates:</span>
                    <span className="font-mono text-[11px]">
                      {Number(activeShare.latitude).toFixed(5)}, {Number(activeShare.longitude).toFixed(5)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 space-y-1">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Counselor Visibility:</span>
                </div>
                <p className="leading-relaxed">
                  Your authorized counselor ({currentUser.counselorName || 'Nousheen'}) can view your location on their secure case monitor to assist you.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-slate-300"
                >
                  Keep Active & Close
                </button>

                <button
                  type="button"
                  onClick={handleStopLocation}
                  disabled={isStopping}
                  className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isStopping ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Stopping...</span>
                    </>
                  ) : (
                    <>
                      <StopCircle className="w-4 h-4" />
                      <span>Stop Sharing</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* INACTIVE STATE VIEW */
            <div className="space-y-4">
              <div className="p-4 bg-blue-50/80 border border-blue-200 rounded-2xl space-y-2 text-xs text-blue-950">
                <p className="leading-relaxed font-medium">
                  Your location is currently <strong>not shared</strong>.
                </p>
                <p className="text-[11px] text-blue-800 leading-relaxed">
                  When enabled, your current GPS coordinates will be shared with your assigned counselor so they can respond effectively to support or emergency needs.
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 space-y-1.5">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Explicit Victim Consent Required:</span>
                </div>
                <p className="leading-relaxed">
                  Location sharing is 100% voluntary. You control when it is activated and <strong>you can stop sharing at any time</strong>.
                </p>
                <p className="text-[10px] text-slate-500">
                  No hidden or passive background tracking is conducted.
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isLoading}
                  className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-slate-300 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleShareLocation}
                  disabled={isLoading}
                  className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Requesting GPS...</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="w-4 h-4" />
                      <span>Share My Location</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
