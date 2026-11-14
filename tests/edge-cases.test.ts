import { describe, it, expect } from 'vitest';
import { base, type Routine } from '../src/storage/models';
import { TaskService } from '../src/tasks/service';
import { testRepo } from './helpers';
import { eventsForDate, type CalendarEvent } from '../src/calendar/service';
import { createPayload, validatePayload, eraseAll } from '../src/backup/service';
describe('remaining integrity boundaries', () => {
  it('updates actual vehicle mileage with a completed service and keeps just one next threshold', async () => {
    const r = await testRepo();
    const vehicle = {
      ...base('household'),
      name: 'Family car',
      make: '',
      model: '',
      year: null,
      vin: '',
      mileage: 10000,
      lastMileageAt: new Date().toISOString(),
    };
    await r.save('vehicles', vehicle);
    const routine: Routine = {
      ...base('household'),
      title: 'Oil service',
      categoryId: null,
      frequency: 'mileage',
      interval: 1,
      basis: 'completion',
      anchorDate: '2026-11-14',
      nextDate: null,
      vehicleId: vehicle.id,
      mileageInterval: 5000,
      nextMileage: 15000,
      active: 1,
    };
    const svc = new TaskService(r);
    await svc.addRoutine(routine);
    const task = (await r.list('tasks'))[0];
    await svc.resolve(task, 'completed', { mileage: 15500 });
    expect((await r.list('vehicles'))[0].mileage).toBe(15500);
    expect((await r.list('recurrence_rules'))[0].nextMileage).toBe(20500);
    expect((await r.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(1);
  });
  it('includes every day of a multi-day all-day event without treating it as a timed appointment', () => {
    const e: CalendarEvent = {
      id: 'trip',
      calendarId: 'family',
      title: 'Trip',
      start: '2026-11-14T06:00:00Z',
      end: '2026-11-17T06:00:00Z',
      allDay: true,
      localDate: '2026-11-14',
      timeZone: 'America/Chicago',
      location: '',
    };
    expect(eventsForDate([e], '2026-11-15')).toHaveLength(1);
    expect(eventsForDate([e], '2026-11-17')).toHaveLength(0);
  });
  it('rejects malformed private/visibility fields before restore', async () => {
    const repo = await testRepo();
    const p = await createPayload(repo);
    p.tables.ideas = [
      { ...base(), title: 'x', notes: '', personId: null, occasionId: null, visibility: 'public' },
    ];
    expect(() => validatePayload(p)).toThrow();
  });
  it('deletes prayer intentions linked to people without orphan failures', async () => {
    const r = await testRepo();
    const person = { ...base(), name: 'Test person', relationship: '', birthday: null, notes: '' };
    await r.save('people', person);
    await r.save('prayer_intentions', {
      ...base(),
      title: 'Test intention',
      notes: '',
      personId: person.id,
      status: 'active',
      answeredAt: null,
    });
    await eraseAll(r);
    expect(await r.list('people')).toHaveLength(0);
    expect(await r.list('prayer_intentions')).toHaveLength(0);
  });
});
