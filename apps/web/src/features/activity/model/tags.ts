import type { TagExpense } from "@taiwan-fin-hub/shared";
import { plainNote, readProfit, withProfit } from "./investment-profit";
import type { ActivityItem } from "./types";
import { activityAmountTwd, activityFlowTotalTwd } from "./chart";

const tokens = /(^|\s)#([\p{L}\p{N}\p{M}_-]+)(?=\s|$)/gu;
export function tagsOf(note = "") {
  return [...new Set(Array.from(note.matchAll(tokens), (m) => m[2]))];
}
export function validTag(name: string) {
  return /^[\p{L}\p{N}\p{M}_-]{1,24}$/u.test(name);
}
export function changeTag(note: string, old: string, name: string) {
  const keep = plainNote(note)
    .replace(tokens, (token, space, tag) => (tag === old ? space : token))
    .trim();
  return withProfit(
    name && !tagsOf(keep).includes(name)
      ? keep.includes("[投資設定 ")
        ? ["#" + name, keep].filter(Boolean).join("\n")
        : [keep, "#" + name].filter(Boolean).join(" ")
      : keep,
    readProfit(note),
  );
}
export function isInvestmentTag(name: string) {
  return [
    "投資",
    "投資投入",
    "投資回收",
    "不計投資",
    "股票",
    "加密貨幣",
  ].includes(name);
}
export function tagTotals(
  items: ActivityItem[],
  rates: Record<string, number>,
  expenses: TagExpense[] = [],
) {
  const groups = new Map<string, ActivityItem[]>();
  const seen = new Set<string>();
  for (const item of items) {
    if (!item.transactionId || seen.has(item.transactionId)) continue;
    seen.add(item.transactionId);
    for (const tag of tagsOf(item.note)) {
      if (isInvestmentTag(tag)) continue;
      const group = groups.get(tag) ?? [];
      group.push(item);
      groups.set(tag, group);
    }
  }
  const standalone = new Map<string, TagExpense[]>();
  for (const expense of expenses) {
    if (!groups.has(expense.tag)) groups.set(expense.tag, []);
    const entries = standalone.get(expense.tag) ?? [];
    entries.push(expense);
    standalone.set(expense.tag, entries);
  }
  return [...groups]
    .map(([name, rows]) => ({
      name,
      rows,
      missing: rows.some(
        (t) =>
          !t.excludedFromCalculation && activityAmountTwd(t, rates) == null,
      ),
      extras: standalone.get(name) ?? [],
      expense:
        activityFlowTotalTwd(rows, "expense", rates) +
        (standalone.get(name)?.reduce((total, t) => total + t.amount, 0) ?? 0),
      income: activityFlowTotalTwd(rows, "income", rates),
    }))
    .sort((a, b) => b.expense - a.expense || a.name.localeCompare(b.name));
}
