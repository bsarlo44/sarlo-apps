import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, it, expect, vi } from 'vitest';
const origin = 'https://steward.example';
function harness() {
  const listeners: Record<string, (event: any) => void> = {};
  const stores = new Map<string, Map<string, Response>>();
  let failFile = '';
  const network = vi.fn(async (input: Request) => {
    if (input.url.endsWith(failFile) && failFile) throw new Error('offline');
    return new Response(`public file ${new URL(input.url).pathname}`);
  });
  const skipWaiting = vi.fn();
  const caches = {
    async open(name: string) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        async addAll(requests: Request[]) {
          const responses = await Promise.all(requests.map(network));
          requests.forEach((r, i) => store.set(r.url, responses[i]));
        },
        async match(input: Request | string) {
          return store.get(typeof input === 'string' ? input : input.url)?.clone();
        },
      };
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name: string) {
      return stores.delete(name);
    },
  };
  runInNewContext(
    readFileSync(new URL('../scripts/service-worker.js', import.meta.url), 'utf8')
      .replace('__STEWARD_VERSION__', '"v2"')
      .replace(
        '__STEWARD_FILES__',
        JSON.stringify(['index.html', 'assets/app.js', 'assets/sql.wasm']),
      ),
    {
      self: {
        registration: { scope: `${origin}/` },
        location: { origin },
        clients: { claim: vi.fn() },
        skipWaiting,
        addEventListener: (event: string, callback: (typeof listeners)[string]) => {
          listeners[event] = callback;
        },
      },
      caches,
      URL,
      Request,
      fetch: network,
    },
  );
  const lifecycle = async (name: string) => {
    let work: Promise<unknown> | undefined;
    listeners[name]({
      waitUntil: (promise: Promise<unknown>) => {
        work = promise;
      },
    });
    await work;
  };
  const request = (path: string, navigation = false, method = 'GET') => {
    let work: Promise<Response> | undefined;
    listeners.fetch({
      request: { url: new URL(path, origin).href, method, mode: navigation ? 'navigate' : 'cors' },
      respondWith: (promise: Promise<Response>) => {
        work = promise;
      },
    });
    return work;
  };
  return {
    lifecycle,
    request,
    stores,
    skipWaiting,
    listeners,
    network,
    fail: (file: string) => {
      failFile = file;
    },
  };
}
describe('offline application shell', () => {
  it('opens the exact installed shell and SQLite offline without caching records or external requests', async () => {
    const h = harness();
    await h.lifecycle('install');
    h.network.mockRejectedValue(new Error('offline'));
    expect(await (await h.request('/?installed=1', true))!.text()).toContain('/index.html');
    expect(await (await h.request('/assets/sql.wasm'))!.text()).toContain('/assets/sql.wasm');
    expect(h.request('/my-backup.steward')).toBeUndefined();
    expect(h.request('https://bible.usccb.org/daily-bible-reading', true)).toBeUndefined();
    expect(h.request('/assets/app.js', false, 'POST')).toBeUndefined();
    expect(h.network).toHaveBeenCalledTimes(3); // Only installation fetched the three public files.
  });
  it('keeps the old cache if installation is interrupted and waits for explicit activation', async () => {
    const h = harness();
    h.stores.set('steward-shell-v1', new Map());
    h.fail('sql.wasm');
    await expect(h.lifecycle('install')).rejects.toThrow('offline');
    expect(h.stores.has('steward-shell-v1')).toBe(true);
    expect(h.skipWaiting).not.toHaveBeenCalled();
    h.fail('');
    await h.lifecycle('install');
    h.listeners.message({ data: { type: 'UNRELATED' } });
    expect(h.skipWaiting).not.toHaveBeenCalled();
    h.listeners.message({ data: { type: 'ACTIVATE_UPDATE' } });
    expect(h.skipWaiting).toHaveBeenCalledOnce();
    h.stores.set('unrelated-app', new Map());
    await h.lifecycle('activate');
    expect([...h.stores.keys()]).toEqual(['steward-shell-v2', 'unrelated-app']);
  });
});
