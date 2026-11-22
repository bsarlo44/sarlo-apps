import { describe, expect, it } from 'vitest';
import { acquireBrowserOwnership } from '../src/web/ownership';
import { mayApplyUpdate } from '../src/web/runtime';
describe('web storage ownership and safe updates', () => {
  it('holds a browser lock for the full database lifetime and rejects a second writer', async () => {
    let owned = false;
    const locks = {
      async request(_name: string, _options: unknown, callback: (lock: unknown) => Promise<void>) {
        if (owned) return callback(null);
        owned = true;
        try {
          await callback({ name: 'steward-database' });
        } finally {
          owned = false;
        }
      },
    } as unknown as LockManager;
    const release = await acquireBrowserOwnership(locks);
    expect(owned).toBe(true);
    await expect(acquireBrowserOwnership(locks)).rejects.toThrow('already open');
    release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await acquireBrowserOwnership(locks);
    second();
  });
  it('fails safely rather than silently running without concurrency protection', async () => {
    await expect(acquireBrowserOwnership(undefined)).rejects.toThrow('updated Safari');
  });
  it('only applies an update when no save or modal is in progress', () => {
    expect(mayApplyUpdate(false, false)).toBe(true);
    expect(mayApplyUpdate(true, false)).toBe(false);
    expect(mayApplyUpdate(false, true)).toBe(false);
    expect(mayApplyUpdate(true, true)).toBe(false);
  });
});
