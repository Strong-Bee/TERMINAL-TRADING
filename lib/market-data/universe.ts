/**
 * Static instrument universe used for routing, heatmaps, screeners and
 * market overview. Symbols use Yahoo Finance conventions; crypto routes to
 * Binance/CoinGecko. Constituency lists are reference data (not market
 * data) — all prices/volumes shown in the UI come from live providers.
 */

import type { InstrumentInfo } from "./types";

export const GLOBAL_INDICES: InstrumentInfo[] = [
  { symbol: "^GSPC", name: "S&P 500", assetClass: "index", currency: "USD", exchange: "S&P" },
  { symbol: "^IXIC", name: "Nasdaq Composite", assetClass: "index", currency: "USD", exchange: "NASDAQ" },
  { symbol: "^DJI", name: "Dow Jones Industrial", assetClass: "index", currency: "USD", exchange: "DJI" },
  { symbol: "^RUT", name: "Russell 2000", assetClass: "index", currency: "USD", exchange: "Russell" },
  { symbol: "^VIX", name: "CBOE Volatility (VIX)", assetClass: "index", currency: "USD", exchange: "CBOE" },
  { symbol: "^FTSE", name: "FTSE 100", assetClass: "index", currency: "GBP", exchange: "LSE" },
  { symbol: "^GDAXI", name: "DAX 40", assetClass: "index", currency: "EUR", exchange: "XETRA" },
  { symbol: "^FCHI", name: "CAC 40", assetClass: "index", currency: "EUR", exchange: "Euronext" },
  { symbol: "^STOXX50E", name: "EURO STOXX 50", assetClass: "index", currency: "EUR", exchange: "STOXX" },
  { symbol: "^N225", name: "Nikkei 225", assetClass: "index", currency: "JPY", exchange: "TSE" },
  { symbol: "^HSI", name: "Hang Seng", assetClass: "index", currency: "HKD", exchange: "HKEX" },
  { symbol: "^AXJO", name: "S&P/ASX 200", assetClass: "index", currency: "AUD", exchange: "ASX" },
  { symbol: "^KS11", name: "KOSPI", assetClass: "index", currency: "KRW", exchange: "KRX" },
  { symbol: "^JKSE", name: "IDX Composite (IHSG)", assetClass: "index", currency: "IDR", exchange: "IDX" },
];

export const FOREX_PAIRS: InstrumentInfo[] = [
  { symbol: "EURUSD=X", name: "EUR/USD", assetClass: "forex", currency: "USD" },
  { symbol: "GBPUSD=X", name: "GBP/USD", assetClass: "forex", currency: "USD" },
  { symbol: "USDJPY=X", name: "USD/JPY", assetClass: "forex", currency: "JPY" },
  { symbol: "USDCHF=X", name: "USD/CHF", assetClass: "forex", currency: "CHF" },
  { symbol: "AUDUSD=X", name: "AUD/USD", assetClass: "forex", currency: "AUD" },
  { symbol: "USDCAD=X", name: "USD/CAD", assetClass: "forex", currency: "CAD" },
  { symbol: "NZDUSD=X", name: "NZD/USD", assetClass: "forex", currency: "NZD" },
  { symbol: "USDCNH=X", name: "USD/CNH", assetClass: "forex", currency: "CNH" },
  { symbol: "USDIDR=X", name: "USD/IDR", assetClass: "forex", currency: "IDR" },
  { symbol: "USDSEK=X", name: "USD/SEK", assetClass: "forex", currency: "SEK" },
  { symbol: "DX-Y.NYB", name: "US Dollar Index (DXY)", assetClass: "forex", currency: "USD", exchange: "ICE" },
];

