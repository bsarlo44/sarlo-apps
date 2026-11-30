import { useEffect, useState } from 'react';
import { ManualPrayerLog } from './ManualPrayerLog';
import { useSteward } from './context';
import { Section } from './components';
import { displayDate, localDate } from '../tasks/dates';
import { prayerAnalytics } from '../prayer/analytics';
export function PrayerLogs() {
  const { data } = useSteward();
  const [today, setToday] = useState(localDate());
  const [logging, setLogging] = useState(false);
  useEffect(() => {
    const refresh = () => setToday(localDate());
    const timer = setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const stats = prayerAnalytics(data.prayer_sessions, data.prayer_events, today);
  return (
    <>
      <div className="page-title">
        <h1>Logs</h1>
        <button className="text-button" onClick={() => setLogging(true)}>
          Log prayer time
        </button>
      </div>
      <section aria-label="Prayer consistency" className="prayer-stats">
        <div>
          <span>Current streak</span>
          <strong>
            {stats.current} <small>{stats.current === 1 ? 'day' : 'days'}</small>
          </strong>
        </div>
        <div>
          <span>Longest streak</span>
          <strong>
            {stats.longest} <small>{stats.longest === 1 ? 'day' : 'days'}</small>
          </strong>
        </div>
        <div>
          <span>Last 7 days</span>
          <strong>
            {stats.days7}
            <small> / 7 days</small>
          </strong>
        </div>
        <div>
          <span>Last 30 days</span>
          <strong>
            {stats.days30}
            <small> / 30 days</small>
          </strong>
        </div>
      </section>
      <p className="prayer-stats-note">
        A day counts when you log prayer time or a Rosary.{' '}
        {stats.current > 0 && !stats.prayedToday
          ? 'Your current streak runs through yesterday; today is still open.'
          : 'Today is still open until midnight.'}
      </p>
      <p className="small muted">{stats.minutes30} minutes logged in the last 30 days.</p>
      <Section title="Rosaries">
        <section aria-label="Rosary consistency" className="prayer-stats rosary-stats">
          <div>
            <span>Last 7 days</span>
            <strong>{stats.rosaries7}</strong>
          </div>
          <div>
            <span>Last 30 days</span>
            <strong>{stats.rosaries30}</strong>
          </div>
          <div>
            <span>All time</span>
            <strong>{stats.rosariesTotal}</strong>
          </div>
        </section>
        <p className="prayer-stats-note">
          Each checked Rosary day counts once. Unchecking a day removes it from these totals.
        </p>
      </Section>
      <PrayerLog />
      {logging && <ManualPrayerLog onClose={() => setLogging(false)} />}
    </>
  );
}
export function PrayerLog() {
  const { data } = useSteward();
  const [allHistory, setAllHistory] = useState(false);
  const history = [
    ...data.prayer_sessions
      .filter((s) => !s.deletedAt)
      .map((s) => ({
        id: s.id,
        date: s.localDate,
        at: s.startedAt,
        title: `${Math.round(s.durationSeconds / 60)} min`,
        detail: s.manual ? 'Manually logged' : 'Prayer session',
      })),
    ...data.prayer_events
      .filter((e) => !e.deletedAt)
      .map((e) => ({
        id: e.id,
        date: e.localDate,
        at: e.occurredAt,
        title: e.kind === 'rosary' ? 'Rosary prayed' : 'Confession received',
        detail: '',
      })),
  ].sort(
    (a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at) || a.id.localeCompare(b.id),
  );
  return (
    <Section title="Prayer log">
      <div className="session-list prayer-journal">
        {(allHistory ? history : history.slice(0, 10)).map((item) => (
          <div key={item.id}>
            <span>{displayDate(item.date)}</span>
            <strong>{item.title}</strong>
            {item.detail && <small>{item.detail}</small>}
          </div>
        ))}
        {!history.length && <p className="muted">No prayer entries logged.</p>}
      </div>
      {history.length > 10 && (
        <button className="text-button" onClick={() => setAllHistory(!allHistory)}>
          {allHistory ? 'Show recent entries' : 'Show full log'}
        </button>
      )}
    </Section>
  );
}
