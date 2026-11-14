import data from './us-2026.json';
export const readingsUrl = 'https://bible.usccb.org/daily-bible-reading';
const dates = new Map(data.entries.map((e) => [e.date, e]));
export function observance(date: string) {
  return dates.get(date) ?? null;
}
export const provenance = {
  source: data.source,
  jurisdiction: data.jurisdiction,
  year: data.year,
  version: data.dataVersion,
  verifiedAt: data.verificationDate,
  method: data.verificationMethod,
};
