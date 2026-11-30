import { BookOpen } from 'lucide-react';
import { observance, readingsUrl } from '../liturgy/service';
export function PrayerLiturgy({ date }: { date: string }) {
  const day = observance(date);
  return (
    <section className="prayer-liturgy" aria-label="Liturgy">
      <div className="prayer-liturgy-heading">
        <h2>Liturgy</h2>
        <span>
          {day ? [day.season, day.rank].filter(Boolean).join(' · ') : 'Calendar unavailable'}
        </span>
      </div>
      <h3>{day?.title ?? 'Observance unavailable'}</h3>
      <a className="prayer-readings" href={readingsUrl} target="_blank" rel="noreferrer">
        <BookOpen size={18} />
        Mass readings
      </a>
    </section>
  );
}
