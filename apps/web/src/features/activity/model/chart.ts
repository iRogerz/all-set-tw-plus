import type { ActivityItem } from "./types";

import {
  activityCategoryTotalsTwd,
  type ActivityFlow,
} from "@taiwan-fin-hub/shared";
export {
  activityDisplayAmount,
  activityCashFlow,
  activityAmountTwd,
  activityFlowAmountTwd,
  activityFlowTotalTwd,
  type ActivityFlow,
} from "@taiwan-fin-hub/shared";

export interface ActivityCategorySlice {
  category: string;
  amount: number;
  percentage: number;
  color: string;
}

// 每個分類固定一個顏色，讓圖表、列表與詳情在不同月份與收支別都一致。
// 少用的分類共用相近分類的顏色；未分類固定為淺灰。
const ACTIVITY_CATEGORY_COLOR_BY_ID: Record<string, string> = {
  food: "#f89837",
  shopping: "#de6387",
  transport: "#489ff4",
  utilities: "#c7922b",
  software: "#4a64a0",
  housing: "#b2df47",
  health: "#388d82",
  entertainment: "#7665a8",
  investment: "#2f6b4f",
  salary: "#239c69",
  reward: "#d07a3a",
  transfer: "#68747b",
  fee: "#a08a5a",
  other: "#b0aca3",
  "other-income": "#19acba",
  education: "#396aff",
  insurance: "#ff90b9",
  tax: "#a08a5a",
  donation: "#7665a8",
};

// 自訂分類依 ID 雜湊取色，不含灰階以免和轉帳、未分類混淆。
const CUSTOM_CATEGORY_COLORS = [
  "#ef9637",
  "#de6387",
  "#19acba",
  "#c7922b",
  "#4a64a0",
  "#508bd6",
  "#388d82",
  "#7665a8",
  "#2f6b4f",
  "#239c69",
  "#d07a3a",
];

// 同一群組跨月份使用相同顏色與圖示，不依首筆交易決定。
const groupIcons = new Map([
  ["居家生活", "housing"],
  ["健康", "health"],
  ["保險稅務", "insurance"],
  ["訂閱服務", "software"],
  ["學習", "education"],
  ["其他收入", "other-income"],
  ["其他", "plus-misc"],
  ["投資", "investment"],
  ["現金消費", "plus-cash"],
]);
export function groupIcon(label: string, id?: string) {
  return groupIcons.get(label) ?? id;
}

export function activityCategoryColor(categoryId: string | undefined): string {
  const id = categoryId ?? "other";
  const fixed = ACTIVITY_CATEGORY_COLOR_BY_ID[id];
  if (fixed) return fixed;
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return CUSTOM_CATEGORY_COLORS[hash % CUSTOM_CATEGORY_COLORS.length]!;
}

export function buildActivityCategorySlices(
  items: ActivityItem[],
  flow: ActivityFlow,
  rates: Record<string, number>,
): ActivityCategorySlice[] {
  // A category whose refunds exceed its spending has no slice to draw.
  const sorted = activityCategoryTotalsTwd(items, flow, rates);
  const total = sorted.reduce((sum, { amount }) => sum + amount, 0);
  const categoryIds = new Map<string, string | undefined>();
  for (const item of items)
    if (!categoryIds.has(item.category))
      categoryIds.set(item.category, groupIcon(item.category, item.categoryId));

  return sorted.map(({ category, amount }) => ({
    category,
    amount,
    percentage: total === 0 ? 0 : (amount / total) * 100,
    color: activityCategoryColor(categoryIds.get(category)),
  }));
}
