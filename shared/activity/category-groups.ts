import type { ActivityItem } from "./types";

// 只供 Plus 顯示。保留交易、分割、規則的原始 ID，尤其不能讓別名觸發投資計算。
const groups = new Map<string, string>([
  ["居住", "居家生活"],
  ["生活繳費", "居家生活"],
  ["軟體服務", "訂閱服務"],
  ["影音訂閱", "訂閱服務"],
  ["教育", "學習"],
  ["醫療", "健康"],
  ["運動", "健康"],
  ["保險", "保險稅務"],
  ["稅務", "保險稅務"],
  ["回饋", "其他收入"],
  ["活存息", "其他收入"],
  ["利息收入", "其他收入"],
  ["其他支出", "其他"],
  ["捐款", "其他"],
  ["手續費", "其他"],
  ["投資回收", "投資"],
  ["投資投入", "投資"],
]);
export function categoryGroup(label: string) {
  return groups.get(label) ?? label;
}
export function displayActivity(item: ActivityItem): ActivityItem {
  const category = categoryGroup(item.category);
  return category === item.category
    ? item
    : {
        ...item,
        category,
        searchText: [item.searchText, item.category].filter(Boolean).join(" "),
      };
}
