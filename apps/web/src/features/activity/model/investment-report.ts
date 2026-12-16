import {
  activityDateKey,
  activityAmountTwd,
  type ActivityItem,
} from "@taiwan-fin-hub/shared";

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
    missing: false,
    count: 0,
  }));
  for (const item of items) {
    if (
      !item.investmentFlow ||
      !item.transactionId ||
      seen.has(item.transactionId) ||
      item.source === "investment" ||
      item.status !== "posted"
    )
      continue;
    const point = points.find(
      (p) => p.month === activityDateKey(item).slice(0, 7),
    );
    if (!point) continue;
    seen.add(item.transactionId);
    point.rows.push(item);
    if (item.investmentFlow !== "principal") continue;
    point.count++;
    const amount = activityAmountTwd(item, rates);
    if (amount == null) point.missing = true;
    else point.total -= amount;
  }
  return points;
}
