// Morgendliche Ausdauer: Empfehlung nach Programmwoche, Trainingstag und Regeneration.
import type { DayPlan } from './training';
import type { RecoveryResult } from './recovery';
import type { RunLog } from './types';

export interface JogPlan {
  type: 'interval' | 'jog' | 'walk' | 'none';
  minMinutes: number;
  maxMinutes: number;
  title: string;
  text: string;
  intervals?: { jogSec: number; walkSec: number; rounds: number };
}

export function jogPlan(week: number, day: DayPlan, recovery: RecoveryResult | null): JogPlan {
  if (recovery?.recommendation === 'abbruch')
    return {
      type: 'none',
      minMinutes: 0,
      maxMinutes: 0,
      title: 'Heute keine Belastung',
      text: 'Bitte ausruhen und Warnzeichen ärztlich abklären lassen.',
    };
  if (day.kind === 'rest' || recovery?.recommendation === 'ruhetag')
    return {
      type: 'walk',
      minMinutes: 20,
      maxMinutes: 30,
      title: 'Spaziergang',
      text: 'Lockeres Gehen an der frischen Luft – fördert die Regeneration.',
    };
  const legDay = day.workout.focus.includes('Beine');
  if (legDay || recovery?.recommendation === 'leichter')
    return {
      type: 'walk',
      minMinutes: 10,
      maxMinutes: 20,
      title: 'Lockeres Gehen',
      text: legDay
        ? 'Heute werden die Beine trainiert – zügiges Gehen schont die Beinmuskulatur für das Krafttraining.'
        : 'Regeneration nicht optimal – heute nur lockeres Gehen.',
    };
  if (week <= 2)
    return {
      type: 'interval',
      minMinutes: 10,
      maxMinutes: 10,
      title: 'Gehen & Joggen im Wechsel',
      text: '10 Minuten: 1 Minute lockeres Joggen, 1 Minute Gehen – 5 Runden.',
      intervals: { jogSec: 60, walkSec: 60, rounds: 5 },
    };
  if (week <= 4)
    return {
      type: 'jog',
      minMinutes: 10,
      maxMinutes: 15,
      title: 'Lockeres Joggen',
      text: '10–15 Minuten in einem Tempo, in dem du dich noch unterhalten kannst.',
    };
  return {
    type: 'jog',
    minMinutes: 15,
    maxMinutes: 20,
    title: 'Lockeres Joggen',
    text: '15–20 Minuten locker, sofern es sich gut anfühlt. Bei schweren Beinen lieber kürzer.',
  };
}

export interface RunRecords {
  longestSec?: RunLog;
  longestKm?: RunLog;
  bestPace?: RunLog;
}

export function runRecords(runs: RunLog[]): RunRecords {
  const jogs = runs.filter((r) => r.type !== 'walk');
  const rec: RunRecords = {};
  for (const r of jogs) {
    if (!rec.longestSec || r.durationSec > rec.longestSec.durationSec) rec.longestSec = r;
    if (r.distanceKm && (!rec.longestKm || r.distanceKm > (rec.longestKm.distanceKm ?? 0))) rec.longestKm = r;
    if (r.distanceKm && r.distanceKm >= 1) {
      const p = r.durationSec / r.distanceKm;
      if (!rec.bestPace || p < rec.bestPace.durationSec / (rec.bestPace.distanceKm ?? 1)) rec.bestPace = r;
    }
  }
  return rec;
}

/** Haversine-Distanz in km. */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
