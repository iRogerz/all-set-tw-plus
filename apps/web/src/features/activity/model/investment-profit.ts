import { BANK_TRANSACTION_NOTE_MAX_LENGTH } from "@taiwan-fin-hub/shared";

// 只處理備註末行的專用欄位，保留其他備註及標籤。
const record =
  /(?:^|\n)\[投資損益 TWD 淨額=(\d+(?:\.\d{1,2})?) 成本=(\d+(?:\.\d{1,2})?)\]$/;
export function readProfit(note = "") {
  const m = note.match(record);
  if (!m) return;
  const net = Number(m[1]),
    cost = Number(m[2]);
  if (
    !Number.isSafeInteger(Math.round(net * 100)) ||
    !Number.isSafeInteger(Math.round(cost * 100))
  )
    return;
  return {
    net,
    cost,
    profit: (Math.round(net * 100) - Math.round(cost * 100)) / 100,
  };
}
export function plainNote(note = "") {
  return note.replace(record, "");
}
export function withProfit(
  note: string,
  result?: { net: number; cost: number },
) {
  const text = plainNote(note).trim();
  if (!result) return text;
  const { net, cost } = result;
  const value = [text, `[投資損益 TWD 淨額=${net} 成本=${cost}]`]
    .filter(Boolean)
    .join("\n");
  if (!readProfit(value) || value.length > BANK_TRANSACTION_NOTE_MAX_LENGTH)
    throw Error("invalid");
  return value;
}
