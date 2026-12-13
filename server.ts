import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AssetTechnicals,
  BullionRateRow,
  CandlePoint,
  ChartDataResponse,
  IndicatorReading,
  MarketKey,
  MarketQuote,
  SignalAction,
  SignalRating,
  SurabiBullionResponse,
  Timeframe,
  TimeframeTechnicals,
} from './src/types/markets';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface AssetConfig {
  key: MarketKey;
  name: string;
  shortName: string;
  yahooSymbol: string;
  displaySymbol: string;
  tvSymbol: string;
  unit: string;
  currency: string;
  decimals: number;
  basePrice: number;
  volatility: number;
  spread: number;
}

const ASSETS: Record<MarketKey, AssetConfig> = {
  GOLD: {
    key: 'GOLD',
    name: 'Gold',
    shortName: 'XAU/USD',
    yahooSymbol: 'GC=F',
    displaySymbol: 'TVC:GOLD',
    tvSymbol: 'TVC:GOLD',
    unit: 'USD / oz',
    currency: 'USD',
    decimals: 2,
    basePrice: 3730.06,
    volatility: 0.0028,
    spread: 0.2,
  },
  SILVER: {
    key: 'SILVER',
    name: 'Silver',
    shortName: 'XAG/USD',
    yahooSymbol: 'SI=F',
    displaySymbol: 'TVC:SILVER',
    tvSymbol: 'TVC:SILVER',
    unit: 'USD / oz',
    currency: 'USD',
    decimals: 3,
    basePrice: 43.808,
    volatility: 0.0052,
    spread: 0.02,
  },
  CRUDE: {
    key: 'CRUDE',
    name: 'Crude Oil',
    shortName: 'USOIL',
    yahooSymbol: 'CL=F',
    displaySymbol: 'TVC:USOIL',
    tvSymbol: 'TVC:USOIL',
    unit: 'USD / bbl',
    currency: 'USD',
    decimals: 2,
    basePrice: 76.95,
    volatility: 0.006,
    spread: 0.03,
  },
  USDINR: {
    key: 'USDINR',
    name: 'USD / INR',
    shortName: 'USD/INR',
    yahooSymbol: 'INR=X',
    displaySymbol: 'FX_IDC:USDINR',
    tvSymbol: 'FX_IDC:USDINR',
    unit: 'INR / USD',
    currency: 'INR',
    decimals: 3,
    basePrice: 92.318,
    volatility: 0.0009,
    spread: 0.015,
  },
  MCX_GOLD: {
    key: 'MCX_GOLD',
    name: 'MCX Gold',
    shortName: 'GOLD1!',
    yahooSymbol: 'GC=F',
    displaySymbol: 'MCX:GOLD1!',
    tvSymbol: 'MCX:GOLD1!',
    unit: 'INR / 10g',
    currency: 'INR',
    decimals: 0,
    basePrice: 127688,
    volatility: 0.003,
    spread: 25,
  },
  MCX_SILVER: {
    key: 'MCX_SILVER',
    name: 'MCX Silver',
    shortName: 'SILVER1!',
    yahooSymbol: 'SI=F',
    displaySymbol: 'MCX:SILVER1!',
    tvSymbol: 'MCX:SILVER1!',
    unit: 'INR / Kg',
    currency: 'INR',
    decimals: 0,
    basePrice: 153624,
    volatility: 0.0052,
    spread: 45,
  },
  MCX_CRUDE: {
    key: 'MCX_CRUDE',
    name: 'MCX Crude',
    shortName: 'CRUDEOIL1!',
    yahooSymbol: 'CL=F',
    displaySymbol: 'MCX:CRUDEOIL1!',
    tvSymbol: 'MCX:CRUDEOIL1!',
    unit: 'INR / bbl',
    currency: 'INR',
    decimals: 0,
    basePrice: 7146,
    volatility: 0.006,
    spread: 4,
  },
};

const ASSET_ORDER: MarketKey[] = [
  'GOLD',
  'SILVER',
  'CRUDE',
  'USDINR',
  'MCX_GOLD',
  'MCX_SILVER',
  'MCX_CRUDE',
];

const TIMEFRAMES: Timeframe[] = ['1W', '1D', '4H', '1H', '30M', '15M', '1M'];

interface CachedYahooResult {
  fetchedAt: number;
  candles: CandlePoint[];
  regularMarketPrice: number;
  prevClose: number;
  dayHigh: number;
  dayLow: number;
  dayOpen: number;
  source: 'live' | 'stream';
}

const chartCache = new Map<string, CachedYahooResult>();
const prevBullionRows = new Map<string, { bid: number | null; ask: number | null }>();

// ============================================================================
// 1. TradingView Live Scanner Fetcher (Global + MCX India)
// ============================================================================

const TV_TF_SUFFIX: Array<{ tf: Timeframe; suffix: string }> = [
  { tf: '1D', suffix: '' },
  { tf: '1M', suffix: '|1' },
  { tf: '15M', suffix: '|15' },
  { tf: '30M', suffix: '|30' },
  { tf: '1H', suffix: '|60' },
  { tf: '4H', suffix: '|240' },
  { tf: '1W', suffix: '|1W' },
];

const TV_TF_BASE_COLS = [
  'Recommend.All',
  'Recommend.Other',
  'Recommend.MA',
  'RSI',
  'Stoch.K',
  'CCI20',
  'MACD.macd',
  'MACD.signal',
  'Mom',
  'W.R',
  'EMA10',
  'SMA10',
  'EMA20',
  'SMA20',
  'EMA50',
  'SMA50',
  'EMA100',
  'SMA100',
  'EMA200',
  'SMA200',
] as const;

