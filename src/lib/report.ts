// Wochenbericht, Erfolge und regelbasierter Coach – ausschließlich aus gespeicherten Daten.
import { findExercise } from '../data/exercises';
import { addDays, diffDays, weekday, weekStart, weekDays } from './date';
import { dayTotals } from './nutrition';
import { averageRecovery, averageSleep, recoveryScore } from './recovery';
import {
  completedStrengthSessions,
  lastLog,
  newRecordsIn,
  personalRecords,
  planForDate,
  progressionFor,
  sessionDurationMs,
  topWeight,
  type PR,
} from './training';
import type { AppData, DateKey } from './types';
import { kcalAdvice, latestWeight, sortedWeights, weekAverage } from './weight';

export interface WeekReport {
  monday: DateKey;
  sunday: DateKey;
  avgWeight: number | null;
  weightChange: number | null;
  avgKcal: number | null;
  avgProtein: number | null;
  loggedDays: number;
  sessions: number;
  plannedSessions: number;
  trainingMinutes: number;
  jogMinutes: number;
  records: PR[];
  avgSleep: number | null;
  avgRecovery: number | null;
  goals: { label: string; value: string; reached: boolean }[];
  recommendations: string[];
}

/** Sonntags die laufende Woche, sonst die zuletzt abgeschlossene Woche. */
export function reportWeek(today: DateKey): DateKey {
  return weekday(today) === 0 ? weekStart(today) : addDays(weekStart(today), -7);
}

export function weekReport(data: AppData, monday: DateKey, today: DateKey): WeekReport {
  const days = weekDays(monday);
  const sunday = days[6];
  const wAvg = weekAverage(data.weights, monday);
  const prev = weekAverage(data.weights, addDays(monday, -7));
  const logged = days.map((d) => dayTotals(data.days[d])).filter((t) => t.eaten.kcal > 0);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const sessions = completedStrengthSessions(data.sessions, monday, sunday);
  const plannedSessions = days.filter(
    (d) => diffDays(d, data.settings.programStart) >= 0 && planForDate(data, d).kind === 'strength',
  ).length;
  const trainingMinutes = Math.round(sessions.reduce((a, s) => a + sessionDurationMs(s), 0) / 60000);
  const jogMinutes = Math.round(
    data.runs.filter((r) => r.date >= monday && r.date <= sunday).reduce((a, r) => a + r.durationSec, 0) / 60,
  );
  const records = sessions.flatMap((s) => newRecordsIn(s, data.sessions));
  const kcalDays = days.filter(
    (d) => dayTotals(data.days[d]).eaten.kcal >= data.settings.kcalTarget * 0.9,
  ).length;
  const proteinDays = days.filter(
    (d) => dayTotals(data.days[d]).eaten.protein >= data.settings.proteinMin,
  ).length;
  const waterDays = days.filter(
    (d) => (data.days[d]?.water ?? []).reduce((a, w) => a + w.ml, 0) >= data.settings.waterTargetMl,
  ).length;
  const avgRecovery = (() => {
    const scores = days
      .map((d) => data.days[d]?.checkin)
      .filter(Boolean)
      .map((c) => recoveryScore(c!).score);
    return avg(scores);
  })();
  const goals = [
    {
      label: 'Krafttraining',
      value: `${sessions.length} / ${plannedSessions}`,
      reached: plannedSessions > 0 && sessions.length >= plannedSessions,
    },
    { label: 'Kalorienziel erreicht', value: `${kcalDays} / 7 Tage`, reached: kcalDays >= 5 },
    { label: 'Eiweißziel erreicht', value: `${proteinDays} / 7 Tage`, reached: proteinDays >= 5 },
    { label: 'Trinkziel erreicht', value: `${waterDays} / 7 Tage`, reached: waterDays >= 5 },
  ];
  const recommendations: string[] = [];
  const advice = kcalAdvice(data, addDays(sunday, 1));
  recommendations.push(advice.message);
  if (plannedSessions && sessions.length < plannedSessions)
    recommendations.push(
      'Nicht alle Einheiten geschafft – plane feste Zeitfenster am Morgen oder verschiebe Einheiten bewusst.',
    );
  if (avgRecovery !== null && avgRecovery < 55)
    recommendations.push(
      'Die Regeneration war eher niedrig. Achte auf Schlaf und halte die Belastung nächste Woche konstant.',
    );
  if (proteinDays < 5)
    recommendations.push('Eiweiß öfter erreichen: Skyr, Quark, Eier oder Hähnchen gezielt einplanen.');
  if (logged.length < 5)
    recommendations.push('Mahlzeiten vollständiger abhaken, damit Auswertungen aussagekräftig sind.');
  return {
    monday,
    sunday,
    avgWeight: wAvg.avg,
    weightChange:
      wAvg.avg !== null && prev.avg !== null ? Math.round((wAvg.avg - prev.avg) * 100) / 100 : null,
    avgKcal: avg(logged.map((t) => t.eaten.kcal)),
    avgProtein: avg(logged.map((t) => t.eaten.protein)),
    loggedDays: logged.length,
    sessions: sessions.length,
    plannedSessions,
    trainingMinutes,
    jogMinutes,
    records,
    avgSleep: averageSleep(data.days, days),
    avgRecovery,
    goals,
    recommendations: diffDays(today, monday) < 0 ? [] : recommendations,
  };
}

