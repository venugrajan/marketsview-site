import { useEffect, useRef } from 'react';
import type { Timeframe } from '../types/markets';

interface TradingViewWidgetProps {
  symbol: string;
  title: string;
  timeframe: Timeframe;
  isDark: boolean;
}

function mapTimeframeToTvInterval(tf: Timeframe): string {
  switch (tf) {
    case '1M':
      return '1m';
    case '15M':
      return '15m';
    case '30M':
      return '30m';
    case '1H':
      return '1h';
    case '4H':
      return '4h';
    case '1D':
      return '1D';
    case '1W':
      return '1W';
  }
}

export function TradingViewWidget({ symbol, title, timeframe, isDark }: TradingViewWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget';
    container.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js';
    script.type = 'text/javascript';
    script.async = true;
    script.innerHTML = JSON.stringify({
      interval: mapTimeframeToTvInterval(timeframe),
      width: '100%',
      isTransparent: true,
      height: 410,
      symbol,
      showIntervalTabs: true,
      displayMode: 'single',
      locale: 'en',
      colorTheme: isDark ? 'dark' : 'light',
    });

    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [symbol, timeframe, isDark]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 px-4 py-2.5">
        <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </span>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {symbol} · {timeframe}
        </span>
      </div>
      <div className="tradingview-widget-container w-full min-h-[410px]" ref={containerRef} />
    </div>
  );
}
