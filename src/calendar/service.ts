import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { newOccasion } from '../occasions/service';
import { Repository } from '../storage/repository';
import type { Occasion } from '../storage/models';
import { localDate } from '../tasks/dates';
export interface CalendarInfo {
  id: string;
  title: string;
  color: string;
  readOnly: boolean;
}
export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  localDate: string;
  timeZone: string | null;
  location: string;
}
export type CalendarPermission = 'granted' | 'denied' | 'notDetermined' | 'restricted';
export interface CalendarAdapter {
  permission(): Promise<{ status: CalendarPermission }>;
  requestAccess(): Promise<{ status: CalendarPermission }>;
  calendars(): Promise<{ calendars: CalendarInfo[] }>;
  events(options: {
    start: string;
    end: string;
    calendarIds: string[];
  }): Promise<{ events: CalendarEvent[] }>;
  exportOccasion(options: {
    title: string;
    date: string;
    externalId: string | null;
  }): Promise<{ id: string | null; canceled: boolean }>;
  addListener(event: 'changed', listener: () => void): Promise<PluginListenerHandle>;
}
export const NativeCalendar = registerPlugin<CalendarAdapter>('StewardCalendar');
export class CalendarService {
  events: CalendarEvent[] = [];
  calendars: CalendarInfo[] = [];
  permission: CalendarPermission = 'notDetermined';
  lastRefreshed: string | null = null;
  stale = false;
  error = '';
  private listeners: PluginListenerHandle[] = [];
  private debounce: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;
  constructor(
    private readonly adapter: CalendarAdapter | null = Capacitor.getPlatform() === 'ios'
      ? NativeCalendar
      : null,
  ) {}
  get supported() {
    return !!this.adapter;
  }
  async enable() {
    if (!this.adapter) throw new Error('Apple Calendar is available in the iPhone app.');
    this.permission = (await this.adapter.requestAccess()).status;
    return this.permission;
  }
  async refresh(ids: string[], onChange?: () => void) {
    if (!this.adapter) return;
    const generation = ++this.generation;
    try {
      this.permission = (await this.adapter.permission()).status;
      if (this.permission !== 'granted') {
        this.events = [];
        this.calendars = [];
        this.stale = false;
        this.lastRefreshed = null;
        this.error =
          this.permission === 'denied'
            ? 'Calendar permission is off. You can change it in iPhone Settings.'
            : '';
        return;
      }
      const calendars = (await this.adapter.calendars()).calendars;
      const valid = ids.filter((id) => calendars.some((c) => c.id === id));
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 30);
      const events = valid.length
        ? (
            await this.adapter.events({
              start: start.toISOString(),
              end: end.toISOString(),
              calendarIds: valid,
            })
          ).events
        : [];
      if (generation !== this.generation) return;
      this.calendars = calendars;
      this.events = [...new Map(events.map((e) => [`${e.id}:${e.start}`, e])).values()].sort(
        (a, b) => a.start.localeCompare(b.start),
      );
      this.lastRefreshed = new Date().toISOString();
      this.error = '';
      this.stale = false;
    } catch {
      if (generation !== this.generation) return;
      this.stale = true;
      this.error = 'Calendar could not refresh. Displayed events may be out of date.';
    } finally {
      onChange?.();
    }
  }
  async observe(getIds: () => string[], onChange: () => void) {
    if (!this.adapter) return;
    const schedule = () => {
      clearTimeout(this.debounce);
      this.debounce = setTimeout(() => {
        void this.refresh(getIds(), onChange);
      }, 350);
    };
    this.listeners.push(await this.adapter.addListener('changed', schedule));
    if (Capacitor.isNativePlatform())
      this.listeners.push(
        await CapacitorApp.addListener('appStateChange', (state) => {
          if (state.isActive) schedule();
        }),
      );
  }
  async stop() {
    clearTimeout(this.debounce);
    await Promise.all(this.listeners.map((l) => l.remove()));
    this.listeners = [];
  }
  async export(repo: Repository, occasion: Occasion) {
    if (!this.adapter) throw new Error('Apple Calendar is available in the iPhone app.');
    const links = await repo.db.query<{ externalId: string }>(
      'SELECT externalId FROM calendar_event_links WHERE occasionId=? AND direction=?',
      [occasion.id, 'export'],
    );
    const result = await this.adapter.exportOccasion({
      title: occasion.title,
      date: occasion.date,
      externalId: links[0]?.externalId ?? null,
    });
    if (result.id && !result.canceled)
      await repo.db.batch([
        {
          sql: 'INSERT INTO calendar_event_links(id,externalId,occasionId,direction) VALUES(?,?,?,?) ON CONFLICT(externalId) DO NOTHING',
          values: [crypto.randomUUID(), result.id, occasion.id, 'export'],
        },
      ]);
    return result;
  }
}
export async function importEvent(repo: Repository, event: CalendarEvent, confirmSimilar = false) {
  const externalId = `${event.id}:${event.start}`;
  const occasions = await repo.list('occasions', true);
  if (occasions.some((o) => o.externalId === externalId))
    throw new Error('This calendar occurrence was already imported.');
  const date = event.localDate || localDate(new Date(event.start));
  if (
    !confirmSimilar &&
    occasions.some(
      (o) => !o.deletedAt && o.title.toLowerCase() === event.title.toLowerCase() && o.date === date,
    )
  )
    throw new Error('A similar occasion exists. Review it before importing another.');
  const occasion = {
    ...newOccasion(event.title, date, 'simple'),
    kind: 'calendar' as const,
    externalId,
  };
  await repo.db.batch([
    repo.put('occasions', occasion),
    {
      sql: 'INSERT INTO calendar_event_links(id,externalId,occasionId,direction) VALUES(?,?,?,?)',
      values: [crypto.randomUUID(), externalId, occasion.id, 'import'],
    },
  ]);
  return occasion;
}

export function eventsForDate(events: CalendarEvent[], date: string) {
  const start = new Date(date + 'T00:00:00').toISOString();
  const next = new Date(date + 'T00:00:00');
  next.setDate(next.getDate() + 1);
  const end = next.toISOString();
  return events.filter((event) =>
    event.allDay
      ? event.localDate <= date &&
        localDate(new Date(event.end), event.timeZone ?? undefined) > date
      : event.start < end && event.end > start,
  );
}
