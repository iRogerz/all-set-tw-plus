import { describe, expect, it, vi } from "vitest";
import {
  createCryptoEgressFetcher,
  proxyCryptoEgress,
} from "../../src/platform/crypto-egress";
import { responseEdgeLocation } from "../../src/sources/crypto-holdings";

describe("加密貨幣交易所固定出口", () => {
  it("只轉送交易所 API host 的 GET／POST，其他目的地不發出連線", async () => {
    const outbound = vi.fn(async (_request: Request) => new Response("ok"));
    const allowed = [
      new Request("https://api.binance.com/api/v3/account"),
      new Request("https://fapi.binance.com/fapi/v2/account"),
      new Request("https://dapi.binance.com/dapi/v1/account"),
      new Request("https://api.binance.com/sapi/v1/asset/get-funding-asset", {
        method: "POST",
        body: "timestamp=1",
      }),
      new Request("https://max-api.maicoin.com/api/v3/wallet/spot/accounts"),
    ];
    for (const request of allowed) {
      expect((await proxyCryptoEgress(request, outbound)).status).toBe(200);
    }
    for (const request of [
      new Request("https://example.com/api/v3/account"),
      new Request("http://api.binance.com/api/v3/account"),
      new Request("https://api.binance.com:8443/api/v3/account"),
      new Request("https://max-api.maicoin.com/api/v3/order", {
        method: "DELETE",
      }),
    ]) {
      expect((await proxyCryptoEgress(request, outbound)).status).toBe(403);
    }
    expect(outbound).toHaveBeenCalledTimes(allowed.length);
  });

  it("每個交易所固定指向同名 apac 物件，取消 signal 不跨越物件邊界", async () => {
    let resolve: (response: Response) => void = () => undefined;
    const fetch = vi.fn(
      () => new Promise<Response>((done) => (resolve = done)),
    );
    const getByName = vi.fn(() => ({ fetch }));
    const fetcher = createCryptoEgressFetcher(
      { getByName } as unknown as DurableObjectNamespace,
      "binance",
    );
    const controller = new AbortController();
    const pending = fetcher("https://api.binance.com/api/v3/account", {
      headers: { "X-MBX-APIKEY": "key" },
      signal: controller.signal,
    });
    controller.abort(new Error("cancelled"));

    await expect(pending).rejects.toThrow("cancelled");
    resolve(new Response("late"));
    expect(getByName).toHaveBeenCalledWith("crypto-binance", {
      locationHint: "apac",
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.binance.com/api/v3/account",
      { headers: { "X-MBX-APIKEY": "key" } },
    );
  });

  it("從回應標頭取出邊緣節點代碼，不含識別碼", () => {
    const edge = (headers: Record<string, string>) =>
      responseEdgeLocation(new Response(null, { headers }));
    expect(edge({ "cf-ray": "a4edaaa4cf584a8d-TPE" })).toBe("TPE");
    expect(edge({ "x-amz-cf-pop": "IAD89-P1" })).toBe("IAD");
    expect(edge({ "cf-ray": "malformed" })).toBeUndefined();
    expect(edge({})).toBeUndefined();
  });
});
