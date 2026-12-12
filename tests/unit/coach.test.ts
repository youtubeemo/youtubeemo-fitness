import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData } from '../../src/lib/defaults';
import { addDays, weekStart } from '../../src/lib/date';
import { kcalAdvice, goalProgress, weeklySeries } from '../../src/lib/weight';
import { recoveryScore } from '../../src/lib/recovery';
import { coachTips, newAchievements, weekReport, reportWeek } from '../../src/lib/report';
import { buildDayPlan } from '../../src/lib/nutrition';
import type { AppData, Checkin } from '../../src/lib/types';

const TODAY = '2026-12-16'; // Mittwoch

function withWeights(perWeek: number[][]): AppData {
  const d = createInitialData('2026-11-01');
  d.profile.startWeightKg = 60;
  d.profile.goalWeightKg = 70;
  const monday = weekStart(TODAY);
  perWeek.forEach((vals, wi) => {
    const start = addDays(monday, -7 * (perWeek.length - wi));
    vals.forEach((kg, i) => d.weights.push({ date: addDays(start, i), kg }));
  });
  return d;
}

function eatEverything(d: AppData, from: string, days: number) {
  for (let i = 0; i < days; i++) {
    const k = addDays(from, i);
    d.days[k] = {
      date: k,
      meals: buildDayPlan(i, d.settings).map((m) => ({ ...m, done: true })),
      extras: [],
      water: [],
      tasks: {},
      postureDone: [],
    };
  }
}

test('Zu wenige Messwerte: keine Empfehlung', () => {
  const d = withWeights([[60, 60.2], [60.1]]);
  assert.equal(kcalAdvice(d, TODAY).status, 'zu_wenig_daten');
});

test('Zunahme im Zielbereich: beibehalten', () => {
  const d = withWeights([
    [60, 60.1, 60, 60.1, 60],
    [60.2, 60.3, 60.2, 60.3, 60.25],
  ]);
  const a = kcalAdvice(d, TODAY);
  assert.equal(a.status, 'im_ziel');
  assert.equal(a.delta, undefined);
});

test('Stagnation über zwei Wochen trotz ausreichender Ernährung: +100–150 kcal', () => {
  const d = withWeights([
    [60, 60, 60, 60],
    [60, 60.1, 60, 60],
    [60, 60, 59.9, 60],
  ]);
  eatEverything(d, addDays(weekStart(TODAY), -21), 21);
  const a = kcalAdvice(d, TODAY);
  assert.equal(a.status, 'stagnation');
  assert.ok(a.delta === 100 || a.delta === 150);
});

test('Stagnation, aber Ernährung nicht erreicht: erst Ziel einhalten', () => {
  const d = withWeights([
    [60, 60, 60, 60],
    [60, 60.1, 60, 60],
    [60, 60, 59.9, 60],
  ]);
  assert.equal(kcalAdvice(d, TODAY).status, 'erfassung');
});

test('Deutlich zu schnelle Zunahme: moderate Reduktion, kein aggressiver Abbau', () => {
  const d = withWeights([
    [60, 60, 60, 60],
    [60.8, 60.8, 60.8, 60.8],
    [61.6, 61.6, 61.6, 61.6],
  ]);
  const a = kcalAdvice(d, TODAY);
  assert.equal(a.status, 'zu_schnell');
  assert.equal(a.delta, -100);
});

test('Bereits entschiedene Woche wird nicht erneut vorgeschlagen', () => {
  const d = withWeights([
    [60, 60, 60, 60],
    [60, 60.1, 60, 60],
    [60, 60, 59.9, 60],
  ]);
  eatEverything(d, addDays(weekStart(TODAY), -21), 21);
  d.decisions.push({
    id: '1',
    date: TODAY,
    kind: 'kcal',
    subject: 'kcal',
    from: 2700,
    to: 2850,
    accepted: true,
    reason: '',
  });
  assert.equal(kcalAdvice(d, TODAY).status, 'entschieden');
});

test('Wochendurchschnitte und Zielfortschritt', () => {
  const d = withWeights([
    [60, 61],
    [62, 62],
  ]);
  const s = weeklySeries(d.weights);
  assert.deepEqual(
    s.map((x) => x.avg),
    [60.5, 62],
  );
  assert.equal(goalProgress(60, 65, 70), 0.5);
  assert.equal(goalProgress(60, 58, 70), 0);
});

const checkin = (c: Partial<Checkin>): Checkin => ({
  sleepHours: 8,
  sleepQuality: 4,
  energy: 4,
  soreness: 2,
  stress: 2,
  pain: false,
  painNote: '',
  motivation: 4,
  warning: false,
  savedAt: '',
  ...c,
});

test('Regeneration: gut, leichter, Ruhetag, Abbruch', () => {
  assert.equal(recoveryScore(checkin({})).recommendation, 'normal');
  assert.equal(
    recoveryScore(checkin({ sleepHours: 5.5, energy: 3, soreness: 4 })).recommendation,
    'leichter',
  );
  assert.equal(
    recoveryScore(
      checkin({ sleepHours: 4, sleepQuality: 1, energy: 1, soreness: 5, stress: 5, motivation: 1 }),
    ).recommendation,
    'ruhetag',
  );
  assert.equal(recoveryScore(checkin({ pain: true })).recommendation, 'leichter');
  const w = recoveryScore(checkin({ warning: true }));
  assert.equal(w.recommendation, 'abbruch');
  assert.match(w.advice[0], /112/);
});

test('Coach nutzt nur echte Daten (leer = keine erfundenen Fortschritte)', () => {
  const d = createInitialData('2026-12-14');
  const tips = coachTips(d, TODAY);
  assert.ok(!tips.some((t) => /verbessert|Bestwert|Eiweißziel erreicht/.test(t.text)));
});

test('Coach meldet offene Kalorien aus abgehakten Mahlzeiten', () => {
  const d = createInitialData('2026-12-14');
  const meals = buildDayPlan(0, d.settings);
  meals[0].done = true;
  meals[1].done = true;
  d.days[TODAY] = { date: TODAY, meals, extras: [], water: [], tasks: {}, postureDone: [] };
  assert.ok(coachTips(d, TODAY).some((t) => /noch ungefähr \d+ kcal offen/.test(t.text)));
});

test('Wochenbericht: Sonntag = laufende Woche, sonst Vorwoche', () => {
  assert.equal(reportWeek('2026-12-20'), '2026-12-14');
  assert.equal(reportWeek('2026-12-16'), '2026-12-07');
  const d = withWeights([[60, 60.2, 60.4, 60.2]]);
  const r = weekReport(d, '2026-12-07', TODAY);
  assert.equal(r.avgWeight, 60.2);
  assert.equal(r.sessions, 0);
});

test('Erfolge werden nur bei erfüllten Bedingungen freigeschaltet', () => {
  const d = createInitialData('2026-12-14');
  assert.deepEqual(newAchievements(d), []);
  d.profile.startWeightKg = 60;
  d.weights.push({ date: '2026-12-14', kg: 61.2 });
  assert.ok(newAchievements(d).includes('first_kg'));
  assert.ok(!newAchievements(d).includes('kg_65'));
});
