// A single SQLite snapshot writer per origin prevents stale tabs overwriting newer records.
export async function acquireBrowserOwnership(locks: LockManager | undefined): Promise<() => void> {
  if (!locks)
    throw new Error(
      'This browser cannot safely open Steward storage. Use an updated Safari, Chrome or Edge browser. Existing data has not been reset.',
    );
  return new Promise((resolve, reject) => {
    void locks
      .request('steward-database', { mode: 'exclusive', ifAvailable: true }, async (lock) => {
        if (!lock) {
          reject(
            new Error(
              'Steward is already open in another window. Close that window, then try opening again.',
            ),
          );
          return;
        }
        await new Promise<void>((release) => resolve(release));
      })
      .catch(reject);
  });
}
