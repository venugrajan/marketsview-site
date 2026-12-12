import { ArrowDownRight, ArrowUpRight, Pause, Play, RefreshCw } from 'lucide-react';
import type { SurabiBullionResponse } from '../types/markets';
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
  const formatCell = (val: number | null, currency: 'INR' | 'USD', decimals: number) => {
    if (val === null) return '—';
    const prefix = currency === 'INR' ? '₹' : '$';
    return decimals === 0 ? `${prefix}${formatInr(val)}` : `${prefix}${formatPrice(val, decimals)}`;
  };

  return (
    <section
      id="bullion"
      aria-label="Surabi Bullion Live Rates"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-4 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {data?.tableTitle ?? 'Surabi Bullion — Live Rates'}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{data?.city ?? 'Coimbatore, TN'}</span>
            {data?.updatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Synced {new Date(data.updatedAt).toLocaleTimeString()}
                </span>
              </>
            )}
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
          <table className="w-full min-w-[640px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/20">
                <th className="py-3 pl-4 sm:pl-6 pr-3">Commodity / Product</th>
                <th className="py-3 px-3">Purity · Unit</th>
                <th className="py-3 px-3 text-right">Bid (Buy)</th>
                <th className="py-3 px-3 text-right">Ask (Sell)</th>
                <th className="py-3 px-3 text-right">High</th>
                <th className="py-3 pl-3 pr-4 sm:pr-6 text-right">Low</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {data.rows.map((row) => {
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
                    <td className="py-3.5 pl-4 sm:pl-6 pr-3 font-medium text-slate-900 dark:text-slate-100">
                      {row.product}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.purity} · {row.unit}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCell(row.bid, row.currency, row.decimals)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={`inline-flex items-center justify-end gap-1 ${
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
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatCell(row.high, row.currency, row.decimals)}
                    </td>
                    <td className="py-3.5 pl-3 pr-4 sm:pr-6 text-right font-mono text-xs tabular-nums text-red-700 dark:text-red-400">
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
