// Regenerations-Check-in: einfache, nachvollziehbare Punktwertung – keine medizinische Diagnose.
import { addDays } from './date';
import type { AppData, Checkin, DateKey } from './types';

export interface RecoveryResult {
  score: number; // 0–100
  level: 'gut' | 'mittel' | 'schlecht';
  recommendation: 'normal' | 'leichter' | 'ruhetag' | 'abbruch';
  title: string;
  advice: string[];
}

export const WARNING_TEXT =
  'Bei Brustschmerzen, starker Atemnot, Schwindel oder Ohnmacht: Training sofort abbrechen. Bei anhaltenden oder starken Beschwerden ärztliche Hilfe holen – im Notfall 112 wählen.';

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function recoveryScore(c: Checkin): RecoveryResult {
  if (c.warning) {
    return {
      score: 0,
      level: 'schlecht',
      recommendation: 'abbruch',
      title: 'Heute kein Training',
      advice: [WARNING_TEXT],
    };
  }
  const sleep = clamp((c.sleepHours - 4) / 4, 0, 1); // 4 h = 0, ≥ 8 h = 1
  const parts = [
    sleep * 25,
    ((c.sleepQuality - 1) / 4) * 15,
    ((c.energy - 1) / 4) * 20,
    ((5 - c.soreness) / 4) * 15,
    ((5 - c.stress) / 4) * 10,
    ((c.motivation - 1) / 4) * 10,
    c.pain ? 0 : 5,
  ];
  const score = Math.round(parts.reduce((a, b) => a + b, 0));
  const advice: string[] = [];
  if (c.sleepHours < 6)
    advice.push('Weniger als 6 Stunden Schlaf – heute eher leichter trainieren und früher ins Bett.');
  if (c.soreness >= 4)
    advice.push('Starker Muskelkater: betroffene Muskelgruppen schonen, lockere Bewegung hilft.');
  if (c.pain)
    advice.push(
      'Schmerzen gemeldet: schmerzende Bereiche nicht belasten. Bei anhaltenden Schmerzen ärztlich oder physiotherapeutisch abklären lassen.',
    );
  if (c.stress >= 4)
    advice.push('Hoher Stress: ein kürzeres Training oder ein Spaziergang kann sinnvoller sein.');

  if (score < 45) {
    return {
      score,
      level: 'schlecht',
      recommendation: 'ruhetag',
      title: 'Ruhetag oder Spaziergang empfohlen',
      advice: [...advice, 'Regeneration ist Teil des Plans – ein Ruhetag hat keine negativen Folgen.'],
    };
  }
  if (score < 65 || c.pain) {
    return {
      score,
      level: 'mittel',
      recommendation: 'leichter',
      title: 'Leichteres Training empfohlen',
      advice: [...advice, 'Vorschlag: je Übung einen Satz weniger und 2–3 Wiederholungen in Reserve lassen.'],
    };
  }
  return {
    score,
    level: 'gut',
    recommendation: 'normal',
    title: 'Gut erholt',
    advice: advice.length ? advice : ['Normales Training nach Plan.'],
  };
}

export function averageRecovery(days: AppData['days'], today: DateKey, n = 7): number | null {
  const scores: number[] = [];
  for (let i = 0; i < n; i++) {
    const c = days[addDays(today, -i)]?.checkin;
    if (c) scores.push(recoveryScore(c).score);
  }
  return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
}

export function averageSleep(days: AppData['days'], dates: DateKey[]): number | null {
  const vals = dates
    .map((d) => days[d]?.checkin?.sleepHours)
    .filter((x): x is number => typeof x === 'number');
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}
