import type { ActivityItem } from "./types";

export interface ExpensePart {
  title: string;
  amount: number;
  categoryId: string;
  category: string;
  memo: string;
}
export function validParts(parts: ExpensePart[], amount: number) {
  return (
    Array.isArray(parts) &&
    parts.length >= 2 &&
    parts.length <= 20 &&
    Number.isSafeInteger(amount) &&
    amount < 0 &&
    parts.every(
      (p) =>
        p &&
        Number.isSafeInteger(p.amount) &&
        p.amount > 0 &&
        typeof p.title === "string" &&
        p.title.trim() &&
        typeof p.categoryId === "string" &&
        p.categoryId &&
        typeof p.category === "string" &&
        typeof p.memo === "string",
    ) &&
    parts.reduce((total, p) => total + p.amount, 0) === -amount
  );
}
export function canSplit(item: ActivityItem) {
  return (
    !!item.transactionId &&
    item.currency === "TWD" &&
    Number.isSafeInteger(item.amount) &&
    (item.split?.originalAmount ?? item.amount ?? 0) < -1 &&
    !item.investmentFlow &&
    !item.trade &&
    !item.cashWithdrawal &&
    !item.stalePending &&
    item.status !== "pending" &&
    !["investment", "transfer"].includes(item.categoryId ?? "")
  );
}
export function expandExpense(
  item: ActivityItem,
  json?: string | null,
): ActivityItem[] {
  if (!json || !canSplit(item)) return [item];
  let parts: ExpensePart[];
  try {
    parts = JSON.parse(json);
  } catch {
    return [item];
  }
  if (!validParts(parts, item.amount!)) return [item];
  return parts.map((part, index) => ({
    ...item,
    id: item.id + "::split:" + index,
    split: {
      parts,
      index,
      originalTitle: item.title,
      originalAmount: item.amount!,
    },
    title: part.title,
    amount: -part.amount,
    category: part.category,
    categoryId: part.categoryId,
    classificationSource: "override",
    searchText: [item.searchText, item.title, part.memo].join(" "),
    subtitle:
      "分割 " + (index + 1) + "/" + parts.length + " · " + item.subtitle,
  }));
}
