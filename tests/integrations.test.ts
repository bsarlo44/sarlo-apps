import { describe, it, expect } from 'vitest';
import {
  CalendarService,
  importEvent,
  type CalendarAdapter,
  type CalendarEvent,
} from '../src/calendar/service';
import { defaultSettings, base, type Snapshot } from '../src/storage/models';
import { planNotifications, applyQuietHours } from '../src/notifications/service';
import { newTask } from '../src/tasks/service';
import { testRepo } from './helpers';
import { observance } from '../src/liturgy/service';
const event: CalendarEvent = {
  id: 'occurrence-1',
  calendarId: 'family',
  title: 'Anniversary',
  start: '2026-11-14T00:00:00Z',
  end: '2026-11-15T00:00:00Z',
  allDay: true,
  localDate: '2026-11-14',
  timeZone: null,
  location: '',
};
function adapter(overrides: Partial<CalendarAdapter> = {}): CalendarAdapter {
  return {
    permission: async () => ({ status: 'granted' }),
    requestAccess: async () => ({ status: 'granted' }),
    calendars: async () => ({
      calendars: [{ id: 'family', title: 'Family', color: '#000', readOnly: false }],
    }),
    events: async () => ({ events: [event] }),
    exportOccasion: async () => ({ id: null, canceled: true }),
    addListener: async () => ({ remove: async () => {} }),
    ...overrides,
  };
}
describe('calendar service contract (not native device verification)', () => {
  it('handles denied access without event copies', async () => {
    const s = new CalendarService(adapter({ permission: async () => ({ status: 'denied' }) }));
    await s.refresh(['family']);
    expect(s.events).toHaveLength(0);
  });
  it('clears cached events when permission is revoked', async () => {
    let permission = 'granted';
    const s = new CalendarService(
      adapter({ permission: async () => ({ status: permission as 'granted' | 'denied' }) }),
    );
    await s.refresh(['family']);
    permission = 'denied';
    await s.refresh(['family']);
    expect(s.events).toHaveLength(0);
  });
  it('handles calendar deletion', async () => {
    const s = new CalendarService(adapter({ calendars: async () => ({ calendars: [] }) }));
    await s.refresh(['removed']);
    expect(s.events).toHaveLength(0);
  });
  it('uses renamed calendar title', async () => {
    const s = new CalendarService(
      adapter({
        calendars: async () => ({
          calendars: [{ id: 'family', title: 'Renamed', color: '', readOnly: true }],
        }),
      }),
    );
    await s.refresh(['family']);
    expect(s.calendars[0].title).toBe('Renamed');
  });
  it('replaces canceled, rescheduled and recurring exception instances on refresh', async () => {
    let events = [event];
    const s = new CalendarService(adapter({ events: async () => ({ events }) }));
    await s.refresh(['family']);
    events = [{ ...event, start: '2026-11-15T00:00:00Z', localDate: '2026-11-15' }];
    await s.refresh(['family']);
    expect(s.events[0].localDate).toBe('2026-11-15');
    events = [];
    await s.refresh(['family']);
    expect(s.events).toHaveLength(0);
  });
  it('marks failed refresh stale', async () => {
    const s = new CalendarService(
      adapter({
        events: async () => {
          throw new Error();
        },
      }),
    );
    await s.refresh(['family']);
    expect(s.stale).toBe(true);
  });
  it('deduplicates returned event occurrences', async () => {
    const s = new CalendarService(adapter({ events: async () => ({ events: [event, event] }) }));
    await s.refresh(['family']);
    expect(s.events).toHaveLength(1);
  });
  it('prevents duplicate selected imports', async () => {
    const r = await testRepo();
    await importEvent(r, event);
    await expect(importEvent(r, event)).rejects.toThrow('already');
    expect((await r.list('occasions'))[0].date).toBe('2026-11-14');
  });
  it('disables unsupported platforms honestly', () =>
    expect(new CalendarService(null).supported).toBe(false));
});
describe('notification planner', () => {
  const now = new Date('2026-11-14T10:00:00');
  const snapshot = (tasks: Snapshot['tasks']): Snapshot => ({
    imported_records: [],
    care_profiles: [],
    prayer_events: [],
    confession_items: [],
    categories: [],
    tasks,
    recurrence_rules: [],
    task_completions: [],
    occasions: [],
    people: [],
    ideas: [],
    vehicles: [],
    mileage_readings: [],
    prayer_sessions: [],
    prayer_intentions: [],
    settings: {
      ...defaultSettings,
      notificationCategories: { prayer: false, tasks: true, occasions: true, maintenance: true },
    },
  });
  it('caps the rolling horizon at 60', () =>
    expect(
      planNotifications(
        snapshot(
          Array.from({ length: 100 }, (_, i) =>
            newTask('Task ' + i, { reminderAt: '2026-11-15T12:00:00' }),
          ),
        ),
        now,
      ),
    ).toHaveLength(60));
  it('does not schedule completed items', () =>
    expect(
      planNotifications(
        snapshot([newTask('Done', { status: 'completed', reminderAt: '2026-11-15T12:00:00' })]),
        now,
      ),
    ).toHaveLength(0));
  it('is stable and private by default', () => {
    const d = snapshot([newTask('Gift surprise', { reminderAt: '2026-11-15T12:00:00' })]);
    expect(planNotifications(d, now)).toEqual(planNotifications(d, now));
    expect(JSON.stringify(planNotifications(d, now))).not.toContain('Gift surprise');
  });
  it('respects category denial', () => {
    const d = snapshot([newTask('Task', { reminderAt: '2026-11-15T12:00:00' })]);
    d.settings.notificationCategories.tasks = false;
    expect(planNotifications(d, now)).toHaveLength(0);
  });
  it('moves night reminders into morning', () =>
    expect(applyQuietHours(new Date('2026-11-14T22:00:00'), '21:00', '07:00').getHours()).toBe(7));
  it('keeps reminder IDs stable when dates change', () => {
    const t = newTask('Test', { reminderAt: '2026-11-15T12:00:00' });
    expect(planNotifications(snapshot([t]), now)[0].id).toBe(
      planNotifications(snapshot([{ ...t, reminderAt: '2026-11-16T12:00:00' }]), now)[0].id,
    );
  });
});
describe('liturgy provenance', () => {
  it('offers verified year data and unavailable future dates', () => {
    expect(observance('2026-11-14')?.title).toBe('Weekday');
    expect(observance('2027-11-14')).toBeNull();
  });
  it('preserves diocesan transfer alternatives', () =>
    expect(observance('2026-05-14')?.variants).toHaveLength(1));
});
