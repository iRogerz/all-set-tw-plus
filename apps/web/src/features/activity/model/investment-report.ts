import {
  activityDateKey,
  activityAmountTwd,
  type ActivityItem,
  type InvestmentAsset,
  INVESTMENT_START,
} from "@taiwan-fin-hub/shared";
import { readProfit } from "./investment-profit";
import { investmentSettings } from "./investment-settings";
export type AssetFilter = InvestmentAsset | "全部";
export function investmentDate(t: ActivityItem) {
  return t.investmentDate || activityDateKey(t);
}
export function bankAsset(t: ActivityItem): InvestmentAsset {
  return investmentSettings(t.note).asset ?? t.investmentAsset ?? "其他";
}
export function trackedBank(items: ActivityItem[], asset: AssetFilter) {
  return items.filter(
    (t) =>
      t.investmentFlow &&
      investmentDate(t) >= INVESTMENT_START &&
      investmentSettings(t.note).included &&
      (asset === "全部" || bankAsset(t) === asset),
  );
}
export function monthlyInvestments(
  items: ActivityItem[],
  months: string[],
  rates: Record<string, number>,
  combinePeriod = false,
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
      item.source !== "bank" ||
      item.manual ||
      item.status !== "posted"
    )
      continue;
    const month = investmentDate(item).slice(0, 7);
    const point = combinePeriod
      ? points[0]
      : points.find((p) => p.month === month);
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
