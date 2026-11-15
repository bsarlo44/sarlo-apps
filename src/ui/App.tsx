import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  ListChecks,
  LayoutGrid,
  Settings,
  Plus,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Inbox,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { Provider, useSteward } from './context';
import { Section, Empty } from './components';
import { QuickAdd } from './QuickAdd';
import { Life, TaskList } from './Life';
import { Prayer } from './Prayer';
import { Monstrance } from './Monstrance';
import { SettingsView, CalendarView } from './Settings';
import { Profiles } from './Profiles';
import { Onboarding } from './Onboarding';
import { localDate, displayDate, daysBetween } from '../tasks/dates';
import { relevantTasks, mileageDue } from '../tasks/service';
import { eventsForDate } from '../calendar/service';
import { nextOccasion } from '../occasions/service';
import { secondsForDate } from '../prayer/timer';
import { suggestionKey } from '../recommendations/service';
type View = 'Today' | 'My Life' | 'Prayer' | 'Settings' | 'Calendar' | 'Profiles';
const tabs = [
  ['Today', ListChecks],
  ['My Life', LayoutGrid],
  ['Prayer', Monstrance],
] as const;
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
  const life = (section: string) => {
    setLifeKey(section);
    nav('My Life');
  };
  return (
    <div className="app-shell refined">
      <aside className="sidebar">
        <button className="brand" aria-label="Steward home" onClick={() => nav('Today')}>
          <img src="/brand/fold.png" alt="" className="fold-logo" />
          <span>Steward</span>
        </button>
        <nav aria-label="Main navigation">
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              className={view === name ? 'active' : ''}
              aria-current={view === name ? 'page' : undefined}
              onClick={() => {
                setLifeKey('');
                nav(name);
              }}
            >
              <Icon size={21} />
              {name}
            </button>
          ))}
        </nav>
        <button className="sidebar-add" onClick={() => setQuick(true)}>
          <Plus size={19} />
          Add item<span>⌘ K</span>
        </button>
        <div className="sidebar-divider" />
        <div className="sidebar-shortcuts">
          <button onClick={() => life('Inbox')}>
            <Inbox size={18} />
            Inbox
          </button>
          <button onClick={() => life('Important Dates')}>
            <CalendarDays size={18} />
            Important dates
          </button>
          <button onClick={() => nav('Profiles')}>
            <SlidersHorizontal size={18} />
            Profiles & suggestions
          </button>
        </div>
        <div className="sidebar-bottom">
          <button onClick={() => nav('Settings')}>
            <Settings size={18} />
            Settings
          </button>
          <div className="local-label">Stored on this device</div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button className="mobile-brand" aria-label="Steward home" onClick={() => nav('Today')}>
            <img src="/brand/fold.png" className="fold-logo" alt="" />
            <span>Steward</span>
          </button>
          <span className="desktop-page-label">
            {view === 'Profiles' ? 'Profiles & suggestions' : view}
          </span>
          <div className="topbar-right">
            {Capacitor.getPlatform() !== 'ios' && (
              <span className="preview-badge">Browser development preview</span>
            )}
            <button className="icon-button" onClick={() => nav('Settings')} aria-label="Settings">
              <Settings size={21} />
            </button>
          </div>
        </header>
        <main className="main-content" id="main">
          <div key={view === 'My Life' ? view + lifeKey : view} className="page-content">
            {view === 'Today' && (
              <Today
                navigate={nav}
                onAdd={() => setQuick(true)}
                onDates={() => life('Important Dates')}
              />
            )}
            {view === 'My Life' && (
              <Life initialView={lifeKey} onProfiles={() => nav('Profiles')} />
            )}
            {view === 'Prayer' && <Prayer onBack={() => nav('Today')} />}
            {view === 'Settings' && (
              <SettingsView
                onBack={() => nav('Today')}
                onOnboard={() => setWelcome(true)}
                onProfiles={() => nav('Profiles')}
              />
            )}
            {view === 'Calendar' && <CalendarView onBack={() => nav('Today')} />}
            {view === 'Profiles' && (
              <Profiles
                onBack={() => life('')}
                onVehicles={() => life('Vehicles')}
                onPeople={() => life('People')}
              />
            )}
          </div>
        </main>
      </div>
      <button className="floating-add" aria-label="Quick Add" onClick={() => setQuick(true)}>
        <Plus size={25} />
      </button>
      <nav className="bottom-nav" aria-label="Main navigation">
        {tabs.map(([name, Icon]) => (
          <button
            key={name}
            className={view === name ? 'active' : ''}
            aria-current={view === name ? 'page' : undefined}
            onClick={() => {
              setLifeKey('');
              nav(name);
            }}
          >
            <Icon size={22} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <KeyboardAdd onAdd={() => setQuick(true)} />
      {quick && <QuickAdd onClose={() => setQuick(false)} />}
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
function Today({
  navigate,
  onAdd,
  onDates,
}: {
  navigate: (v: View) => void;
  onAdd: () => void;
  onDates: () => void;
}) {
  const { data, calendar, refreshCalendar } = useSteward();
  const [expanded, setExpanded] = useState(false);
  const [overdue, setOverdue] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const today = localDate();
  const suggested = data.tasks.filter(
    (t) => t.status === 'open' && suggestionKey(t) && (!t.dueDate || t.dueDate <= today),
  );
  const tasks = [
    ...new Map(
      [...relevantTasks(data.tasks, today), ...mileageDue(data), ...suggested].map((t) => [
        t.id,
        t,
      ]),
    ).values(),
  ];
  const earlier = tasks.filter((t) => t.dueDate && t.dueDate < today);
  const current = tasks
    .filter((t) => !t.dueDate || t.dueDate >= today)
    .sort(
      (a, b) => Number(!!suggestionKey(a)) - Number(!!suggestionKey(b)) || b.priority - a.priority,
    );
  const occasions = data.occasions
    .map((occasion) => ({ occasion, date: nextOccasion(occasion, today) }))
    .filter((o) => o.date && daysBetween(today, o.date) <= 42)
    .sort((a, b) => a.date!.localeCompare(b.date!))
    .slice(0, 3);
  const minutes = Math.floor(secondsForDate(data.prayer_sessions, today) / 60);
  const events = data.settings.calendarEnabled ? eventsForDate(calendar.events, today) : [];
  return (
    <>
      <div className="today-heading">
        <div>
          <p className="date-label">
            {displayDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1>Your day</h1>
        </div>
        <button className="primary desktop-add" onClick={onAdd}>
          <Plus size={18} />
          Add
        </button>
      </div>
      <div className="today-layout">
        <div className="today-main">
          <Section
            title="Schedule"
            aside={
              <button className="text-button small" onClick={() => navigate('Calendar')}>
                Calendar
                <ArrowRight size={15} />
              </button>
            }
          >
            <div className="calendar-card">
              {!data.settings.calendarEnabled ? (
                <button className="calendar-connect" onClick={() => navigate('Calendar')}>
                  <CalendarDays size={23} />
                  <span>
                    <strong>Connect Apple Calendar</strong>
                    <small>
                      {calendar.supported
                        ? 'Choose which calendars to display.'
                        : 'Available in the iPhone app.'}
                    </small>
                  </span>
                  <ChevronRight size={18} />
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
                              {calendar.calendars.find((c) => c.id === e.calendarId)?.title ??
                                'Calendar'}
                              {e.location ? ` · ${e.location}` : ''}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="schedule-empty">No events scheduled today.</p>
                  )}
                  <div className="calendar-status">
                    <span>
                      {calendar.error ||
                        (calendar.lastRefreshed
                          ? `Updated ${new Date(calendar.lastRefreshed).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                          : 'Calendar has not refreshed yet.')}
                    </span>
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
                      <RefreshCw size={16} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </Section>
          <Section
            title="Things to do"
            aside={<span className="section-count">{current.length} today</span>}
          >
            <div className="today-task-card">
              {current.length ? (
                <TaskList tasks={expanded ? current : current.slice(0, 5)} />
              ) : (
                <Empty title="No tasks for today">
                  <button className="text-button center" onClick={onAdd}>
                    <Plus size={16} />
                    Add task
                  </button>
                </Empty>
              )}
              {current.length > 5 && (
                <button className="expand-button" onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Show fewer' : `Show ${current.length - 5} more`}
                  <ChevronRight size={15} />
                </button>
              )}
              {earlier.length > 0 && (
                <>
                  <button className="earlier-toggle" onClick={() => setOverdue(!overdue)}>
                    <span>
                      Earlier <small>{earlier.length}</small>
                    </span>
                    <span>
                      {overdue ? 'Hide' : 'Show'}
                      <ChevronRight size={14} />
                    </span>
                  </button>
                  {overdue && <TaskList tasks={earlier} />}
                </>
              )}
            </div>
          </Section>
          <button className="compact-prayer" onClick={() => navigate('Prayer')}>
            <Monstrance size={23} />
            <span>
              <strong>Prayer</strong>
              <small>
                {data.settings.timer
                  ? 'Timer in progress'
                  : `${minutes} of ${data.settings.prayerGoal} minutes today`}
              </small>
            </span>
            <ChevronRight size={18} />
          </button>
        </div>
        <aside className="today-aside">
          <Section title="Upcoming dates">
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
                          : `In ${daysBetween(today, date!)} days`}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p className="small muted">No important dates in the next six weeks.</p>
              )}
              <button className="text-button small" onClick={onDates}>
                Manage dates
                <ArrowRight size={15} />
              </button>
            </div>
          </Section>
          <button className="profiles-shortcut" onClick={() => navigate('Profiles')}>
            <SlidersHorizontal size={21} />
            <span>
              <strong>Profiles & suggestions</strong>
              <small>Vehicle, home, pet and family tasks</small>
            </span>
            <ChevronRight size={17} />
          </button>
        </aside>
      </div>
    </>
  );
}
