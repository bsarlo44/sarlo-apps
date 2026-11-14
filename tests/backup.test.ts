import { describe, it, expect } from 'vitest';
import { testRepo } from './helpers';
import { base } from '../src/storage/models';
import {
  createPayload,
  encryptBackup,
  decryptBackup,
  restoreBackup,
  restorePreview,
  eraseAll,
} from '../src/backup/service';
const pass = 'A long family passphrase 2026';
describe('encrypted portable backup', () => {
  it('restores into an independently created database with privacy intact', async () => {
    const a = await testRepo();
    await a.save('ideas', {
      ...base(),
      title: 'Private gift',
      notes: 'Surprise',
      personId: null,
      occasionId: null,
    });
    const backup = await encryptBackup(await createPayload(a), pass);
    expect(backup).not.toContain('Private gift');
    const b = await testRepo();
    await restoreBackup(b, await decryptBackup(backup, pass));
    expect((await b.list('ideas'))[0].visibility).toBe('private');
    expect(await b.household('ideas')).toHaveLength(0);
  });
  it('rejects a wrong passphrase', async () => {
    const a = await testRepo();
    const backup = await encryptBackup(await createPayload(a), pass);
    await expect(decryptBackup(backup, 'wrong')).rejects.toThrow('incorrect');
  });
  it('detects corrupted authenticated ciphertext', async () => {
    const a = await testRepo();
    const backup = JSON.parse(await encryptBackup(await createPayload(a), pass));
    backup.ciphertext = 'AAAA' + backup.ciphertext.slice(4);
    await expect(decryptBackup(JSON.stringify(backup), pass)).rejects.toThrow();
  });
  it('previews conflicts and preserves existing records', async () => {
    const a = await testRepo();
    const r = { ...base(), title: 'Old', notes: '', personId: null, occasionId: null };
    await a.save('ideas', r);
    const payload = await createPayload(a);
    await a.save('ideas', { ...r, title: 'New', revision: 2 });
    expect((await restorePreview(a, payload)).find((c) => c.table === 'ideas')?.conflicts).toBe(1);
    await restoreBackup(a, payload);
    expect((await a.list('ideas'))[0].title).toBe('New');
  });
  it('restores schema 1 data through the current migrated schema', async () => {
    const a = await testRepo();
    const payload = await createPayload(a);
    payload.schemaVersion = 1;
    const b = await testRepo();
    await expect(restoreBackup(b, payload)).resolves.toBeUndefined();
  });
  it('rolls back corrupt references', async () => {
    const a = await testRepo();
    const payload = await createPayload(a);
    payload.tables.ideas = [
      { ...base(), title: 'Invalid', notes: '', personId: 'missing', occasionId: null },
    ];
    await expect(restoreBackup(a, payload)).rejects.toThrow();
    expect(await a.list('ideas')).toHaveLength(0);
  });
  it('fully removes owned records and settings', async () => {
    const a = await testRepo();
    await a.save('ideas', {
      ...base(),
      title: 'Private',
      notes: '',
      personId: null,
      occasionId: null,
    });
    await eraseAll(a);
    expect(await a.list('ideas', true)).toHaveLength(0);
    expect((await a.getSettings()).onboarded).toBe(false);
  });
  it('rejects weak export passphrases', async () => {
    const a = await testRepo();
    await expect(encryptBackup(await createPayload(a), 'short')).rejects.toThrow();
  });
});
