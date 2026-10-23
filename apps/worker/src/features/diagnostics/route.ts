import type { Hono } from "hono";
import type { AppBindings } from "../../platform/env";
import { honoFactory } from "../../platform/hono";
import { probeCryptoEgress } from "./crypto-egress";

// 暫時診斷端點（部署 repo 專用），確認結果後移除。位於 /api 之下，受 Access 保護。
export const diagnosticsRoutes = honoFactory.createApp();
registerDiagnosticsRoutes(diagnosticsRoutes);

function registerDiagnosticsRoutes(api: Hono<AppBindings>) {
  api.get("/diagnostics/crypto-egress", async (c) =>
    c.json(await probeCryptoEgress(c.env.BROWSER)),
  );
}
