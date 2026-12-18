import { createDrizzle, bankTransactionPreferences } from "../../db";
import { and, eq, isNotNull, isNull, or } from "drizzle-orm";

const preference = bankTransactionPreferences;

export async function upsertTransactionNote(
  db: D1Database,
  transactionId: string,
  note: string,
  now: string,
) {
  // A note-only row keeps excluded_from_calculation NULL: no calculation choice.
  await createDrizzle(db)
    .insert(preference)
    .values({ transactionId, note, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: preference.transactionId,
      set: { note, updatedAt: now },
    })
    .run();
}

/** Clears the note; a row left without any preference is removed. */
export async function clearTransactionNote(
  db: D1Database,
  transactionId: string,
  now: string,
) {
  const drizzle = createDrizzle(db);
  const target = eq(preference.transactionId, transactionId);
  await drizzle.batch([
    drizzle
      .update(preference)
      .set({ note: null, updatedAt: now })
      .where(
        and(
          target,
          isNotNull(preference.note),
          or(
            isNotNull(preference.excludedFromCalculation),
            isNotNull(preference.splitJson),
          ),
        ),
      ),
    drizzle
      .delete(preference)
      .where(
        and(
          target,
          isNull(preference.splitJson),
          isNull(preference.excludedFromCalculation),
        ),
      ),
  ]);
}

/** 原始金額或另一裝置的分割已變更時，拒絕覆寫。 */
export async function writeParts(
  db: D1Database,
  id: string,
  amount: number,
  previous: string | null,
  next: string | null,
) {
  const now = new Date().toISOString();
  if (next === null) {
    const result = await db.batch([
      db
        .prepare(
          "UPDATE bank_transaction_preferences SET split_json=NULL, updated_at=? WHERE transaction_id=? AND split_json=?",
        )
        .bind(now, id, previous),
      db
        .prepare(
          "DELETE FROM bank_transaction_preferences WHERE transaction_id=? AND split_json IS NULL AND note IS NULL AND excluded_from_calculation IS NULL",
        )
        .bind(id),
    ]);
    return result[0].meta.changes === 1;
  }
  const result = await db
    .prepare(
      `INSERT INTO bank_transaction_preferences(transaction_id,split_json,created_at,updated_at)
 SELECT t.id,?,?,? FROM bank_transactions t LEFT JOIN bank_transaction_preferences p ON p.transaction_id=t.id
 WHERE t.id=? AND t.amount=? AND t.currency='TWD' AND t.status<>'pending' AND p.split_json IS ?
 ON CONFLICT(transaction_id) DO UPDATE SET split_json=excluded.split_json,updated_at=excluded.updated_at`,
    )
    .bind(next, now, now, id, amount, previous)
    .run();
  return result.meta.changes === 1;
}
export async function splitCategories(db: D1Database) {
  return (
    await db
      .prepare("SELECT id,label FROM classification_categories")
      .all<{ id: string; label: string }>()
  ).results;
}
