import type { InvestmentAsset } from "@taiwan-fin-hub/shared";
import { plainNote, readProfit, withProfit } from "./investment-profit";
import { isInvestmentTag, tagsOf } from "./tags";

// 設定放在損益之前，舊標籤只讀。改寫一般備註時保留原有的投資資訊。
const record =
  /(?:^|\n)\[投資設定 (計入|略過) (股票|加密貨幣|其他|自動)\](?=\n|$)/g;
const legacy = /(^|\s)#([\p{L}\p{N}\p{M}_-]+)(?=\s|$)/gu;
export type InvestmentSettings = { included: boolean; asset?: InvestmentAsset };
export function investmentSettings(note = ""): InvestmentSettings {
  const match = Array.from(plainNote(note).matchAll(record)).at(-1);
  return {
    included: match ? match[1] === "計入" : !tagsOf(note).includes("不計投資"),
    asset:
      match && match[2] !== "自動" ? (match[2] as InvestmentAsset) : undefined,
  };
}
export function withInvestmentSettings(
  note: string,
  settings: InvestmentSettings,
) {
  const text = plainNote(note).replace(record, "").trim();
  const marker =
    "[投資設定 " +
    (settings.included ? "計入" : "略過") +
    " " +
    (settings.asset ?? "自動") +
    "]";
  return withProfit(
    [text, marker].filter(Boolean).join("\n"),
    readProfit(note),
  );
}
export function visibleNote(note = "") {
  return plainNote(note)
    .replace(record, "")
    .replace(legacy, (text, space, tag) =>
      isInvestmentTag(tag) ? (space === "\n" ? space : "") : text,
    )
    .trim();
}
export function withVisibleNote(original: string, edited: string) {
  const retained = tagsOf(original)
    .filter(isInvestmentTag)
    .map((t) => "#" + t);
  const settings = plainNote(original).match(record) ?? [];
  return withProfit(
    [
      [visibleNote(edited), ...retained].filter(Boolean).join(" "),
      ...settings.map((s) => s.trim()),
    ]
      .filter(Boolean)
      .join("\n"),
    readProfit(original),
  );
}
