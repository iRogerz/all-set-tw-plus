import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestD1 } from "../../helpers/d1";
import { acquireSyncJobLock, completeSyncJob } from "../../../src/db";
import { findSyncJob } from "../../../src/features/sync/scheduling/repository";
import { syncScheduleRoutes } from "../../../src/features/sync/scheduling/route";
import type { Env } from "../../../src/platform/env";

// Binance、MAX 的排程在機房不固定的 Queue consumer 執行，會被依連線地區拒絕；
// 只支援手動同步的來源不得被自動或手動開啟排程。
describe("只支援手動同步的來源（隔離 D1）", () => {
  let harness: Awaited<ReturnType<typeof createTestD1>>;
  let db: D1Database;

  beforeAll(async () => {
    harness = await createTestD1();
    db = harness.binding;
  }, 60_000);

  afterAll(async () => {
    await harness?.mf.dispose();
  });

  beforeEach(async () => {
    await db.batch([
      db.prepare(
        "UPDATE sync_jobs SET enabled = 0, last_success_at = NULL, locked_by = NULL, locked_until = NULL",
      ),
    ]);
  });

  async function succeedOnce(connectorId: string) {
    const runId = `run-${connectorId}`;
    expect(
      await acquireSyncJobLock(db, {
        lockRowId: `${connectorId}:all`,
        scope: "all",
        trigger: "manual",
        leaseMs: 60_000,
        runId,
      }),
    ).toBe(true);
    const job = (await findSyncJob(db, connectorId as never, "all"))!;
    expect(await completeSyncJob(db, job, runId)).toBe(true);
    return (await findSyncJob(db, connectorId as never, "all"))!;
  }

  it("首次同步成功後一般來源開啟排程，Binance、MAX 維持關閉", async () => {
    expect(await succeedOnce("skbank")).toMatchObject({ enabled: 1 });
    for (const connectorId of ["binance", "max"]) {
      const job = await succeedOnce(connectorId);
      expect(job.enabled).toBe(0);
      expect(job.last_status).toBe("success");
    }
  });

  it("API 拒絕開啟 Binance、MAX 的排程，仍可關閉", async () => {
    const env = { DB: db } as Env;
    for (const connectorId of ["binance", "max"]) {
      const enable = await syncScheduleRoutes.request(
        `/sync-jobs/${connectorId}/all`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: true }),
        },
        env,
      );
      expect(enable.status).toBe(400);
      expect(await enable.json()).toMatchObject({
        error: { code: "SYNC_JOB_MANUAL_ONLY" },
      });
      expect(
        (await findSyncJob(db, connectorId as never, "all"))?.enabled,
      ).toBe(0);

      const disable = await syncScheduleRoutes.request(
        `/sync-jobs/${connectorId}/all`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: false }),
        },
        env,
      );
      expect(disable.status).toBe(200);
    }
  });
});
