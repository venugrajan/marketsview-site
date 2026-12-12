import { useEffect, useRef, useState } from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import { CandlestickChart, Download, FileSpreadsheet, LineChart, RefreshCw } from 'lucide-react';
import type {
  CandlePoint,
  ChartDataResponse,
  MarketKey,
  MarketQuote,
  Timeframe,
} from '../types/markets';
import { ALL_TIMEFRAMES } from '../types/markets';
import { exportCandlesToFile, formatPrice } from '../utils/exportData';

interface InteractiveChartPanelProps {
  quotes: MarketQuote[];
  selectedAsset: MarketKey;
  onSelectAsset: (key: MarketKey) => void;
  timeframe: Timeframe;
  onSelectTimeframe: (tf: Timeframe) => void;
  chartData: ChartDataResponse | null;
  loading: boolean;
  isDark: boolean;
  onRefresh: () => void;
  onOpenExportModal: () => void;
}

export function InteractiveChartPanel({
  quotes,
  selectedAsset,
  onSelectAsset,
  timeframe,
  onSelectTimeframe,
  chartData,
  loading,
  isDark,
  onRefresh,
  onOpenExportModal,
}: InteractiveChartPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick'> | ISeriesApi<'Area'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const [chartType, setChartType] = useState<'candles' | 'area'>('candles');
  const [hoveredBar, setHoveredBar] = useState<CandlePoint | null>(null);

  const activeQuote = quotes.find((q) => q.key === selectedAsset);
  const candles = chartData?.candles ?? [];
  const latestBar = candles[candles.length - 1] ?? null;
  const displayBar = hoveredBar ?? latestBar;
  const decimals = chartData?.decimals ?? activeQuote?.decimals ?? 2;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 400,
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0f172a' : '#ffffff' },
        textColor: isDark ? '#94a3b8' : '#475569',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
        horzLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
      },
      crosshair: {
        vertLine: {
          color: isDark ? 'rgba(245, 158, 11, 0.45)' : 'rgba(15, 23, 42, 0.3)',
          labelBackgroundColor: isDark ? '#1e293b' : '#0f172a',
        },
        horzLine: {
          color: isDark ? 'rgba(245, 158, 11, 0.45)' : 'rgba(15, 23, 42, 0.3)',
          labelBackgroundColor: isDark ? '#1e293b' : '#0f172a',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      },
      timeScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartRef.current = chart;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: entry.contentRect.width });
        }
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, []);

  // Update theme colors smoothly when dark mode toggles
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0f172a' : '#ffffff' },
        textColor: isDark ? '#94a3b8' : '#475569',
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
        horzLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)' },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      },
      timeScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      },
    });
  }, [isDark]);

  // Populate series data when candles or chartType change
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    if (mainSeriesRef.current) {
      chart.removeSeries(mainSeriesRef.current);
      mainSeriesRef.current = null;
    }
    if (volumeSeriesRef.current) {
      chart.removeSeries(volumeSeriesRef.current);
      volumeSeriesRef.current = null;
    }

    if (candles.length === 0) return;

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });
    volumeSeries.setData(
      candles.map((c) => ({
        time: c.time as Time,
        value: c.volume,
        color:
          c.close >= c.open
            ? isDark
              ? 'rgba(22, 163, 74, 0.28)'
              : 'rgba(22, 163, 74, 0.22)'
            : isDark
            ? 'rgba(220, 38, 38, 0.28)'
            : 'rgba(220, 38, 38, 0.22)',
      }))
    );
    volumeSeriesRef.current = volumeSeries;

    if (chartType === 'candles') {
      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#16a34a',
        downColor: '#dc2626',
        borderVisible: false,
        wickUpColor: '#16a34a',
        wickDownColor: '#dc2626',
        priceFormat: {
          type: 'price',
          precision: decimals,
          minMove: Math.pow(10, -decimals),
        },
      });
      candleSeries.setData(
        candles.map((c) => ({
          time: c.time as Time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
      mainSeriesRef.current = candleSeries;
    } else {
      const areaSeries = chart.addSeries(AreaSeries, {
        lineColor: '#d97706',
        topColor: isDark ? 'rgba(217, 119, 6, 0.32)' : 'rgba(217, 119, 6, 0.22)',
        bottomColor: isDark ? 'rgba(217, 119, 6, 0.02)' : 'rgba(217, 119, 6, 0.0)',
        lineWidth: 2,
        priceFormat: {
          type: 'price',
          precision: decimals,
          minMove: Math.pow(10, -decimals),
        },
      });
      areaSeries.setData(
        candles.map((c) => ({
          time: c.time as Time,
          value: c.close,
        }))
      );
      mainSeriesRef.current = areaSeries;
    }

    chart.timeScale().fitContent();

    const candleLookup = new Map<number, CandlePoint>(candles.map((c) => [c.time, c]));
    const handleCrosshair = (param: { time?: Time }) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoveredBar(null);
        return;
      }
      const match = candleLookup.get(param.time) ?? null;
      setHoveredBar(match);
    };

    chart.subscribeCrosshairMove(handleCrosshair);
    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshair);
    };
  }, [candles, chartType, decimals, isDark]);

  const assetTabs: Array<{ key: MarketKey; label: string }> = [
    { key: 'GOLD', label: 'Gold' },
    { key: 'SILVER', label: 'Silver' },
    { key: 'CRUDE', label: 'Crude Oil' },
    { key: 'USDINR', label: 'USD/INR' },
    { key: 'MCX_GOLD', label: 'MCX Gold' },
    { key: 'MCX_SILVER', label: 'MCX Silver' },
    { key: 'MCX_CRUDE', label: 'MCX Crude' },
  ];

  return (
    <section
      id="charts"
      aria-label="Interactive Market Chart & Export"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* Asset Segmented Control */}
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto max-w-full">
            {assetTabs.map((tab) => {
              const active = tab.key === selectedAsset;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onSelectAsset(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Timeframe Selector */}
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1 overflow-x-auto max-w-full">
            {ALL_TIMEFRAMES.map((tf) => {
              const active = tf === timeframe;
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onSelectTimeframe(tf)}
                  className={`px-2.5 py-1.5 font-mono text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-amber-700 dark:text-amber-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tf}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart Mode + Quick Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
            <button
              type="button"
              onClick={() => setChartType('candles')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                chartType === 'candles'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <CandlestickChart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Candles</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType('area')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                chartType === 'area'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <LineChart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Area</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Refresh chart bars"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            disabled={candles.length === 0}
            onClick={() =>
              exportCandlesToFile({
                symbol: chartData?.symbol ?? selectedAsset,
                key: selectedAsset,
                timeframe,
                candles,
                format: 'csv',
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Options</span>
          </button>
        </div>
      </div>

      {/* Live OHLCV Crosshair Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 px-4 py-2.5 sm:px-6 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
            {activeQuote?.name ?? selectedAsset}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{chartData?.tvSymbol ?? activeQuote?.tvSymbol}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{timeframe}</span>
          {displayBar && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                {new Date(displayBar.time * 1000).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </>
          )}
        </div>

        {displayBar ? (
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
            <span>
              <span className="text-slate-400 dark:text-slate-500 mr-1">O</span>
              {formatPrice(displayBar.open, decimals)}
            </span>
            <span>
              <span className="text-slate-400 dark:text-slate-500 mr-1">H</span>
              {formatPrice(displayBar.high, decimals)}
            </span>
            <span>
              <span className="text-slate-400 dark:text-slate-500 mr-1">L</span>
              {formatPrice(displayBar.low, decimals)}
            </span>
            <span
              className={
                displayBar.close >= displayBar.open
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-red-600 dark:text-red-400 font-semibold'
              }
            >
              <span className="text-slate-400 dark:text-slate-500 font-normal mr-1">C</span>
              {formatPrice(displayBar.close, decimals)}
            </span>
            <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
              <span className="text-slate-400 dark:text-slate-500 mr-1">Vol</span>
              {displayBar.volume.toLocaleString()}
            </span>
          </div>
        ) : (
          <span className="text-slate-400">Loading bars…</span>
        )}
      </div>

      {/* TradingView Lightweight-Charts Canvas */}
      <div className="relative w-full h-[400px] bg-white dark:bg-slate-900">
        {loading && candles.length === 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 text-sm text-slate-500">
            Loading interactive chart…
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </section>
  );
}
