import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, RefreshCw } from 'lucide-react';
import type {
  AssetTechnicals,
  IndicatorReading,
  MarketKey,
  SignalAction,
  SignalRating,
  Timeframe,
} from '../types/markets';
import { ALL_TIMEFRAMES } from '../types/markets';
import { formatPrice } from '../utils/exportData';
import { TradingViewWidget } from './TradingViewWidget';

interface TradingViewSignalsPanelProps {
  assets: AssetTechnicals[];
  loading: boolean;
  selectedAsset: MarketKey;
  selectedTimeframe: Timeframe;
  onSelectAssetAndTf: (key: MarketKey, tf: Timeframe) => void;
  onRefresh: () => void;
  isDark: boolean;
}

const TV_WIDGET_INSTRUMENTS: Array<{ symbol: string; title: string }> = [
  { symbol: 'TVC:GOLD', title: 'Gold (Spot XAU/USD)' },
  { symbol: 'TVC:SILVER', title: 'Silver (Spot XAG/USD)' },
  { symbol: 'TVC:USOIL', title: 'Crude Oil (WTI)' },
  { symbol: 'FX_IDC:USDINR', title: 'USD / INR' },
];

function getRatingStyle(rating: SignalRating | SignalAction): {
  text: string;
  bg: string;
  border: string;
} {
  switch (rating) {
    case 'Strong Buy':
      return {
        text: 'text-emerald-700 dark:text-emerald-300',
        bg: 'bg-emerald-500/12 dark:bg-emerald-500/15',
        border: 'border-emerald-500/30',
      };
    case 'Buy':
      return {
        text: 'text-emerald-600 dark:text-emerald-400',
        bg: 'bg-emerald-500/8 dark:bg-emerald-500/10',
        border: 'border-emerald-500/20',
      };
    case 'Strong Sell':
      return {
        text: 'text-red-700 dark:text-red-300',
        bg: 'bg-red-500/12 dark:bg-red-500/15',
        border: 'border-red-500/30',
      };
    case 'Sell':
      return {
        text: 'text-red-600 dark:text-red-400',
        bg: 'bg-red-500/8 dark:bg-red-500/10',
        border: 'border-red-500/20',
      };
    default:
      return {
        text: 'text-slate-600 dark:text-slate-300',
        bg: 'bg-slate-500/8 dark:bg-slate-700/30',
        border: 'border-slate-300/60 dark:border-slate-700',
      };
  }
}

