import { z } from "zod";
import {
  buildCryptoHoldings,
  cryptoEdgeSuffix,
  cryptoEndpointLabel,
  parseCryptoAmount,
  type CryptoHoldings,
  type CryptoValuedEntry,
  type CryptoWalletBalance,
} from "../crypto-holdings";

/** Binance API 設定。兩個欄位都由 Worker 加密保存。 */
export const binanceConfigSchema = z.object({
  apiKey: z.string().min(1).max(256).optional(),
  apiSecret: z.string().min(1).max(256).optional(),
});

export type BinanceConfig = z.infer<typeof binanceConfigSchema>;

export function parseBinanceConfig(config: unknown): BinanceConfig {
  return binanceConfigSchema.parse(config);
}

/** API key 格式錯誤、遭拒或簽章不符（-2014、-2015、-1022）。 */
export const BINANCE_CREDENTIAL_ERROR_CODES = new Set([-2014, -2015, -1022]);

export class BinanceApiError extends Error {
  constructor(
    readonly endpoint: string,
    readonly status: number,
    readonly code?: number,
  ) {
    super(
      `Binance API 回應錯誤（${cryptoEndpointLabel(endpoint)}，HTTP ${status}${code === undefined ? "" : `，代碼 ${code}`}）`,
    );
    this.name = "BinanceApiError";
  }
}

export class BinanceCredentialError extends Error {
  constructor() {
    super(
      "Binance 拒絕此 API Key：請確認 API Key 與 Secret Key 正確、已開啟讀取權限，且未限制 IP 白名單。",
    );
    this.name = "BinanceCredentialError";
  }
}

/** Binance 依連線 IP 所在地區拒絕服務（HTTP 451／403）。 */
export class BinanceRegionBlockedError extends Error {
  constructor(
    status: number,
    readonly edge?: string,
  ) {
    super(
      `Binance 拒絕來自目前 Cloudflare 節點所在地區的連線（HTTP ${status}${cryptoEdgeSuffix(edge)}）。手動同步會從你連線的 Cloudflare 機房發出；若你的網路被分配到受限地區的機房，或是由排程觸發，Binance 會拒絕連線。`,
    );
    this.name = "BinanceRegionBlockedError";
  }
}

export type BinanceSpotAccount = {
  balances?: Array<{ asset?: string; free?: string; locked?: string }>;
};

export type BinanceFundingAsset = {
  asset?: string;
  free?: string;
  locked?: string;
  freeze?: string;
  withdrawing?: string;
};

export type BinanceFlexiblePosition = { asset?: string; totalAmount?: string };
export type BinanceLockedPosition = { asset?: string; amount?: string };

/** U 本位與幣本位合約帳戶；`assets[].marginBalance` 為該資產的權益（已含未實現損益）。 */
export type BinanceFuturesAccount = {
  assets?: Array<{ asset?: string; marginBalance?: string }>;
};

export type BinanceTickerPrice = { symbol?: string; price?: string };

/** 各錢包原始回應；未開通或無權限的錢包為 undefined。 */
export type BinanceSnapshot = {
  spot: BinanceSpotAccount;
  funding?: BinanceFundingAsset[];
  flexible?: BinanceFlexiblePosition[];
  locked?: BinanceLockedPosition[];
  usdm?: BinanceFuturesAccount;
  coinm?: BinanceFuturesAccount;
  tickers: BinanceTickerPrice[];
  /** MAX `usdttwd`；取不到時 client 已讓同步失敗。 */
  usdtTwd: number;
};

const USDT = "USDT";

/** 以 Binance 現貨報價換成 USDT：直接 XUSDT → 反向 USDTX → 經 XBTC × BTCUSDT。 */
export function createBinanceUsdtPricer(tickers: BinanceTickerPrice[]) {
  const prices = new Map<string, number>();
  for (const ticker of tickers) {
    const price = parseCryptoAmount(ticker.price);
    if (ticker.symbol && price > 0) prices.set(ticker.symbol, price);
  }
  return (asset: string): number | undefined => {
    if (asset === USDT) return 1;
    const direct = prices.get(`${asset}${USDT}`);
    if (direct !== undefined) return direct;
    const inverse = prices.get(`${USDT}${asset}`);
    if (inverse !== undefined) return 1 / inverse;
    const viaBtc = prices.get(`${asset}BTC`);
    const btc = prices.get(`BTC${USDT}`);
    if (viaBtc !== undefined && btc !== undefined) return viaBtc * btc;
    return undefined;
  };
}

