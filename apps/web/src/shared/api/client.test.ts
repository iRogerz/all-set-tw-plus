import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError, createApiClient } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client 分頁", () => {
  it("搜尋取消時中止下載，不將取消誤報成登入失效", async () => {
    const controller = new AbortController();
    const onSessionExpired = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_path: string, { signal }: RequestInit) => {
        expect(signal).toBe(controller.signal);
        await Promise.resolve();
        signal?.throwIfAborted();
        return new Response("[]");
      }),
    );
    const pending = createApiClient({ onSessionExpired }).get(
      "/api/activity/search?q=test",
      controller.signal,
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(onSessionExpired).not.toHaveBeenCalled();
  });
  it("依 X-Next-Cursor 取完所有頁並依序合併", async () => {
    const requested: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) => {
        requested.push(path);
        const second = path.includes("cursor=");
        return new Response(JSON.stringify(second ? [3] : [1, 2]), {
          headers: second
            ? { "X-Has-More": "false" }
            : { "X-Has-More": "true", "X-Next-Cursor": "abc=" },
        });
      }),
    );
    expect(
      await createApiClient().getAllPages<number>("/api/investments"),
    ).toEqual([1, 2, 3]);
    expect(requested).toEqual([
      "/api/investments",
      "/api/investments?cursor=abc%3D",
    ]);
  });
});

describe("API client Access 工作階段過期偵測", () => {
  it("偵測 opaqueredirect 與 401 UNAUTHORIZED 並於後續成功時復原", async () => {
    const onSessionExpired = vi.fn();
    const onSessionValid = vi.fn();
    const client = createApiClient({ onSessionExpired, onSessionValid });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        type: "opaqueredirect",
        status: 0,
        ok: false,
        redirected: false,
        headers: new Headers(),
        text: async () => "",
      })),
    );

    await expect(client.get("/api/bank")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              success: false,
              error: { code: "UNAUTHORIZED", message: "token expired" },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          ),
      ),
    );

    const err = await client.get("/api/bank").catch((error: unknown) => error);
    expect(err).toBeInstanceOf(ApiRequestError);
    expect((err as ApiRequestError).code).toBe("UNAUTHORIZED");
    expect(onSessionExpired).toHaveBeenCalledTimes(2);

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ demoMode: false }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    expect(await client.get("/api/runtime")).toEqual({ demoMode: false });
    expect(onSessionValid).toHaveBeenCalledTimes(1);
  });

  it("偵測 Cloudflare Access 登入 HTML 回應", async () => {
    const onSessionExpired = vi.fn();
    const client = createApiClient({ onSessionExpired });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            '<!doctype html><form action="/cdn-cgi/access/login"></form>',
            { status: 200, headers: { "Content-Type": "text/html" } },
          ),
      ),
    );

    await expect(client.get("/api/bank")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });
});
