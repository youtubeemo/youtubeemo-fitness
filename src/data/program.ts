// Trainingsprogramm (≥ 90 Tage) in drei Phasen. Allgemeine Planvorlage ohne persönliche Daten.
import type { Phase } from '../lib/types';

export interface PlannedExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec?: number;
}

export interface Workout {
  id: string;
  title: string;
  focus: string;
  exercises: PlannedExercise[];
  rirTarget: string;
}

const ex = (
  exerciseId: string,
  sets: number,
  repMin: number,
  repMax: number,
  restSec?: number,
): PlannedExercise => ({
  exerciseId,
  sets,
  repMin,
  repMax,
  restSec,
});

// Phase 1 – Woche 1–4: Ganzkörper A/B, je 2 Arbeitssätze, kein Muskelversagen.
const P1: Workout[] = [
  {
    id: 'p1_a',
    title: 'Ganzkörper A',
    focus: 'Beine, Brust, Rücken, Schultern, Bauch',
    rirTarget: '2–3 Wiederholungen in Reserve',
    exercises: [
      ex('leg_press', 2, 10, 12),
      ex('chest_press', 2, 10, 12),
      ex('lat_pulldown', 2, 10, 12),
      ex('shoulder_press', 2, 10, 12),
      ex('reverse_fly', 2, 12, 15),
      ex('ab_machine', 2, 12, 15),
    ],
  },
  {
    id: 'p1_b',
    title: 'Ganzkörper B',
    focus: 'Beine, Rücken, Brust, Arme, Haltung',
    rirTarget: '2–3 Wiederholungen in Reserve',
    exercises: [
      ex('leg_curl', 2, 10, 12),
      ex('row_machine', 2, 10, 12),
      ex('incline_press', 2, 10, 12),
      ex('lateral_raise_machine', 2, 12, 15),
      ex('face_pull', 2, 12, 15),
      ex('biceps_machine', 2, 10, 12),
      ex('triceps_pushdown', 2, 10, 12),
    ],
  },
];

// Phase 2 – Woche 5–8: Oberkörper/Unterkörper. Sätze steigen langsam (Woche 5–6: 2, Woche 7–8: bis 3).
function p2(week: number): Workout[] {
  const main = week >= 7 ? 3 : 2;
  return [
    {
      id: 'p2_upper_a',
      title: 'Oberkörper A',
      focus: 'Brust, Rücken, Schultern, Arme',
      rirTarget: '1–3 Wiederholungen in Reserve',
      exercises: [
        ex('chest_press', main, 10, 12),
        ex('lat_pulldown', main, 10, 12),
        ex('shoulder_press', 2, 10, 12),
        ex('row_machine', 2, 10, 12),
        ex('reverse_fly', 2, 12, 15),
        ex('triceps_pushdown', 2, 10, 12),
        ex('biceps_machine', 2, 10, 12),
      ],
    },
    {
      id: 'p2_lower_a',
      title: 'Unterkörper A',
      focus: 'Beine und Bauch',
      rirTarget: '1–3 Wiederholungen in Reserve',
      exercises: [
        ex('leg_press', main, 10, 12),
        ex('leg_curl', main, 10, 12),
        ex('leg_extension', 2, 12, 12),
        ex('calf_machine', 2, 15, 15),
        ex('ab_machine', 2, 12, 15),
      ],
    },
    {
      id: 'p2_upper_b',
      title: 'Oberkörper B',
      focus: 'Rücken, Schultern, Brust, Arme, Haltung',
      rirTarget: '1–3 Wiederholungen in Reserve',
      exercises: [
        ex('row_machine', main, 10, 12),
        ex('incline_press', main, 10, 12),
        ex('lat_pulldown', 2, 10, 12),
        ex('lateral_raise_machine', 2, 12, 15),
        ex('face_pull', 2, 12, 15),
        ex('hammer_curl_cable', 2, 12, 12),
        ex('triceps_machine', 2, 10, 12),
      ],
    },
    {
      id: 'p2_lower_b',
      title: 'Unterkörper B',
      focus: 'Beine, unterer Rücken, Bauch',
      rirTarget: '1–3 Wiederholungen in Reserve',
      exercises: [
        ex('leg_press', main, 10, 12),
        ex('leg_curl', main, 12, 12),
        ex('calf_machine', 2, 15, 15),
        ex('back_extension_machine', 2, 12, 15),
        ex('ab_machine', 2, 12, 15),
      ],
    },
  ];
}

