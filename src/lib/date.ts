// Kalendertage werden konsequent in der Zeitzone Europe/Berlin bestimmt.
// Datumsarithmetik erfolgt auf reinen Datumsschlüsseln (YYYY-MM-DD) in UTC, damit
// Sommer-/Winterzeitwechsel keine Tage verschieben.
import type { DateKey } from './types';

export const TIME_ZONE = 'Europe/Berlin';

const keyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const timeFmt = new Intl.DateTimeFormat('de-DE', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' });

/** Berliner Kalendertag eines Zeitpunkts. */
export function dateKey(at: Date = new Date()): DateKey {
  return keyFmt.format(at);
}

/** Uhrzeit HH:MM in Berlin. */
export function timeOf(at: Date | string): string {
  return timeFmt.format(typeof at === 'string' ? new Date(at) : at);
}

export function hourOf(at: Date = new Date()): number {
  return Number(hourFmt.format(at)) % 24;
}

/** Minuten seit Mitternacht (Berlin). */
export function minutesOfDay(at: Date = new Date()): number {
  const [h, m] = timeOf(at).split(':').map(Number);
  return h * 60 + m;
}

function toUtc(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(d: Date): DateKey {
  return d.toISOString().slice(0, 10);
}

export function isDateKey(v: unknown): v is DateKey {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return fromUtc(toUtc(v)) === v;
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = toUtc(key);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

export function diffDays(a: DateKey, b: DateKey): number {
  return Math.round((toUtc(a).getTime() - toUtc(b).getTime()) / 86400000);
}

/** Wochentag 0 = Sonntag … 6 = Samstag. */
export function weekday(key: DateKey): number {
  return toUtc(key).getUTCDay();
}

/** Montag der Woche (ISO-Woche). */
export function weekStart(key: DateKey): DateKey {
  const wd = weekday(key);
  return addDays(key, wd === 0 ? -6 : 1 - wd);
}

export function weekDays(monday: DateKey): DateKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function range(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let k = from; diffDays(to, k) >= 0; k = addDays(k, 1)) out.push(k);
  return out;
}

export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

export function formatLong(key: DateKey): string {
  const [y, m, d] = key.split('-').map(Number);
  return `${WEEKDAYS[weekday(key)]}, ${d}. ${MONTHS[m - 1]} ${y}`;
}

export function formatShort(key: DateKey): string {
  const [, m, d] = key.split('-').map(Number);
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.`;
}

export function formatDate(key: DateKey): string {
  const [y, m, d] = key.split('-').map(Number);
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
}

export function greeting(at: Date = new Date()): string {
  const h = hourOf(at);
  if (h < 5) return 'Gute Nacht';
  if (h < 11) return 'Guten Morgen';
  if (h < 17) return 'Hallo';
  if (h < 22) return 'Guten Abend';
  return 'Gute Nacht';
}

export function parseTime(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${m}:${String(r).padStart(2, '0')}`;
}
