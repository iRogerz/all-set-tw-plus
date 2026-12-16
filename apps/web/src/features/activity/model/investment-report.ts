import {
  activityDateKey,
  activityAmountTwd,
  normalizeFinancialDate,
  type ActivityItem,
} from "@taiwan-fin-hub/shared";
import type { InvestmentTransactionRow } from "@/data/investments/types";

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
    p.rows.push({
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
