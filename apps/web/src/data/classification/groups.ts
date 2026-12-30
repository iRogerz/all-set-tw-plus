import { categoryGroup } from "@taiwan-fin-hub/shared";

type Choice = { id: string; label: string };
const defaults = new Set([
  "housing",
  "software",
  "education",
  "health",
  "insurance",
  "other-income",
]);
function priority(row: Choice, currentId?: string) {
  if (row.id === currentId) return 5;
  if (row.id === "investment") return 4;
  if (categoryGroup(row.label) === row.label) return 3;
  if (row.label === "其他支出" || defaults.has(row.id)) return 2;
  return 1;
}
// 編輯舊資料時，該組選項保留目前的 ID。只改金額、備註或規則條件時不搬動分類。
export function categoryChoices(
  rows: readonly Choice[],
  currentId?: string,
  search = false,
) {
  const choices = new Map<string, Choice>();
  for (const row of rows) {
    if (!search && row.label === "旅遊" && currentId !== row.id) continue;
    const label = categoryGroup(row.label);
    const current = choices.get(label);
    if (!current || priority(row, currentId) > priority(current, currentId))
      choices.set(label, row);
  }
  return Array.from(choices, ([label, row]) => ({ id: row.id, label }));
}
