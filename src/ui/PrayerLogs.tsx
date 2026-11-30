import { useEffect, useState } from 'react';
import { ManualPrayerLog } from './ManualPrayerLog';
import { useSteward } from './context';
import { Section } from './components';
import { addDays, displayDate, localDate } from '../tasks/dates';
import { prayerAnalytics } from '../prayer/analytics';
export function PrayerLogs() {
  const { data } = useSteward();
  const [today, setToday] = useState(localDate());
  const [logging, setLogging] = useState(false);
  const [period, setPeriod] = useState<7 | 30>(30);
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
  const dates = Array.from({ length: period }, (_, index) => addDays(today, index - period + 1));
  const prayed = new Set(stats.dates);
  const rosaries = new Set(stats.rosaryDates);
  const dayCount = period === 30 ? stats.days30 : stats.days7;
  return (
    <div className="prayer-rhythm">
      <div className="page-title">
        <h1>Logs</h1>
        <div className="rhythm-period" role="group" aria-label="Analytics period">
          {([7, 30] as const).map((days) => (
            <button key={days} aria-pressed={period === days} onClick={() => setPeriod(days)}>
              {days} days
            </button>
          ))}
        </div>
      </div>
      <section aria-label="Prayer consistency" className="rhythm-dashboard">
        <div
          className="rhythm-streak"
          aria-label={`Current streak ${stats.current} ${stats.current === 1 ? 'day' : 'days'}`}
        >
          <strong>{stats.current}</strong>
          <div>
            <h2>Day prayer streak</h2>
            <p>
              Longest streak · {stats.longest} {stats.longest === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>
        <div className="rhythm-heading">
          <h2>Your rhythm</h2>
          <p aria-live="polite">
            <strong>{dayCount}</strong> {dayCount === 1 ? 'day prayed' : 'days prayed'}
          </p>
        </div>
        <ol
          className={`rhythm-days ${period === 7 ? 'rhythm-week' : ''}`}
          aria-label={`Prayer days in the last ${period} days`}
        >
          {dates.map((date) => {
            const label = `${displayDate(date, { month: 'long', day: 'numeric', year: 'numeric' })}: ${rosaries.has(date) ? 'Rosary logged' : prayed.has(date) ? 'Prayer logged' : 'No prayer logged'}${date === today ? ', today' : ''}`;
            return (
              <li
                key={date}
                className={`${prayed.has(date) ? 'prayed' : ''} ${date === today ? 'today' : ''}`}
              >
                <time dateTime={date} aria-label={label} title={label}>
                  {Number(date.slice(-2))}
                </time>
              </li>
            );
          })}
        </ol>
        <div className="rhythm-range">
          <span>{displayDate(dates[0], { month: 'short', day: 'numeric' })}</span>
          <span>{displayDate(today, { month: 'short', day: 'numeric' })}</span>
        </div>
        <dl className="rhythm-totals" aria-live="polite">
          <div>
            <dt>Prayer time</dt>
            <dd>
              {period === 30 ? stats.minutes30 : stats.minutes7} <small>min</small>
            </dd>
          </div>
          <div>
            <dt>Rosaries</dt>
            <dd>{period === 30 ? stats.rosaries30 : stats.rosaries7}</dd>
          </div>
        </dl>
      </section>
      <div className="rhythm-log-action">
        <button className="text-button" onClick={() => setLogging(true)}>
          Log prayer time
        </button>
      </div>
      <PrayerLog />
      {logging && <ManualPrayerLog onClose={() => setLogging(false)} />}
    </div>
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
