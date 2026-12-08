import { Capacitor } from '@capacitor/core';
import { BackupDialog } from './BackupDialog';
import { useState } from 'react';
import { ArrowRight, ShieldCheck, Heart, CalendarDays, Leaf, Check } from 'lucide-react';
import { useSteward } from './context';
import { Modal, Field, LifeIcon } from './components';
import { Monstrance } from './Monstrance';
import { newOccasion, reconcilePreparations } from '../occasions/service';
export function Onboarding({ onClose }: { onClose: () => void }) {
  const { data, run, calendar, busy, saveSettings } = useSteward();
  const [step, setStep] = useState(0);
  const [restoring, setRestoring] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  if (restoring) return <BackupDialog mode="restore" onClose={() => setRestoring(false)} />;
  const titles = [
    'Welcome to Steward',
    'Choose your areas',
    'Important dates',
    'Apple Calendar',
    'Prayer goal',
    'Ready to start',
  ];
  const icons = [Leaf, Heart, CalendarDays, CalendarDays, Monstrance, Check];
  const Icon = icons[step];
  const finish = async () => {
    if (await saveSettings({ ...data.settings, onboarded: true })) onClose();
  };
  return (
    <Modal title="Welcome to Steward" onClose={() => void finish()}>
      <div className="onboarding">
        <div className="onboard-art">
          {step === 0 ? (
            <img src={`${import.meta.env.BASE_URL}brand/fold.png`} className="onboard-logo" alt="" />
          ) : (
            <Icon size={34} strokeWidth={1.6} />
          )}
        </div>
        <span className="eyebrow">{`SETUP · ${step + 1} OF 6`}</span>
        <h2>{titles[step]}</h2>
        {step === 0 && (
          <>
            <p>
              Tasks, maintenance, important dates and prayer in one place. Your records stay on this
              device.
            </p>
            {!Capacitor.isNativePlatform() && (
              <>
                <p className="small">
                  Install on your Home Screen first, then restore your encrypted backup from the
                  iPhone app. Keep backups regularly; browser data can be cleared.
                </p>
                <button className="secondary" onClick={() => setRestoring(true)}>
                  Restore existing backup
                </button>
              </>
            )}
            <div className="privacy-callout">
              <ShieldCheck size={23} />
              <p>
                Private. Offline. No account required.
                <br />
                Your life stays on your device.
              </p>
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <p>Start with these areas. You can rename, reorder, and add more later.</p>
            <div className="onboard-areas">
              {data.categories.map((c) => (
                <label className="toggle-row" key={c.id}>
                  <span>
                    <LifeIcon name={c.icon} size={18} />
                    {c.name}
                  </span>
                  <input
                    type="checkbox"
                    checked={!c.hidden}
                    onChange={() =>
                      void run((r) =>
                        r.save('categories', {
                          ...c,
                          hidden: c.hidden ? 0 : 1,
                          revision: c.revision + 1,
                        }),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <p>
              A birthday, your wedding anniversary, or a day that means something. Start with one,
              or come back later.
            </p>
            <div className="stack">
              <Field label="Important date">
                <input
                  placeholder="Our wedding anniversary"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </Field>
              <Field label="Date">
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <button
                className="secondary"
                disabled={!title.trim() || !date || busy}
                onClick={async () => {
                  if (
                    await run(async (r) => {
                      await r.save('occasions', newOccasion(title, date));
                      await reconcilePreparations(r);
                    }, 'Important date saved.')
                  ) {
                    setTitle('');
                    setDate('');
                  }
                }}
              >
                Remember this date
              </button>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <p>
              See selected calendars alongside your responsibilities. Apple Calendar stays in
              charge, and nothing is changed without your approval.
            </p>
            {calendar.supported ? (
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  if ((await calendar.enable()) === 'granted')
                    await saveSettings({ ...data.settings, calendarEnabled: true });
                }}
              >
                {data.settings.calendarEnabled
                  ? 'Calendar enabled · choose calendars later'
                  : 'Enable Apple Calendar'}
              </button>
            ) : (
              <p className="small muted">
                Calendar access requires the native iPhone app. Use Apple Calendar separately with
                the web version.
              </p>
            )}
          </>
        )}
        {step === 4 && (
          <>
            <p>Set a daily prayer goal. The timer and manual log track your sessions.</p>
            <Field label="Daily prayer goal (minutes)">
              <input
                type="number"
                min="1"
                max="240"
                value={data.settings.prayerGoal}
                onChange={(e) => {
                  const goal = Number(e.target.value);
                  if (goal >= 1 && goal <= 240)
                    void saveSettings({ ...data.settings, prayerGoal: goal });
                }}
              />
            </Field>
            <p className="small muted">
              {Capacitor.isNativePlatform()
                ? 'Reminders are optional and can be enabled in Settings later.'
                : 'Scheduled notifications are unavailable in the web app.'}
            </p>
          </>
        )}
        {step === 5 && (
          <p>
            Add vehicle, home, pet and family profiles under My Life to populate your task list with
            relevant suggestions. You can ignore suggestions you don’t need.
          </p>
        )}
        <div className="onboard-dots" aria-label={`Step ${step + 1} of 6`}>
          {titles.map((_, i) => (
            <span key={i} className={i === step ? 'current' : ''} />
          ))}
        </div>
        <button
          className="primary full"
          disabled={busy}
          onClick={() => (step === 5 ? void finish() : setStep(step + 1))}
        >
          {step === 0 ? 'Get started' : step === 5 ? 'Open To Do' : 'Continue'}
          <ArrowRight size={18} />
        </button>
        {step < 5 && (
          <button className="text-button center" disabled={busy} onClick={() => void finish()}>
            Set up later
          </button>
        )}
      </div>
    </Modal>
  );
}
