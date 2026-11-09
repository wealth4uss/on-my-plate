import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { APP_CACHE_PREFIX, serviceWorkerSource } from "../scripts/pwa";

const ORIGIN = "https://plate.test";
const RESOURCES = [
  "/index.html",
  "/assets/app-current.js",
  "/theme.js",
  "/manifest.webmanifest",
];
const keyOf = (value: string | Request) =>
  new URL(typeof value === "string" ? value : value.url, ORIGIN).href;

function worker(version = "current", windowCount = 1) {
  const stores = new Map<string, Map<string, Response>>();
  const callbacks = new Map<string, (event: Record<string, unknown>) => void>();
  const fetch = vi.fn(async (input: string | Request | { url: string }) => {
    const path = new URL(typeof input === "string" ? input : input.url, ORIGIN)
      .pathname;
    return new Response(
      path === "/index.html" ? `<html>${version}</html>` : path,
      {
        headers: {
          "content-type": path.endsWith(".js")
            ? "text/javascript"
            : path.endsWith(".html")
              ? "text/html"
              : "application/manifest+json",
        },
      },
    );
  });
  const caches = {
    keys: vi.fn(async () => [...stores.keys()]),
    delete: vi.fn(async (name: string) => stores.delete(name)),
    open: vi.fn(async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name)!;
      return {
        match: async (key: string | Request) =>
          entries.get(keyOf(key))?.clone(),
        put: async (key: string | Request, response: Response) => {
          entries.set(keyOf(key), response.clone());
        },
        addAll: async (requests: Request[]) => {
          // Mirror Cache.addAll's all-or-nothing insertion contract.
          const responses = await Promise.all(
            requests.map((request) => fetch(request)),
          );
          if (responses.some((response) => !response.ok))
            throw new Error("Precache failed");
          requests.forEach((request, index) =>
            entries.set(keyOf(request), responses[index].clone()),
          );
        },
      };
    }),
  };
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (
      name: string,
      callback: (event: Record<string, unknown>) => void,
    ) => callbacks.set(name, callback),
    clients: {
      matchAll: vi.fn(async () =>
        Array.from({ length: windowCount }, (_, index) => ({
          id: String(index),
        })),
      ),
      claim: vi.fn(async () => {}),
    },
    skipWaiting: vi.fn(async () => {}),
  };
  class WorkerRequest extends Request {
    constructor(input: string, init?: RequestInit) {
      super(new URL(input, ORIGIN), init);
    }
  }
  vm.runInNewContext(serviceWorkerSource(version, RESOURCES), {
    self,
    caches,
    fetch,
    Request: WorkerRequest,
    Response,
    URL,
    Set,
  });
  async function dispatch(name: string, detail: Record<string, unknown> = {}) {
    const pending: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    callbacks.get(name)!({
      ...detail,
      waitUntil: (promise: Promise<unknown>) => pending.push(promise),
      respondWith: (promise: Promise<Response>) => {
        response = promise;
      },
    });
    await Promise.all(pending);
    return response;
  }
  const request = (path: string, mode = "cors", method = "GET") =>
    dispatch("fetch", {
      request: { url: new URL(path, ORIGIN).href, mode, method },
    });
  return { stores, caches, self, fetch, dispatch, request };
}