// Phase 3 – ab Woche 9: Zielplan (Mo, Di, Mi, Fr, Sa).
const P3: Workout[] = [
  {
    id: 'p3_chest',
    title: 'Brust, Trizeps und Bauch',
    focus: 'Brust, Trizeps, Bauch',
    rirTarget: '1–2 Wiederholungen in Reserve',
    exercises: [
      ex('chest_press', 3, 10, 12),
      ex('incline_press', 3, 10, 12),
      ex('pec_fly', 2, 12, 15),
      ex('triceps_pushdown', 3, 10, 12),
      ex('ab_machine', 3, 12, 15),
    ],
  },
  {
    id: 'p3_back',
    title: 'Rücken und Bizeps',
    focus: 'Rücken, hintere Schulter, Bizeps',
    rirTarget: '1–2 Wiederholungen in Reserve',
    exercises: [
      ex('lat_pulldown', 3, 10, 12),
      ex('row_machine', 3, 10, 12),
      ex('reverse_fly', 3, 12, 15),
      ex('biceps_machine', 3, 10, 12),
      ex('hammer_curl_cable', 2, 12, 12),
    ],
  },
  {
    id: 'p3_legs',
    title: 'Beine und Bauch',
    focus: 'Beine, Bauch',
    rirTarget: '1–2 Wiederholungen in Reserve',
    exercises: [
      ex('leg_press', 3, 10, 12),
      ex('leg_extension', 2, 12, 12),
      ex('leg_curl', 3, 12, 12),
      ex('calf_machine', 3, 15, 15),
      ex('ab_machine', 3, 12, 15),
    ],
  },
  {
    id: 'p3_shoulders',
    title: 'Schultern, Brust und Trizeps',
    focus: 'Schultern, Brust, Trizeps',
    rirTarget: '1–2 Wiederholungen in Reserve',
    exercises: [
      ex('shoulder_press', 3, 10, 12),
      ex('lateral_raise_machine', 3, 12, 15),
      ex('reverse_fly', 2, 12, 15),
      ex('chest_press', 3, 10, 12),
      ex('triceps_machine', 3, 12, 12),
    ],
  },
  {
    id: 'p3_back_b',
    title: 'Rücken, Bizeps und Bauch',
    focus: 'Rücken, Bizeps, Bauch',
    rirTarget: '1–2 Wiederholungen in Reserve',
    exercises: [
      ex('lat_pulldown', 3, 10, 12),
      ex('row_machine', 3, 10, 12),
      ex('face_pull', 2, 15, 15),
      ex('biceps_machine', 3, 10, 12),
      ex('hammer_curl_cable', 2, 12, 12),
      ex('ab_machine', 3, 12, 15),
    ],
  },
];

export const PHASE_INFO: Record<Phase, { title: string; weeks: string; perWeek: number; bullets: string[] }> =
  {
    1: {
      title: 'Phase 1 – Eingewöhnung',
      weeks: 'Woche 1–4',
      perWeek: 3,
      bullets: [
        'Drei Ganzkörper-Einheiten pro Woche',
        'Zwei Arbeitssätze pro Übung',
        'Leichte bis moderate Gewichte',
        'Technik lernen, kein Training bis zum Muskelversagen',
      ],
    },
    2: {
      title: 'Phase 2 – Aufbau',
      weeks: 'Woche 5–8',
      perWeek: 4,
      bullets: [
        'Vier Einheiten: Oberkörper/Unterkörper',
        'Zwei bis drei Arbeitssätze pro Übung',
        'Langsame Steigerung der Belastung',
      ],
    },
    3: {
      title: 'Phase 3 – Muskelaufbau',
      weeks: 'ab Woche 9',
      perWeek: 5,
      bullets: [
        'Bis zu fünf Einheiten pro Woche (optional)',
        'Fokus auf Schultern, Rücken und Arme',
        'Nur bei ausreichender Regeneration',
      ],
    },
  };

export const DEFAULT_TRAINING_DAYS: Record<Phase, number[]> = {
  1: [1, 3, 5],
  2: [1, 2, 4, 5],
  3: [1, 2, 3, 5, 6],
};

/** Liefert die Workouts einer Phase für eine Programmwoche. */
export function workoutsFor(phase: Phase, programWeek: number): Workout[] {
  if (phase === 1) return P1;
  if (phase === 2) return p2(programWeek);
  return P3;
}

export function allWorkouts(): Workout[] {
  return [...P1, ...p2(7), ...P3];
}

export function findWorkout(id: string, programWeek = 7): Workout | undefined {
  if (id.startsWith('p2_')) return p2(programWeek).find((w) => w.id === id);
  return [...P1, ...P3].find((w) => w.id === id);
}

export interface RestDayPlan {
  title: string;
  items: string[];
}

export const REST_DAY: RestDayPlan = {
  title: 'Regeneration und Körperhaltung',
  items: [
    'Lockeres Ausdauertraining oder Spaziergang (20–30 Min.)',
    'Sanfte Brustmobilisation',
    'Beweglichkeit der Brustwirbelsäule',
    'Leichte Schulterblattübungen',
    'Kein intensives Krafttraining',
  ],
};

export const SUNDAY_PLAN: RestDayPlan = {
  title: 'Regeneration',
  items: [
    'Spaziergang',
    'Leichte Mobilisation',
    'Wöchentliche Fortschrittskontrolle',
    'Vorbereitung auf die kommende Woche',
  ],
};
