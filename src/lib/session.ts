import type { Workout } from '../data/program';
import { uid } from './id';
import { lastLog, makeExerciseLog, resolveExerciseId, suggestedWeight } from './training';
import type { AppData, DateKey, WorkoutSession } from './types';

/** Legt eine neue Einheit an: Geräte-Ersatz, Startgewichte aus Verlauf/Bestätigung, optional leichter. */
export function createSession(
  data: AppData,
  date: DateKey,
  workout: Workout,
  light: boolean,
): WorkoutSession {
  return {
    id: uid(),
    date,
    workoutId: workout.id,
    title: workout.title,
    startedAt: new Date().toISOString(),
    pausedMs: 0,
    status: 'active',
    light,
    exercises: workout.exercises.map((pe) => {
      const { id, substituted } = resolveExerciseId(pe.exerciseId, data.equipment);
      const sets = light ? Math.max(1, pe.sets - 1) : pe.sets;
      const log = makeExerciseLog(id, sets, pe.repMin, pe.repMax, pe.restSec, suggestedWeight(data, id));
      const prev = lastLog(data.sessions, id);
      if (prev) {
        const done = prev.log.sets.filter((s) => s.done);
        log.sets.forEach((s, i) => {
          const p = done[i] ?? done.at(-1);
          if (p) s.reps = Math.min(pe.repMax, Math.max(pe.repMin, p.reps));
        });
      }
      if (substituted) log.swappedFrom = pe.exerciseId;
      return log;
    }),
  };
}

export function activeSession(data: AppData): WorkoutSession | undefined {
  return data.sessions.find((s) => s.status === 'active' || s.status === 'paused');
}
