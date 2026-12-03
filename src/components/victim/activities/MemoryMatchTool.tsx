import React, { useState } from 'react';
import { RotateCcw, CheckCircle2, Sparkles } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

interface Card {
  id: number;
  symbol: string;
  name: string;
  matched: boolean;
}

const NATURE_SYMBOLS = [
  { symbol: '🌸', name: 'Lotus' },
  { symbol: '🌿', name: 'Fern' },
  { symbol: '🌊', name: 'Wave' },
  { symbol: '☀️', name: 'Sun' },
  { symbol: '🕊️', name: 'Dove' },
  { symbol: '🍃', name: 'Breeze' }
];

export const MemoryMatchTool: React.FC<Props> = ({ onFinish }) => {
  const [cardCount, setCardCount] = useState<4 | 6>(6);
  
  const setupCards = (count: 4 | 6): Card[] => {
    const pairsCount = count / 2;
    const selected = NATURE_SYMBOLS.slice(0, pairsCount);
    const deck = [...selected, ...selected].map((item, idx) => ({
      id: idx,
      symbol: item.symbol,
      name: item.name,
      matched: false
    }));
    return deck.sort(() => Math.random() - 0.5);
  };

  const [cards, setCards] = useState<Card[]>(() => setupCards(6));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const handleFlip = (idx: number) => {
    if (flipped.length === 2 || cards[idx].matched || flipped.includes(idx)) return;

    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves(m => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      if (cards[firstIdx].symbol === cards[secondIdx].symbol) {
        setCards(prev => prev.map((c, i) => (i === firstIdx || i === secondIdx ? { ...c, matched: true } : c)));
        setFlipped([]);
      } else {
        setTimeout(() => {
          setFlipped([]);
        }, 900);
      }
    }
  };

  const allMatched = cards.every(c => c.matched);

  const resetGame = (count: 4 | 6 = cardCount) => {
    setCardCount(count);
    setCards(setupCards(count));
    setFlipped([]);
    setMoves(0);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Gentle Focus • Memory Match</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">Find the Peaceful Pairs</h3>
        <p className="text-xs text-slate-500 mt-1">
          Take your time at your own rhythm. No timers and no pressure.
        </p>
      </div>

      {/* Difficulty Switch */}
      <div className="flex items-center justify-center gap-2 text-xs">
        <span className="text-slate-500">Cards:</span>
        <button
          type="button"
          onClick={() => resetGame(4)}
          className={`px-2.5 py-1 rounded-lg border font-medium transition-colors ${
            cardCount === 4 
              ? 'bg-slate-900 text-white border-slate-900' 
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          4 Cards (2 pairs - Very Easy)
        </button>
        <button
          type="button"
          onClick={() => resetGame(6)}
          className={`px-2.5 py-1 rounded-lg border font-medium transition-colors ${
            cardCount === 6 
              ? 'bg-slate-900 text-white border-slate-900' 
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          6 Cards (3 pairs)
        </button>
      </div>

      {/* Cards Grid */}
      <div className={`grid gap-3 mx-auto ${cardCount === 4 ? 'grid-cols-2 max-w-xs' : 'grid-cols-3 max-w-sm'}`}>
        {cards.map((card, i) => {
          const isFlipped = flipped.includes(i) || card.matched;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(i)}
              disabled={card.matched}
              aria-label={isFlipped ? card.name : `Card ${i + 1}`}
              className={`h-24 rounded-2xl text-3xl font-bold flex items-center justify-center border-2 transition-all shadow-xs ${
                card.matched 
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 scale-95 cursor-default'
                  : isFlipped 
                    ? 'bg-white border-blue-500 shadow-sm'
                    : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-400 cursor-pointer'
              }`}
            >
              {isFlipped ? card.symbol : '✦'}
            </button>
          );
        })}
      </div>

      {allMatched && (
        <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-900 text-xs flex items-center justify-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>All pairs gently matched in {moves} moves! Take a soft breath.</span>
        </div>
      )}

      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => resetGame(cardCount)}
          className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Shuffle Again</span>
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Playing
        </button>
      </div>
    </div>
  );
};