describe("production offline worker", () => {
  it("precaches a complete build without taking over an open app automatically", async () => {
    const app = worker();
    await app.dispatch("install");
    expect([...app.stores.get(`${APP_CACHE_PREFIX}current`)!.keys()]).toEqual(
      RESOURCES.map(keyOf),
    );
    expect(
      app.fetch.mock.calls.every(
        ([request]) => (request as Request).cache === "reload",
      ),
    ).toBe(true);
    expect(app.self.skipWaiting).not.toHaveBeenCalled();
  });

  it("opens every application route and hashed resources offline using one matching build", async () => {
    const app = worker();
    await app.dispatch("install");
    app.fetch.mockRejectedValue(new Error("Offline"));
    for (const route of [
      "/",
      "/planner?date=2027-01-01&view=month",
      "/meals",
      "/breakfast",
      "/lunch",
      "/dinner",
      "/snacks",
      "/settings",
    ]) {
      const response = await app.request(route, "navigate");
      expect(await response!.text()).toBe("<html>current</html>");
    }
    expect(await (await app.request("/assets/app-current.js"))!.text()).toBe(
      "/assets/app-current.js",
    );
    expect(app.fetch).toHaveBeenCalledTimes(RESOURCES.length);
  });

  it("leaves the previous working build intact when any update resource fails", async () => {
    const app = worker("new");
    const oldCache = new Map([
      [keyOf("/index.html"), new Response("previous shell")],
    ]);
    app.stores.set(`${APP_CACHE_PREFIX}previous`, oldCache);
    app.fetch.mockRejectedValueOnce(new Error("Lost connection during update"));
    await expect(app.dispatch("install")).rejects.toThrow("Lost connection");
    expect(app.stores.has(`${APP_CACHE_PREFIX}new`)).toBe(false);
    expect(app.stores.get(`${APP_CACHE_PREFIX}previous`)).toBe(oldCache);
    expect(app.self.skipWaiting).not.toHaveBeenCalled();
  });

  it("only activates a waiting version after an explicit message", async () => {
    const app = worker();
    await app.dispatch("message", { data: { type: "UNRELATED" } });
    expect(app.self.skipWaiting).not.toHaveBeenCalled();
    await app.dispatch("message", { data: { type: "SKIP_WAITING" } });
    expect(app.self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it("rejects an HTML and bundle deployment race without losing the working version", async () => {
    const app = worker("new");
    app.stores.set(`${APP_CACHE_PREFIX}previous`, new Map());
    app.fetch.mockImplementation(async (input) => {
      const path = new URL(
        typeof input === "string" ? input : input.url,
        ORIGIN,
      ).pathname;
      return new Response(
        path === "/index.html"
          ? '<html><script src="/assets/another-build.js"></script></html>'
          : path,
        {
          headers: {
            "content-type": path.endsWith(".html")
              ? "text/html"
              : path.endsWith(".js")
                ? "text/javascript"
                : "application/manifest+json",
          },
        },
      );
    });
    await expect(app.dispatch("install")).rejects.toThrow("version changed");
    expect(app.stores.has(`${APP_CACHE_PREFIX}new`)).toBe(false);
    expect(app.stores.has(`${APP_CACHE_PREFIX}previous`)).toBe(true);
  });

  it("keeps older bundles available to other open tabs and never removes another app's cache", async () => {
    const app = worker("new", 2);
    app.stores.set(
      `${APP_CACHE_PREFIX}old`,
      new Map([[keyOf("/assets/app-old.js"), new Response("old bundle")]]),
    );
    app.stores.set("other-app-cache", new Map());
    await app.dispatch("install");
    await app.dispatch("activate");
    app.fetch.mockRejectedValue(new Error("Offline"));
    expect(await (await app.request("/assets/app-old.js"))!.text()).toBe(
      "old bundle",
    );
    expect(app.stores.has(`${APP_CACHE_PREFIX}old`)).toBe(true);
    expect(app.stores.has("other-app-cache")).toBe(true);
    expect(app.self.clients.claim).toHaveBeenCalledOnce();
  });

  it("removes only obsolete app caches once no other windows need them", async () => {
    const app = worker("new");
    app.stores.set(`${APP_CACHE_PREFIX}old`, new Map());
    app.stores.set("other-app-cache", new Map());
    await app.dispatch("install");
    await app.dispatch("message", { data: { type: "CLIENT_READY" } });
    expect(app.stores.has(`${APP_CACHE_PREFIX}old`)).toBe(false);
    expect(app.stores.has(`${APP_CACHE_PREFIX}new`)).toBe(true);
    expect(app.stores.has("other-app-cache")).toBe(true);
  });

  it("does not intercept writes, APIs, other origins, or service-worker update checks", async () => {
    const app = worker();
    expect(
      await app.request("/assets/app-current.js", "cors", "POST"),
    ).toBeUndefined();
    expect(await app.request("/api/example")).toBeUndefined();
    expect(await app.request("/sw.js")).toBeUndefined();
    expect(
      await app.request("https://another.test/assets/app.js"),
    ).toBeUndefined();
    expect(app.fetch).not.toHaveBeenCalled();
  });

  it("never caches an HTML host fallback as a missing static resource", async () => {
    const app = worker();
    await app.dispatch("install");
    app.fetch.mockResolvedValue(
      new Response("<html>fallback</html>", {
        headers: { "content-type": "text/html" },
      }),
    );
    await app.request("/assets/missing.js");
    expect(
      app.stores
        .get(`${APP_CACHE_PREFIX}current`)!
        .has(keyOf("/assets/missing.js")),
    ).toBe(false);
  });
});

describe("installation assets", () => {
  const readPublic = (path: string) =>
    readFileSync(fileURLToPath(new URL(`../public/${path}`, import.meta.url)));
  it("provides matching standalone light and dark manifests with a stable identity", () => {
    const light = JSON.parse(readPublic("manifest.webmanifest").toString());
    const dark = JSON.parse(readPublic("manifest-dark.webmanifest").toString());
    expect(light).toMatchObject({
      id: "/",
      name: "On My Plate",
      short_name: "On My Plate",
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#F2F2F7",
      background_color: "#F2F2F7",
    });
    expect(dark).toEqual({
      ...light,
      theme_color: "#000000",
      background_color: "#000000",
    });
    expect(
      light.icons.filter(
        (icon: { purpose: string }) => icon.purpose === "maskable",
      ),
    ).toHaveLength(2);
    for (const icon of light.icons) {
      const png = readPublic(icon.src.slice(1));
      const size = Number(icon.sizes.split("x")[0]);
      expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
    }
    const apple = readPublic("icons/apple-touch-icon.png");
    expect(apple.readUInt32BE(16)).toBe(180);
    expect(apple.readUInt32BE(20)).toBe(180);
  });
});
