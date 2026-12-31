const tokens = /(^|\s)#([\p{L}\p{N}\p{M}_-]+)(?=\s|$)/gu;
export function activityTags(note = "", inherited: readonly string[] = []) {
  return [
    ...new Set([
      ...Array.from(note.matchAll(tokens), (m) => m[2]),
      ...inherited,
    ]),
  ];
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