// ---------- Erfolge ----------

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  check: (d: AppData) => boolean;
}

function activeDays(d: AppData): Set<DateKey> {
  const set = new Set<DateKey>();
  for (const s of d.sessions) if (s.status === 'done') set.add(s.date);
  for (const r of d.runs) set.add(r.date);
  for (const [k, day] of Object.entries(d.days)) if (day.postureDone.length || day.tasks['rest']) set.add(k);
  return set;
}

function maxStreak(dates: Set<DateKey>): number {
  const sorted = [...dates].sort();
  let best = 0;
  let cur = 0;
  let prev: DateKey | null = null;
  for (const k of sorted) {
    cur = prev && diffDays(k, prev) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = k;
  }
  return best;
}

const doneCount = (d: AppData) => d.sessions.filter((s) => s.status === 'done').length;

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_workout',
    title: 'Erstes Training',
    description: 'Die erste Einheit ist geschafft.',
    check: (d) => doneCount(d) >= 1,
  },
  {
    id: 'seven_active',
    title: 'Sieben aktive Tage',
    description: '7 Tage in Folge aktiv – Ruhetage mit Mobilisation oder Spaziergang zählen mit.',
    check: (d) => maxStreak(activeDays(d)) >= 7,
  },
  {
    id: 'ten_workouts',
    title: 'Zehn Trainingseinheiten',
    description: '10 abgeschlossene Einheiten.',
    check: (d) => doneCount(d) >= 10,
  },
  {
    id: 'thirty_workouts',
    title: '30 Trainingseinheiten',
    description: '30 abgeschlossene Einheiten.',
    check: (d) => doneCount(d) >= 30,
  },
  {
    id: 'first_kg',
    title: 'Erstes Kilogramm zugenommen',
    description: 'Wochendurchschnitt mindestens 1 kg über dem Startgewicht.',
    check: (d) => {
      const last = latestWeight(d.weights);
      return (
        !!last &&
        d.profile.startWeightKg > 0 &&
        weekAverage(d.weights, weekStart(last.date)).avg! >= d.profile.startWeightKg + 1
      );
    },
  },
  {
    id: 'kg_65',
    title: '65 kg erreicht',
    description: 'Wochendurchschnitt von 65 kg erreicht.',
    check: (d) =>
      sortedWeights(d.weights).some((w) => (weekAverage(d.weights, weekStart(w.date)).avg ?? 0) >= 65),
  },
  {
    id: 'kg_goal',
    title: 'Zielgewicht erreicht',
    description: 'Wochendurchschnitt hat das Zielgewicht erreicht.',
    check: (d) =>
      d.profile.goalWeightKg > 0 &&
      sortedWeights(d.weights).some(
        (w) => (weekAverage(d.weights, weekStart(w.date)).avg ?? 0) >= d.profile.goalWeightKg,
      ),
  },
  {
    id: 'first_pr',
    title: 'Persönlicher Trainingsrekord',
    description: 'Ein neuer Bestwert bei einer Übung.',
    check: (d) => d.sessions.some((s) => s.status === 'done' && newRecordsIn(s, d.sessions).length > 0),
  },
  {
    id: 'four_weeks',
    title: 'Vier Wochen konsequent',
    description: 'Vier Wochen in Folge mindestens so viele Einheiten wie geplant (mind. 3).',
    check: (d) => {
      const done = d.sessions.filter((s) => s.status === 'done');
      const weeks = new Map<DateKey, number>();
      for (const s of done) weeks.set(weekStart(s.date), (weeks.get(weekStart(s.date)) ?? 0) + 1);
      const need = Math.max(3, Math.min(d.settings.trainingDays.length, 5));
      const keys = [...weeks.keys()].sort();
      let streak = 0;
      let prev: DateKey | null = null;
      for (const k of keys) {
        const ok = (weeks.get(k) ?? 0) >= need;
        streak = ok ? (prev && diffDays(k, prev) === 7 ? streak + 1 : 1) : 0;
        if (streak >= 4) return true;
        prev = k;
      }
      return false;
    },
  },
];

/** Prüft Erfolge und gibt neu freigeschaltete IDs zurück. */
export function newAchievements(d: AppData): string[] {
  return ACHIEVEMENTS.filter((a) => !d.achievements[a.id] && a.check(d)).map((a) => a.id);
}

// ---------- Coach ----------

export interface CoachTip {
  id: string;
  tone: 'positiv' | 'info' | 'hinweis' | 'warnung';
  text: string;
}

