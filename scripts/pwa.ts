import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

export const APP_CACHE_PREFIX = "on-my-plate-app-";

/** Generated from the exact production output, never from development source URLs. */
export function serviceWorkerSource(
  version: string,
  resources: string[],
): string {
  return `/* On My Plate production offline shell. Version ${version}. */
const CACHE_PREFIX = ${JSON.stringify(APP_CACHE_PREFIX)};
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(version)};
const RESOURCES = ${JSON.stringify(resources)};
const PRECACHED = new Set(RESOURCES);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      // addAll is atomic: an incomplete update must not replace the working app.
      await cache.addAll(RESOURCES.map(url => new Request(url, { cache: 'reload' })));
      for (const path of RESOURCES) {
        if (path === '/index.html') continue;
        const response = await cache.match(path);
        if (!response || !suitableStaticResponse(path, response)) throw new Error('Incomplete application resources');
      }
      const shell = await cache.match('/index.html');
      if (!shell || !/text\\/html/.test(shell.headers.get('content-type') || '')) throw new Error('Missing application shell');
      const html = await shell.text();
      // Reject an HTML/asset deployment race rather than install a shell whose
      // bundles are absent from this version's complete offline inventory.
      for (const match of html.matchAll(/\\b(?:src|href)=["']([^"']+)["']/g)) {
        const asset = new URL(match[1], self.location.origin);
        if (asset.origin === self.location.origin && asset.pathname.startsWith('/assets/') && !PRECACHED.has(asset.pathname)) throw new Error('Application version changed during installation');
      }
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
    // Deliberately no skipWaiting: a new version cannot interrupt an open draft.
  })());
});

async function removeUnusedAppCaches() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  // Other tabs may still need assets from their older build. Keep those caches
  // until one window remains, then remove only this app's obsolete versions.
  if (windows.length > 1) return;
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    await removeUnusedAppCaches();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'CLIENT_READY') event.waitUntil(removeUnusedAppCaches());
});

function suitableStaticResponse(path, response) {
  if (!response.ok || response.type === 'opaque') return false;
  const type = response.headers.get('content-type') || '';
  // A host's SPA fallback must never poison a missing JS/CSS/icon cache entry.
  if (path.endsWith('.js')) return /javascript/.test(type);
  if (path.endsWith('.css')) return /text\\/css/.test(type);
  if (/\\.(png|svg|ico|webp|jpg|jpeg)$/.test(path)) return /^image\\//.test(type);
  return !/text\\/html/.test(type);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      // Keep the HTML and its hashed assets on the same build. Registration
      // checks the network for updates separately and offers explicit activation.
      const shell = await cache.match('/index.html');
      return shell || fetch(request);
    })());
    return;
  }
  if (!PRECACHED.has(url.pathname) && !url.pathname.startsWith('/assets/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const current = await cache.match(url.pathname);
    if (current) return current;
    // An older open tab may request its own immutable bundle after an update.
    if (url.pathname.startsWith('/assets/')) {
      for (const key of await caches.keys()) {
        if (!key.startsWith(CACHE_PREFIX) || key === CACHE_NAME) continue;
        const old = await (await caches.open(key)).match(url.pathname);
        if (old) return old;
      }
    }
    const response = await fetch(request);
    if (suitableStaticResponse(url.pathname, response)) await cache.put(url.pathname, response.clone());
    return response;
  })());
});
`;
}

function publicFiles(directory: string, prefix = ""): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = `${prefix}${entry.name}`;
    return entry.isDirectory()
      ? publicFiles(resolve(directory, entry.name), `${name}/`)
      : [name];
  });
}

export function offlineAppPlugin(): Plugin {
  const directory = fileURLToPath(new URL("../public", import.meta.url));
  return {
    name: "on-my-plate-offline-app",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const publicNames = publicFiles(directory).filter(
        (name) => name !== "sw.js",
      );
      const bundleNames = Object.keys(bundle).sort();
      const resources = [
        ...new Set([...bundleNames, ...publicNames].map((name) => `/${name}`)),
      ].sort();
      const digest = createHash("sha256");
      // Worker-only fixes also need an isolated cache: a failed new install
      // must never delete the cache currently used by an older worker.
      digest.update(serviceWorkerSource("build-identity", []));
      for (const name of bundleNames) {
        const output = bundle[name];
        digest.update(name);
        digest.update(output.type === "chunk" ? output.code : output.source);
      }
      for (const name of publicNames.sort()) {
        digest.update(name);
        digest.update(readFileSync(resolve(directory, name)));
      }
      const version = digest.digest("hex").slice(0, 16);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: serviceWorkerSource(version, resources),
      });
    },
  };
}
