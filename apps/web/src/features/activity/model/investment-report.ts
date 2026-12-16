import {
  activityDateKey,
  activityAmountTwd,
  normalizeFinancialDate,
  type ActivityItem,
  type InvestmentAsset,
  INVESTMENT_START,
} from "@taiwan-fin-hub/shared";
import type { InvestmentTransactionRow } from "@/data/investments/types";

import { readProfit } from "./investment-profit";
import { tagsOf } from "./tags";
export type AssetFilter = InvestmentAsset | "全部";
export function tradeAsset(t: InvestmentTransactionRow): InvestmentAsset {
  if (t.connectorId === "max" || t.connectorId === "binance") return "加密貨幣";
  if (
    t.assetType === "stock" ||
    t.assetType === "etf" ||
    (!t.assetType &&
      (t.connectorId === "tdcc" || t.connectorId === "sinotrade"))
  )
    return "股票";
  return "其他";
}
export function bankAsset(t: ActivityItem): InvestmentAsset {
  return t.investmentAsset ?? "其他";
}
export function trackedBank(items: ActivityItem[], asset: AssetFilter) {
  return items.filter(
    (t) =>
      t.investmentFlow &&
      activityDateKey(t) >= INVESTMENT_START &&
      !tagsOf(t.note).includes("不計投資") &&
      (asset === "全部" || bankAsset(t) === asset),
  );
}
export function trackedTrades(
  trades: InvestmentTransactionRow[],
  asset: AssetFilter,
) {
  return trades.filter(
    (t) =>
      normalizeFinancialDate(t.tradeDate ?? t.postedDate ?? undefined).slice(
        0,
        10,
      ) >= INVESTMENT_START &&
      (asset === "全部" || tradeAsset(t) === asset),
  );
}
export function monthlyInvestments(
  items: ActivityItem[],
  months: string[],
  rates: Record<string, number>,
) {
  const seen = new Set<string>();
  const points = months.map((month) => ({
    month,
    rows: [] as ActivityItem[],
    total: 0,
    profit: 0,
    profitCount: 0,
    unpriced: 0,
    purchase: 0,
    other: 0,
    sale: 0,
    missing: false,
    count: 0,
  }));
  for (const item of items) {
    const kind = item.investmentFlow;
    if (
      !kind ||
      !item.transactionId ||
      seen.has(item.transactionId) ||
      item.source === "investment" ||
      item.status !== "posted"
    )
      continue;
    const month = activityDateKey(item).slice(0, 7);
    const point = points.find((p) => p.month === month);
    if (!point) continue;
    seen.add(item.transactionId);
    point.rows.push(item);
    if (kind === "hold" || kind === "release") continue;
    point.count++;
    if (kind === "sale") {
      const recorded = readProfit(item.note);
      if (recorded) {
        point.profit += recorded.profit;
        point.profitCount++;
      } else point.unpriced++;
    }
    const amount = activityAmountTwd(item, rates);
    if (amount == null) {
      point.missing = true;
      continue;
    }
    if (kind === "sale") point.sale += amount;
    else if (kind === "purchase") point.purchase -= amount;
    else point.other -= amount;
    point.total -= amount;
  }
  return points;
}

// 成交日與扣款日可跨月，同日買賣也可能只交割差額。兩種口徑不混加。
export function monthlyTrades(
  trades: InvestmentTransactionRow[],
  months: string[],
  rates: Record<string, number>,
) {
  const points = months.map((month) => ({
    month,
    purchase: 0,
    sale: 0,
    total: 0,
    profit: 0,
    profitCount: 0,
    unpriced: 0,
    other: 0,
    missing: false,
    count: 0,
    buys: 0,
    sells: 0,
    buyMissing: false,
    saleMissing: false,
    rows: [] as {
      id: string;
      name: string;
      date: string;
      buy: boolean;
      asset: InvestmentAsset;
      profit?: number;
      amount?: number;
      quantity?: number;
    }[],
  }));
  const seen = new Set<string>();
  for (const t of trades) {
    if (seen.has(t.id)) continue;
    const date = normalizeFinancialDate(
      t.tradeDate ?? t.postedDate ?? undefined,
    ).slice(0, 10);
    const p = points.find((v) => v.month === date.slice(0, 7));
    if (!p) continue;
    const side = (t.transactionName || t.transactionCode || "")
      .replace(/\s/g, "")
      .toUpperCase();
    const buy = /^(買進|買入|現買|定期定額買進|B|BUY)$/.test(side);
    if (!buy && !/^(賣出|現賣|S|SELL)$/.test(side)) continue;
    seen.add(t.id);
    const rate = t.currency === "TWD" ? 1 : rates[t.currency];
    const amount =
      t.amount != null &&
      Number.isFinite(t.amount) &&
      t.amount !== 0 &&
      !(t.connectorId === "tdcc" && t.price === 1) &&
      Number.isFinite(rate) &&
      rate > 0
        ? Math.abs(t.amount) * rate
        : undefined;
    const profit =
      !buy &&
      t.realizedPnl != null &&
      Number.isFinite(t.realizedPnl) &&
      Number.isFinite(rate) &&
      rate > 0
        ? t.realizedPnl * rate
        : undefined;
    if (!buy) {
      if (profit != null) {
        p.profit += profit;
        p.profitCount++;
      } else p.unpriced++;
    }
    p.rows.push({
      asset: tradeAsset(t),
      profit,
      id: t.id,
      name: t.name || t.symbol || "證券交易",
      date,
      buy,
      amount,
      quantity: t.quantity,
    });
    p.count++;
    if (buy) p.buys++;
    else p.sells++;
    if (amount == null) {
      p.missing = true;
      if (buy) p.buyMissing = true;
      else p.saleMissing = true;
      continue;
    }
    if (buy) p.purchase += amount;
    else p.sale += amount;
    p.total = p.purchase - p.sale;
  }
  return points;
}
