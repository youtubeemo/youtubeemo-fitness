// Trainingslogik: Tagesplan, Gerätealternativen, Double Progression, Rekorde, Phasenvorschläge.
import { findExercise, getExercise, type Exercise } from '../data/exercises';
import { NO_EQUIPMENT } from '../data/equipment';
import {
  findWorkout,
  REST_DAY,
  SUNDAY_PLAN,
  workoutsFor,
  type RestDayPlan,
  type Workout,
} from '../data/program';
import { addDays, diffDays, weekday } from './date';
import type { AppData, DateKey, Equipment, ExerciseLog, Phase, Settings, WorkoutSession } from './types';

export function programWeek(settings: Pick<Settings, 'programStart'>, date: DateKey): number {
  return Math.max(1, Math.floor(diffDays(date, settings.programStart) / 7) + 1);
}

export function programDay(settings: Pick<Settings, 'programStart'>, date: DateKey): number {
  return Math.max(1, diffDays(date, settings.programStart) + 1);
}

export type DayPlan =
  | { kind: 'strength'; workout: Workout; overridden: boolean }
  | { kind: 'rest'; plan: RestDayPlan; overridden: boolean };

function countTrainingDays(days: number[], from: DateKey, to: DateKey): number {
  let n = 0;
  for (let d = from; diffDays(to, d) > 0; d = addDays(d, 1)) if (days.includes(weekday(d))) n++;
  return n;
}

/** Welches Training steht an diesem Tag an? */
export function planForDate(data: Pick<AppData, 'settings' | 'workoutOverrides'>, date: DateKey): DayPlan {
  const { settings } = data;
  const week = programWeek(settings, date);
  const override = data.workoutOverrides[date];
  if (override === 'rest')
    return { kind: 'rest', plan: weekday(date) === 0 ? SUNDAY_PLAN : REST_DAY, overridden: true };
  if (override) {
    const w = findWorkout(override, week);
    if (w) return { kind: 'strength', workout: w, overridden: true };
  }
  const days = [...settings.trainingDays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // Mo zuerst
  const wd = weekday(date);
  if (!days.includes(wd) || diffDays(date, settings.programStart) < 0) {
    return { kind: 'rest', plan: wd === 0 ? SUNDAY_PLAN : REST_DAY, overridden: false };
  }
  const workouts = workoutsFor(settings.phase, week);
  let idx: number;
  if (days.length === workouts.length) {
    idx = days.indexOf(wd); // feste Zuordnung (z. B. Phase 3: Mo, Di, Mi, Fr, Sa)
  } else {
    idx = countTrainingDays(days, settings.programStart, date) % workouts.length; // Rotation
  }
  return { kind: 'strength', workout: workouts[idx], overridden: false };
}

export function equipmentOf(ex: Exercise, equipment: Equipment[]): Equipment | undefined {
  return equipment.find((e) => e.id === ex.equipmentId);
}

export function isAvailable(ex: Exercise, equipment: Equipment[], busy: string[] = []): boolean {
  if (ex.equipmentId === NO_EQUIPMENT) return true;
  if (busy.includes(ex.equipmentId)) return false;
  const eq = equipmentOf(ex, equipment);
  return !eq || eq.status !== 'nicht_vorhanden';
}

/** Alternativen (inkl. transitive) mit Verfügbarkeit, beste zuerst. */
export function alternativesFor(exerciseId: string, equipment: Equipment[], busy: string[] = []): Exercise[] {
  const seen = new Set([exerciseId]);
  const out: Exercise[] = [];
  const queue = [...getExercise(exerciseId).alternatives];
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const ex = findExercise(id);
    if (!ex) continue;
    out.push(ex);
    queue.push(...ex.alternatives);
  }
  return out.sort(
    (a, b) => Number(isAvailable(b, equipment, busy)) - Number(isAvailable(a, equipment, busy)),
  );
}

/** Ersetzt Übungen, deren Gerät als „nicht vorhanden“ markiert ist. */
export function resolveExerciseId(
  exerciseId: string,
  equipment: Equipment[],
): { id: string; substituted: boolean } {
  const ex = getExercise(exerciseId);
  if (isAvailable(ex, equipment)) return { id: exerciseId, substituted: false };
  const alt = alternativesFor(exerciseId, equipment).find((a) => isAvailable(a, equipment));
  return alt ? { id: alt.id, substituted: true } : { id: exerciseId, substituted: false };
}

export function incrementFor(exerciseId: string, equipment: Equipment[]): number {
  const ex = getExercise(exerciseId);
  const eq = equipmentOf(ex, equipment);
  return eq && eq.incrementKg > 0 ? eq.incrementKg : 2.5;
}

