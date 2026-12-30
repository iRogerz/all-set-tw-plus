import {
  categoryGroup,
  displayActivity,
  type TagExpense,
} from "@taiwan-fin-hub/shared";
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
    if (
      !item.transactionId ||
      seen.has(item.split ? item.id : item.transactionId)
    )
      continue;
    seen.add(item.split ? item.id : item.transactionId);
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
    .sort(
      (a, b) =>
        b.expense - b.income - (a.expense - a.income) ||
        a.name.localeCompare(b.name),
    );
}

import type { TagPlan } from "@taiwan-fin-hub/shared";
import { activityDateKey } from "./list";
import { buildActivityCategorySlices } from "./chart";
type TagGroup = ReturnType<typeof tagTotals>[number];

export function withinPeriod(
  group: TagGroup,
  plan: TagPlan | undefined,
  from: string,
  to: string,
) {
  if (!from) return true;
  if (plan?.startDate && plan.endDate)
    return plan.startDate.slice(0, 7) <= to && plan.endDate.slice(0, 7) >= from;
  return group.rows.some((row) => {
    const month = activityDateKey(row).slice(0, 7);
    return month >= from && month <= to;
  });
}

// 僅在圖表副本把指定分攤當成分類抵減，收入與銀行紀錄保持原狀。
export function tagChart(
  group: TagGroup,
  plan: TagPlan | undefined,
  rates: Record<string, number>,
  categories: { id: string; label: string }[],
) {
  const allocation = groupedAllocations(plan);
  const entries = group.rows.map((row) => {
    const category = allocation[row.transactionId!];
    if (!category || !row.amount || row.amount <= 0)
      return displayActivity(row);
    return {
      ...row,
      refund: true,
      category,
      categoryId: categories.find((c) => c.label === category)?.id,
    };
  });
  const independent = group.extras.map((e): ActivityItem => {
    const category = allocation[e.id] || "未分類";
    return {
      id: e.id,
      title: e.title,
      category,
      categoryId: categories.find((c) => c.label === category)?.id,
      amount: -e.amount,
      currency: "TWD",
      source: "bank",
      date: "",
      subtitle: "",
      status: "posted",
    };
  });
  const items = [...entries, ...independent];
  const slices = buildActivityCategorySlices(items, "expense", rates);
  return { items, slices, total: slices.reduce((sum, s) => sum + s.amount, 0) };
}

export function groupedAllocations(
  plan: TagPlan | undefined,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(plan?.allocations ?? {}).map(([id, label]) => [
      id,
      categoryGroup(label),
    ]),
  );
}