function SignalIcon({ action }: { action: SignalRating | SignalAction }) {
  if (action === 'Buy' || action === 'Strong Buy') {
    return <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (action === 'Sell' || action === 'Strong Sell') {
    return <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

function IndicatorList({ title, items }: { title: string; items: IndicatorReading[] }) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">{title}</h4>
      <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-b border-slate-100 dark:border-slate-800/80">
        {items.map((item) => {
          const st = getRatingStyle(item.action);
          return (
            <div key={item.name} className="flex items-center justify-between py-2 text-xs gap-3">
              <span className="text-slate-600 dark:text-slate-400 truncate">{item.name}</span>
              <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                <span className="text-slate-800 dark:text-slate-200">
                  {item.value !== null ? item.value : '—'}
                </span>
                <span className={`inline-flex items-center gap-0.5 w-16 justify-end font-sans font-medium ${st.text}`}>
                  <SignalIcon action={item.action} />
                  <span>{item.action}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TradingViewSignalsPanel({
  assets,
  loading,
  selectedAsset,
  selectedTimeframe,
  onSelectAssetAndTf,
  onRefresh,
  isDark,
}: TradingViewSignalsPanelProps) {
  const [detailTab, setDetailTab] = useState<'oscillators' | 'ma'>('oscillators');
  const [widgetTf, setWidgetTf] = useState<Timeframe>('1D');

  const activeAssetData = assets.find((a) => a.key === selectedAsset) ?? assets[0] ?? null;
  const activeTfData = activeAssetData?.timeframes[selectedTimeframe] ?? null;

  return (
    <section
      id="indicators"
      aria-label="TradingView Technical Analysis Widgets and Buy/Sell Indicators"
      className="space-y-6"
    >
      {/* Part 1: Official TradingView Technical Analysis Widgets Grid (Gold, Silver, Crude Oil, USD/INR) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              TradingView Technical Analysis Widgets — Gold, Silver, Crude Oil &amp; USD/INR
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live Buy / Sell gauges from TradingView across 1M, 15M, 30M, 1H, 4H, 1D, and 1W timeframes.
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto max-w-full">
            {ALL_TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setWidgetTf(tf)}
                className={`px-2.5 py-1.5 font-mono text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  widgetTf === tf
                    ? 'bg-white dark:bg-slate-950 text-amber-700 dark:text-amber-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {TV_WIDGET_INSTRUMENTS.map((inst) => (
            <TradingViewWidget
              key={inst.symbol}
              symbol={inst.symbol}
              title={inst.title}
              timeframe={widgetTf}
              isDark={isDark}
            />
          ))}
        </div>
      </div>

      {/* Part 2: Multi-Timeframe Summary Matrix & Oscillator/MA Details */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-4 py-4 sm:px-6">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Multi-Timeframe Consensus Matrix (1W to 1M)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any cell to inspect exact RSI, MACD, Stochastic, and Moving Average readings.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Recalculate</span>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="xl:col-span-7 p-4 sm:p-6 overflow-x-auto">
            {loading && assets.length === 0 ? (
              <div className="space-y-3 animate-pulse">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800" />
                ))}
              </div>
            ) : (
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Instrument</th>
                    <th className="py-2.5 px-2 text-right">Last Price</th>
                    {ALL_TIMEFRAMES.map((tf) => (
                      <th key={tf} className="py-2.5 px-1.5 text-center font-mono">
                        {tf}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {assets.map((asset) => (
                    <tr
                      key={asset.key}
                      className={`transition-colors ${
                        asset.key === selectedAsset
                          ? 'bg-amber-500/5 dark:bg-amber-500/5'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectAssetAndTf(asset.key, selectedTimeframe)}
                          className="text-left cursor-pointer group"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:underline">
                            {asset.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                            {asset.tvSymbol}
                          </div>
                        </button>
                      </td>

                      <td className="py-3 px-2 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {formatPrice(asset.price, asset.decimals)}
                      </td>

                      {ALL_TIMEFRAMES.map((tf) => {
                        const tfData = asset.timeframes[tf];
                        const isCellActive = asset.key === selectedAsset && tf === selectedTimeframe;
                        const style = getRatingStyle(tfData.summary);
                        const shortLabel =
                          tfData.summary === 'Strong Buy'
                            ? 'S. Buy'
                            : tfData.summary === 'Strong Sell'
                            ? 'S. Sell'
                            : tfData.summary;

                        return (
                          <td key={tf} className="py-2 px-1 text-center">
                            <button
                              type="button"
                              onClick={() => onSelectAssetAndTf(asset.key, tf)}
                              className={`w-full inline-flex items-center justify-center gap-0.5 rounded-md border px-1.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${style.bg} ${style.text} ${
                                isCellActive
                                  ? 'ring-2 ring-amber-500 border-amber-500'
                                  : `${style.border} hover:brightness-95 dark:hover:brightness-110`
                              }`}
                            >
                              <SignalIcon action={tfData.summary} />
                              <span>{shortLabel}</span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="xl:col-span-5 p-4 sm:p-6">
            {activeAssetData && activeTfData ? (
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                      <span>{activeAssetData.name}</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono text-amber-700 dark:text-amber-400">
                        {selectedTimeframe}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Buy {activeTfData.buyCount} · Neutral {activeTfData.neutralCount} · Sell {activeTfData.sellCount}
                    </div>
                  </div>
                  <span className={`text-xs font-semibold ${getRatingStyle(activeTfData.summary).text}`}>
                    {activeTfData.summary}
                  </span>
                </div>

                <div className="mt-3">
                  <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 mb-3">
                    <button
                      type="button"
                      onClick={() => setDetailTab('oscillators')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        detailTab === 'oscillators'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Oscillators ({activeTfData.oscillators.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab('ma')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        detailTab === 'ma'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Moving Averages ({activeTfData.movingAverages.length})
                    </button>
                  </div>

                  {detailTab === 'oscillators' ? (
                    <IndicatorList title="Oscillators" items={activeTfData.oscillators} />
                  ) : (
                    <IndicatorList title="Moving Averages" items={activeTfData.movingAverages} />
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