export const COMMODITIES: InstrumentInfo[] = [
  { symbol: "GC=F", name: "Gold", assetClass: "commodity", currency: "USD", exchange: "COMEX" },
  { symbol: "SI=F", name: "Silver", assetClass: "commodity", currency: "USD", exchange: "COMEX" },
  { symbol: "CL=F", name: "Crude Oil WTI", assetClass: "commodity", currency: "USD", exchange: "NYMEX" },
  { symbol: "BZ=F", name: "Brent Crude", assetClass: "commodity", currency: "USD", exchange: "ICE" },
  { symbol: "NG=F", name: "Natural Gas", assetClass: "commodity", currency: "USD", exchange: "NYMEX" },
  { symbol: "HG=F", name: "Copper", assetClass: "commodity", currency: "USD", exchange: "COMEX" },
  { symbol: "ZC=F", name: "Corn", assetClass: "commodity", currency: "USD", exchange: "CBOT" },
  { symbol: "ZS=F", name: "Soybeans", assetClass: "commodity", currency: "USD", exchange: "CBOT" },
  { symbol: "ZW=F", name: "Wheat", assetClass: "commodity", currency: "USD", exchange: "CBOT" },
  { symbol: "PL=F", name: "Platinum", assetClass: "commodity", currency: "USD", exchange: "NYMEX" },
];

export const BONDS: InstrumentInfo[] = [
  { symbol: "^IRX", name: "US 13-Week T-Bill", assetClass: "bond", currency: "USD" },
  { symbol: "^FVX", name: "US 5-Year Yield", assetClass: "bond", currency: "USD" },
  { symbol: "^TNX", name: "US 10-Year Yield", assetClass: "bond", currency: "USD" },
  { symbol: "^TYX", name: "US 30-Year Yield", assetClass: "bond", currency: "USD" },
  { symbol: "TLT", name: "iShares 20+ Year Treasury ETF", assetClass: "etf", currency: "USD" },
];

export interface SectorDef {
  sector: string;
  etf: string; // SPDR select sector ETF for sector performance
}

export const SECTORS: SectorDef[] = [
  { sector: "Technology", etf: "XLK" },
  { sector: "Financial Services", etf: "XLF" },
  { sector: "Healthcare", etf: "XLV" },
  { sector: "Consumer Cyclical", etf: "XLY" },
  { sector: "Consumer Defensive", etf: "XLP" },
  { sector: "Energy", etf: "XLE" },
  { sector: "Industrials", etf: "XLI" },
  { sector: "Basic Materials", etf: "XLB" },
  { sector: "Real Estate", etf: "XLRE" },
  { sector: "Utilities", etf: "XLU" },
  { sector: "Communication Services", etf: "XLC" },
];

