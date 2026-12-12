import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData } from '../../src/lib/defaults';
import { addDays } from '../../src/lib/date';
import {
  alternativesFor,
  makeExerciseLog,
  newRecordsIn,
  personalRecords,
  phaseSuggestion,
  planForDate,
  programWeek,
  progressionFor,
  resolveExerciseId,
  sessionDurationMs,
  sessionVolume,
  suggestedWeight,
} from '../../src/lib/training';
import { EXERCISES } from '../../src/data/exercises';
import { allWorkouts } from '../../src/data/program';
import type { AppData, WorkoutSession } from '../../src/lib/types';

function data(start = '2026-12-14'): AppData {
  const d = createInitialData(start);
  d.settings.programStart = start;
  return d;
}

function session(
  date: string,
  exerciseId: string,
  sets: [number, number, number?][],
  extra: Partial<WorkoutSession> = {},
): WorkoutSession {
  const log = makeExerciseLog(exerciseId, sets.length, 10, 12, 90, 0);
  log.sets = sets.map(([weight, reps, rir]) => ({ weight, reps, rir, done: true }));
  return {
    id: `${date}-${exerciseId}-${Math.random()}`,
    date,
    workoutId: 'x',
    title: 'Test',
    startedAt: `${date}T06:00:00.000Z`,
    endedAt: `${date}T07:00:00.000Z`,
    pausedMs: 0,
    status: 'done',
    exercises: [log],
    light: false,
    ...extra,
  };
}

test('Keine Langhanteln oder Kurzhanteln im Programm', () => {
  for (const e of EXERCISES) assert.ok(!/hantel/i.test(e.name + e.setup), e.id);
  for (const w of allWorkouts())
    for (const pe of w.exercises)
      assert.ok(
        EXERCISES.some((e) => e.id === pe.exerciseId),
        pe.exerciseId,
      );
});

test('Phase 1: Ganzkörper A/B an Mo/Mi/Fr, zwei Sätze, Rest = Regeneration', () => {
  const d = data('2026-12-14'); // Montag
  const mo = planForDate(d, '2026-12-14');
  const mi = planForDate(d, '2026-12-16');
  const fr = planForDate(d, '2026-12-18');
  const di = planForDate(d, '2026-12-15');
  const so = planForDate(d, '2026-12-20');
  assert.equal(mo.kind, 'strength');
  assert.equal(mo.kind === 'strength' && mo.workout.id, 'p1_a');
  assert.equal(mi.kind === 'strength' && mi.workout.id, 'p1_b');
  assert.equal(fr.kind === 'strength' && fr.workout.id, 'p1_a');
  assert.equal(di.kind, 'rest');
  assert.equal(so.kind === 'rest' && so.plan.title, 'Regeneration');
  if (mo.kind === 'strength') for (const e of mo.workout.exercises) assert.equal(e.sets, 2);
});

test('Phase 3: feste Zuordnung laut Zielplan', () => {
  const d = data('2026-12-14');
  d.settings.phase = 3;
  d.settings.trainingDays = [1, 2, 3, 5, 6];
  const titles = [
    '2027-02-15',
    '2027-02-16',
    '2027-02-17',
    '2027-02-18',
    '2027-02-19',
    '2027-02-20',
    '2027-02-21',
  ].map((k) => {
    const p = planForDate(d, k);
    return p.kind === 'strength' ? p.workout.title : p.plan.title;
  });
  assert.deepEqual(titles, [
    'Brust, Trizeps und Bauch',
    'Rücken und Bizeps',
    'Beine und Bauch',
    'Regeneration und Körperhaltung',
    'Schultern, Brust und Trizeps',
    'Rücken, Bizeps und Bauch',
    'Regeneration',
  ]);
});

test('Phase 2: Sätze steigen erst ab Woche 7', () => {
  const d = data('2026-12-14');
  d.settings.phase = 2;
  d.settings.trainingDays = [1, 2, 4, 5];
  const w5 = planForDate(d, addDays('2026-12-14', 28));
  const w7 = planForDate(d, addDays('2026-12-14', 42));
  assert.equal(w5.kind === 'strength' && w5.workout.exercises[0].sets, 2);
  assert.equal(w7.kind === 'strength' && w7.workout.exercises[0].sets, 3);
  assert.equal(programWeek(d.settings, addDays('2026-12-14', 42)), 7);
});

test('Verschiebung per Override', () => {
  const d = data('2026-12-14');
  d.workoutOverrides['2026-12-14'] = 'rest';
  d.workoutOverrides['2026-12-15'] = 'p1_a';
  assert.equal(planForDate(d, '2026-12-14').kind, 'rest');
  const t = planForDate(d, '2026-12-15');
  assert.equal(t.kind === 'strength' && t.workout.id, 'p1_a');
});

