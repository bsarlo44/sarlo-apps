export const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export function validDate(date: string) {
  if (!datePattern.test(date)) return false;
  const d = new Date(date + 'T12:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === date;
}
export function localDate(now: Date = new Date(), timeZone?: string) {
  const f = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  const parts = f.formatToParts(now);
  return `${parts.find((p) => p.type === 'year')!.value}-${parts.find((p) => p.type === 'month')!.value}-${parts.find((p) => p.type === 'day')!.value}`;
}
export function addDays(date: string, days: number) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
}
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1 + months, 1, 12));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
export function easter(year: number) {
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31),
    day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
export function thanksgiving(year: number) {
  const first = `${year}-11-01`;
  const dow = new Date(first + 'T12:00:00Z').getUTCDay();
  return addDays(first, ((4 - dow + 7) % 7) + 21);
}
export function displayDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(
    new Date(date + 'T12:00:00Z'),
  );
}
export function parseQuickInput(input: string, today = localDate()) {
  let title = input.trim();
  let dueDate: string | null = null;
  let recurrence: number | null = null;
  let inferred = '';
  const every = title.match(/\s+every\s+(?:(\d+)\s+days?|month|week|day|year)$/i);
  if (every) {
    const word = every[0].trim().toLowerCase();
    recurrence = every[1]
      ? Number(every[1])
      : word.includes('month')
        ? 30
        : word.includes('week')
          ? 7
          : word.includes('year')
            ? 365
            : 1;
    title = title.slice(0, -every[0].length).trim();
    inferred = word;
  }
  const day = title.match(
    /\s+(today|tomorrow|next (sunday|monday|tuesday|wednesday|thursday|friday|saturday))$/i,
  );
  if (day) {
    const phrase = day[1].toLowerCase();
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    if (phrase === 'today') dueDate = today;
    else if (phrase === 'tomorrow') dueDate = addDays(today, 1);
    else {
      const current = new Date(today + 'T12:00:00Z').getUTCDay();
      dueDate = addDays(today, (weekdays.indexOf(day[2].toLowerCase()) - current + 7) % 7 || 7);
    }
    title = title.slice(0, -day[0].length).trim();
    inferred = day[1];
  }
  return { title, dueDate, recurrence, inferred };
}

export function datetimeInput(iso: string) {
  const d = new Date(iso);
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
