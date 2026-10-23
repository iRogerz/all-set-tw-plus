import { describe, expect, it, vi } from "vitest";
import { connectorCatalog, type ConnectorId } from "@taiwan-fin-hub/shared";
import type { Env } from "../../../src/platform/env";
import { syncRoutes } from "../../../src/features/sync/route";

// 手動同步端點逐一註冊，不是 Record<ConnectorId>，型別檢查抓不到遺漏；
// 漏掉時前端會收到 Hono 預設的純文字 404。
describe("手動同步端點註冊", () => {
  it.each(Object.keys(connectorCatalog) as ConnectorId[])(
    "%s 有 POST /connectors/:id/sync",
    async (connectorId) => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const response = await syncRoutes.request(
        `/connectors/${connectorId}/sync`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        },
        {} as Env,
      );
      expect(response.status).not.toBe(404);
    },
  );
});
