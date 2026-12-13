import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Pause, Play, RefreshCw } from 'lucide-react';
import type { BullionRateRow, SurabiBullionResponse } from '../types/markets';
import { formatInr, formatPrice } from '../utils/exportData';

interface BullionRatesPanelProps {
  data: SurabiBullionResponse | null;
  loading: boolean;
  autoUpdate: boolean;
  onToggleAutoUpdate: () => void;
  secondsToNext: number;
  onManualRefresh: () => void;
}

export function BullionRatesPanel({
  data,
  loading,
  autoUpdate,
  onToggleAutoUpdate,
  secondsToNext,
  onManualRefresh,
}: BullionRatesPanelProps) {
  const [activeTab, setActiveTab] = useState<'surabi' | 'kjpl'>('surabi');

  const formatCell = (val: number | null, currency: 'INR' | 'USD', decimals: number) => {
    if (val === null) return '-';
    const prefix = currency === 'INR' ? '₹' : '$';
    return decimals === 0 ? `${prefix}${formatInr(val)}` : `${prefix}${formatPrice(val, decimals)}`;
  };

  const rows: BullionRateRow[] =
    activeTab === 'surabi' ? data?.rows ?? [] : data?.kjplRows ?? [];

  return (
    <section
      id="bullion"
      aria-label="Surabi Bullion & KJPL Live Rates"
      className="flex flex-col h-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 dark:border-slate-800 px-3.5 py-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('surabi')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'surabi'
                  ? 'bg-white dark:bg-slate-950 text-amber-700 dark:text-amber-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Surabi Bullion
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('kjpl')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'kjpl'
                  ? 'bg-white dark:bg-slate-950 text-amber-700 dark:text-amber-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              KJPL Live Rates
            </button>
          </div>
        </div>

        {/* Auto-update & Refresh Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoUpdate}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              autoUpdate
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {autoUpdate ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="font-mono tabular-nums">
              {autoUpdate ? `Auto (${secondsToNext}s)` : 'Paused'}
            </span>
          </button>

          <button
            type="button"
            onClick={onManualRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Refresh bullion table"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Update Now</span>
          </button>
        </div>
      </div>

      {/* Live Table */}
      <div className="overflow-x-auto">
        {loading && !data ? (
          <div className="p-6 space-y-3 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : data ? (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/20">
                <th className="py-2.5 pl-3.5 pr-2">Commodity / Product</th>
                <th className="py-2.5 px-2 hidden sm:table-cell">Purity</th>
                <th className="py-2.5 px-2 text-right">Bid</th>
                <th className="py-2.5 px-2 text-right">Ask</th>
                <th className="py-2.5 px-2 text-right">High</th>
                <th className="py-2.5 pl-2 pr-3.5 text-right">Low</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-[13px]">
              {rows.map((row) => {
                const flashClass =
                  row.direction === 'up'
                    ? 'animate-flash-up'
                    : row.direction === 'down'
                    ? 'animate-flash-down'
                    : '';

                return (
                  <tr
                    key={row.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${flashClass}`}
                  >
                    <td className="py-2.5 pl-3.5 pr-2 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {row.product}
                    </td>
                    <td className="py-2.5 px-2 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap hidden sm:table-cell">
                      {row.purity} · {row.unit}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatCell(row.bid, row.currency, row.decimals)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      <span
                        className={`inline-flex items-center justify-end gap-0.5 ${
                          row.direction === 'up'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : row.direction === 'down'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {row.direction === 'up' && (
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {row.direction === 'down' && (
                          <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{formatCell(row.ask, row.currency, row.decimals)}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatCell(row.high, row.currency, row.decimals)}
                    </td>
                    <td className="py-2.5 pl-2 pr-3.5 text-right font-mono text-[11px] tabular-nums text-red-700 dark:text-red-400 whitespace-nowrap">
                      {formatCell(row.low, row.currency, row.decimals)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </div>
    </section>
  );
}
