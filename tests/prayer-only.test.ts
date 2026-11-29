import { describe, expect, it } from 'vitest';
import { testRepo } from './helpers';
import { base } from '../src/storage/models';
import { newTask } from '../src/tasks/service';
import { manualSession } from '../src/prayer/timer';
import { addConfessionItem, setRosaryPrayed } from '../src/prayer/journal';
import { createPayload, encryptBackup, decryptBackup, restoreBackup } from '../src/backup/service';
import { createPrayerPayload, prayerPayload } from '../src/backup/prayer';
import { localDate } from '../src/tasks/dates';
describe('prayer-only portable records', () => {
  it('imports prayer from a complete Steward backup without importing tasks, people or confession text', async () => {
    const source = await testRepo();
    const person = {
      ...base(),
      name: 'Fictional person',
      relationship: 'Friend',
      birthday: null,
      notes: '',
    };
    await source.save('people', person);
    const intention = {
      ...base(),
      title: 'For a friend',
      notes: '',
      personId: person.id,
      status: 'active' as const,
      answeredAt: null,
    };
    await source.save('prayer_intentions', intention);
    await source.save('tasks', newTask('Private household task'));
    await source.save('prayer_sessions', manualSession(12));
    await setRosaryPrayed(source, true, localDate());
    await addConfessionItem(source, 'Private list text');
    await source.setSettings({ ...(await source.getSettings()), theme: 'light', prayerGoal: 20 });
    const full = await createPayload(source);
    const filtered = prayerPayload(full);
    expect(full.tables.prayer_intentions[0].personId).toBe(person.id); // Filtering does not mutate the original.
    const destination = await testRepo();
    await restoreBackup(destination, filtered);
    expect(await destination.list('tasks')).toHaveLength(0);
    expect(await destination.list('people')).toHaveLength(0);
    expect(await destination.list('confession_items')).toHaveLength(0);
    expect((await destination.list('prayer_intentions'))[0].personId).toBeNull();
    expect((await destination.list('prayer_sessions'))[0].durationSeconds).toBe(720);
    expect(await destination.list('prayer_events')).toHaveLength(1);
    expect((await destination.getSettings()).automaticSuggestions).toBe(false);
    expect((await destination.getSettings()).prayerGoal).toBe(20);
    await source.db.close();
    await destination.db.close();
  });
  it('exports prayer only and round-trips encryption without changing existing unrelated records', async () => {
    const source = await testRepo();
    const task = newTask('Keep original household record');
    await source.save('tasks', task);
    await source.save('prayer_sessions', manualSession(5));
    await addConfessionItem(source, 'Not in a portable backup');
    const payload = await createPrayerPayload(source);
    expect(payload.tables.tasks).toEqual([]);
    const pass = 'Fictional prayer-only passphrase';
    const backup = await encryptBackup(payload, pass);
    expect(backup).not.toContain('Keep original');
    await restoreBackup(source, await decryptBackup(backup, pass));
    expect((await source.list('tasks'))[0].id).toBe(task.id);
    expect(await source.list('prayer_sessions')).toHaveLength(1);
    expect(await source.list('confession_items')).toHaveLength(1);
    await source.db.close();
  });
});
