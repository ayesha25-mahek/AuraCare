import React from 'react';
import { 
  Sparkles, 
  Clock, 
  ArrowRight, 
  X, 
  RotateCcw, 
  Eye, 
  Puzzle, 
  BookOpen, 
  Sliders, 
  Palette,
  Wind,
  Compass,
  Activity
} from 'lucide-react';
import { SuggestedActivity } from '../../types';

interface SupportActivityRecommendationProps {
  activity: SuggestedActivity;
  onAccept: (activityId: string) => void;
  onDecline: () => void;
}

export const SupportActivityRecommendation: React.FC<SupportActivityRecommendationProps> = ({
  activity,
  onAccept,
  onDecline
}) => {
  const getIcon = (type: string) => {
    switch (type) {
      case 'memory_match': return Sparkles;
      case 'remember_sequence': return RotateCcw;
      case 'remember_objects': return Eye;
      case 'simple_pattern': return Puzzle;
      case 'word_memory': return BookOpen;
      case 'simple_puzzle': return Sliders;
      case 'color_focus': return Palette;
      case 'breathing': return Wind;
      case 'grounding': return Compass;
      case 'relaxation': return Activity;
      default: return Sparkles;
    }
  };

  const Icon = getIcon(activity.type);

  return (
    <div 
      className="mt-3 p-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 shadow-xs"
      role="region"
      aria-label="Suggested support activity"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">{activity.title}</span>
              <span className="text-[10px] font-medium bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded flex items-center gap-1">
                <Clock className="w-2.5 h-2.5" /> {activity.durationMinutes} mins
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {activity.reason || 'A gentle distraction activity to help shift focus.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDecline}
          aria-label="Decline activity and keep talking"
          title="Maybe later"
          className="text-slate-400 hover:text-slate-600 p-1 rounded-md focus:ring-1 focus:ring-slate-400"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onAccept(activity.id)}
          className="flex-1 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus:ring-2 focus:ring-slate-950 focus:outline-hidden"
        >
          <span>Try {activity.title}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="py-2 px-3 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-medium transition-colors focus:ring-2 focus:ring-slate-400 focus:outline-hidden"
        >
          Keep Talking
        </button>
      </div>
      <p className="text-[10px] text-slate-400 mt-1.5 text-center">
        Voluntary cognitive focus practice • Not medical treatment
      </p>
    </div>
  );
};
