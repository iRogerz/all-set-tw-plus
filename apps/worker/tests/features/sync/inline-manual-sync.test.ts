import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../../src/platform/env";

const mocks = vi.hoisted(() => ({
  run: vi.fn(),
  startQueued: vi.fn(),
}));

vi.mock("../../../src/features/sync/manual-sync", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../src/features/sync/manual-sync")
  >()),
  withManualSyncLock: (
    env: Env,
    _connectorId: string,
    _scope: string,
    task: (env: Env) => Promise<unknown>,
  ) => task(env),
  startQueuedManualSync: mocks.startQueued,
}));

vi.mock("../../../src/features/sync/registry", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../src/features/sync/registry")
  >()),
  runConnectorSync: mocks.run,
}));

import { syncRoutes } from "../../../src/features/sync/route";

// Binance、MAX 依連線地區拒絕 Queue consumer 的機房；手動同步必須在使用者
// 這次的請求內完成，從使用者連線的機房對外連線。
describe("加密貨幣手動同步在請求內執行", () => {
  beforeEach(() => {
    mocks.run.mockReset();
    mocks.startQueued.mockReset();
  });

  it.each(["binance", "max"])(
    "%s 直接同步並回傳結果，不排入 Queue",
    async (connectorId) => {
      mocks.run.mockResolvedValueOnce({
        success: true,
        connectorId,
        scope: "all",
        records: 3,
        newRecords: { invoices: 0, bankTransactions: 0 },
        cursorUpdated: false,
      });
      const response = await syncRoutes.request(
        `/connectors/${connectorId}/sync`,
        { method: "POST" },
        {} as Env,
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        success: true,
        connectorId,
        records: 3,
      });
      expect(mocks.run).toHaveBeenCalledWith(
        expect.anything(),
        connectorId,
        "manual",
        "all",
      );
      expect(mocks.startQueued).not.toHaveBeenCalled();
    },
  );

  it("一般來源仍排入 Queue", async () => {
    mocks.startQueued.mockRejectedValueOnce(new Error("queued path"));
    await syncRoutes.request(
      "/connectors/skbank/sync",
      { method: "POST" },
      {} as Env,
    );
    expect(mocks.startQueued).toHaveBeenCalled();
    expect(mocks.run).not.toHaveBeenCalled();
  });
});
