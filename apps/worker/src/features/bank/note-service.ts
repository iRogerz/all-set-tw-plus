import { bankTransactionExists } from "./calculation-repository";
import { BankTransactionNotFoundError } from "./calculation-service";
import { clearTransactionNote, upsertTransactionNote } from "./note-repository";

/** 寫入或清除交易備註；內容已由 route 去除前後空白，空字串表示清除。 */
export async function setTransactionNote(
  db: D1Database,
  transactionId: string,
  note: string,
) {
  if (!(await bankTransactionExists(db, transactionId))) {
    throw new BankTransactionNotFoundError();
  }
  const now = new Date().toISOString();
  if (!note) {
    await clearTransactionNote(db, transactionId, now);
    return null;
  }
  await upsertTransactionNote(db, transactionId, note, now);
  return note;
}

import { validParts, type ExpensePart } from "@taiwan-fin-hub/shared";
import { splitCategories, writeParts } from "./note-repository";
export async function setParts(
  db: D1Database,
  id: string,
  input: {
    amount: number;
    previous: string | null;
    parts: ExpensePart[] | null;
  },
) {
  const { amount, previous, parts } = input;
  if (!parts)
    return previous !== null && writeParts(db, id, amount, previous, null);
  const labels = new Map(
    (await splitCategories(db)).map((c) => [c.id, c.label]),
  );
  if (
    !validParts(parts, amount) ||
    parts.some(
      (p) =>
        !labels.has(p.categoryId) ||
        ["investment", "transfer"].includes(p.categoryId),
    )
  )
    return false;
  return writeParts(
    db,
    id,
    amount,
    previous,
    JSON.stringify(
      parts.map((p) => ({ ...p, category: labels.get(p.categoryId) })),
    ),
  );
}