/** Letzte abgeschlossene Ausführung einer Übung (vor einem Datum). */
export function lastLog(
  sessions: WorkoutSession[],
  exerciseId: string,
  before?: DateKey,
  excludeSessionId?: string,
): { session: WorkoutSession; log: ExerciseLog } | undefined {
  const sorted = [...sessions]
    .filter((s) => s.status === 'done' && s.id !== excludeSessionId && (!before || s.date <= before))
    .sort((a, b) =>
      a.date === b.date ? b.startedAt.localeCompare(a.startedAt) : b.date.localeCompare(a.date),
    );
  for (const s of sorted) {
    const log = s.exercises.find(
      (e) => e.exerciseId === exerciseId && !e.skipped && e.sets.some((x) => x.done),
    );
    if (log) return { session: s, log };
  }
  return undefined;
}

export function topWeight(log: ExerciseLog): number {
  return Math.max(0, ...log.sets.filter((s) => s.done).map((s) => s.weight));
}

/** Startgewicht für die nächste Einheit: bestätigtes Ziel > letztes Arbeitsgewicht. */
export function suggestedWeight(
  data: Pick<AppData, 'sessions' | 'targets'>,
  exerciseId: string,
): number | undefined {
  const last = lastLog(data.sessions, exerciseId);
  const target = data.targets[exerciseId];
  if (target && (!last || target.since >= last.session.date)) return target.weight;
  return last ? topWeight(last.log) : target?.weight;
}

export interface ProgressionSuggestion {
  exerciseId: string;
  from: number;
  to: number;
  reason: string;
}

/**
 * Double Progression: Erst wenn ALLE geplanten Sätze mit der maximalen Wiederholungszahl,
 * sauberer Technik, ohne Schmerzen und mit ausreichender Reserve (RIR ≥ 1, falls erfasst)
 * absolviert wurden, wird die kleinste verfügbare Steigerung empfohlen – nie automatisch.
 */
export function progressionFor(
  data: Pick<AppData, 'sessions' | 'targets' | 'equipment' | 'decisions'>,
  exerciseId: string,
  recoveryOk: boolean,
): ProgressionSuggestion | null {
  const last = lastLog(data.sessions, exerciseId);
  if (!last || !recoveryOk) return null;
  const { log, session } = last;
  const target = data.targets[exerciseId];
  if (target && target.since > session.date) return null; // bereits übernommen
  const decided = data.decisions.find(
    (d) => d.kind === 'progression' && d.subject === exerciseId && d.date >= session.date,
  );
  if (decided) return null;
  const done = log.sets.filter((s) => s.done);
  if (done.length < log.plannedSets) return null;
  if (!log.techniqueOk || log.pain) return null;
  const weight = topWeight(log);
  if (weight <= 0) return null;
  const allMax = done.slice(0, log.plannedSets).every((s) => s.reps >= log.repMax && s.weight >= weight);
  if (!allMax) return null;
  const reserveOk = done.every((s) => s.rir === undefined || s.rir >= 1);
  if (!reserveOk) return null;
  const inc = incrementFor(exerciseId, data.equipment);
  return {
    exerciseId,
    from: weight,
    to: Math.round((weight + inc) * 100) / 100,
    reason: `Alle ${log.plannedSets} Sätze mit ${log.repMax} Wiederholungen bei ${fmtKg(weight)}, saubere Technik und Reserve. Kleinste Steigerung: +${fmtKg(inc)}.`,
  };
}

export function fmtKg(n: number): string {
  return `${n.toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg`;
}

export function sessionVolume(s: WorkoutSession): number {
  return Math.round(
    s.exercises.reduce(
      (sum, e) => sum + e.sets.filter((x) => x.done).reduce((a, x) => a + x.weight * x.reps, 0),
      0,
    ),
  );
}

export function sessionDurationMs(s: WorkoutSession, now = Date.now()): number {
  const end = s.endedAt ? new Date(s.endedAt).getTime() : now;
  const pausedNow = s.pauseStartedAt ? now - new Date(s.pauseStartedAt).getTime() : 0;
  return Math.max(0, end - new Date(s.startedAt).getTime() - s.pausedMs - (s.endedAt ? 0 : pausedNow));
}

export interface PR {
  exerciseId: string;
  weight: number;
  reps: number;
  date: DateKey;
}

