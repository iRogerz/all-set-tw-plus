import type { Browser } from "@cloudflare/puppeteer";
import {
  closeBrowserSession,
  launchBrowserWithRetry,
} from "../../sources/browser";

/**
 * 暫時診斷（部署 repo 專用）：比較 Worker fetch 與 Browser Run 兩種出口，
 * 對 Binance、MAX 公開端點的回應。不帶任何金鑰，只回傳狀態碼與回應型態。
 */
export const CRYPTO_EGRESS_TARGETS = [
  { id: "binance", url: "https://api.binance.com/api/v3/ping" },
  {
    id: "max",
    url: "https://max-api.maicoin.com/api/v3/ticker?market=usdttwd",
  },
  { id: "cloudflare-trace", url: "https://www.cloudflare.com/cdn-cgi/trace" },
] as const;

export type EgressProbeResult = {
  status: number | null;
  contentType: string | null;
  /** 回應是否為合法 JSON（Binance／MAX 正常回應都是 JSON）。 */
  json: boolean;
  /** 只保留可判斷封鎖來源的少量資訊，不含原始內容。 */
  hint: string | null;
  error: string | null;
};

const TIMEOUT_MS = 20_000;

/** 從回應內容萃取固定格式的判斷線索；不回傳原始內容。 */
export function egressHint(body: string, contentType: string | null) {
  if (contentType?.includes("text/plain") && body.includes("colo=")) {
    const pick = (key: string) =>
      body.match(new RegExp(`^${key}=([A-Za-z0-9.:-]+)$`, "m"))?.[1];
    return `colo=${pick("colo") ?? "?"} loc=${pick("loc") ?? "?"}`;
  }
  if (/configured to block access from your country/i.test(body))
    return "cloudfront-geo-block";
  if (/Request blocked/i.test(body) && /cloudfront/i.test(body))
    return "cloudfront-request-blocked";
  if (/restricted location/i.test(body)) return "binance-restricted-location";
  const cfCode = body.match(/error code:?\s*(1\d{3})/i)?.[1];
  if (cfCode) return `cloudflare-error-${cfCode}`;
  if (/Just a moment|cf-chl|challenge-platform/i.test(body))
    return "cloudflare-challenge";
  if (/Sorry, you have been blocked|Attention Required/i.test(body))
    return "cloudflare-blocked";
  // 公開端點的 JSON 錯誤（Binance `{code,msg}`、MAX `{error:{code,message}}`）不含使用者資料。
  try {
    const parsed = JSON.parse(body) as {
      code?: unknown;
      msg?: unknown;
      error?: { code?: unknown; message?: unknown } | string;
    };
    const error =
      typeof parsed.error === "object" && parsed.error ? parsed.error : null;
    const code = error?.code ?? parsed.code;
    const message =
      error?.message ??
      (typeof parsed.error === "string" ? parsed.error : parsed.msg);
    if (code !== undefined || message !== undefined) {
      return `json-error code=${String(code ?? "?")} message=${String(message ?? "").slice(0, 100)}`;
    }
  } catch {
    // 非 JSON
  }
  return null;
}

function isJson(body: string) {
  try {
    JSON.parse(body);
    return true;
  } catch {
    return false;
  }
}

function errorName(error: unknown) {
  return error instanceof Error
    ? `${error.name}: ${error.message}`.slice(0, 160)
    : "unknown";
}

export async function probeWithFetch(url: string): Promise<EgressProbeResult> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const contentType = response.headers.get("content-type");
    const body = await response.text();
    return {
      status: response.status,
      contentType,
      json: isJson(body),
      hint: egressHint(body, contentType),
      error: null,
    };
  } catch (error) {
    return {
      status: null,
      contentType: null,
      json: false,
      hint: null,
      error: errorName(error),
    };
  }
}

async function probeWithPage(
  browser: Browser,
  url: string,
): Promise<EgressProbeResult> {
  const page = await browser.newPage();
  try {
    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: TIMEOUT_MS,
    });
    if (!response) {
      return {
        status: null,
        contentType: null,
        json: false,
        hint: null,
        error: "no response",
      };
    }
    const contentType = response.headers()["content-type"] ?? null;
    const body = await response.text().catch(() => "");
    return {
      status: response.status(),
      contentType,
      json: isJson(body),
      hint: egressHint(body, contentType),
      error: null,
    };
  } catch (error) {
    return {
      status: null,
      contentType: null,
      json: false,
      hint: null,
      error: errorName(error),
    };
  } finally {
    await page.close().catch(() => undefined);
  }
}

/** 在呼叫端所在的位置開一個 Browser Run，依序打三個目標。 */
export async function probeBrowserRun(
  browserBinding: Fetcher,
): Promise<Record<string, EgressProbeResult> | { error: string }> {
  let browser: Browser | undefined;
  try {
    // Browser binding 是 RPC stub，讀任何屬性都會得到非空值；包成一般物件，
    // 避免共用 launch 誤把 `syncSignal` 當成取消 signal。
    browser = await launchBrowserWithRetry({
      fetch: browserBinding.fetch.bind(browserBinding),
    });
    const results: Record<string, EgressProbeResult> = {};
    for (const { id, url } of CRYPTO_EGRESS_TARGETS) {
      results[id] = await probeWithPage(browser, url);
    }
    return results;
  } catch (error) {
    return { error: errorName(error) };
  } finally {
    if (browser) await closeBrowserSession(browserBinding, browser);
  }
}

export const CRYPTO_EGRESS_PROBE_LOCATIONS = ["apac", "weur"] as const;

// 免費方案每 20 秒才能開一個新瀏覽器。
const NEW_BROWSER_INTERVAL_MS = 21_000;

async function probeViaDurableObject(
  namespace: DurableObjectNamespace,
  location: (typeof CRYPTO_EGRESS_PROBE_LOCATIONS)[number],
) {
  try {
    // 固定名稱的物件只在首次建立時採用 locationHint，之後留在同一機房。
    const stub = namespace.getByName(`probe-${location}`, {
      locationHint: location,
    });
    const response = await stub.fetch("https://crypto-egress-probe/run");
    return (await response.json()) as unknown;
  } catch (error) {
    return { error: errorName(error) };
  }
}

export async function probeCryptoEgress(env: {
  CRYPTO_EGRESS_PROBE: DurableObjectNamespace;
}) {
  const workerFetch = Object.fromEntries(
    await Promise.all(
      CRYPTO_EGRESS_TARGETS.map(
        async ({ id, url }) => [id, await probeWithFetch(url)] as const,
      ),
    ),
  );
  const durableObjects: Record<string, unknown> = {};
  for (const [index, location] of CRYPTO_EGRESS_PROBE_LOCATIONS.entries()) {
    if (index > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, NEW_BROWSER_INTERVAL_MS),
      );
    }
    durableObjects[location] = await probeViaDurableObject(
      env.CRYPTO_EGRESS_PROBE,
      location,
    );
  }
  return { checkedAt: new Date().toISOString(), workerFetch, durableObjects };
}
