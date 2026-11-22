import { useState } from 'react';
import { ArrowLeft, Car, House, PawPrint, Users, Plus, SlidersHorizontal } from 'lucide-react';
import { useSteward } from './context';
import { Section, Field, Modal } from './components';
import { base, type CareProfile } from '../storage/models';
import { suggestionCandidates, restoreSuggestion } from '../recommendations/service';
import { DocumentImport } from './DocumentImport';
import { ImportedRecords } from './ImportedRecords';
import { displayDate, validDate } from '../tasks/dates';

export function Profiles({
  onBack,
  onVehicles,
  onPeople,
}: {
  onBack: () => void;
  onVehicles: () => void;
  onPeople?: () => void;
}) {
  const { data, run, saveSettings, busy } = useSteward();
  const [editing, setEditing] = useState<CareProfile | null | undefined>();
  const [importing, setImporting] = useState(false);
  const candidates = suggestionCandidates(data);
  const icons = { home: House, pet: PawPrint, family: Users };
  const ignored = candidates.filter((c) => data.settings.ignoredSuggestions.includes(c.key));
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} />
        My Life
      </button>
      <div className="page-title">
        <div>
          <h1>Profiles & suggestions</h1>
          <p>Tasks based on what you own and care for.</p>
        </div>
        <SlidersHorizontal size={25} />
      </div>
      <button className="profiles-shortcut" onClick={() => setImporting(true)}>
        <Plus size={22} />
        <span>
          <strong>Import documents</strong>
          <small>Service history & reviewed home facts</small>
        </span>
      </button>
      <ImportedRecords />
      {importing && <DocumentImport onClose={() => setImporting(false)} />}
      <Section title="Marriage, family & spiritual life">
        <div className="settings-card stack">
          <p className="small muted">
            Enabled areas now feed your task list too. Choose a repeat interval, or keep prompts
            one-time. Ignore any individual suggestion to stop it.
          </p>
          {(['marriage', 'family', 'spiritual'] as const).map((kind) => (
            <Field
              key={kind}
              label={`${kind === 'marriage' ? 'Marriage' : kind === 'family' ? 'Family' : 'Spiritual life'} suggestions`}
            >
              <select
                value={data.settings.suggestionCadence[kind] ?? ''}
                disabled={busy}
                onChange={(e) =>
                  void saveSettings({
                    ...data.settings,
                    suggestionCadence: {
                      ...data.settings.suggestionCadence,
                      [kind]: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
              >
                <option value="">One-time prompts</option>
                <option value="1">Every day</option>
                <option value="7">Every week</option>
                <option value="14">Every 2 weeks</option>
                <option value="30">Every 30 days</option>
              </select>
            </Field>
          ))}
          <p className="small muted">
            Add each child in People with a Child, Son or Daughter relationship for individual time
            prompts. Turning an area off in My Life stops its suggestions. The prayer-planning
            prompt does not replace the Prayer page or add time to your log.
          </p>
          {onPeople && (
            <button className="settings-link" onClick={onPeople}>
              People & family<span>Manage →</span>
            </button>
          )}
        </div>
      </Section>
      <div className="settings-card stack">
        <label className="toggle-row">
          <span>
            Automatically add suggested tasks
            <small>New suggestions appear in Things to do. Ignore any you don’t need.</small>
          </span>
          <input
            type="checkbox"
            disabled={busy}
            checked={data.settings.automaticSuggestions}
            onChange={(e) =>
              void saveSettings({ ...data.settings, automaticSuggestions: e.target.checked })
            }
          />
        </label>
        <p className="small muted">
          Uses the bundled, source-attributed library. No profile information is uploaded. Turning
          this off stops new suggestions; existing tasks stay on your list.
        </p>
      </div>
      <Section
        title="Vehicles"
        aside={
          <button className="text-button" onClick={onVehicles}>
            Manage
            <ArrowLeft className="flip-arrow" size={15} />
          </button>
        }
      >
        <div className="stack">
          {data.vehicles.map((v) => (
            <button className="list-card" key={v.id} onClick={onVehicles}>
              <Car size={22} />
              <span>
                <h3>{v.name}</h3>
                <p>
                  {[v.year, v.make, v.model].filter(Boolean).join(' ')} ·{' '}
                  {v.mileage.toLocaleString()} mi
                </p>
                <small>
                  Odometer recorded{' '}
                  {displayDate(v.lastMileageAt.slice(0, 10), {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </small>
              </span>
            </button>
          ))}
          {!data.vehicles.length && (
            <button className="profile-add" onClick={onVehicles}>
              <Car size={22} />
              Add a vehicle
            </button>
          )}
        </div>
        <p className="small muted profile-hint">
          Tire-pressure and recall prompts use general NHTSA guidance. Add vehicle-specific mileage
          routines from your owner’s manual in My Life.
        </p>
      </Section>
      <Section
        title="Home, pets & family"
        aside={
          <button className="text-button" onClick={() => setEditing(null)}>
            <Plus size={17} />
            Profile
          </button>
        }
      >
        <div className="stack">
          {data.care_profiles.map((p) => {
            const Icon = icons[p.kind];
            return (
              <button className="list-card" key={p.id} onClick={() => setEditing(p)}>
                <Icon size={23} />
                <span>
                  <h3>{p.name}</h3>
                  <p>
                    {p.detail || p.kind}
                    {p.nextDate ? ` · Next ${displayDate(p.nextDate)}` : ''}
                    {p.repeatDays ? ` · Every ${p.repeatDays} days` : ''}
                  </p>
                </span>
              </button>
            );
          })}
          {!data.care_profiles.length && (
            <button className="profile-add" onClick={() => setEditing(null)}>
              <Plus size={21} />
              Add a home, pet or family profile
            </button>
          )}
        </div>
        <p className="small muted profile-hint">
          Home profiles add smoke-alarm checks. Pet profiles add preventive-care planning. Family
          profiles add a family activity prompt. Set your own care date and repeat interval;
          veterinary schedules are never inferred.
        </p>
      </Section>
      <Section title="Ignored suggestions">
        <div className="stack">
          {ignored.length ? (
            ignored.map((c) => (
              <div className="ignored-row" key={c.key}>
                <span>
                  <strong>{c.recommendation.title}</strong>
                  <small>{c.profileName}</small>
                </span>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() =>
                    void run((r) => restoreSuggestion(r, c.key), 'Suggestion restored.')
                  }
                >
                  Restore
                </button>
              </div>
            ))
          ) : (
            <p className="small muted">No ignored suggestions for your active profiles.</p>
          )}
        </div>
      </Section>
      {editing !== undefined && (
        <ProfileForm profile={editing} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}
function ProfileForm({ profile, onClose }: { profile: CareProfile | null; onClose: () => void }) {
  const { run, busy } = useSteward();
  const [name, setName] = useState(profile?.name ?? '');
  const [kind, setKind] = useState<CareProfile['kind']>(profile?.kind ?? 'home');
  const [detail, setDetail] = useState(profile?.detail ?? '');
  const [date, setDate] = useState(profile?.nextDate ?? '');
  const [repeat, setRepeat] = useState(profile?.repeatDays?.toString() ?? '');
  const [error, setError] = useState('');
  return (
    <Modal title={profile ? 'Edit profile' : 'Add profile'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          if (!name.trim()) return setError('Enter a profile name.');
          if (date && !validDate(date)) return setError('Choose a valid date.');
          if (
            repeat &&
            (!Number.isInteger(Number(repeat)) || Number(repeat) < 1 || Number(repeat) > 3650)
          )
            return setError('Repeat interval must be 1–3650 whole days.');
          if (
            await run(
              (r) =>
                r.save('care_profiles', {
                  ...(profile ?? base()),
                  name: name.trim(),
                  kind,
                  detail: detail.trim(),
                  nextDate: date || null,
                  repeatDays: repeat ? Number(repeat) : null,
                  revision: profile ? profile.revision + 1 : 1,
                }),
              'Profile saved. Suggestions updated.',
            )
          )
            onClose();
        }}
      >
        <Field label="Profile type">
          <select
            value={kind}
            disabled={!!profile}
            onChange={(e) => setKind(e.target.value as CareProfile['kind'])}
          >
            <option value="home">Home</option>
            <option value="pet">Pet</option>
            <option value="family">Family</option>
          </select>
        </Field>
        <Field label="Name">
          <input
            autoFocus
            value={name}
            maxLength={150}
            required
            placeholder={kind === 'home' ? 'Home' : kind === 'pet' ? 'Dog’s name' : 'Family'}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field
          label={
            kind === 'pet'
              ? 'Species / breed'
              : kind === 'home'
                ? 'Property type'
                : 'Details (optional)'
          }
        >
          <input
            value={detail}
            maxLength={300}
            placeholder={
              kind === 'pet' ? 'Dog · Labrador' : kind === 'home' ? 'House or apartment' : ''
            }
            onChange={(e) => setDetail(e.target.value)}
          />
        </Field>
        <Field
          label="Next care date (optional)"
          hint="Leave blank to see the first planning task without an imposed deadline. Changing this does not overwrite an existing task’s date."
        >
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field
          label="Repeat interval in days (optional)"
          hint={
            kind === 'home'
              ? 'Blank uses monthly smoke-alarm guidance. Enter a custom interval only when appropriate for your equipment.'
              : 'Blank creates a one-time planning task. Use the care schedule or family rhythm you choose.'
          }
        >
          <input
            type="number"
            min="1"
            max="3650"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </Field>
        <button className="primary" disabled={busy}>
          Save profile
        </button>
        {profile && (
          <button
            type="button"
            className="danger-link"
            disabled={busy}
            onClick={async () => {
              if (
                await run(
                  (r) => r.remove('care_profiles', profile),
                  'Profile removed. History kept.',
                )
              )
                onClose();
            }}
          >
            Delete profile
          </button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
