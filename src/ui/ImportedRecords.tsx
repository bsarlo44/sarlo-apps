import { useSteward } from './context';
import { Section } from './components';
export function ImportedRecords({ vehiclesOnly = false }: { vehiclesOnly?: boolean }) {
  const { data, run, busy } = useSteward();
  const records = data.imported_records
    .filter((r) => !vehiclesOnly || r.vehicleId)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  if (!records.length) return null;
  const profiles = [...data.vehicles, ...data.care_profiles];
  return (
    <Section title="Imported document records">
      <div className="stack">
        {profiles
          .filter((p) => records.some((r) => r.vehicleId === p.id || r.profileId === p.id))
          .map((p) => (
            <details className="import-history" key={p.id}>
              <summary>
                {p.name} ·{' '}
                {records.filter((r) => r.vehicleId === p.id || r.profileId === p.id).length} records
              </summary>
              <div className="stack">
                {records
                  .filter((r) => r.vehicleId === p.id || r.profileId === p.id)
                  .map((r) => (
                    <article className="import-record" key={r.id}>
                      <h3>{r.title}</h3>
                      <p>
                        {[
                          r.date,
                          r.provider,
                          r.mileage !== null ? `${r.mileage.toLocaleString()} mi` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {r.factValue && <p>{r.factValue}</p>}
                      {r.details && <p className="import-text">{r.details}</p>}
                      <small>
                        {r.sourceName} · {r.sourceRef}
                      </small>
                      <button
                        className="danger-link small"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            (repo) => repo.remove('imported_records', r),
                            'Imported entry removed. Its import key is retained to prevent accidental re-import.',
                          )
                        }
                      >
                        Remove entry
                      </button>
                    </article>
                  ))}
              </div>
            </details>
          ))}
      </div>
    </Section>
  );
}
