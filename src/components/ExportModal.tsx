import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { CandlePoint, ChartDataResponse, MarketKey, Timeframe } from '../types/markets';
import { ALL_TIMEFRAMES } from '../types/markets';
import {
  exportCandlesToFile,
  exportMultiAssetBundle,
  formatPrice,
  type ExportFormat,
} from '../utils/exportData';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  defaultAsset: MarketKey;
  defaultTimeframe: Timeframe;
  activeChartData: ChartDataResponse | null;
}

const ASSET_OPTIONS: Array<{ key: MarketKey | 'ALL'; label: string }> = [
  { key: 'GOLD', label: 'Gold (TVC:GOLD)' },
  { key: 'SILVER', label: 'Silver (TVC:SILVER)' },
  { key: 'CRUDE', label: 'Crude Oil (TVC:USOIL)' },
  { key: 'USDINR', label: 'USD / INR (FX_IDC:USDINR)' },
  { key: 'MCX_GOLD', label: 'MCX Gold (MCX:GOLD1!)' },
  { key: 'MCX_SILVER', label: 'MCX Silver (MCX:SILVER1!)' },
  { key: 'MCX_CRUDE', label: 'MCX Crude (MCX:CRUDEOIL1!)' },
  { key: 'ALL', label: 'All 7 Markets Bundle' },
];

export function ExportModal({
  open,
  onClose,
  defaultAsset,
  defaultTimeframe,
  activeChartData,
}: ExportModalProps) {
  const [scope, setScope] = useState<MarketKey | 'ALL'>(defaultAsset);
  const [timeframe, setTimeframe] = useState<Timeframe>(defaultTimeframe);
  const [barLimit, setBarLimit] = useState<'50' | '100' | 'ALL'>('ALL');
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [previewCandles, setPreviewCandles] = useState<CandlePoint[]>([]);
  const [previewSymbol, setPreviewSymbol] = useState<string>('TVC:GOLD');
  const [previewDecimals, setPreviewDecimals] = useState<number>(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setScope(defaultAsset);
      setTimeframe(defaultTimeframe);
      setError(null);
    }
  }, [open, defaultAsset, defaultTimeframe]);

  useEffect(() => {
    if (!open) return;
    if (scope !== 'ALL' && activeChartData && activeChartData.key === scope && activeChartData.timeframe === timeframe) {
      setPreviewCandles(activeChartData.candles);
      setPreviewSymbol(activeChartData.symbol);
      setPreviewDecimals(activeChartData.decimals);
      return;
    }

    const targetKey: MarketKey = scope === 'ALL' ? 'GOLD' : scope;
    let cancelled = false;
    fetch(`/api/chart?symbol=${targetKey}&timeframe=${timeframe}`)
      .then((r) => r.json())
      .then((data: ChartDataResponse) => {
        if (!cancelled && Array.isArray(data.candles)) {
          setPreviewCandles(data.candles);
          setPreviewSymbol(data.symbol);
          setPreviewDecimals(data.decimals);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, scope, timeframe, activeChartData]);

  if (!open) return null;

  const sliceBars = (bars: CandlePoint[]) => {
    if (barLimit === '50') return bars.slice(-50);
    if (barLimit === '100') return bars.slice(-100);
    return bars;
  };

  const handleDownload = async () => {
    setBusy(true);
    setError(null);
    try {
      if (scope === 'ALL') {
        const keys: MarketKey[] = ['GOLD', 'SILVER', 'CRUDE', 'USDINR', 'MCX_GOLD', 'MCX_SILVER', 'MCX_CRUDE'];
        const responses = await Promise.all(
          keys.map((k) => fetch(`/api/chart?symbol=${k}&timeframe=${timeframe}`).then((r) => r.json() as Promise<ChartDataResponse>))
        );
        exportMultiAssetBundle({
          datasets: responses.map((res) => ({
            key: res.key,
            symbol: res.symbol,
            timeframe: res.timeframe,
            candles: sliceBars(res.candles),
          })),
          format,
        });
      } else {
        const res = (await fetch(`/api/chart?symbol=${scope}&timeframe=${timeframe}`).then((r) =>
          r.json()
        )) as ChartDataResponse;
        exportCandlesToFile({
          key: res.key,
          symbol: res.symbol,
          timeframe: res.timeframe,
          candles: sliceBars(res.candles),
          format,
        });
      }
      onClose();
    } catch {
      setError('Could not export historical bars. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const sampleRows = sliceBars(previewCandles).slice(-6).reverse();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 id="export-modal-title" className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Export Historical Market Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Download OHLCV price history in CSV, Excel-ready CSV, or structured JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            aria-label="Close export modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="export-asset" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Market Dataset
              </label>
              <select
                id="export-asset"
                value={scope}
                onChange={(e) => setScope(e.target.value as MarketKey | 'ALL')}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {ASSET_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="export-timeframe" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Candle Interval
              </label>
              <select
                id="export-timeframe"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as Timeframe)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {ALL_TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Bar Window
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(['50', '100', 'ALL'] as const).map((lim) => (
                  <button
                    key={lim}
                    type="button"
                    onClick={() => setBarLimit(lim)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      barLimit === lim
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lim === 'ALL' ? 'All Bars' : `Last ${lim}`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                File Format
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(
                  [
                    { id: 'csv', label: 'CSV' },
                    { id: 'excel-csv', label: 'Excel CSV' },
                    { id: 'json', label: 'JSON' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFormat(fmt.id)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      format === fmt.id
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Preview Table */}
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
              <span>
                Latest sample ({scope === 'ALL' ? 'Gold preview of 5-asset bundle' : previewSymbol} · {timeframe})
              </span>
              <span className="font-mono tabular-nums">
                {sliceBars(previewCandles).length} rows ready
              </span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-medium">Timestamp (UTC)</th>
                    <th className="px-3 py-2 font-medium text-right">Open</th>
                    <th className="px-3 py-2 font-medium text-right">High</th>
                    <th className="px-3 py-2 font-medium text-right">Low</th>
                    <th className="px-3 py-2 font-medium text-right">Close</th>
                    <th className="px-3 py-2 font-medium text-right">Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                  {sampleRows.map((row) => (
                    <tr key={row.time} className="text-slate-700 dark:text-slate-300">
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        {row.isoTime.replace('T', ' ').slice(0, 16)}
                      </td>
                      <td className="px-3 py-1.5 text-right">{formatPrice(row.open, previewDecimals)}</td>
                      <td className="px-3 py-1.5 text-right">{formatPrice(row.high, previewDecimals)}</td>
                      <td className="px-3 py-1.5 text-right">{formatPrice(row.low, previewDecimals)}</td>
                      <td className="px-3 py-1.5 text-right">{formatPrice(row.close, previewDecimals)}</td>
                      <td className="px-3 py-1.5 text-right">{row.volume.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || previewCandles.length === 0}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-amber-500 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busy ? 'Preparing…' : 'Download File'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