export function coachTips(d: AppData, today: DateKey): CoachTip[] {
  const tips: CoachTip[] = [];
  const day = d.days[today];
  const t = dayTotals(day);
  const plan = planForDate(d, today);
  const checkin = day?.checkin;
  const rec = checkin ? recoveryScore(checkin) : null;

  if (rec?.recommendation === 'abbruch') tips.push({ id: 'warn', tone: 'warnung', text: rec.advice[0] });
  if (plan.kind === 'rest')
    tips.push({
      id: 'rest',
      tone: 'info',
      text: 'Heute ist ein Regenerationstag – lockere Bewegung und Mobilisation reichen völlig.',
    });

  if (t.eaten.kcal > 0) {
    const open = d.settings.kcalTarget - t.eaten.kcal;
    if (open > 100)
      tips.push({
        id: 'kcal',
        tone: 'info',
        text: `Du hast heute noch ungefähr ${Math.round(open / 50) * 50} kcal offen.`,
      });
    else if (open >= -150)
      tips.push({ id: 'kcal_ok', tone: 'positiv', text: 'Dein Kalorienziel für heute ist erreicht.' });
    if (t.eaten.protein >= d.settings.proteinMin)
      tips.push({ id: 'protein', tone: 'positiv', text: 'Du hast dein Eiweißziel erreicht.' });
  }

  const sleepVals = [1, 2, 3]
    .map((i) => d.days[addDays(today, -i + 1)]?.checkin?.sleepHours)
    .filter((x): x is number => x !== undefined);
  if (sleepVals.length >= 2 && sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length < 6.5)
    tips.push({
      id: 'sleep',
      tone: 'hinweis',
      text: 'Deine Schlafdauer war zuletzt zu niedrig. Plane heute etwas früher Feierabend ein.',
    });

  const advice = kcalAdvice(d, today);
  if (advice.status === 'stagnation')
    tips.push({
      id: 'stagnation',
      tone: 'hinweis',
      text: 'Dein Gewicht stagniert seit zwei Wochen. Im Fortschrittsbereich findest du einen Vorschlag.',
    });

  // Progression je Muskelgruppe über 4 Wochen
  const groups: Record<string, { up: number; total: number }> = {};
  const recent = d.sessions.filter((s) => s.status === 'done' && diffDays(today, s.date) <= 28);
  const exIds = new Set(recent.flatMap((s) => s.exercises.map((e) => e.exerciseId)));
  for (const id of exIds) {
    const ex = findExercise(id);
    if (!ex) continue;
    const now = lastLog(d.sessions, id, today);
    const before = lastLog(d.sessions, id, addDays(today, -28));
    if (!now || !before || now.session.id === before.session.id) continue;
    const g = (groups[ex.primary] ??= { up: 0, total: 0 });
    g.total++;
    const vol = (l: typeof now.log) =>
      l.sets.filter((s) => s.done).reduce((a, s) => a + s.weight * s.reps, 0);
    if (topWeight(now.log) > topWeight(before.log) || vol(now.log) > vol(before.log)) g.up++;
  }
  const names: Record<string, string> = {
    'Oberer Rücken': 'Dein Rücken',
    Latissimus: 'Dein Rücken',
    Bizeps: 'Dein Bizepstraining',
    Brust: 'Dein Brusttraining',
    'Vordere Schulter': 'Dein Schultertraining',
    'Seitliche Schulter': 'Dein Schultertraining',
    Quadrizeps: 'Dein Beintraining',
  };
  const said = new Set<string>();
  for (const [g, v] of Object.entries(groups)) {
    const label = names[g];
    if (!label || said.has(label) || v.up === 0 || v.up < v.total / 2) continue;
    said.add(label);
    tips.push({
      id: `grp_${g}`,
      tone: 'positiv',
      text: `${label} hat sich in den vergangenen vier Wochen verbessert.`,
    });
  }

  const recoveryOk = !rec || rec.recommendation === 'normal';
  if (plan.kind === 'strength') {
    for (const pe of plan.workout.exercises) {
      const p = progressionFor(d, pe.exerciseId, recoveryOk);
      if (p) {
        tips.push({
          id: `prog_${pe.exerciseId}`,
          tone: 'info',
          text: `${findExercise(pe.exerciseId)?.name}: Du hast zuletzt alle Wiederholungen erreicht. Prüfe, ob eine kleine Gewichtssteigerung sinnvoll ist.`,
        });
        break;
      }
    }
  }
  const prs = personalRecords(d.sessions);
  const freshPr = Object.values(prs).find(
    (p) => diffDays(today, p.date) <= 1 && d.sessions.filter((s) => s.status === 'done').length > 1,
  );
  if (freshPr)
    tips.push({
      id: 'pr',
      tone: 'positiv',
      text: `Neuer Bestwert: ${findExercise(freshPr.exerciseId)?.name} mit ${freshPr.weight} kg × ${freshPr.reps}.`,
    });

  const avgRec = averageRecovery(d.days, today);
  if (avgRec !== null && avgRec < 50)
    tips.push({
      id: 'rec',
      tone: 'hinweis',
      text: 'Deine Regeneration war die letzten Tage eher niedrig. Halte die Belastung konstant und schlaf ausreichend.',
    });

  return tips;
}