interface TvTickerSnapshot {
  tvSymbol: string;
  close: number;
  changePercent: number;
  changeAbs: number;
  open: number;
  high: number;
  low: number;
  timeframes: Partial<Record<Timeframe, Record<string, number | null>>>;
}

interface TvScannerCache {
  fetchedAt: number;
  bySymbol: Map<string, TvTickerSnapshot>;
}

let tvCache: TvScannerCache | null = null;

function tvScoreToRating(score: number): SignalRating {
  if (score >= 0.5) return 'Strong Buy';
  if (score >= 0.1) return 'Buy';
  if (score <= -0.5) return 'Strong Sell';
  if (score <= -0.1) return 'Sell';
  return 'Neutral';
}

async function fetchTradingViewScanner(): Promise<Map<string, TvTickerSnapshot>> {
  if (tvCache && Date.now() - tvCache.fetchedAt < 2500) {
    return tvCache.bySymbol;
  }

  const quoteCols = ['close', 'change', 'change_abs', 'open', 'high', 'low'];
  const tfCols: string[] = [];
  for (const { suffix } of TV_TF_SUFFIX) {
    for (const c of TV_TF_BASE_COLS) {
      tfCols.push(`${c}${suffix}`);
    }
  }
  const allCols = [...quoteCols, ...tfCols];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch('https://scanner.tradingview.com/global/scan', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; MARKETSVIEW/1.0)',
      },
      body: JSON.stringify({
        symbols: {
          tickers: ASSET_ORDER.map((k) => ASSETS[k].tvSymbol),
          query: { types: [] },
        },
        columns: allCols,
      }),
    });
    clearTimeout(timer);

    if (!resp.ok) throw new Error(`TV HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      data?: Array<{ s: string; d: Array<number | null> }>;
    };

    const bySymbol = new Map<string, TvTickerSnapshot>();
    for (const row of json.data ?? []) {
      const d = row.d;
      if (!d || d.length < quoteCols.length) continue;
      const close = d[0];
      if (close == null || !Number.isFinite(close)) continue;

      const snap: TvTickerSnapshot = {
        tvSymbol: row.s,
        close,
        changePercent: d[1] ?? 0,
        changeAbs: d[2] ?? 0,
        open: d[3] ?? close,
        high: d[4] ?? close,
        low: d[5] ?? close,
        timeframes: {},
      };

      let offset = quoteCols.length;
      for (const { tf } of TV_TF_SUFFIX) {
        const tfMap: Record<string, number | null> = {};
        for (const c of TV_TF_BASE_COLS) {
          tfMap[c] = d[offset] ?? null;
          offset++;
        }
        if (tfMap['Recommend.All'] !== null) {
          snap.timeframes[tf] = tfMap;
        }
      }

      bySymbol.set(row.s, snap);
    }

    if (bySymbol.size > 0) {
      tvCache = { fetchedAt: Date.now(), bySymbol };
      return bySymbol;
    }
    throw new Error('Empty TradingView scanner payload');
  } catch {
    if (tvCache) return tvCache.bySymbol;
    return new Map();
  }
}

function buildTvTimeframeTechnicals(
  tvMap: Record<string, number | null>,
  lastPrice: number,
  tf: Timeframe,
  decimals: number
): TimeframeTechnicals {
  const rsi = tvMap['RSI'] ?? null;
  const stochK = tvMap['Stoch.K'] ?? null;
  const cci = tvMap['CCI20'] ?? null;
  const macdLine = tvMap['MACD.macd'] ?? null;
  const macdSig = tvMap['MACD.signal'] ?? null;
  const mom = tvMap['Mom'] ?? null;
  const willR = tvMap['W.R'] ?? null;

  const oscillators: IndicatorReading[] = [
    {
      name: 'RSI (14)',
      value: rsi !== null ? Number(rsi.toFixed(2)) : null,
      action: rsi === null ? 'Neutral' : rsi < 30 ? 'Buy' : rsi > 70 ? 'Sell' : 'Neutral',
    },
    {
      name: 'Stochastic %K (14, 3, 3)',
      value: stochK !== null ? Number(stochK.toFixed(2)) : null,
      action: stochK === null ? 'Neutral' : stochK < 20 ? 'Buy' : stochK > 80 ? 'Sell' : 'Neutral',
    },
    {
      name: 'CCI (20)',
      value: cci !== null ? Number(cci.toFixed(2)) : null,
      action: cci === null ? 'Neutral' : cci < -100 ? 'Buy' : cci > 100 ? 'Sell' : 'Neutral',
    },
    {
      name: 'MACD Level (12, 26)',
      value: macdLine !== null ? Number(macdLine.toFixed(Math.min(4, decimals + 1))) : null,
      action:
        macdLine === null || macdSig === null
          ? 'Neutral'
          : macdLine > macdSig
          ? 'Buy'
          : macdLine < macdSig
          ? 'Sell'
          : 'Neutral',
    },
    {
      name: 'Momentum (10)',
      value: mom !== null ? Number(mom.toFixed(decimals)) : null,
      action: mom === null ? 'Neutral' : mom > 0 ? 'Buy' : mom < 0 ? 'Sell' : 'Neutral',
    },
    {
      name: 'Williams %R (14)',
      value: willR !== null ? Number(willR.toFixed(2)) : null,
      action: willR === null ? 'Neutral' : willR < -80 ? 'Buy' : willR > -20 ? 'Sell' : 'Neutral',
    },
  ];

  const maPeriods = [10, 20, 50, 100, 200];
  const movingAverages: IndicatorReading[] = [];
  for (const p of maPeriods) {
    const emaVal = tvMap[`EMA${p}`] ?? null;
    const smaVal = tvMap[`SMA${p}`] ?? null;
    const evalMa = (val: number | null): SignalAction => {
      if (val === null) return 'Neutral';
      if (lastPrice > val) return 'Buy';
      if (lastPrice < val) return 'Sell';
      return 'Neutral';
    };
    movingAverages.push({
      name: `Exponential Moving Average (${p})`,
      value: emaVal !== null ? Number(emaVal.toFixed(decimals)) : null,
      action: evalMa(emaVal),
    });
    movingAverages.push({
      name: `Simple Moving Average (${p})`,
      value: smaVal !== null ? Number(smaVal.toFixed(decimals)) : null,
      action: evalMa(smaVal),
    });
  }

  let buyCount = 0;
  let neutralCount = 0;
  let sellCount = 0;
  for (const item of [...oscillators, ...movingAverages]) {
    if (item.action === 'Buy') buyCount++;
    else if (item.action === 'Sell') sellCount++;
    else neutralCount++;
  }

  const tvAll = tvMap['Recommend.All'] ?? 0;
  const tvOther = tvMap['Recommend.Other'] ?? 0;
  const tvMa = tvMap['Recommend.MA'] ?? 0;

  return {
    timeframe: tf,
    summary: tvScoreToRating(tvAll),
    score: Number(tvAll.toFixed(2)),
    oscillatorsSummary: tvScoreToRating(tvOther),
    movingAveragesSummary: tvScoreToRating(tvMa),
    buyCount,
    neutralCount,
    sellCount,
    oscillators,
    movingAverages,
  };
}

// ============================================================================
// 2. Surabi Bullion Live Feed
// ============================================================================

interface SurabiRawRow {
  scripCode: string;
  name: string;
  bid: number | null;
  ask: number | null;
  high: number | null;
  low: number | null;
}

interface SurabiParsedFeed {
  fetchedAt: number;
  isLive: boolean;
  spotRows: SurabiRawRow[];
  physicalRows: SurabiRawRow[];
}

let surabiCache: SurabiParsedFeed | null = null;

function parseNum(val: string | undefined): number | null {
  if (!val) return null;
  const cleaned = val.trim().replace(/,/g, '');
  if (!cleaned || cleaned === '-') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

async function fetchSurabiDirectFeed(): Promise<SurabiParsedFeed> {
  if (surabiCache && Date.now() - surabiCache.fetchedAt < 2000) {
    return surabiCache;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      'https://bcast.surabibullion.net:7768/VOTSBroadcastStreaming/Services/xml/GetLiveRateByTemplateID/surabi',
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MARKETSVIEW/1.0)',
          Accept: 'text/plain,*/*',
        },
      }
    );
    clearTimeout(timer);

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const text = await resp.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 5) throw new Error('Unexpected Surabi line count');

    const parsed: SurabiRawRow[] = lines.map((line) => {
      const parts = line.split('\t').map((p) => p.trim());
      return {
        scripCode: parts[0] ?? '',
        name: (parts[1] ?? '').replace(/\s+/g, ' '),
        bid: parseNum(parts[2]),
        ask: parseNum(parts[3]),
        high: parseNum(parts[4]),
        low: parseNum(parts[5]),
      };
    });

    const spotRows = parsed.slice(0, 5);
    const physicalRows = parsed
      .slice(5)
      .filter((r) => r.name && (r.ask !== null || r.bid !== null));

    const feed: SurabiParsedFeed = {
      fetchedAt: Date.now(),
      isLive: true,
      spotRows,
      physicalRows,
    };

    surabiCache = feed;
    return feed;
  } catch {
    if (surabiCache) return surabiCache;
    return {
      fetchedAt: Date.now(),
      isLive: false,
      physicalRows: [
        { scripCode: '2932', name: 'BAR 9999 DEC 14', bid: null, ask: 13159.5, high: 13159.5, low: 13128.5 },
        { scripCode: '2572', name: 'Silver 999 DEC 11', bid: null, ask: 156544, high: 156544, low: 156544 },
      ],
      spotRows: [
        { scripCode: '2927', name: 'GOLD($)', bid: 3729.92, ask: 3730.78, high: 3740.09, low: 3641.48 },
        { scripCode: '2937', name: 'SILVER', bid: 43.82, ask: 43.88, high: 44.45, low: 42.43 },
        { scripCode: '2928', name: 'INR', bid: 92.457, ask: 92.468, high: 93.006, low: 92.362 },
        { scripCode: '2929', name: 'GOLD ₹', bid: 127706, ask: 127820, high: 127820, low: 127820 },
        { scripCode: '2938', name: 'SILVER ₹', bid: 153641, ask: 153984, high: 153984, low: 153984 },
      ],
    };
  }
}

function trackDirection(cacheKey: string, bid: number | null, ask: number | null): 'up' | 'down' | 'flat' {
  const prev = prevBullionRows.get(cacheKey);
  let direction: 'up' | 'down' | 'flat' = 'flat';
  const currentVal = ask ?? bid;
  const prevVal = prev ? prev.ask ?? prev.bid : null;
  if (currentVal !== null && prevVal !== null) {
    if (currentVal > prevVal) direction = 'up';
    else if (currentVal < prevVal) direction = 'down';
  }
  prevBullionRows.set(cacheKey, { bid, ask });
  return direction;
}

function buildSurabiRows(surabi: SurabiParsedFeed): BullionRateRow[] {
  const rows: BullionRateRow[] = [];

  for (const r of surabi.physicalRows) {
    const isSilver = /silver/i.test(r.name);
    const isBarPerGram = !isSilver && (r.ask ?? 0) < 40000;
    const decimals = isBarPerGram ? 2 : 0;
    rows.push({
      id: `surabi-${r.scripCode}`,
      scripCode: r.scripCode,
      product: r.name,
      purity: isSilver ? '999' : '999.9',
      unit: isSilver ? '1 Kg' : isBarPerGram ? '1 gm' : '10 gm',
      bid: r.bid,
      ask: r.ask,
      high: r.high,
      low: r.low,
      decimals,
      currency: 'INR',
      direction: trackDirection(`surabi:${r.scripCode}`, r.bid, r.ask),
    });
  }

  for (const r of surabi.spotRows) {
    const upper = r.name.toUpperCase();
    let purity = 'Spot';
    let unit = 'USD / oz';
    let decimals = 2;
    let currency: 'INR' | 'USD' = 'USD';

    if (upper.includes('INR')) {
      purity = 'FX Spot';
      unit = 'INR / USD';
      decimals = 3;
      currency = 'INR';
    } else if (upper.includes('GOLD') && upper.includes('₹')) {
      purity = '999';
      unit = '10 gm';
      decimals = 0;
      currency = 'INR';
    } else if (upper.includes('SILVER') && upper.includes('₹')) {
      purity = '999';
      unit = '1 Kg';
      decimals = 0;
      currency = 'INR';
    } else if (upper.includes('SILVER')) {
      purity = 'Spot XAG/USD';
      unit = 'USD / oz';
      decimals = 2;
      currency = 'USD';
    } else if (upper.includes('GOLD')) {
      purity = 'Spot XAU/USD';
      unit = 'USD / oz';
      decimals = 2;
      currency = 'USD';
    }

    rows.push({
      id: `surabi-${r.scripCode}`,
      scripCode: r.scripCode,
      product: r.name,
      purity,
      unit,
      bid: r.bid,
      ask: r.ask,
      high: r.high,
      low: r.low,
      decimals,
      currency,
      direction: trackDirection(`surabi:${r.scripCode}`, r.bid, r.ask),
    });
  }

  return rows;
}

// ============================================================================
// 2b. KJPL Live Rates Fetcher (http://www.kjpl.in/index.php/c_booking/index)
// ============================================================================

let kjplCache: { fetchedAt: number; rows: BullionRateRow[] } | null = null;

async function fetchKjplLiveRows(): Promise<BullionRateRow[]> {
  if (kjplCache && Date.now() - kjplCache.fetchedAt < 2500) {
    return kjplCache.rows;
  }

  const fallback: BullionRateRow[] = [
    { id: 'kjpl-47', scripCode: '47', product: 'GOLD 1KG 99.99', purity: '99.99', unit: '1 gm', bid: null, ask: 13128, high: null, low: null, decimals: 2, currency: 'INR', direction: 'flat' },
    { id: 'kjpl-48', scripCode: '48', product: 'GOLD 100 GMS 999 Chennai', purity: '999', unit: '1 gm', bid: null, ask: 13111, high: null, low: null, decimals: 2, currency: 'INR', direction: 'flat' },
    { id: 'kjpl-49', scripCode: '49', product: 'Gold 100 GMS 999 Bangalore', purity: '999', unit: '1 gm', bid: null, ask: 13111, high: null, low: null, decimals: 2, currency: 'INR', direction: 'flat' },
    { id: 'kjpl-50', scripCode: '50', product: 'Gold 100 GMS 999 Mumbai', purity: '999', unit: '1 gm', bid: null, ask: 13111, high: null, low: null, decimals: 2, currency: 'INR', direction: 'flat' },
    { id: 'kjpl-51', scripCode: '51', product: 'Gold 100 GMS 999 Coimbatore', purity: '999', unit: '1 gm', bid: null, ask: 13111, high: null, low: null, decimals: 2, currency: 'INR', direction: 'flat' },
    { id: 'kjpl-52', scripCode: '52', product: 'GOLD 100 GMS 999 Hyderabad', purity: '999', unit: '1 gm', bid: null, ask: 13111, high: null, low: null, decimals: 2, currency: 'INR', direction: 'flat' },
  ];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch('http://www.kjpl.in/index.php/c_booking/index', {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MARKETSVIEW/1.0)',
        Accept: 'text/html,*/*',
      },
    });
    clearTimeout(timer);

    if (!resp.ok) throw new Error(`KJPL HTTP ${resp.status}`);
    const html = await resp.text();
    const trMatches = html.match(/<tr class="ratelive">[\s\S]*?<\/tr>/gi) || [];

    const parsed: BullionRateRow[] = [];
    for (const tr of trMatches) {
      const id = tr.match(/<div class="com_id">([^<]+)<\/div>/i)?.[1]?.trim() ?? '';
      const name = tr.match(/<td class='[^']*'>([^<]+)<\/td>/i)?.[1]?.trim() ?? '';
      const sellRaw = parseNum(tr.match(/<div class="sell_rate">([^<]+)<\/div>/i)?.[1]);
      const buyRaw = parseNum(tr.match(/<div class="buy_rate">([^<]+)<\/div>/i)?.[1]);
      const selPrem = parseNum(tr.match(/<div class="com_sel_premium">([^<]+)<\/div>/i)?.[1]) ?? 0;
      const buyPrem = parseNum(tr.match(/<div class="com_buy_premium">([^<]+)<\/div>/i)?.[1]) ?? 0;

      if (!name) continue;
      // KJPL booking table quotes sell_rate per 10g; convert to per-gram and apply premium
      const ask = sellRaw !== null && sellRaw > 0 ? Number((sellRaw / 10 + selPrem).toFixed(2)) : null;
      const bid = buyRaw !== null && buyRaw > 0 ? Number((buyRaw / 10 + buyPrem).toFixed(2)) : null;
      const is9999 = /99\.99|9999/i.test(name);

      parsed.push({
        id: `kjpl-${id || parsed.length}`,
        scripCode: id || undefined,
        product: name,
        purity: is9999 ? '99.99' : '999',
        unit: '1 gm',
        bid,
        ask,
        high: null,
        low: null,
        decimals: 2,
        currency: 'INR',
        direction: trackDirection(`kjpl:${id || name}`, bid, ask),
      });
    }

    if (parsed.length > 0) {
      kjplCache = { fetchedAt: Date.now(), rows: parsed };
      return parsed;
    }
    throw new Error('No KJPL rows parsed');
  } catch {
    if (kjplCache) return kjplCache.rows;
    return fallback;
  }
}

// ============================================================================
// 3. Historical OHLCV Candles (Yahoo Finance aligned to TradingView live price)
// ============================================================================

function getTimeframeParams(tf: Timeframe): { interval: string; range: string; stepSec: number; targetCount: number } {
  switch (tf) {
    case '1M':
      return { interval: '1m', range: '1d', stepSec: 60, targetCount: 180 };
    case '15M':
      return { interval: '15m', range: '5d', stepSec: 900, targetCount: 160 };
    case '30M':
      return { interval: '30m', range: '1mo', stepSec: 1800, targetCount: 180 };
    case '1H':
      return { interval: '60m', range: '1mo', stepSec: 3600, targetCount: 180 };
    case '4H':
      return { interval: '60m', range: '3mo', stepSec: 14400, targetCount: 180 };
    case '1D':
      return { interval: '1d', range: '1y', stepSec: 86400, targetCount: 240 };
    case '1W':
      return { interval: '1wk', range: '5y', stepSec: 604800, targetCount: 220 };
  }
}

function aggregateTo4H(candles: CandlePoint[]): CandlePoint[] {
  if (candles.length === 0) return [];
  const buckets = new Map<number, CandlePoint[]>();
  const bucketSize = 14400;
  for (const c of candles) {
    const bucketKey = Math.floor(c.time / bucketSize) * bucketSize;
    const arr = buckets.get(bucketKey);
    if (arr) arr.push(c);
    else buckets.set(bucketKey, [c]);
  }
  const result: CandlePoint[] = [];
  for (const [bucketTime, group] of Array.from(buckets.entries()).sort((a, b) => a[0] - b[0])) {
    const open = group[0].open;
    const close = group[group.length - 1].close;
    let high = -Infinity;
    let low = Infinity;
    let volume = 0;
    for (const g of group) {
      if (g.high > high) high = g.high;
      if (g.low < low) low = g.low;
      volume += g.volume;
    }
    result.push({
      time: bucketTime,
      isoTime: new Date(bucketTime * 1000).toISOString(),
      open,
      high,
      low,
      close,
      volume,
    });
  }
  return result;
}

function generateDeterministicCandles(key: MarketKey, tf: Timeframe): { candles: CandlePoint[]; prevClose: number } {
  const cfg = ASSETS[key];
  const { stepSec, targetCount } = getTimeframeParams(tf);
  const nowSec = Math.floor(Date.now() / 1000 / stepSec) * stepSec;
  const candles: CandlePoint[] = [];

  let seed = key.charCodeAt(0) * 131 + tf.charCodeAt(0) * 37;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const scaleFactor = Math.sqrt(stepSec / 3600);
  const stepVol = cfg.volatility * Math.max(0.22, Math.min(2.8, scaleFactor));

  let price = cfg.basePrice * (0.98 + nextRand() * 0.03);
  for (let i = targetCount; i >= 0; i--) {
    const t = nowSec - i * stepSec;
    const drift = (cfg.basePrice - price) * 0.04;
    const shock = (nextRand() - 0.49) * price * stepVol;
    const open = Number(price.toFixed(cfg.decimals));
    const closeRaw = Math.max(price * 0.5, price + drift + shock);
    const close = Number(closeRaw.toFixed(cfg.decimals));
    const wickUp = Math.abs(nextRand() * price * stepVol * 0.5);
    const wickDown = Math.abs(nextRand() * price * stepVol * 0.5);
    const high = Number((Math.max(open, close) + wickUp).toFixed(cfg.decimals));
    const low = Number((Math.min(open, close) - wickDown).toFixed(cfg.decimals));
    const volume = Math.round(1200 + nextRand() * 14500);
    candles.push({
      time: t,
      isoTime: new Date(t * 1000).toISOString(),
      open,
      high,
      low,
      close,
      volume,
    });
    price = closeRaw;
  }

  const prevClose = candles.length > 2 ? candles[candles.length - 2].close : cfg.basePrice;
  return { candles, prevClose };
}

async function fetchYahooCandles(key: MarketKey, tf: Timeframe): Promise<CachedYahooResult> {
  const cfg = ASSETS[key];
  const cacheKey = `${cfg.yahooSymbol}:${tf}`;
  const existing = chartCache.get(cacheKey);
  const ttlMs = tf === '1M' ? 8_000 : tf === '15M' || tf === '30M' ? 20_000 : 40_000;

  if (existing && Date.now() - existing.fetchedAt < ttlMs) {
    return existing;
  }

  const { interval, range } = getTimeframeParams(tf);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(cfg.yahooSymbol)}?interval=${interval}&range=${range}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MARKETSVIEW/1.0)',
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const json = (await resp.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketPrice?: number;
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];

    if (!result || !timestamps || !quote || timestamps.length === 0) {
      throw new Error('Empty chart result');
    }

    const rawCandles: CandlePoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const t = timestamps[i];
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (t != null && o != null && h != null && l != null && c != null && Number.isFinite(c)) {
        rawCandles.push({
          time: t,
          isoTime: new Date(t * 1000).toISOString(),
          open: Number(o.toFixed(4)),
          high: Number(h.toFixed(4)),
          low: Number(l.toFixed(4)),
          close: Number(c.toFixed(4)),
          volume: Math.max(0, Math.round(v)),
        });
      }
    }

    const finalCandles = tf === '4H' ? aggregateTo4H(rawCandles) : rawCandles;
    if (finalCandles.length < 5) throw new Error('Insufficient live bars');

    const lastClose = finalCandles[finalCandles.length - 1].close;
    const regularMarketPrice = Number((result.meta?.regularMarketPrice ?? lastClose).toFixed(4));
    const prevClose = Number(
      (
        result.meta?.previousClose ??
        result.meta?.chartPreviousClose ??
        finalCandles[Math.max(0, finalCandles.length - 2)].close
      ).toFixed(4)
    );
    const dayHigh = Number(
      (result.meta?.regularMarketDayHigh ?? Math.max(...finalCandles.map((b) => b.high))).toFixed(4)
    );
    const dayLow = Number(
      (result.meta?.regularMarketDayLow ?? Math.min(...finalCandles.map((b) => b.low))).toFixed(4)
    );
    const dayOpen = finalCandles[0].open;

    const entry: CachedYahooResult = {
      fetchedAt: Date.now(),
      candles: finalCandles,
      regularMarketPrice,
      prevClose,
      dayHigh,
      dayLow,
      dayOpen,
      source: 'live',
    };
    chartCache.set(cacheKey, entry);
    return entry;
  } catch {
    if (existing) return existing;
    const generated = generateDeterministicCandles(key, tf);
    const last = generated.candles[generated.candles.length - 1];
    const fallback: CachedYahooResult = {
      fetchedAt: Date.now(),
      candles: generated.candles,
      regularMarketPrice: last.close,
      prevClose: generated.prevClose,
      dayHigh: Math.max(...generated.candles.map((b) => b.high)),
      dayLow: Math.min(...generated.candles.map((b) => b.low)),
      dayOpen: generated.candles[0].open,
      source: 'stream',
    };
    chartCache.set(cacheKey, fallback);
    return fallback;
  }
}

function alignCandlesToTvPrice(candles: CandlePoint[], tvClose: number | undefined, decimals: number): CandlePoint[] {
  if (!tvClose || candles.length === 0) return candles;
  const lastClose = candles[candles.length - 1].close;
  if (!lastClose) return candles;
  const ratio = tvClose / lastClose;
  return candles.map((c) => ({
    ...c,
    open: Number((c.open * ratio).toFixed(decimals)),
    high: Number((c.high * ratio).toFixed(decimals)),
    low: Number((c.low * ratio).toFixed(decimals)),
    close: Number((c.close * ratio).toFixed(decimals)),
  }));
}

async function getLiveQuotes(): Promise<MarketQuote[]> {
  const [tvMap, ...yahooResults] = await Promise.all([
    fetchTradingViewScanner(),
    ...ASSET_ORDER.map((key) => fetchYahooCandles(key, '1M')),
  ]);

  return ASSET_ORDER.map((key, idx) => {
    const cfg = ASSETS[key];
    const data = yahooResults[idx];
    const tv = tvMap.get(cfg.tvSymbol);

    const price = Number((tv?.close ?? cfg.basePrice).toFixed(cfg.decimals));
    const change = Number((tv?.changeAbs ?? price - data.prevClose).toFixed(cfg.decimals));
    const prevClose = Number((price - change).toFixed(cfg.decimals));
    const changePercent = Number((tv?.changePercent ?? (prevClose !== 0 ? (change / prevClose) * 100 : 0)).toFixed(2));
    const high = Number((tv?.high ?? data.dayHigh).toFixed(cfg.decimals));
    const low = Number((tv?.low ?? data.dayLow).toFixed(cfg.decimals));
    const open = Number((tv?.open ?? data.dayOpen).toFixed(cfg.decimals));

    const bid = Number((price - cfg.spread / 2).toFixed(cfg.decimals));
    const ask = Number((price + cfg.spread / 2).toFixed(cfg.decimals));

    const alignedCandles = alignCandlesToTvPrice(data.candles, tv?.close ?? cfg.basePrice, cfg.decimals);
    const step = Math.max(1, Math.floor(alignedCandles.length / 30));
    const sparkline: number[] = [];
    for (let i = 0; i < alignedCandles.length; i += step) {
      sparkline.push(alignedCandles[i].close);
    }
    if (sparkline[sparkline.length - 1] !== alignedCandles[alignedCandles.length - 1].close) {
      sparkline.push(alignedCandles[alignedCandles.length - 1].close);
    }

    const vol = alignedCandles.reduce((sum, b) => sum + b.volume, 0);

    return {
      key,
      name: cfg.name,
      shortName: cfg.shortName,
      symbol: cfg.displaySymbol,
      tvSymbol: cfg.tvSymbol,
      unit: cfg.unit,
      currency: cfg.currency,
      decimals: cfg.decimals,
      price,
      prevClose,
      change,
      changePercent,
      open,
      high,
      low,
      bid,
      ask,
      volume: vol,
      sparkline,
      updatedAt: new Date().toISOString(),
      source: tv ? 'live' : data.source,
    } satisfies MarketQuote;
  });
}

function calcSMA(values: number[], period: number): number | null {
  if (values.length < period) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) sum += values[i];
  return sum / period;
}

function calcEMAArray(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) ema.push(values[i] * k + ema[i - 1] * (1 - k));
  return ema;
}

function calcEMA(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const arr = calcEMAArray(values, period);
  return arr[arr.length - 1];
}

function calcRSI(closes: number[], period = 14): number | null {
  if (closes.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
  }
  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

function calcStochK(candles: CandlePoint[], period = 14): number | null {
  if (candles.length < period) return null;
  const slice = candles.slice(-period);
  const high = Math.max(...slice.map((c) => c.high));
  const low = Math.min(...slice.map((c) => c.low));
  const close = slice[slice.length - 1].close;
  if (high === low) return 50;
  return ((close - low) / (high - low)) * 100;
}

function calcCCI(candles: CandlePoint[], period = 20): number | null {
  if (candles.length < period) return null;
  const slice = candles.slice(-period);
  const tps = slice.map((c) => (c.high + c.low + c.close) / 3);
  const mean = tps.reduce((a, b) => a + b, 0) / period;
  const mad = tps.reduce((a, b) => a + Math.abs(b - mean), 0) / period;
  if (mad === 0) return 0;
  return (tps[tps.length - 1] - mean) / (0.015 * mad);
}

function calcWilliamsR(candles: CandlePoint[], period = 14): number | null {
  if (candles.length < period) return null;
  const slice = candles.slice(-period);
  const high = Math.max(...slice.map((c) => c.high));
  const low = Math.min(...slice.map((c) => c.low));
  const close = slice[slice.length - 1].close;
  if (high === low) return -50;
  return ((high - close) / (high - low)) * -100;
}

function computeLocalTechnicals(candles: CandlePoint[], timeframe: Timeframe, decimals: number): TimeframeTechnicals {
  const closes = candles.map((c) => c.close);
  const lastPrice = closes[closes.length - 1] ?? 0;

  const rsi = calcRSI(closes, 14);
  const stochK = calcStochK(candles, 14);
  const cci = calcCCI(candles, 20);
  const willR = calcWilliamsR(candles, 14);
  const mom = closes.length > 10 ? closes[closes.length - 1] - closes[closes.length - 11] : null;

  let macdLine: number | null = null;
  let macdSignal: number | null = null;
  if (closes.length >= 35) {
    const ema12 = calcEMAArray(closes, 12);
    const ema26 = calcEMAArray(closes, 26);
    const macdSeries = ema12.map((v, idx) => v - ema26[idx]);
    const sigSeries = calcEMAArray(macdSeries, 9);
    macdLine = macdSeries[macdSeries.length - 1];
    macdSignal = sigSeries[sigSeries.length - 1];
  }

  const oscillators: IndicatorReading[] = [
    { name: 'RSI (14)', value: rsi !== null ? Number(rsi.toFixed(2)) : null, action: rsi === null ? 'Neutral' : rsi < 30 ? 'Buy' : rsi > 70 ? 'Sell' : 'Neutral' },
    { name: 'Stochastic %K (14, 3, 3)', value: stochK !== null ? Number(stochK.toFixed(2)) : null, action: stochK === null ? 'Neutral' : stochK < 20 ? 'Buy' : stochK > 80 ? 'Sell' : 'Neutral' },
    { name: 'CCI (20)', value: cci !== null ? Number(cci.toFixed(2)) : null, action: cci === null ? 'Neutral' : cci < -100 ? 'Buy' : cci > 100 ? 'Sell' : 'Neutral' },
    { name: 'MACD Level (12, 26)', value: macdLine !== null ? Number(macdLine.toFixed(Math.min(4, decimals + 1))) : null, action: macdLine === null || macdSignal === null ? 'Neutral' : macdLine > macdSignal ? 'Buy' : macdLine < macdSignal ? 'Sell' : 'Neutral' },
    { name: 'Momentum (10)', value: mom !== null ? Number(mom.toFixed(decimals)) : null, action: mom === null ? 'Neutral' : mom > 0 ? 'Buy' : mom < 0 ? 'Sell' : 'Neutral' },
    { name: 'Williams %R (14)', value: willR !== null ? Number(willR.toFixed(2)) : null, action: willR === null ? 'Neutral' : willR < -80 ? 'Buy' : willR > -20 ? 'Sell' : 'Neutral' },
  ];

  const movingAverages: IndicatorReading[] = [];
  for (const p of [10, 20, 50, 100, 200]) {
    const emaVal = calcEMA(closes, p);
    const smaVal = calcSMA(closes, p);
    const evalMa = (val: number | null): SignalAction => (val === null ? 'Neutral' : lastPrice > val ? 'Buy' : lastPrice < val ? 'Sell' : 'Neutral');
    movingAverages.push({ name: `Exponential Moving Average (${p})`, value: emaVal !== null ? Number(emaVal.toFixed(decimals)) : null, action: evalMa(emaVal) });
    movingAverages.push({ name: `Simple Moving Average (${p})`, value: smaVal !== null ? Number(smaVal.toFixed(decimals)) : null, action: evalMa(smaVal) });
  }

  let buyCount = 0;
  let neutralCount = 0;
  let sellCount = 0;
  for (const item of [...oscillators, ...movingAverages]) {
    if (item.action === 'Buy') buyCount++;
    else if (item.action === 'Sell') sellCount++;
    else neutralCount++;
  }
  const total = buyCount + neutralCount + sellCount || 1;
  const overallScore = Number(((buyCount - sellCount) / total).toFixed(2));
  const oscScore = (oscillators.filter((o) => o.action === 'Buy').length - oscillators.filter((o) => o.action === 'Sell').length) / oscillators.length;
  const maScore = (movingAverages.filter((m) => m.action === 'Buy').length - movingAverages.filter((m) => m.action === 'Sell').length) / movingAverages.length;

  return {
    timeframe,
    summary: tvScoreToRating(overallScore),
    score: overallScore,
    oscillatorsSummary: tvScoreToRating(oscScore),
    movingAveragesSummary: tvScoreToRating(maScore),
    buyCount,
    neutralCount,
    sellCount,
    oscillators,
    movingAverages,
  };
}

async function startServer() {
  const app = express();

  app.get('/api/markets', async (_req, res) => {
    try {
      const quotes = await getLiveQuotes();
      res.json({ quotes, updatedAt: new Date().toISOString() });
    } catch {
      res.status(500).json({ error: 'Failed to load market quotes' });
    }
  });

  app.get('/api/chart', async (req, res) => {
    const rawSymbol = String(req.query.symbol || 'GOLD').toUpperCase() as MarketKey;
    const rawTf = String(req.query.timeframe || '1D').toUpperCase() as Timeframe;
    const key: MarketKey = ASSETS[rawSymbol] ? rawSymbol : 'GOLD';
    const timeframe: Timeframe = TIMEFRAMES.includes(rawTf) ? rawTf : '1D';
    const cfg = ASSETS[key];

    try {
      const [tvMap, data] = await Promise.all([fetchTradingViewScanner(), fetchYahooCandles(key, timeframe)]);
      const tvClose = tvMap.get(cfg.tvSymbol)?.close ?? cfg.basePrice;
      const candles = alignCandlesToTvPrice(data.candles, tvClose, cfg.decimals);

      const response: ChartDataResponse = {
        key,
        name: cfg.name,
        symbol: cfg.displaySymbol,
        tvSymbol: cfg.tvSymbol,
        unit: cfg.unit,
        decimals: cfg.decimals,
        timeframe,
        candles,
        updatedAt: new Date().toISOString(),
        source: tvMap.has(cfg.tvSymbol) ? 'live' : data.source,
      };
      res.json(response);
    } catch {
      res.status(500).json({ error: 'Failed to fetch chart history' });
    }
  });

  app.get('/api/technicals', async (_req, res) => {
    try {
      const [tvMap, quotes] = await Promise.all([fetchTradingViewScanner(), getLiveQuotes()]);
      const quoteMap = new Map(quotes.map((q) => [q.key, q]));

      const assets: AssetTechnicals[] = await Promise.all(
        ASSET_ORDER.map(async (key) => {
          const cfg = ASSETS[key];
          const quote = quoteMap.get(key)!;
          const tvSnap = tvMap.get(cfg.tvSymbol);

          const tfEntries = await Promise.all(
            TIMEFRAMES.map(async (tf) => {
              const tvTf = tvSnap?.timeframes[tf];
              if (tvTf) {
                return [tf, buildTvTimeframeTechnicals(tvTf, quote.price, tf, cfg.decimals)] as const;
              }
              const data = await fetchYahooCandles(key, tf);
              const aligned = alignCandlesToTvPrice(data.candles, quote.price, cfg.decimals);
              const tech = computeLocalTechnicals(aligned, tf, cfg.decimals);
              return [tf, tech] as const;
            })
          );

          const timeframes = Object.fromEntries(tfEntries) as Record<Timeframe, TimeframeTechnicals>;
          return {
            key,
            name: cfg.name,
            symbol: cfg.displaySymbol,
            tvSymbol: cfg.tvSymbol,
            price: quote.price,
            decimals: cfg.decimals,
            changePercent: quote.changePercent,
            timeframes,
            updatedAt: new Date().toISOString(),
          };
        })
      );

      res.json({ assets, updatedAt: new Date().toISOString() });
    } catch {
      res.status(500).json({ error: 'Failed to compute TradingView indicators' });
    }
  });

  app.get('/api/bullion', async (_req, res) => {
    try {
      const [surabi, kjplRows] = await Promise.all([
        fetchSurabiDirectFeed(),
        fetchKjplLiveRows(),
      ]);
      const rows = buildSurabiRows(surabi);
      const payload: SurabiBullionResponse = {
        dealerName: 'Surabi Bullion',
        city: 'Coimbatore, TN',
        tableTitle: 'Surabi Bullion — Live Rates',
        updatedAt: new Date().toISOString(),
        sourceUrl: 'https://surabibullion.com',
        rows,
        kjplRows,
      };
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'Failed to load Surabi bullion rates' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MARKETSVIEW server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