export function personalRecords(sessions: WorkoutSession[]): Record<string, PR> {
  const prs: Record<string, PR> = {};
  for (const s of [...sessions]
    .filter((x) => x.status === 'done')
    .sort((a, b) => a.date.localeCompare(b.date))) {
    for (const e of s.exercises) {
      for (const set of e.sets) {
        if (!set.done || set.weight <= 0) continue;
        const cur = prs[e.exerciseId];
        if (!cur || set.weight > cur.weight || (set.weight === cur.weight && set.reps > cur.reps)) {
          prs[e.exerciseId] = { exerciseId: e.exerciseId, weight: set.weight, reps: set.reps, date: s.date };
        }
      }
    }
  }
  return prs;
}

/** Neue Rekorde einer Einheit im Vergleich zu allen vorherigen. */
export function newRecordsIn(session: WorkoutSession, sessions: WorkoutSession[]): PR[] {
  const before = personalRecords(
    sessions.filter((s) => s.id !== session.id && s.date <= session.date && s.startedAt < session.startedAt),
  );
  const out: PR[] = [];
  for (const e of session.exercises) {
    let best: PR | undefined;
    for (const set of e.sets) {
      if (!set.done || set.weight <= 0) continue;
      if (!best || set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps))
        best = { exerciseId: e.exerciseId, weight: set.weight, reps: set.reps, date: session.date };
    }
    const prev = before[e.exerciseId];
    if (best && prev && (best.weight > prev.weight || (best.weight === prev.weight && best.reps > prev.reps)))
      out.push(best);
  }
  return out;
}

export function completedStrengthSessions(
  sessions: WorkoutSession[],
  from: DateKey,
  to: DateKey,
): WorkoutSession[] {
  return sessions.filter((s) => s.status === 'done' && s.date >= from && s.date <= to);
}

export interface PhaseSuggestion {
  to: Phase;
  reason: string;
}

/**
 * Phasenwechsel werden nur vorgeschlagen (nie erzwungen):
 * Phase 1 → 2 ab Woche 5, wenn in den letzten 4 Wochen ≥ 75 % der Einheiten absolviert wurden,
 * die Regeneration zuletzt nicht schlecht war und keine Schmerzen gemeldet wurden.
 * Phase 2 → 3 analog ab Woche 9.
 */
export function phaseSuggestion(
  data: Pick<AppData, 'settings' | 'sessions' | 'days' | 'decisions'>,
  today: DateKey,
  avgRecovery: number | null,
): PhaseSuggestion | null {
  const { settings } = data;
  const week = programWeek(settings, today);
  const phase = settings.phase;
  if (phase === 3) return null;
  const needWeek = phase === 1 ? 5 : 9;
  if (week < needWeek) return null;
  const recentDecline = data.decisions.find(
    (d) => d.kind === 'phase' && !d.accepted && d.from === phase && diffDays(today, d.date) < 7,
  );
  if (recentDecline) return null;
  const from = addDays(today, -28);
  const done = completedStrengthSessions(data.sessions, from, today);
  const planned = settings.trainingDays.length * 4;
  const ratio = planned ? done.length / planned : 0;
  const pain = done.some((s) => s.exercises.some((e) => e.pain));
  if (ratio < 0.75) return null;
  if (pain) return null;
  if (avgRecovery !== null && avgRecovery < 55) return null;
  const next = (phase + 1) as Phase;
  return {
    to: next,
    reason: `${done.length} von ${planned} geplanten Einheiten in den letzten 4 Wochen absolviert (${Math.round(
      ratio * 100,
    )} %), keine Schmerzmeldungen${avgRecovery !== null ? `, Regeneration im Schnitt ${avgRecovery}/100` : ''}.`,
  };
}

export function muscleVolume(sessions: WorkoutSession[], from: DateKey, to: DateKey): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) {
    if (s.status !== 'done' || s.date < from || s.date > to) continue;
    for (const e of s.exercises) {
      const ex = findExercise(e.exerciseId);
      if (!ex) continue;
      const sets = e.sets.filter((x) => x.done).length;
      out[ex.primary] = (out[ex.primary] ?? 0) + sets;
    }
  }
  return out;
}

export function makeExerciseLog(
  exerciseId: string,
  sets: number,
  repMin: number,
  repMax: number,
  restSec: number | undefined,
  startWeight: number | undefined,
): ExerciseLog {
  const ex = getExercise(exerciseId);
  return {
    exerciseId,
    plannedSets: sets,
    repMin,
    repMax,
    restSec: restSec ?? ex.restSec,
    sets: Array.from({ length: sets }, () => ({ weight: startWeight ?? 0, reps: repMin, done: false })),
    skipped: false,
    techniqueOk: true,
    pain: false,
  };
}
