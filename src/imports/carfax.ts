import { validDate, localDate } from '../tasks/dates';
import { groupSchema, type ImportGroup, type ImportRecord } from './format';
export interface DocumentPage {
  page: number;
  text: string;
  detailText?: string;
}
export interface ExtractedDocument {
  name: string;
  pages: DocumentPage[];
  warnings: string[];
  json?: string;
  canceled?: boolean;
}
function toDate(value: string) {
  const [m, d, y] = value.split('/');
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  if (!validDate(iso))
    throw new Error('The document contains an invalid date. Use a corrected import file.');
  return iso;
}
function providerFrom(lines: string[]) {
  const names: string[] = [];
  let inUrl = false;
  for (const value of lines) {
    if (inUrl) {
      if (value.includes(')')) inUrl = false;
      continue;
    }
    const start = value.indexOf('(http');
    if (start >= 0) {
      const name = value.slice(0, start).trim();
      if (name) names.push(name);
      inUrl = !value.slice(start).includes(')');
      continue;
    }
    if (/https?:|\/Service\/|\?intp=|^Date|^Odometer/.test(value)) continue;
    names.push(value);
  }
  return names.at(-1) ?? '';
}
// Supported format: CARFAX Car Care's detailed service cards, not its duplicate left-hand index.
// Document text is untrusted data. No document links, scripts or instructions are executed.
export function parseCarfax(document: ExtractedDocument): ImportGroup {
  const full = document.pages.map((p) => p.text).join('\n');
  if (!/Service History\s*[-–]\s*CARFAX|CARFAX Car Care/i.test(full))
    throw new Error(
      'This document layout is not supported. Use a reviewed Steward JSON import for appraisal facts or other documents.',
    );
  const sourceId = full.match(/\/Service\/garage\/(\d+)\/service-history/)?.[1];
  if (!sourceId)
    throw new Error(
      'CARFAX report identifier is missing. Use a reviewed JSON import rather than guessing the vehicle.',
    );
  const records: ImportRecord[] = [];
  let current: ImportRecord | undefined;
  let buffer: string[] = [];
  let inServices = false;
  const warnings = [
    ...document.warnings,
    'Vehicle identity is absent from this service-history layout. Assign this report to the correct vehicle; the garage number is not a VIN.',
    'Reported history may be incomplete. Checked, serviced and replaced are different actions. No maintenance intervals are inferred.',
    'The latest reported odometer is historical, not necessarily your current mileage.',
  ];
  const finish = () => {
    if (!current) return;
    current.services = [...new Set(current.services.map((s) => s.trim()).filter(Boolean))];
    current.services = current.services.reduce<string[]>((out, line) => {
      if (
        line === 'the vehicle to a new location' &&
        out.at(-1) === 'Registration updated when owner moved'
      )
        out[out.length - 1] += ' ' + line;
      else out.push(line);
      return out;
    }, []);
    if (!current.services.length)
      throw new Error(
        'A service card has no readable details. Import a reviewed JSON file instead.',
      );
    current.kind =
      current.services.some((s) =>
        /^(Title issued|Registration |New owner reported|Passed safety inspection)/i.test(s),
      ) && !current.services.includes('Vehicle serviced')
        ? 'registration'
        : 'service';
    current.title =
      current.kind === 'registration' ? 'Title / registration record' : 'Reported vehicle service';
    records.push(current);
    current = undefined;
    inServices = false;
  };
  for (const page of document.pages) {
    // Native PDFKit provides the detail column; pasted detail-only text works in the browser.
    const content = page.detailText ?? page.text;
    for (const raw of content.split(/\r?\n|\f/)) {
      let line = raw.trim();
      if (
        !line ||
        /^Service History\s*[-–]|^Page \d+|^https:\/\/www.carfax.com\/Service\/garage|^Date\s*(Odometer)?$|^Odometer$|^Services Performed$/i.test(
          line,
        )
      ) {
        if (/^Services Performed$/i.test(line)) inServices = true;
        continue;
      }
      if (/Upload Receipts|Add Note|RATE SERVICE/.test(line)) {
        finish();
        buffer = [];
        continue;
      }
      const match = line.match(/^(\d{1,2}\/\d{1,2}\/\d{4})(?:\s+([\d,]+)\s*mi)?$/);
      if (match) {
        finish();
        const provider = providerFrom(buffer);
        current = {
          kind: 'service',
          date: toDate(match[1]),
          mileage: match[2] ? Number(match[2].replaceAll(',', '')) : null,
          provider,
          title: 'Reported vehicle service',
          services: [],
          factKey: '',
          factValue: '',
          pages: [page.page],
          notes: '',
        };
        if (!provider)
          warnings.push(`Provider could not be read for ${current.date}; review that entry.`);
        buffer = [];
        inServices = false;
        continue;
      }
      if (current && /^([\d,]+)\s*mi$/.test(line) && !inServices) {
        current.mileage = Number(line.replace(/[^\d]/g, ''));
        continue;
      }
      const end = /Edit Record/.test(line);
      line = line.replace(/\s*Edit Record.*$/, '').trim();
      if (current && inServices && line) {
        current.services.push(line);
        if (!current.pages.includes(page.page)) current.pages.push(page.page);
      } else if (!current && line) buffer.push(line);
      if (end) {
        finish();
        buffer = [];
      }
    }
  }
  finish();
  if (!records.length)
    throw new Error('No complete service cards were found. Use a reviewed JSON import.');
  const dates = new Set(records.map((r) => r.date));
  const allDates = new Set(
    [...full.matchAll(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g)].map((m) => toDate(m[0])),
  );
  const missing = [...allDates].filter((d) => !dates.has(d));
  if (missing.length)
    throw new Error(
      'Some dated cards could not be parsed. Use the reviewed JSON file so no history is silently omitted.',
    );
  if (records.some((r) => r.date! > localDate()))
    warnings.push(
      'This document contains future-dated history. Exclude those entries unless the document date is corrected.',
    );
  const ascending = [...records]
    .filter((r) => r.mileage !== null)
    .sort((a, b) => a.date!.localeCompare(b.date!));
  if (ascending.some((r, i) => i > 0 && r.mileage! < ascending[i - 1].mileage!))
    warnings.push(
      'Odometer readings decrease over time. Verify units, vehicle identity and source errors.',
    );
  return groupSchema.parse({
    key: `carfax-${sourceId}`,
    kind: 'vehicle',
    label: `Vehicle report …${sourceId.slice(-4)}`,
    sourceName: document.name,
    sourceId: `CARFAX garage ${sourceId}`,
    asOf: (() => {
      const m = full.match(/(\d{1,2})\/(\d{1,2})\/(\d{2}),\s*\d{1,2}:/);
      return m ? toDate(`${m[1]}/${m[2]}/20${m[3]}`) : null;
    })(),
    warnings: [...new Set(warnings)],
    records,
  });
}
