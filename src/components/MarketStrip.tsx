import { useEffect, useRef, useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import type { MarketKey, MarketQuote } from '../types/markets';
import { formatInr, formatPrice } from '../utils/exportData';

interface MarketStripProps {
  quotes: MarketQuote[];
  loading: boolean;
  selectedAsset: MarketKey;
  onSelectAsset: (key: MarketKey) => void;
}

function Sparkline({ data, isUp }: { data: number[]; isUp: boolean }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 46;
  const height = 20;

  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const strokeColor = isUp ? '#16a34a' : '#dc2626';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function MarketStrip({ quotes, loading, selectedAsset, onSelectAsset }: MarketStripProps) {
  const prevPricesRef = useRef<Record<string, number>>({});
  const [flashMap, setFlashMap] = useState<Record<string, 'up' | 'down' | null>>({});

  useEffect(() => {
    if (quotes.length === 0) return;
    const nextFlash: Record<string, 'up' | 'down' | null> = {};
    let hasChange = false;
    for (const q of quotes) {
      const prev = prevPricesRef.current[q.key];
      if (prev !== undefined && prev !== q.price) {
        nextFlash[q.key] = q.price > prev ? 'up' : 'down';
        hasChange = true;
      }
      prevPricesRef.current[q.key] = q.price;
    }
    if (hasChange) {
      setFlashMap(nextFlash);
      const t = setTimeout(() => setFlashMap({}), 700);
      return () => clearTimeout(t);
    }
  }, [quotes]);

  const formatQuoteNum = (val: number, q: MarketQuote) => {
    if (q.currency === 'INR' && q.decimals === 0) {
      return formatInr(val);
    }
    return formatPrice(val, q.decimals);
  };

  if (loading && quotes.length === 0) {
    return (
      <section
        id="markets"
        aria-label="Live Commodity, FX & MCX Quotes"
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 h-full"
      >
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className={`h-[124px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 animate-pulse ${
              idx === 6 ? 'sm:col-span-2 md:col-span-3' : ''
            }`}
          >
            <div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-3 h-6 w-24 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-3 h-3 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
          </div>
        ))}
      </section>
    );
  }

  return (
    <section
      id="markets"
      aria-label="Live Commodity, FX & MCX Quotes"
      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 h-full"
    >
      {quotes.map((q, idx) => {
        const isSelected = q.key === selectedAsset;
        const isUp = q.change >= 0;
        const flash = flashMap[q.key];
        const isLastSingle = quotes.length === 7 && idx === 6;

        return (
          <button
            key={q.key}
            type="button"
            onClick={() => onSelectAsset(q.key)}
            className={`group flex flex-col justify-between text-left rounded-xl border p-2.5 sm:p-3 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              isLastSingle ? 'sm:col-span-2 md:col-span-3' : ''
            } ${
              isSelected
                ? 'border-amber-600/80 dark:border-amber-500/80 bg-white dark:bg-slate-900 ring-1 ring-amber-500/20'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            } ${flash === 'up' ? 'animate-flash-up' : flash === 'down' ? 'animate-flash-down' : ''}`}
          >
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
                <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {q.name}
                </span>
                <span className="hidden 2xl:inline text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="hidden 2xl:inline font-mono text-[10px] whitespace-nowrap">{q.shortName}</span>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                {q.unit}
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-1.5">
              <div className="font-mono text-base sm:text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums whitespace-nowrap">
                {q.currency === 'INR' ? '₹' : '$'}
                {formatQuoteNum(q.price, q)}
              </div>
              <Sparkline data={q.sparkline} isUp={isUp} />
            </div>

            <div
              className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium tabular-nums whitespace-nowrap ${
                isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {isUp ? (
                <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isUp ? '+' : ''}
                {formatQuoteNum(q.change, q)} ({isUp ? '+' : ''}
                {q.changePercent.toFixed(2)}%)
              </span>
            </div>

            <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
              <span>H: {formatQuoteNum(q.high, q)}</span>
              <span>L: {formatQuoteNum(q.low, q)}</span>
            </div>
          </button>
        );
      })}
    </section>
  );
}
