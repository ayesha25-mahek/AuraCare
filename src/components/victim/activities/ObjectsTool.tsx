import React, { useState } from 'react';
import { Eye, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

interface ObjectItem {
  id: string;
  name: string;
  emoji: string;
}

const ALL_OBJECTS: ObjectItem[] = [
  { id: 'tea', name: 'Warm Tea', emoji: '🍵' },
  { id: 'book', name: 'Open Book', emoji: '📖' },
  { id: 'plant', name: 'Green Plant', emoji: '🪴' },
  { id: 'candle', name: 'Calm Candle', emoji: '🕯️' },
  { id: 'clock', name: 'Soft Clock', emoji: '🕰️' },
  { id: 'lamp', name: 'Warm Lamp', emoji: '🛋️' },
  { id: 'pillow', name: 'Cozy Pillow', emoji: '🛏️' },
  { id: 'cup', name: 'Water Glass', emoji: '🥛' }
];

export const ObjectsTool: React.FC<Props> = ({ onFinish }) => {
  const [targetCount, setTargetCount] = useState<3 | 4>(3);

  const initGame = (count: 3 | 4) => {
    const shuffled = [...ALL_OBJECTS].sort(() => Math.random() - 0.5);
    const targets = shuffled.slice(0, count);
    const decoys = shuffled.slice(count, count + 3);
    const pool = [...targets, ...decoys].sort(() => Math.random() - 0.5);
    return { targets, pool };
  };

  const [gameState, setGameState] = useState(() => initGame(3));
  const [phase, setPhase] = useState<'showing' | 'recall' | 'completed'>('showing');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleStartRecall = () => {
    setPhase('recall');
    setSelectedIds([]);
    setStatusMessage(null);
  };

  const handleToggleSelect = (id: string) => {
    if (phase !== 'recall') return;

    const exists = selectedIds.includes(id);
    let nextSelected: string[];
    if (exists) {
      nextSelected = selectedIds.filter(item => item !== id);
    } else {
      if (selectedIds.length >= gameState.targets.length) return;
      nextSelected = [...selectedIds, id];
    }
    setSelectedIds(nextSelected);

    // Check if user selected all required
    if (nextSelected.length === gameState.targets.length) {
      const targetIds = new Set(gameState.targets.map(t => t.id));
      const correctCount = nextSelected.filter(id => targetIds.has(id)).length;
      if (correctCount === gameState.targets.length) {
        setPhase('completed');
        setStatusMessage(`Gentle focus! You identified all ${gameState.targets.length} safe objects.`);
      } else {
        setStatusMessage(`You found ${correctCount} of ${gameState.targets.length}. Take your time, or take another look!`);
      }
    } else {
      setStatusMessage(null);
    }
  };

  const handleReset = (count: 3 | 4 = targetCount) => {
    setTargetCount(count);
    setGameState(initGame(count));
    setPhase('showing');
    setSelectedIds([]);
    setStatusMessage(null);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Remember the Objects</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">
          {phase === 'showing' ? 'Remember These Quiet Objects' : 'Which Objects Were Shown?'}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          {phase === 'showing' 
            ? 'Look at the calming objects below. When you feel grounded, click "Ready".'
            : `Select the ${gameState.targets.length} objects that were in the safe room.`}
        </p>
      </div>

      {/* Showing Phase */}
      {phase === 'showing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            {gameState.targets.map((obj) => (
              <div key={obj.id} className="p-3 bg-white border border-slate-300 rounded-xl shadow-xs flex flex-col items-center gap-1">
                <span className="text-3xl">{obj.emoji}</span>
                <span className="text-xs font-semibold text-slate-800">{obj.name}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Difficulty:</span>
            <button
              type="button"
              onClick={() => handleReset(3)}
              className={`px-2.5 py-1 rounded-lg border font-medium ${
                targetCount === 3 ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              3 Objects (Very Easy)
            </button>
            <button
              type="button"
              onClick={() => handleReset(4)}
              className={`px-2.5 py-1 rounded-lg border font-medium ${
                targetCount === 4 ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              4 Objects
            </button>
          </div>

          <button
            type="button"
            onClick={handleStartRecall}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>I'm Ready to Recall</span>
          </button>
        </div>
      )}

      {/* Recall Phase */}
      {(phase === 'recall' || phase === 'completed') && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {gameState.pool.map((obj) => {
              const isSelected = selectedIds.includes(obj.id);
              return (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => handleToggleSelect(obj.id)}
                  disabled={phase === 'completed'}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                    isSelected
                      ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-200 shadow-2xs'
                  }`}
                >
                  <span className="text-3xl">{obj.emoji}</span>
                  <span className="text-[11px] font-medium text-slate-700">{obj.name}</span>
                </button>
              );
            })}
          </div>

          {statusMessage && (
            <div className={`p-3 rounded-xl text-xs flex items-center justify-center gap-2 ${
              phase === 'completed' 
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-950' 
                : 'bg-amber-50 border border-amber-200 text-amber-950'
            }`}>
              {phase === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleReset(targetCount)}
              className="text-xs text-slate-600 hover:text-slate-900 underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      )}

      <div className="pt-2">
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Activity
        </button>
      </div>
    </div>
  );
};
