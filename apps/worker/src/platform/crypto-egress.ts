const CRYPTO_EGRESS_HOSTS = new Set([
  "api.binance.com",
  "fapi.binance.com",
  "dapi.binance.com",
  "max-api.maicoin.com",
]);

// 手動同步與排程都在 Queue consumer 執行，機房不固定且可能落在美國等地區：
// Binance 依連線 IP 回 HTTP 451，MAX 前端的 Cloudflare 防火牆回 403。
// 交易所請求改由固定在亞太的物件代發；固定名稱的物件只在首次建立時採用
// locationHint，之後留在同一機房。
const CRYPTO_EGRESS_LOCATION = "apac" as const;

const ALLOWED_METHODS = new Set(["GET", "POST"]);

export type CryptoEgressName = "binance" | "max";

export function isCryptoEgressUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      CRYPTO_EGRESS_HOSTS.has(url.hostname) &&
      (url.port === "" || url.port === "443") &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

/** 只轉送交易所 API host 的 GET／POST；不記錄內容。 */
export async function proxyCryptoEgress(
  request: Request,
  outbound: (request: Request) => Promise<Response> = fetch,
): Promise<Response> {
  if (!ALLOWED_METHODS.has(request.method) || !isCryptoEgressUrl(request.url)) {
    return new Response(null, { status: 403 });
  }
  return outbound(request);
}

/**
 * 回傳與 `fetch` 相同介面的 fetcher。取消 signal 不跨越 Durable Object 邊界，
 * 由呼叫端在本地等待時中止。
 */
export function createCryptoEgressFetcher(
  namespace: DurableObjectNamespace,
  name: CryptoEgressName,
): typeof fetch {
  const stub = namespace.getByName(`crypto-${name}`, {
    locationHint: CRYPTO_EGRESS_LOCATION,
  });
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const { signal, ...rest } = init ?? {};
    signal?.throwIfAborted();
    const response = stub.fetch(
      input instanceof Request ? input : String(input),
      rest,
    );
    if (!signal) return response;
    // 中止後仍在進行的請求結果直接丟棄，避免成為未處理的 rejection。
    response.catch(() => undefined);
    return Promise.race([
      response,
      new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        }),
      ),
    ]);
  }) as typeof fetch;
}
