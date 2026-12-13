export type MarketKey =
  | 'GOLD'
  | 'SILVER'
  | 'CRUDE'
  | 'USDINR'
  | 'MCX_GOLD'
  | 'MCX_SILVER'
  | 'MCX_CRUDE';

export type Timeframe = '1M' | '15M' | '30M' | '1H' | '4H' | '1D' | '1W';

export const ALL_TIMEFRAMES: Timeframe[] = ['1W', '1D', '4H', '1H', '30M', '15M', '1M'];

export interface MarketQuote {
  key: MarketKey;
  name: string;
  shortName: string;
  symbol: string;
  tvSymbol: string;
  unit: string;
  currency: string;
  decimals: number;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  bid: number;
  ask: number;
  volume: number;
  sparkline: number[];
  updatedAt: string;
  source: 'live' | 'stream';
}

export interface CandlePoint {
  time: number;
  isoTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartDataResponse {
  key: MarketKey;
  name: string;
  symbol: string;
  tvSymbol: string;
  unit: string;
  decimals: number;
  timeframe: Timeframe;
  candles: CandlePoint[];
  updatedAt: string;
  source: 'live' | 'stream';
}

export type SignalAction = 'Buy' | 'Neutral' | 'Sell';
export type SignalRating = 'Strong Sell' | 'Sell' | 'Neutral' | 'Buy' | 'Strong Buy';

export interface IndicatorReading {
  name: string;
  value: number | null;
  action: SignalAction;
}

export interface TimeframeTechnicals {
  timeframe: Timeframe;
  summary: SignalRating;
  score: number;
  oscillatorsSummary: SignalRating;
  movingAveragesSummary: SignalRating;
  buyCount: number;
  neutralCount: number;
  sellCount: number;
  oscillators: IndicatorReading[];
  movingAverages: IndicatorReading[];
}

export interface AssetTechnicals {
  key: MarketKey;
  name: string;
  symbol: string;
  tvSymbol: string;
  price: number;
  decimals: number;
  changePercent: number;
  timeframes: Record<Timeframe, TimeframeTechnicals>;
  updatedAt: string;
}

export interface BullionRateRow {
  id: string;
  scripCode?: string;
  product: string;
  purity: string;
  unit: string;
  bid: number | null;
  ask: number | null;
  high: number | null;
  low: number | null;
  decimals: number;
  currency: 'INR' | 'USD';
  direction: 'up' | 'down' | 'flat';
}

export interface SurabiBullionResponse {
  dealerName: string;
  city: string;
  tableTitle: string;
  updatedAt: string;
  sourceUrl: string;
  rows: BullionRateRow[];
  kjplRows: BullionRateRow[];
}
