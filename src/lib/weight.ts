// Gewichtsstatistik und regelbasierte Kalorienanpassung (keine KI, keine automatischen Änderungen).
import { addDays, weekStart } from './date';
import { dayTotals } from './nutrition';
import type { AppData, DateKey, WeightEntry } from './types';

export function sortedWeights(w: WeightEntry[]): WeightEntry[] {
  return [...w].sort((a, b) => a.date.localeCompare(b.date));
}

export function latestWeight(w: WeightEntry[]): WeightEntry | undefined {
  return sortedWeights(w).at(-1);
}

export function averageBetween(
  w: WeightEntry[],
  from: DateKey,
  to: DateKey,
): { avg: number | null; count: number } {
  const vals = w.filter((x) => x.date >= from && x.date <= to).map((x) => x.kg);
  if (!vals.length) return { avg: null, count: 0 };
  return { avg: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100, count: vals.length };
}

export function weekAverage(w: WeightEntry[], monday: DateKey) {
  return averageBetween(w, monday, addDays(monday, 6));
}

export function monthAverage(w: WeightEntry[], today: DateKey) {
  return averageBetween(w, addDays(today, -29), today);
}

/** Wochendurchschnitte (Mo–So) für Diagramme. */
export function weeklySeries(w: WeightEntry[]): { week: DateKey; avg: number; count: number }[] {
  const map = new Map<DateKey, number[]>();
  for (const e of w) {
    const k = weekStart(e.date);
    map.set(k, [...(map.get(k) ?? []), e.kg]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, vals]) => ({
      week,
      avg: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100,
      count: vals.length,
    }));
}

export function goalProgress(start: number, current: number | undefined, goal: number): number {
  if (!current || !goal || goal === start) return 0;
  return Math.max(0, Math.min(1, (current - start) / (goal - start)));
}

export interface KcalAdvice {
  status:
    | 'zu_wenig_daten'
    | 'erfassung'
    | 'im_ziel'
    | 'stagnation'
    | 'zu_schnell'
    | 'zu_langsam'
    | 'entschieden';
  message: string;
  rate?: number;
  delta?: number;
}

const MIN_WEIGHINS = 4;

/**
 * Wöchentliche Prüfung anhand der letzten vollständigen Wochen (Mo–So):
 * - Zu wenige Messwerte → keine Empfehlung
 * - Zunahme im Zielbereich → beibehalten
 * - ≥ 2 Wochen Stagnation trotz ausreichender Ernährung → +100–150 kcal vorschlagen
 * - ≥ 2 Wochen deutlich zu schnell → moderat −100 kcal vorschlagen
 * Kein automatischer Kalorienabbau; jede Änderung muss bestätigt werden.
 */
export function kcalAdvice(
  data: Pick<AppData, 'weights' | 'days' | 'settings' | 'decisions'>,
  today: DateKey,
): KcalAdvice {
  const s = data.settings;
  const thisWeek = weekStart(today);
  const w1 = addDays(thisWeek, -7);
  const w2 = addDays(thisWeek, -14);
  const w3 = addDays(thisWeek, -21);
  const a1 = weekAverage(data.weights, w1);
  const a2 = weekAverage(data.weights, w2);
  const a3 = weekAverage(data.weights, w3);
  if (a1.count < MIN_WEIGHINS || a2.count < MIN_WEIGHINS || a1.avg === null || a2.avg === null) {
    return {
      status: 'zu_wenig_daten',
      message: `Für eine Empfehlung werden in den letzten zwei vollständigen Wochen jeweils mindestens ${MIN_WEIGHINS} Gewichtsmessungen benötigt (aktuell ${a2.count} und ${a1.count}).`,
    };
  }
  const rate1 = Math.round((a1.avg - a2.avg) * 100) / 100;
  const decided = data.decisions.find((d) => d.kind === 'kcal' && d.date >= thisWeek);
  if (decided) {
    return {
      status: 'entschieden',
      rate: rate1,
      message: `Diese Woche bereits geprüft (${decided.accepted ? 'Änderung übernommen' : 'beibehalten'}).`,
    };
  }
  const adequate = (monday: DateKey) => {
    let ok = 0;
    for (let i = 0; i < 7; i++) {
      const t = dayTotals(data.days[addDays(monday, i)]);
      if (t.eaten.kcal >= s.kcalTarget * 0.9) ok++;
    }
    return ok >= 5;
  };
  const min = s.weeklyGainMinKg;
  const max = s.weeklyGainMaxKg;
  const rate2 =
    a3.count >= MIN_WEIGHINS && a3.avg !== null ? Math.round((a2.avg - a3.avg) * 100) / 100 : null;
  const fmt = (n: number) =>
    `${n > 0 ? '+' : ''}${n.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg`;

  if (rate1 >= min - 0.05 && rate1 <= max + 0.1) {
    return {
      status: 'im_ziel',
      rate: rate1,
      message: `Zunahme ${fmt(rate1)} pro Woche – im Zielbereich. Kalorien beibehalten.`,
    };
  }
  if (rate1 < 0.1 && rate2 !== null && rate2 < 0.1) {
    if (!adequate(w1) || !adequate(w2)) {
      return {
        status: 'erfassung',
        rate: rate1,
        message:
          'Das Gewicht stagniert, aber an weniger als 5 Tagen pro Woche wurde das Kalorienziel erreicht bzw. vollständig erfasst. Erst das aktuelle Ziel konsequent erreichen, dann neu prüfen.',
      };
    }
    const delta = rate1 <= 0 ? 150 : 100;
    return {
      status: 'stagnation',
      rate: rate1,
      delta,
      message: `Gewicht stagniert seit zwei Wochen (${fmt(rate2)} und ${fmt(rate1)}) trotz ausreichender Ernährung. Vorschlag: +${delta} kcal pro Tag.`,
    };
  }
  if (rate1 > max + 0.2 && rate2 !== null && rate2 > max + 0.2) {
    return {
      status: 'zu_schnell',
      rate: rate1,
      delta: -100,
      message: `Zunahme seit zwei Wochen deutlich schneller als geplant (${fmt(rate2)} und ${fmt(rate1)}). Vorschlag: moderat −100 kcal pro Tag.`,
    };
  }
  return {
    status: 'zu_langsam',
    rate: rate1,
    message: `Veränderung ${fmt(rate1)} pro Woche. Noch keine Anpassung – kurzfristige Schwankungen sind normal. Erneute Prüfung nächste Woche.`,
  };
}