export function normalizeBinanceHoldings(
  snapshot: BinanceSnapshot,
  asOfDate: string,
): CryptoHoldings {
  const usdtPrice = createBinanceUsdtPricer(snapshot.tickers);
  const usdtTwd = snapshot.usdtTwd;
  const priceTwd = (asset: string) => {
    if (asset === "TWD") return 1;
    const usdt = usdtPrice(asset);
    return usdt === undefined ? undefined : usdt * usdtTwd;
  };

  const flexibleAssets = new Set(
    (snapshot.flexible ?? []).map((row) => (row.asset ?? "").toUpperCase()),
  );
  const balances: CryptoWalletBalance[] = [];
  for (const row of snapshot.spot.balances ?? []) {
    const asset = (row.asset ?? "").toUpperCase();
    // 活期理財的 LD 憑證可能同時出現在現貨餘額，已由理財端點計入。
    if (asset.startsWith("LD") && flexibleAssets.has(asset.slice(2))) continue;
    balances.push({
      asset,
      wallet: "spot",
      quantity: parseCryptoAmount(row.free) + parseCryptoAmount(row.locked),
    });
  }
  for (const row of snapshot.funding ?? []) {
    balances.push({
      asset: row.asset ?? "",
      wallet: "funding",
      quantity:
        parseCryptoAmount(row.free) +
        parseCryptoAmount(row.locked) +
        parseCryptoAmount(row.freeze) +
        parseCryptoAmount(row.withdrawing),
    });
  }
  for (const row of snapshot.flexible ?? []) {
    balances.push({
      asset: row.asset ?? "",
      wallet: "earnFlexible",
      quantity: parseCryptoAmount(row.totalAmount),
    });
  }
  for (const row of snapshot.locked ?? []) {
    balances.push({
      asset: row.asset ?? "",
      wallet: "earnLocked",
      quantity: parseCryptoAmount(row.amount),
    });
  }

  // 合約只取帳戶權益：逐一換算 `assets[].marginBalance`（已含未實現損益）。
  // 不用 U 本位的 `totalMarginBalance`，它在單資產模式只計 USDT，會漏掉 USDC、BNB 等保證金。
  const unpricedFutures: string[] = [];
  const futuresEntry = (
    sourceId: string,
    name: string,
    account: BinanceFuturesAccount | undefined,
  ): CryptoValuedEntry[] => {
    const marginBalances: Record<string, number> = {};
    let twd = 0;
    let priced = true;
    for (const row of account?.assets ?? []) {
      const asset = (row.asset ?? "").toUpperCase();
      const marginBalance = parseCryptoAmount(row.marginBalance);
      if (!asset || marginBalance === 0) continue;
      marginBalances[asset] = marginBalance;
      const price = priceTwd(asset);
      if (price === undefined) {
        priced = false;
        unpricedFutures.push(asset);
      } else {
        twd += marginBalance * price;
      }
    }
    if (Object.keys(marginBalances).length === 0) return [];
    return [
      {
        sourceId,
        name,
        marketValue: priced ? twd : undefined,
        raw: { marginBalances, usdtTwd },
      },
    ];
  };
  const extraEntries = [
    ...futuresEntry("futures-usdm", "Binance U 本位合約權益", snapshot.usdm),
    ...futuresEntry("futures-coinm", "Binance 幣本位合約權益", snapshot.coinm),
  ];

  const holdings = buildCryptoHoldings({
    exchangeName: "Binance",
    asOfDate,
    balances,
    priceTwd,
    extraEntries,
  });
  return {
    ...holdings,
    unpricedAssets: [
      ...new Set([...holdings.unpricedAssets, ...unpricedFutures]),
    ],
  };
}
