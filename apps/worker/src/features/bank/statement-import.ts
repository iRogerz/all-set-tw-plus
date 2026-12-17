import { z } from "zod";
import { bankTransactionRecord } from "../sync/record-mapper";

// 日期與金額使用對帳單方向，正值消費、負值退款。每批需保留同日同額的所有筆數。
export const statementSchema = z
  .object({
    cardLast4: z.string().regex(/^\d{4}$/),
    commit: z.boolean().default(false),
    rows: z
      .array(
        z
          .object({
            date: z.iso.date(),
            posted: z.iso.date(),
            charge: z
              .int()
              .min(-100000000)
              .max(100000000)
              .refine((v) => v !== 0),
            description: z.string().trim().min(1).max(180),
            note: z.string().trim().min(1).max(500).optional(),
            categoryId: z.string().min(1).max(100).optional(),
          })
          .strict()
          .refine(
            (t) =>
              t.posted >= t.date &&
              t.posted <=
                new Date(Date.now() + 28800000).toISOString().slice(0, 10) &&
              !/自扣|繳款/.test(t.description),
          ),
      )
      .min(1)
      .max(20),
  })
  .strict();

export async function importStatement(
  db: D1Database,
  input: z.infer<typeof statementSchema>,
) {
  const account = "credit:sinopac:main";
  const accountId = "sinopac:" + account;
  const exists = await db
    .prepare(
      "SELECT id FROM bank_accounts WHERE id=? AND connector_id='sinopac' AND account_type='credit' AND currency='TWD'",
    )
    .bind(accountId)
    .first();
  if (!exists) return { error: "找不到永豐台幣信用卡帳戶" };
  const now = new Date().toISOString();
  const counts = new Map<string, number>();
  const statements: D1PreparedStatement[] = [];
  const results = await db.batch<{
    id: string;
    description: string;
    posted_date: string;
  }>(
    input.rows.map((t) =>
      db
        .prepare(
          "SELECT id,description,posted_date FROM bank_transactions WHERE account_id=? AND substr(coalesce(authorized_at,posted_date),1,10)=? AND amount=? AND (card_last4=? OR card_last4 IS NULL)",
        )
        .bind(accountId, t.date, -t.charge, input.cardLast4),
    ),
  );
  let skipped = 0;
  for (const [i, t] of input.rows.entries()) {
    // 沿用永豐 v2 入帳識別碼，日後同步同一筆時沿用原有偏好。
    const key = ["TWD", t.date, -t.charge, input.cardLast4].join(":");
    const nth = (counts.get(key) ?? 0) + 1;
    counts.set(key, nth);
    const sourceId = "sinopac:card:tx:v2:" + key + ":" + nth;
    const id = bankTransactionRecord(
      "sinopac",
      {
        sourceId,
        accountId: account,
        authorizedAt: t.date,
        postedDate: t.posted,
        amount: -t.charge,
        currency: "TWD",
        description: t.description,
        status: "posted",
        cardLast4: input.cardLast4,
        raw: { statement: true },
      },
      now,
    ).recordKey;
    const matches = results[i].results;
    const found = matches.find((r) => r.id === id);
    if (
      found &&
      found.description === t.description &&
      found.posted_date === t.posted
    ) {
      skipped++;
      continue;
    }
    if (matches.length)
      return { error: "同日同額疑似重複，請核對整組明細", index: i };
    statements.push(
      db
        .prepare(
          "INSERT INTO bank_transactions(id,connector_id,account_id,source_id,posted_date,authorized_at,amount,currency,description,counterparty,status,card_last4,raw_payload,created_at,updated_at) VALUES (?,'sinopac',?,?,?,?,?,'TWD',?,?,'posted',?,?,?,?)",
        )
        .bind(
          id,
          accountId,
          sourceId,
          t.posted,
          t.date,
          -t.charge,
          t.description,
          t.description,
          input.cardLast4,
          JSON.stringify({ statement: true }),
          now,
          now,
        ),
    );
    if (t.note)
      statements.push(
        db
          .prepare(
            "INSERT INTO bank_transaction_preferences(transaction_id,note,created_at,updated_at) VALUES(?,?,?,?)",
          )
          .bind(id, t.note, now, now),
      );
    if (t.categoryId)
      statements.push(
        db
          .prepare(
            "INSERT INTO classification_overrides(id,target_type,target_id,category_id,created_at,updated_at) VALUES(?,'bank_transaction',?,?,?,?)",
          )
          .bind(crypto.randomUUID(), id, t.categoryId, now, now),
      );
  }
  if (input.commit && statements.length) await db.batch(statements);
  return { commit: input.commit, skipped, added: input.rows.length - skipped };
}
