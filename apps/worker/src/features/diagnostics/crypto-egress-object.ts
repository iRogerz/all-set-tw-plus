import { DurableObject } from "cloudflare:workers";
import type { Env } from "../../platform/env";
import { probeBrowserRun, probeWithFetch } from "./crypto-egress";

/**
 * 暫時診斷（部署 repo 專用）：從固定區域的 Durable Object 開 Browser Run，
 * 確認瀏覽器出口是否跟著物件所在區域。回報物件本身的機房與瀏覽器結果。
 */
export class CryptoEgressProbe extends DurableObject<Env> {
  async fetch() {
    const objectTrace = await probeWithFetch(
      "https://www.cloudflare.com/cdn-cgi/trace",
    );
    const browserRun = await probeBrowserRun(this.env.BROWSER);
    return Response.json({ objectTrace: objectTrace.hint, browserRun });
  }
}
