import { useCallback, useEffect, useState } from 'react';
import { BullionRatesPanel } from './components/BullionRatesPanel';
import { ExportModal } from './components/ExportModal';
import { InteractiveChartPanel } from './components/InteractiveChartPanel';
import { MarketStrip } from './components/MarketStrip';
import { TopBar } from './components/TopBar';
import { TradingViewSignalsPanel } from './components/TradingViewSignalsPanel';
import type {
  AssetTechnicals,
  ChartDataResponse,
  MarketKey,
  MarketQuote,
  SurabiBullionResponse,
  Timeframe,
} from './types/markets';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.documentElement.classList.contains('dark');
  });

  const [selectedAsset, setSelectedAsset] = useState<MarketKey>('GOLD');
  const [timeframe, setTimeframe] = useState<Timeframe>('1D');

  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [quotesLoading, setQuotesLoading] = useState<boolean>(true);

  const [chartData, setChartData] = useState<ChartDataResponse | null>(null);
  const [chartLoading, setChartLoading] = useState<boolean>(true);

  const [technicals, setTechnicals] = useState<AssetTechnicals[]>([]);
  const [technicalsLoading, setTechnicalsLoading] = useState<boolean>(true);

  const [bullionData, setBullionData] = useState<SurabiBullionResponse | null>(null);
  const [bullionLoading, setBullionLoading] = useState<boolean>(true);
  const [bullionAutoUpdate, setBullionAutoUpdate] = useState<boolean>(true);
  const [bullionCountdown, setBullionCountdown] = useState<number>(3);

  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('marketsview-theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('marketsview-theme', 'light');
      }
      return next;
    });
  };

  const fetchQuotes = useCallback(async () => {
    try {
      const resp = await fetch('/api/markets');
      if (!resp.ok) throw new Error('Markets request failed');
      const json = (await resp.json()) as { quotes: MarketQuote[] };
      setQuotes(json.quotes);
      setApiError(null);
    } catch {
      setApiError('Unable to reach live market feed. Retrying automatically.');
    } finally {
      setQuotesLoading(false);
    }
  }, []);

  const fetchChart = useCallback(async (asset: MarketKey, tf: Timeframe, silent = false) => {
    if (!silent) setChartLoading(true);
    try {
      const resp = await fetch(`/api/chart?symbol=${asset}&timeframe=${tf}`);
      if (!resp.ok) throw new Error('Chart request failed');
      const json = (await resp.json()) as ChartDataResponse;
      setChartData(json);
    } catch {
      // Keep prior chart bars if transient fetch fails
    } finally {
      if (!silent) setChartLoading(false);
    }
  }, []);

  const fetchTechnicals = useCallback(async (silent = false) => {
    if (!silent) setTechnicalsLoading(true);
    try {
      const resp = await fetch('/api/technicals');
      if (!resp.ok) throw new Error('Technicals request failed');
      const json = (await resp.json()) as { assets: AssetTechnicals[] };
      setTechnicals(json.assets);
    } catch {
      // Keep prior technicals
    } finally {
      if (!silent) setTechnicalsLoading(false);
    }
  }, []);

  const fetchBullion = useCallback(async () => {
    try {
      const resp = await fetch('/api/bullion');
      if (!resp.ok) throw new Error('Bullion request failed');
      const json = (await resp.json()) as SurabiBullionResponse;
      setBullionData(json);
    } catch {
      // Keep prior bullion rows
    } finally {
      setBullionLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuotes();
    fetchTechnicals();
    fetchBullion();
  }, [fetchQuotes, fetchTechnicals, fetchBullion]);

  useEffect(() => {
    fetchChart(selectedAsset, timeframe);
  }, [selectedAsset, timeframe, fetchChart]);

  // Continuous live updates for all sections
  useEffect(() => {
    const id = setInterval(() => {
      fetchQuotes();
    }, 3000);
    return () => clearInterval(id);
  }, [fetchQuotes]);

  useEffect(() => {
    const id = setInterval(() => {
      fetchChart(selectedAsset, timeframe, true);
    }, 15000);
    return () => clearInterval(id);
  }, [selectedAsset, timeframe, fetchChart]);

  useEffect(() => {
    const id = setInterval(() => {
      fetchTechnicals(true);
    }, 20000);
    return () => clearInterval(id);
  }, [fetchTechnicals]);

  useEffect(() => {
    if (!bullionAutoUpdate) return;
    const id = setInterval(() => {
      setBullionCountdown((prev) => {
        if (prev <= 1) {
          fetchBullion();
          return 3;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [bullionAutoUpdate, fetchBullion]);

  const handleSelectAssetAndTf = (key: MarketKey, tf: Timeframe) => {
    setSelectedAsset(key);
    setTimeframe(tf);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopBar
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />

      <main className="w-full flex-1 px-3 py-4 sm:px-4 lg:px-6 space-y-5">
        {apiError && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            {apiError}
          </div>
        )}

        {/* Top Row: Market Boxes (Left, 3 per line) & Surabi/KJPL Bullion (Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
          <div className="xl:col-span-6 2xl:col-span-5 min-w-0">
            <MarketStrip
              quotes={quotes}
              loading={quotesLoading}
              selectedAsset={selectedAsset}
              onSelectAsset={setSelectedAsset}
            />
          </div>

          <div className="xl:col-span-6 2xl:col-span-7 min-w-0 flex flex-col">
            <BullionRatesPanel
              data={bullionData}
              loading={bullionLoading}
              autoUpdate={bullionAutoUpdate}
              onToggleAutoUpdate={() => setBullionAutoUpdate((v) => !v)}
              secondsToNext={bullionCountdown}
              onManualRefresh={() => {
                fetchBullion();
                setBullionCountdown(3);
              }}
            />
          </div>
        </div>

        {/* 3rd Line: Interactive Chart & Export (Default 1D) */}
        <InteractiveChartPanel
          quotes={quotes}
          selectedAsset={selectedAsset}
          onSelectAsset={setSelectedAsset}
          timeframe={timeframe}
          onSelectTimeframe={setTimeframe}
          chartData={chartData}
          loading={chartLoading}
          isDark={isDark}
          onRefresh={() => fetchChart(selectedAsset, timeframe)}
          onOpenExportModal={() => setExportOpen(true)}
        />

        {/* 4th Line: TradingView Technical Analysis Widgets & Multi-Timeframe Indicators (Default 1D) */}
        <TradingViewSignalsPanel
          assets={technicals}
          loading={technicalsLoading}
          selectedAsset={selectedAsset}
          selectedTimeframe={timeframe}
          onSelectAssetAndTf={handleSelectAssetAndTf}
          onRefresh={() => fetchTechnicals()}
          isDark={isDark}
        />
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-4 px-3 sm:px-4 lg:px-6">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>MARKETSVIEW · Global Commodities, MCX, USD/INR &amp; Surabi Bullion Rates</span>
          <span>Live feeds from TradingView &amp; Surabi Bullion.</span>
        </div>
      </footer>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        defaultAsset={selectedAsset}
        defaultTimeframe={timeframe}
        activeChartData={chartData}
      />
    </div>
  );
}
