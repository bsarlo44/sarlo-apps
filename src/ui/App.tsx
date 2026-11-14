import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Sun,
  Heart,
  Compass,
  Settings,
  Plus,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Lock,
  Leaf,
  BookOpen,
  Inbox,
  Cross,
  Check,
  RefreshCw,
} from 'lucide-react';
import { Provider, useSteward } from './context';
import { Section, Empty, LifeIcon } from './components';
import { QuickAdd } from './QuickAdd';
import { Life, TaskList } from './Life';
import { Prayer } from './Prayer';
import { Discover } from './Discover';
import { SettingsView, CalendarView } from './Settings';
import { Onboarding } from './Onboarding';
import { localDate, displayDate, daysBetween } from '../tasks/dates';
import { relevantTasks, mileageDue } from '../tasks/service';
import { eventsForDate } from '../calendar/service';
import { nextOccasion } from '../occasions/service';
import { secondsForDate } from '../prayer/timer';
type View = 'Today' | 'My Life' | 'Discover' | 'Prayer' | 'Settings' | 'Calendar';
export function App() {
  return (
    <Provider>
      <Shell />
    </Provider>
  );
}
function Shell() {
  const { data } = useSteward();
  const [view, setView] = useState<View>('Today');
  const [quick, setQuick] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [lifeKey, setLifeKey] = useState('');
  const nav = (next: View) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" aria-label="Steward home" onClick={() => nav('Today')}>
          <span className="brand-mark">
            <Leaf size={23} strokeWidth={1.2} />
          </span>
          <span>
            steward<span className="brand-period">.</span>
          </span>
        </button>
        <span className="sidebar-label">A LITTLE CARE, EVERY DAY</span>
        <nav aria-label="Main navigation">
          {(
            [
              ['Today', Sun],
              ['My Life', Heart],
              ['Discover', Compass],
            ] as const
          ).map(([name, Icon]) => (
            <button
              className={view === name ? 'active' : ''}
              key={name}
              onClick={() => {
                setLifeKey('');
                nav(name);
              }}
            >
              <Icon size={21} strokeWidth={1.6} />
              {name}
              {view === name && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <button className="sidebar-add" onClick={() => setQuick(true)}>
          <Plus size={19} />
          Quick Add <span>⌘ K</span>
        </button>
        <div className="sidebar-divider" />
        <span className="sidebar-label">CLOSE AT HAND</span>
        <div className="sidebar-shortcuts">
          <button
            onClick={() => {
              setLifeKey('Inbox');
              nav('My Life');
            }}
          >
            <Inbox size={18} />
            Inbox{' '}
            <span>
              {data.tasks.filter((t) => t.status === 'open' && !t.categoryId && !t.dueDate)
                .length || ''}
            </span>
          </button>
          <button
            onClick={() => {
              setLifeKey('Important Dates');
              nav('My Life');
            }}
          >
            <CalendarDays size={18} />
            Important Dates
          </button>
          <button onClick={() => nav('Prayer')}>
            <Cross size={18} />
            Prayer
          </button>
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-quote">
            <span aria-hidden="true">❧</span>
            <p>
              Faithful in the
              <br />
              little things.
            </p>
          </div>
          <button className={view === 'Settings' ? 'active' : ''} onClick={() => nav('Settings')}>
            <Settings size={18} />
            Settings
          </button>
          <div className="local-label">
            <Lock size={12} />
            Private. On this device.
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button className="mobile-brand" onClick={() => nav('Today')}>
            steward<span>.</span>
          </button>
          <div className="breadcrumb">
            <Leaf size={14} />
            <span>Your little corner of calm</span>
          </div>
          <div className="topbar-right">
            {Capacitor.getPlatform() !== 'ios' && (
              <span className="preview-badge">Browser development preview</span>
            )}
            <span className="private-chip">
              <span /> LOCAL & PRIVATE
            </span>
            <button className="icon-button" onClick={() => nav('Settings')} aria-label="Settings">
              <Settings size={20} strokeWidth={1.5} />
            </button>
          </div>
        </header>
        <main className="main-content" id="main">
          <div key={view === 'My Life' ? view + lifeKey : view} className="page-content">
            {view === 'Today' && <Today navigate={nav} onAdd={() => setQuick(true)} />}{' '}
            {view === 'My Life' && <Life initialView={lifeKey} />}{' '}
            {view === 'Discover' && <Discover />}{' '}
            {view === 'Prayer' && <Prayer onBack={() => nav('Today')} />}{' '}
            {view === 'Settings' && (
              <SettingsView onBack={() => nav('Today')} onOnboard={() => setWelcome(true)} />
            )}{' '}
            {view === 'Calendar' && <CalendarView onBack={() => nav('Today')} />}
          </div>
          <footer className="page-footer">
            <Leaf size={15} />
            <span>A little attention goes a long way.</span>
          </footer>
        </main>
      </div>
      <button className="floating-add" aria-label="Quick Add" onClick={() => setQuick(true)}>
        <Plus size={26} />
      </button>
      <nav className="bottom-nav" aria-label="Main navigation">
        {(
          [
            ['Today', Sun],
            ['My Life', Heart],
            ['Discover', Compass],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            className={view === name ? 'active' : ''}
            onClick={() => {
              setLifeKey('');
              nav(name);
            }}
          >
            <Icon size={22} strokeWidth={1.7} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <KeyboardAdd onAdd={() => setQuick(true)} />
      {quick && <QuickAdd onClose={() => setQuick(false)} />}{' '}
      {(!data.settings.onboarded || welcome) && <Onboarding onClose={() => setWelcome(false)} />}
    </div>
  );
}
function KeyboardAdd({ onAdd }: { onAdd: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) onAdd();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onAdd]);
  return null;
}
function Today({ navigate, onAdd }: { navigate: (v: View) => void; onAdd: () => void }) {
  const { data, calendar, refreshCalendar } = useSteward();
  const [expanded, setExpanded] = useState(false);
  const [overdue, setOverdue] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const today = localDate();
  const tasks = [
    ...new Map(
      [...relevantTasks(data.tasks, today), ...mileageDue(data)].map((t) => [t.id, t]),
    ).values(),
  ];
  const earlier = tasks.filter((t) => t.dueDate && t.dueDate < today);
  const current = tasks.filter((t) => !t.dueDate || t.dueDate >= today);
  const occasions = data.occasions
    .map((o) => ({ occasion: o, date: nextOccasion(o, today) }))
    .filter((o) => o.date && daysBetween(today, o.date) <= 42)
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .slice(0, 3);
  const prayerSeconds = secondsForDate(data.prayer_sessions, today);
  const prayerMinutes = Math.floor(prayerSeconds / 60);
  const events = data.settings.calendarEnabled ? eventsForDate(calendar.events, today) : [];
  return (
    <>
      <div className="today-heading">
        <div>
          <div className="date-label">
            <span className="date-line" />
            {displayDate(today, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}
          </div>
          <h1>
            A little care.
            <br />
            <em>A meaningful day.</em>
          </h1>
          <p>For the people and things entrusted to you.</p>
        </div>
        <div className="botanical" aria-hidden="true">
          <svg viewBox="0 0 220 220" fill="none">
            <circle cx="112" cy="111" r="89" fill="currentColor" opacity=".055" />
            <path
              d="M103 194C111 153 119 116 149 50M117 135C84 133 63 116 60 87C90 85 111 102 117 135ZM130 102C160 103 181 87 184 61C156 61 136 78 130 102ZM108 166C77 164 62 148 61 125C86 125 104 142 108 166ZM145 70C122 63 114 44 119 22C141 30 151 49 145 70Z"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
          <span>Rooted in what matters.</span>
        </div>
      </div>
      <div className="today-layout">
        <div className="today-main">
          <Section
            title="The day ahead"
            aside={
              <button className="text-button small" onClick={() => navigate('Calendar')}>
                Calendar <ArrowRight size={15} />
              </button>
            }
          >
            <div className="calendar-card">
              {!data.settings.calendarEnabled ? (
                <button className="calendar-connect" onClick={() => navigate('Calendar')}>
                  <span className="calendar-icon">
                    <CalendarDays size={24} strokeWidth={1.4} />
                  </span>
                  <span>
                    <strong>Keep your family’s rhythm in view</strong>
                    <small>
                      {calendar.supported
                        ? 'Connect the Apple calendars you choose.'
                        : 'Apple Calendar connects in the iPhone app.'}
                    </small>
                  </span>
                  <Plus size={19} />
                </button>
              ) : (
                <>
                  {events.length ? (
                    <div className="events-list">
                      {events.map((e) => (
                        <div key={`${e.id}:${e.start}`} className="event-row">
                          <time>
                            {e.allDay
                              ? 'All day'
                              : new Date(e.start).toLocaleTimeString([], {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
                          </time>
                          <span className="event-line" />
                          <div>
                            <h3>{e.title}</h3>
                            <small>
                              {e.location ||
                                calendar.calendars.find((c) => c.id === e.calendarId)?.title}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="calendar-quiet">
                      <Sun size={21} />
                      <p>
                        {calendar.permission === 'denied'
                          ? 'Calendar access is off.'
                          : 'No events in your selected calendars today.'}
                      </p>
                    </div>
                  )}
                  <div className="calendar-status">
                    <small>
                      {calendar.stale
                        ? 'Calendar may be out of date'
                        : calendar.lastRefreshed
                          ? `Updated ${new Date(calendar.lastRefreshed).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                          : 'Choose calendars to display'}
                    </small>
                    <button
                      className="icon-button"
                      aria-label="Refresh calendar"
                      disabled={refreshing}
                      onClick={async () => {
                        setRefreshing(true);
                        try {
                          await refreshCalendar();
                        } finally {
                          setRefreshing(false);
                        }
                      }}
                    >
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </Section>
          <Section
            title="A few things to care for"
            aside={
              <span className="section-count">
                {current.length ? `${current.length} for today` : 'At your own pace'}
              </span>
            }
          >
            <div className="today-task-card">
              {current.length ? (
                <TaskList tasks={expanded ? current : current.slice(0, 5)} />
              ) : (
                <Empty icon={<Leaf size={28} strokeWidth={1.2} />} title="A little breathing room.">
                  Nothing is scheduled for today. Notice what needs your care, or simply be present.
                  <button className="text-button center" onClick={onAdd}>
                    <Plus size={16} /> Add a thought or task
                  </button>
                </Empty>
              )}
              {current.length > 5 && (
                <button className="expand-button" onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Show fewer' : `See ${current.length - 5} more tasks`}
                  <ChevronRight size={15} />
                </button>
              )}
              {earlier.length > 0 && (
                <>
                  <button className="earlier-toggle" onClick={() => setOverdue(!overdue)}>
                    <span>
                      From earlier <small>{earlier.length}</small>
                    </span>
                    <span>
                      {overdue ? 'Close' : 'When you have a moment'} <ChevronRight size={14} />
                    </span>
                  </button>
                  {overdue && <TaskList tasks={earlier} />}
                </>
              )}
            </div>
          </Section>
          <button className="quick-capture" onClick={onAdd}>
            <span className="capture-plus">
              <Plus size={20} />
            </span>
            <span>
              <strong>Something on your mind?</strong>
              <small>Set it down here. Sort it out later.</small>
            </span>
            <span className="keyboard-hint">⌘ K</span>
          </button>
        </div>
        <aside className="today-aside">
          <section className="prayer-summary">
            <div className="prayer-summary-top">
              <span className="eyebrow">
                <span className="tiny-cross">✧</span> A QUIET MOMENT
              </span>
              <Cross size={19} strokeWidth={1} />
            </div>
            <h2>
              Make room
              <br />
              for prayer.
            </h2>
            <p>
              Bring your day, and the people
              <br />
              on your heart.
            </p>
            <div className="prayer-progress">
              <span
                style={{
                  width: `${Math.min(100, (prayerSeconds / (data.settings.prayerGoal * 60)) * 100)}%`,
                }}
              />
            </div>
            <div className="prayer-goal">
              <strong>{prayerMinutes} min</strong>
              <span>of {data.settings.prayerGoal} today</span>
            </div>
            <button className="prayer-button" onClick={() => navigate('Prayer')}>
              {data.settings.timer ? 'Return to prayer' : 'Begin a little quiet time'}
              <ArrowRight size={17} />
            </button>
            <button className="readings-shortcut" onClick={() => navigate('Prayer')}>
              <BookOpen size={15} /> Prayer intentions & daily readings
            </button>
          </section>
          <Section title="On the horizon">
            <div className="horizon">
              {occasions.length ? (
                occasions.map(({ occasion: o, date }) => (
                  <div className="horizon-item" key={o.id}>
                    <div className="date-tile">
                      <strong>{displayDate(date!, { day: 'numeric' })}</strong>
                      <small>{displayDate(date!, { month: 'short' })}</small>
                    </div>
                    <div>
                      <h3>{o.title}</h3>
                      <small>
                        {daysBetween(today, date!) === 0
                          ? 'Today'
                          : `In ${daysBetween(today, date!)} days`}{' '}
                        · {o.preparation} preparation
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <div className="horizon-empty">
                  <CalendarDays size={22} strokeWidth={1.2} />
                  <h3>Good days are worth remembering.</h3>
                  <p>Keep birthdays, anniversaries, and a little preparation close.</p>
                </div>
              )}
              <button className="text-button small" onClick={() => navigate('My Life')}>
                Your important dates <ArrowRight size={15} />
              </button>
            </div>
          </Section>
          <div className="quiet-note">
            <span>“</span>
            <p>
              It is not how much we do,
              <br />
              but how much love we put
              <br />
              into the doing.
            </p>
            <small>— Saint Teresa of Calcutta</small>
          </div>
        </aside>
      </div>
    </>
  );
}