/** US large caps by GICS sector — screener/heatmap reference universe. */
export const US_LARGE_CAPS: Array<{ symbol: string; name: string; sector: string }> = [
  // Technology
  { symbol: "AAPL", name: "Apple Inc", sector: "Technology" },
  { symbol: "MSFT", name: "Microsoft Corp", sector: "Technology" },
  { symbol: "NVDA", name: "NVIDIA Corp", sector: "Technology" },
  { symbol: "AVGO", name: "Broadcom Inc", sector: "Technology" },
  { symbol: "ORCL", name: "Oracle Corp", sector: "Technology" },
  { symbol: "CRM", name: "Salesforce Inc", sector: "Technology" },
  { symbol: "AMD", name: "Advanced Micro Devices", sector: "Technology" },
  { symbol: "CSCO", name: "Cisco Systems", sector: "Technology" },
  { symbol: "ACN", name: "Accenture plc", sector: "Technology" },
  { symbol: "IBM", name: "IBM Corp", sector: "Technology" },
  { symbol: "TXN", name: "Texas Instruments", sector: "Technology" },
  { symbol: "INTU", name: "Intuit Inc", sector: "Technology" },
  { symbol: "QCOM", name: "Qualcomm Inc", sector: "Technology" },
  { symbol: "AMAT", name: "Applied Materials", sector: "Technology" },
  { symbol: "NOW", name: "ServiceNow Inc", sector: "Technology" },
  { symbol: "MU", name: "Micron Technology", sector: "Technology" },
  // Communication Services
  { symbol: "GOOGL", name: "Alphabet Inc A", sector: "Communication Services" },
  { symbol: "META", name: "Meta Platforms", sector: "Communication Services" },
  { symbol: "NFLX", name: "Netflix Inc", sector: "Communication Services" },
  { symbol: "DIS", name: "Walt Disney Co", sector: "Communication Services" },
  { symbol: "CMCSA", name: "Comcast Corp", sector: "Communication Services" },
  { symbol: "T", name: "AT&T Inc", sector: "Communication Services" },
  { symbol: "VZ", name: "Verizon Communications", sector: "Communication Services" },
  // Consumer Cyclical
  { symbol: "AMZN", name: "Amazon.com Inc", sector: "Consumer Cyclical" },
  { symbol: "TSLA", name: "Tesla Inc", sector: "Consumer Cyclical" },
  { symbol: "HD", name: "Home Depot", sector: "Consumer Cyclical" },
  { symbol: "MCD", name: "McDonald's Corp", sector: "Consumer Cyclical" },
  { symbol: "NKE", name: "NIKE Inc", sector: "Consumer Cyclical" },
  { symbol: "SBUX", name: "Starbucks Corp", sector: "Consumer Cyclical" },
  { symbol: "LOW", name: "Lowe's Companies", sector: "Consumer Cyclical" },
  { symbol: "BKNG", name: "Booking Holdings", sector: "Consumer Cyclical" },
  { symbol: "TJX", name: "TJX Companies", sector: "Consumer Cyclical" },
  // Consumer Defensive
  { symbol: "WMT", name: "Walmart Inc", sector: "Consumer Defensive" },
  { symbol: "PG", name: "Procter & Gamble", sector: "Consumer Defensive" },
  { symbol: "KO", name: "Coca-Cola Co", sector: "Consumer Defensive" },
  { symbol: "PEP", name: "PepsiCo Inc", sector: "Consumer Defensive" },
  { symbol: "COST", name: "Costco Wholesale", sector: "Consumer Defensive" },
  { symbol: "PM", name: "Philip Morris Intl", sector: "Consumer Defensive" },
  { symbol: "MDLZ", name: "Mondelez International", sector: "Consumer Defensive" },
  // Financial Services
  { symbol: "BRK-B", name: "Berkshire Hathaway B", sector: "Financial Services" },
  { symbol: "JPM", name: "JPMorgan Chase", sector: "Financial Services" },
  { symbol: "V", name: "Visa Inc", sector: "Financial Services" },
  { symbol: "MA", name: "Mastercard Inc", sector: "Financial Services" },
  { symbol: "BAC", name: "Bank of America", sector: "Financial Services" },
  { symbol: "WFC", name: "Wells Fargo & Co", sector: "Financial Services" },
  { symbol: "GS", name: "Goldman Sachs", sector: "Financial Services" },
  { symbol: "MS", name: "Morgan Stanley", sector: "Financial Services" },
  { symbol: "SPGI", name: "S&P Global Inc", sector: "Financial Services" },
  { symbol: "BLK", name: "BlackRock Inc", sector: "Financial Services" },
  { symbol: "AXP", name: "American Express", sector: "Financial Services" },
  { symbol: "SCHW", name: "Charles Schwab", sector: "Financial Services" },
  // Healthcare
  { symbol: "LLY", name: "Eli Lilly and Co", sector: "Healthcare" },
  { symbol: "UNH", name: "UnitedHealth Group", sector: "Healthcare" },
  { symbol: "JNJ", name: "Johnson & Johnson", sector: "Healthcare" },
  { symbol: "ABBV", name: "AbbVie Inc", sector: "Healthcare" },
  { symbol: "MRK", name: "Merck & Co", sector: "Healthcare" },
  { symbol: "TMO", name: "Thermo Fisher Scientific", sector: "Healthcare" },
  { symbol: "ABT", name: "Abbott Laboratories", sector: "Healthcare" },
  { symbol: "PFE", name: "Pfizer Inc", sector: "Healthcare" },
  { symbol: "AMGN", name: "Amgen Inc", sector: "Healthcare" },
  // Energy
  { symbol: "XOM", name: "Exxon Mobil Corp", sector: "Energy" },
  { symbol: "CVX", name: "Chevron Corp", sector: "Energy" },
  { symbol: "COP", name: "ConocoPhillips", sector: "Energy" },
  { symbol: "SLB", name: "Schlumberger Ltd", sector: "Energy" },
  { symbol: "EOG", name: "EOG Resources", sector: "Energy" },
  // Industrials
  { symbol: "CAT", name: "Caterpillar Inc", sector: "Industrials" },
  { symbol: "HON", name: "Honeywell Intl", sector: "Industrials" },
  { symbol: "UPS", name: "United Parcel Service", sector: "Industrials" },
  { symbol: "BA", name: "Boeing Co", sector: "Industrials" },
  { symbol: "GE", name: "GE Aerospace", sector: "Industrials" },
  { symbol: "UNP", name: "Union Pacific", sector: "Industrials" },
  { symbol: "RTX", name: "RTX Corporation", sector: "Industrials" },
  { symbol: "DE", name: "Deere & Company", sector: "Industrials" },
  // Basic Materials
  { symbol: "LIN", name: "Linde plc", sector: "Basic Materials" },
  { symbol: "FCX", name: "Freeport-McMoRan", sector: "Basic Materials" },
  { symbol: "NEM", name: "Newmont Corporation", sector: "Basic Materials" },
  // Real Estate
  { symbol: "PLD", name: "Prologis Inc", sector: "Real Estate" },
  { symbol: "AMT", name: "American Tower Corp", sector: "Real Estate" },
  { symbol: "EQIX", name: "Equinix Inc", sector: "Real Estate" },
  // Utilities
  { symbol: "NEE", name: "NextEra Energy", sector: "Utilities" },
  { symbol: "DUK", name: "Duke Energy Corp", sector: "Utilities" },
  { symbol: "SO", name: "Southern Co", sector: "Utilities" },
];

