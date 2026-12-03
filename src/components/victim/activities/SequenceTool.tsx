import React, { useState } from 'react';
import { Sparkles, Eye, RotateCcw, CheckCircle2, ArrowRight } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

const SEQUENCE_LEVELS = [
  {
    length: 3,
    title: 'Gentle (3 items)',
    items: [
      { id: 'leaf', symbol: '🍃', word: 'Leaf' },
      { id: 'water', symbol: '💧', word: 'Water' },
      { id: 'star', symbol: '✨', word: 'Star' }
    ]
  },
  {
    length: 4,
    title: 'Tranquil (4 items)',
    items: [
      { id: 'sun', symbol: '☀️', word: 'Sun' },
      { id: 'mountain', symbol: '🏔️', word: 'Mountain' },
      { id: 'flower', symbol: '🌸', word: 'Flower' },
      { id: 'bird', symbol: '🕊️', word: 'Bird' }
    ]
  },
  {
    length: 5,
    title: 'Deep Focus (5 items)',
    items: [
      { id: 'cloud', symbol: '☁️', word: 'Cloud' },
      { id: 'tree', symbol: '🌲', word: 'Tree' },
      { id: 'river', symbol: '🌊', word: 'River' },
      { id: 'gem', symbol: '💎', word: 'Crystal' },
      { id: 'moon', symbol: '🌙', word: 'Moon' }
    ]
  }
];

export const SequenceTool: React.FC<Props> = ({ onFinish }) => {
  const [levelIdx, setLevelIdx] = useState(0);
  const [phase, setPhase] = useState<'showing' | 'recall' | 'success'>('showing');
  const [userSequence, setUserSequence] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentLevel = SEQUENCE_LEVELS[levelIdx];
  const targetSequence = currentLevel.items;

  const handleStartRecall = () => {
    setPhase('recall');
    setUserSequence([]);
    setFeedback(null);
  };

  const handleSelect = (itemId: string) => {
    if (phase !== 'recall') return;

    const nextSeq = [...userSequence, itemId];
    setUserSequence(nextSeq);

    const stepIndex = nextSeq.length - 1;
    if (targetSequence[stepIndex].id !== itemId) {
      setFeedback("That's okay! Let's take a look together again.");
      setTimeout(() => {
        setPhase('showing');
        setUserSequence([]);
        setFeedback(null);
      }, 1400);
      return;
    }

    if (nextSeq.length === targetSequence.length) {
      setPhase('success');
      setFeedback('Wonderful! You remembered the entire sequence perfectly.');
    }
  };

  const handleNextLevel = () => {
    if (levelIdx < SEQUENCE_LEVELS.length - 1) {
      setLevelIdx(levelIdx + 1);
    }
    setPhase('showing');
    setUserSequence([]);
    setFeedback(null);
  };

  const handleRetry = () => {
    setPhase('showing');
    setUserSequence([]);
    setFeedback(null);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Remember the Sequence</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">{currentLevel.title}</h3>
        <p className="text-xs text-slate-500 mt-1">
          {phase === 'showing' 
            ? 'Observe the order of items below, then tap "Ready to Recall" when you feel comfortable.' 
            : 'Tap the items in the order they appeared.'}
        </p>
      </div>

      {/* Showing Phase */}
      {phase === 'showing' && (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            {targetSequence.map((item, idx) => (
              <div key={item.id} className="flex flex-col items-center">
                <div className="w-6 h-6 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center mb-1">
                  {idx + 1}
                </div>
                <div className="w-16 h-16 rounded-xl bg-white border border-slate-300 shadow-xs flex items-center justify-center text-3xl">
                  {item.symbol}
                </div>
                <span className="text-[11px] font-medium text-slate-700 mt-1">{item.word}</span>
              </div>
            ))}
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
      {phase === 'recall' && (
        <div className="space-y-4">
          {/* User Progress Slots */}
          <div className="flex items-center justify-center gap-2">
            {targetSequence.map((item, idx) => {
              const selectedId = userSequence[idx];
              const selectedItem = targetSequence.find(it => it.id === selectedId);
              return (
                <div 
                  key={idx} 
                  className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center text-2xl transition-all ${
                    selectedItem 
                      ? 'bg-blue-50 border-blue-500 text-blue-900' 
                      : 'bg-white border-dashed border-slate-300 text-slate-300'
                  }`}
                >
                  {selectedItem ? selectedItem.symbol : idx + 1}
                </div>
              );
            })}
          </div>

          {feedback && (
            <p className="text-xs text-amber-700 font-medium">{feedback}</p>
          )}

          {/* Shuffled Choices */}
          <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto pt-2">
            {targetSequence
              .slice()
              .reverse()
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  disabled={userSequence.includes(item.id)}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                    userSequence.includes(item.id)
                      ? 'opacity-40 bg-slate-100 border-slate-200 cursor-not-allowed'
                      : 'bg-white hover:bg-blue-50 border-slate-300 hover:border-blue-400 cursor-pointer shadow-xs'
                  }`}
                >
                  <span className="text-2xl">{item.symbol}</span>
                  <span className="text-[11px] font-medium text-slate-700">{item.word}</span>
                </button>
              ))}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleRetry}
              className="text-xs text-slate-500 hover:text-slate-800 underline flex items-center justify-center gap-1 mx-auto"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Show sequence again</span>
            </button>
          </div>
        </div>
      )}

      {/* Success Phase */}
      {phase === 'success' && (
        <div className="space-y-4 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-950">
          <div className="flex items-center justify-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <h4 className="font-bold text-sm">Sequence Remembered!</h4>
          </div>
          <p className="text-xs text-emerald-800">{feedback}</p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {levelIdx < SEQUENCE_LEVELS.length - 1 ? (
              <button
                type="button"
                onClick={handleNextLevel}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs"
              >
                <span>Try Next Level ({SEQUENCE_LEVELS[levelIdx + 1].length} items)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRetry}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Play Level Again</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Finish Button */}
      <div className="pt-2">
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Sequence
        </button>
      </div>
    </div>
  );
};
