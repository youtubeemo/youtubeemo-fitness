// Erinnerungen: (1) In-App-Erinnerungen, solange die App geöffnet ist,
// (2) Kalenderexport (.ics) mit Alarmen – zuverlässig auch bei geschlossener App.
// Echte Push-Benachrichtigungen bei geschlossener App würden einen Push-Server benötigen
// und sind daher bewusst nicht umgesetzt.
import { dateKey, minutesOfDay, parseTime, weekday } from './date';
import type { Reminder } from './types';

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Erinnerungen, die im aktuellen Zeitfenster fällig und heute noch nicht ausgelöst wurden. */
export function dueReminders(
  reminders: Reminder[],
  now: Date,
  fired: Record<string, string>,
  windowMin = 15,
): Reminder[] {
  const today = dateKey(now);
  const wd = weekday(today);
  const m = minutesOfDay(now);
  return reminders.filter((r) => {
    if (!r.enabled || !r.weekdays.includes(wd)) return false;
    const t = parseTime(r.time);
    return m >= t && m - t < windowMin && fired[r.id] !== today;
  });
}

function icsEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Berlin',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

export function buildIcs(reminders: Reminder[], startDate = dateKey(), stamp = new Date()): string {
  const dtstamp = stamp
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const date = startDate.replace(/-/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fitness PWA//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...VTIMEZONE,
  ];
  for (const r of reminders.filter((x) => x.enabled && x.weekdays.length)) {
    const [h, m] = r.time.split(':');
    const start = `${date}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${r.id}@fitness-pwa`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=Europe/Berlin:${start}`,
      'DURATION:PT10M',
      `RRULE:FREQ=WEEKLY;BYDAY=${r.weekdays.map((d) => DAY_CODES[d]).join(',')}`,
      `SUMMARY:${icsEscape(r.label)}`,
      'DESCRIPTION:Erinnerung aus deiner Fitness-App',
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsEscape(r.label)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export async function showLocalNotification(title: string, body: string): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, icon: './icons/icon-192.png', tag: title });
      return true;
    }
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}
