import { AsyncLocalStorage } from "node:async_hooks";
import {
  bankSyncItems,
  parseDisabledItems,
  type ConnectorId,
} from "@taiwan-fin-hub/shared";
import { withBankItems } from "../../sources/bank-items";
import { createDrizzle, syncJobs } from "../../db";
import { and, eq } from "drizzle-orm";
import type { SyncOutcome } from "./types";

// 只在持鎖的單次銀行同步內使用。其他來源、分段工作與混合寫入沿用完整擷取。
const reportScope = new AsyncLocalStorage<{
  db: D1Database;
  connectorId: ConnectorId;
  capture: boolean;
}>();

export function bankReportScope(db: D1Database) {
  const current = reportScope.getStore();
  return current?.db === db ? current : undefined;
}

export async function runWithBankItems(
  db: D1Database,
  id: ConnectorId,
  reportBatchId: string | null | undefined,
  task: () => Promise<SyncOutcome>,
  onSaved?: (result: SyncOutcome) => void,
) {
  if (!bankSyncItems(id).length) {
    const result = await task();
    onSaved?.(result);
    return result;
  }
  const job = await createDrizzle(db)
    .select({ disabled: syncJobs.disabledBankItems })
    .from(syncJobs)
    .where(and(eq(syncJobs.connectorId, id), eq(syncJobs.scope, "all")))
    .get();
  return withBankItems(
    id,
    parseDisabledItems(job?.disabled ?? "[]"),
    () =>
      reportScope.run(
        { db, connectorId: id, capture: Boolean(reportBatchId) },
        task,
      ),
    onSaved,
  );
}
