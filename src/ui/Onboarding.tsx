import { useState } from 'react';
import { ArrowRight, ShieldCheck, Heart, CalendarDays, Cross, Leaf, Check } from 'lucide-react';
import { useSteward } from './context';
import { Modal, Field, LifeIcon } from './components';
import { newOccasion, reconcilePreparations } from '../occasions/service';
export function Onboarding({ onClose }: { onClose: () => void }) {
  const { data, run, calendar, busy, saveSettings } = useSteward();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const titles = [
    'A little attention.\nA life well cared for.',
    'Make room for your life.',
    'Remember their days.',
    'A window into your calendar.',
    'Begin with a quiet moment.',
    'A simple place to begin.',
  ];
  const icons = [Leaf, Heart, CalendarDays, CalendarDays, Cross, Check];
  const Icon = icons[step];
  const finish = async () => {
    if (await saveSettings({ ...data.settings, onboarded: true })) onClose();
  };
  return (
    <Modal title="Welcome to Steward" onClose={() => void finish()}>
      <div className="onboarding">
        <div className="onboard-art">
          <Icon size={42} strokeWidth={1} />
          <span className="art-orbit orbit-one" />
          <span className="art-orbit orbit-two" />
        </div>
        <span className="eyebrow">
          {step === 0 ? 'A QUIETER KIND OF APP' : `YOUR STEWARD · ${step + 1} OF 6`}
        </span>
        <h2>{titles[step]}</h2>
        {step === 0 && (
          <>
            <p>
              Care for the people, possessions, and responsibilities entrusted to you. One
              thoughtful moment at a time.
            </p>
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
                Calendar access is available in the iPhone app. No permission is requested in this
                browser preview.
              </p>
            )}
          </>
        )}
        {step === 4 && (
          <>
            <p>
              A little dependable time with God. Begin with fifteen minutes, and choose a goal that
              suits this season of life.
            </p>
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
              Reminders are optional and can be enabled in Settings later.
            </p>
          </>
        )}
        {step === 5 && (
          <p>
            You don’t need to organize your whole life today. Add one thing, remember someone, or
            make a little room for prayer.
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
          {step === 0 ? 'Make a little room' : step === 5 ? 'Open Today' : 'Continue'}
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