/** IDX (Indonesia) blue chips — Yahoo ".JK" suffix. */
export const IDX_STOCKS: Array<{ symbol: string; name: string; sector: string }> = [
  { symbol: "BBCA.JK", name: "Bank Central Asia", sector: "Financial Services" },
  { symbol: "BBRI.JK", name: "Bank Rakyat Indonesia", sector: "Financial Services" },
  { symbol: "BMRI.JK", name: "Bank Mandiri", sector: "Financial Services" },
  { symbol: "BBNI.JK", name: "Bank Negara Indonesia", sector: "Financial Services" },
  { symbol: "BRIS.JK", name: "Bank Syariah Indonesia", sector: "Financial Services" },
  { symbol: "TLKM.JK", name: "Telkom Indonesia", sector: "Communication Services" },
  { symbol: "EXCL.JK", name: "XL Axiata", sector: "Communication Services" },
  { symbol: "ASII.JK", name: "Astra International", sector: "Consumer Cyclical" },
  { symbol: "UNVR.JK", name: "Unilever Indonesia", sector: "Consumer Defensive" },
  { symbol: "ICBP.JK", name: "Indofood CBP", sector: "Consumer Defensive" },
  { symbol: "INDF.JK", name: "Indofood Sukses Makmur", sector: "Consumer Defensive" },
  { symbol: "AMRT.JK", name: "Sumber Alfaria Trijaya", sector: "Consumer Defensive" },
  { symbol: "MYOR.JK", name: "Mayora Indah", sector: "Consumer Defensive" },
  { symbol: "GOTO.JK", name: "GoTo Gojek Tokopedia", sector: "Technology" },
  { symbol: "BUKA.JK", name: "Bukalapak.com", sector: "Technology" },
  { symbol: "ANTM.JK", name: "Aneka Tambang", sector: "Basic Materials" },
  { symbol: "INCO.JK", name: "Vale Indonesia", sector: "Basic Materials" },
  { symbol: "MDKA.JK", name: "Merdeka Copper Gold", sector: "Basic Materials" },
  { symbol: "ADRO.JK", name: "Alamtri Resources Indonesia", sector: "Energy" },
  { symbol: "PTBA.JK", name: "Bukit Asam", sector: "Energy" },
  { symbol: "ITMG.JK", name: "Indo Tambangraya Megah", sector: "Energy" },
  { symbol: "PGAS.JK", name: "Perusahaan Gas Negara", sector: "Energy" },
  { symbol: "MEDC.JK", name: "Medco Energi Internasional", sector: "Energy" },
  { symbol: "CPIN.JK", name: "Charoen Pokphand Indonesia", sector: "Consumer Defensive" },
  { symbol: "JPFA.JK", name: "Japfa Comfeed Indonesia", sector: "Consumer Defensive" },
  { symbol: "SMGR.JK", name: "Semen Indonesia", sector: "Industrials" },
  { symbol: "INKP.JK", name: "Indah Kiat Pulp & Paper", sector: "Basic Materials" },
  { symbol: "KLBF.JK", name: "Kalbe Farma", sector: "Healthcare" },
  { symbol: "MIKA.JK", name: "Mitra Keluarga Karyasehat", sector: "Healthcare" },
  { symbol: "PWON.JK", name: "Pakuwon Jati", sector: "Real Estate" },
  { symbol: "BSDE.JK", name: "Bumi Serpong Damai", sector: "Real Estate" },
  { symbol: "TPIA.JK", name: "Chandra Asri Pacific", sector: "Basic Materials" },
  { symbol: "BRPT.JK", name: "Barito Pacific", sector: "Basic Materials" },
  { symbol: "ACES.JK", name: "Ace Hardware Indonesia", sector: "Consumer Cyclical" },
  { symbol: "MAPI.JK", name: "Mitra Adiperkasa", sector: "Consumer Cyclical" },
];