test('Nicht vorhandenes Gerät wird durch Alternative ersetzt', () => {
  const d = data();
  d.equipment.find((e) => e.id === 'pec_deck')!.status = 'nicht_vorhanden';
  const r = resolveExerciseId('reverse_fly', d.equipment);
  assert.ok(r.substituted);
  assert.notEqual(r.id, 'reverse_fly');
  const alts = alternativesFor('lat_pulldown', d.equipment, ['assisted_pullup']);
  assert.ok(alts.length >= 2);
  assert.notEqual(alts[0].id, 'assisted_pullup', 'besetztes Gerät steht hinten');
});

test('Double Progression: nur bei allen Sätzen am oberen Ende, Technik ok, Reserve, keine Schmerzen', () => {
  const d = data();
  d.sessions = [
    session('2026-12-14', 'chest_press', [
      [30, 12, 2],
      [30, 12, 1],
      [30, 12, 1],
    ]),
  ];
  const p = progressionFor(d, 'chest_press', true);
  assert.ok(p);
  assert.equal(p!.from, 30);
  assert.equal(p!.to, 32.5);
  assert.equal(progressionFor(d, 'chest_press', false), null, 'nicht bei schlechter Regeneration');

  d.sessions = [
    session('2026-12-14', 'chest_press', [
      [30, 12],
      [30, 11],
      [30, 12],
    ]),
  ];
  assert.equal(progressionFor(d, 'chest_press', true), null, 'nicht wenn ein Satz unter Max');

  d.sessions = [
    session('2026-12-14', 'chest_press', [
      [30, 12, 0],
      [30, 12, 0],
      [30, 12, 0],
    ]),
  ];
  assert.equal(progressionFor(d, 'chest_press', true), null, 'nicht ohne Reserve');

  const s = session('2026-12-14', 'chest_press', [
    [30, 12],
    [30, 12],
    [30, 12],
  ]);
  s.exercises[0].pain = true;
  d.sessions = [s];
  assert.equal(progressionFor(d, 'chest_press', true), null, 'nicht bei Schmerzen');
  s.exercises[0].pain = false;
  s.exercises[0].techniqueOk = false;
  assert.equal(progressionFor(d, 'chest_press', true), null, 'nicht bei schlechter Technik');
});

test('Bestätigte Steigerung wird als Startgewicht verwendet und nicht erneut vorgeschlagen', () => {
  const d = data();
  d.sessions = [
    session('2026-12-14', 'leg_press', [
      [60, 12],
      [60, 12],
      [60, 12],
    ]),
  ];
  d.equipment.find((e) => e.id === 'leg_press')!.incrementKg = 5;
  const p = progressionFor(d, 'leg_press', true)!;
  assert.equal(p.to, 65);
  d.targets['leg_press'] = { weight: 65, since: '2026-12-15' };
  assert.equal(suggestedWeight(d, 'leg_press'), 65);
  assert.equal(progressionFor(d, 'leg_press', true), null);
});

test('Volumen, Dauer und Rekorde', () => {
  const a = session('2026-12-14', 'lat_pulldown', [
    [40, 10],
    [40, 10],
  ]);
  const b = session('2026-12-16', 'lat_pulldown', [
    [42.5, 10],
    [40, 12],
  ]);
  b.startedAt = '2026-12-16T06:00:00.000Z';
  assert.equal(sessionVolume(a), 800);
  assert.equal(sessionDurationMs({ ...a, pausedMs: 5 * 60000 }), 55 * 60000);
  const prs = personalRecords([a, b]);
  assert.equal(prs['lat_pulldown'].weight, 42.5);
  assert.equal(newRecordsIn(b, [a, b]).length, 1);
  assert.equal(newRecordsIn(a, [a, b]).length, 0);
});

test('Phasenwechsel wird nur bei ausreichender Leistung vorgeschlagen', () => {
  const d = data('2026-12-14');
  const today = addDays('2026-12-14', 30); // Woche 5
  assert.equal(phaseSuggestion(d, today, 70), null, 'ohne Trainings kein Vorschlag');
  for (let i = 0; i < 28; i += 2) d.sessions.push(session(addDays(today, -i), 'chest_press', [[30, 10]]));
  const s = phaseSuggestion(d, today, 70);
  assert.ok(s);
  assert.equal(s!.to, 2);
  assert.equal(phaseSuggestion(d, today, 40), null, 'nicht bei schlechter Regeneration');
  assert.equal(phaseSuggestion(d, addDays('2026-12-14', 20), 70), null, 'nicht vor Woche 5');
});
