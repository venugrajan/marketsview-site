import type { CandlePoint, MarketKey, Timeframe } from '../types/markets';

export type ExportFormat = 'csv' | 'excel-csv' | 'json';

export function formatPrice(value: number, decimals = 2): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatInr(value: number): string {
  return value.toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  });
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCandlesToFile(params: {
  symbol: string;
  key: MarketKey;
  timeframe: Timeframe;
  candles: CandlePoint[];
  format: ExportFormat;
}) {
  const { symbol, key, timeframe, candles, format } = params;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeSym = symbol.replace(/[^a-zA-Z0-9_-]/g, '_');

  if (format === 'json') {
    const payload = {
      platform: 'marketsview',
      asset: key,
      symbol,
      timeframe,
      exportedAt: new Date().toISOString(),
      count: candles.length,
      data: candles.map((c) => ({
        timestamp: c.isoTime,
        unixSeconds: c.time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      })),
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `marketsview_${safeSym}_${timeframe}_${dateStamp}.json`,
      'application/json;charset=utf-8'
    );
    return;
  }

  const headers = ['Timestamp (UTC)', 'Unix Time', 'Symbol', 'Timeframe', 'Open', 'High', 'Low', 'Close', 'Volume'];
  const rows = candles.map((c) => [
    c.isoTime,
    String(c.time),
    symbol,
    timeframe,
    String(c.open),
    String(c.high),
    String(c.low),
    String(c.close),
    String(c.volume),
  ]);

  const csvBody = [headers, ...rows].map((r) => r.join(',')).join('\n');
  const finalContent = format === 'excel-csv' ? `\uFEFF${csvBody}` : csvBody;
  triggerDownload(
    finalContent,
    `marketsview_${safeSym}_${timeframe}_${dateStamp}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function exportMultiAssetBundle(params: {
  datasets: Array<{ key: MarketKey; symbol: string; timeframe: Timeframe; candles: CandlePoint[] }>;
  format: ExportFormat;
}) {
  const { datasets, format } = params;
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === 'json') {
    const payload = {
      platform: 'marketsview',
      exportedAt: new Date().toISOString(),
      assets: datasets.map((d) => ({
        asset: d.key,
        symbol: d.symbol,
        timeframe: d.timeframe,
        count: d.candles.length,
        data: d.candles.map((c) => ({
          timestamp: c.isoTime,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume,
        })),
      })),
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `marketsview_all_markets_${dateStamp}.json`,
      'application/json;charset=utf-8'
    );
    return;
  }

  const headers = ['Asset', 'Symbol', 'Timeframe', 'Timestamp (UTC)', 'Open', 'High', 'Low', 'Close', 'Volume'];
  const rows: string[][] = [];
  for (const d of datasets) {
    for (const c of d.candles) {
      rows.push([
        d.key,
        d.symbol,
        d.timeframe,
        c.isoTime,
        String(c.open),
        String(c.high),
        String(c.low),
        String(c.close),
        String(c.volume),
      ]);
    }
  }
  const csvBody = [headers, ...rows].map((r) => r.join(',')).join('\n');
  const finalContent = format === 'excel-csv' ? `\uFEFF${csvBody}` : csvBody;
  triggerDownload(
    finalContent,
    `marketsview_all_markets_${dateStamp}.csv`,
    'text/csv;charset=utf-8'
  );
}