/** Major crypto pairs on Binance used for overview/derivatives modules. */
export const MAJOR_CRYPTOS = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "LINKUSDT", "TRXUSDT"] as const;

/** Default watchlist shipped with a fresh workspace (demo mode seeds this too). */
export const DEFAULT_WATCHLIST_SYMBOLS = [
  "BTCUSDT", "ETHUSDT", "SOLUSDT",
  "^GSPC", "^IXIC", "^DJI", "^JKSE",
  "AAPL", "MSFT", "NVDA", "TSLA", "AMZN",
  "BBCA.JK", "TLKM.JK",
  "EURUSD=X", "GC=F", "CL=F", "^TNX",
];

export function lookupInstrument(symbol: string): InstrumentInfo | undefined {
  const all: InstrumentInfo[] = [
    ...GLOBAL_INDICES,
    ...FOREX_PAIRS,
    ...COMMODITIES,
    ...BONDS,
    ...US_LARGE_CAPS.map((s) => ({ ...s, assetClass: "stock" as const, currency: "USD", exchange: "US" })),
    ...IDX_STOCKS.map((s) => ({ ...s, assetClass: "stock" as const, currency: "IDR", exchange: "IDX" })),
  ];
  return all.find((i) => i.symbol.toUpperCase() === symbol.toUpperCase());
}

/** Best-effort display name & currency for arbitrary symbols. */
export function describeSymbol(symbol: string): { name: string; currency: string; assetClass: InstrumentInfo["assetClass"] } {
  const hit = lookupInstrument(symbol);
  if (hit) return { name: hit.name, currency: hit.currency, assetClass: hit.assetClass };
  if (/\d/.test(symbol) && /USDT|USDC|BTC$/.test(symbol)) return { name: symbol, currency: "USDT", assetClass: "crypto" };
  if (symbol.endsWith(".JK")) return { name: symbol.replace(".JK", " (IDX)"), currency: "IDR", assetClass: "stock" };
  if (symbol.endsWith("=X")) return { name: symbol.replace("=X", ""), currency: "USD", assetClass: "forex" };
  if (symbol.endsWith("=F")) return { name: symbol.replace("=F", " (Future)"), currency: "USD", assetClass: "commodity" };
  if (symbol.startsWith("^")) return { name: symbol, currency: "USD", assetClass: "index" };
  return { name: symbol, currency: "USD", assetClass: "stock" };
}
