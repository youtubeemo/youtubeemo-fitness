import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS } from '../../src/data/foods';
import { RECIPES, PLAN_POOLS } from '../../src/data/recipes';
import {
  buildDayPlan,
  dayTotals,
  describeAmount,
  mealNutrients,
  planIndex,
  recipeNutrients,
  scaledIngredients,
  shoppingList,
  suggestMeals,
} from '../../src/lib/nutrition';
import { estimateDish } from '../../src/data/restaurant';
import type { DayLog } from '../../src/lib/types';

const settings = { kcalTarget: 2700, excludedFoods: [] as string[] };

test('Lebensmitteldaten sind energetisch plausibel (Atwater ±20 %)', () => {
  for (const f of FOODS) {
    if (f.kcal === 0) continue;
    const atwater = f.protein * 4 + f.carbs * 4 + f.fat * 9;
    assert.ok(Math.abs(atwater - f.kcal) / f.kcal < 0.2, `${f.name}: ${atwater} vs ${f.kcal}`);
  }
});

test('Alle Rezeptzutaten existieren, kein Schweinefleisch/Alkohol', () => {
  const ids = new Set(FOODS.map((f) => f.id));
  for (const r of RECIPES) {
    for (const i of r.ingredients) assert.ok(ids.has(i.food), `${r.id}: ${i.food}`);
    assert.ok(!/\b(schwein\w*|speck|bacon|wein|bier|rum)\b/i.test(r.name + r.steps.join(' ')), r.id);
    assert.ok(r.restaurant || r.ingredients.length > 0);
  }
  for (const pool of Object.values(PLAN_POOLS))
    for (const id of pool)
      assert.ok(
        RECIPES.some((r) => r.id === id),
        id,
      );
});

test('Nährwerte werden aus Zutaten berechnet', () => {
  const r = RECIPES.find((x) => x.id === 'sn_skyr_apple')!;
  const n = recipeNutrients(r);
  // 200 g Skyr (63 kcal/100 g) + 180 g Apfel (52 kcal/100 g) = 126 + 93,6
  assert.equal(Math.round(n.kcal), 220);
  assert.equal(Math.round(n.protein * 10) / 10, 22.5);
});

test('Skalierung rundet auf 5 g und lässt Stückzutaten unverändert', () => {
  const r = RECIPES.find((x) => x.id === 'bf_yogurt_granola')!;
  const s = scaledIngredients(r, 1.13);
  assert.equal(s.find((i) => i.food === 'banana')!.g, 120);
  for (const i of s) assert.equal(i.g % 5, 0);
});

test('28 unterschiedliche Tagespläne, rechnerisch nahe am Kalorienziel', () => {
  const sigs = new Set<string>();
  for (let i = 0; i < 28; i++) {
    const meals = buildDayPlan(i, settings);
    sigs.add(meals.map((m) => m.recipeId).join('|'));
    const total = meals.reduce((a, m) => a + mealNutrients(m).kcal, 0);
    const protein = meals.reduce((a, m) => a + mealNutrients(m).protein, 0);
    assert.ok(Math.abs(total - 2700) <= 2700 * 0.08, `Plan ${i}: ${Math.round(total)} kcal`);
    assert.ok(protein >= 100, `Plan ${i}: ${Math.round(protein)} g Eiweiß`);
  }
  assert.equal(sigs.size, 28);
});

test('Ausgeschlossene Lebensmittel tauchen im Plan nicht auf', () => {
  for (let i = 0; i < 28; i++) {
    const meals = buildDayPlan(i, { kcalTarget: 2700, excludedFoods: ['sucuk', 'tuna', 'beef_mince'] });
    for (const m of meals) {
      const r = RECIPES.find((x) => x.id === m.recipeId)!;
      assert.ok(
        !r.ingredients.some((x) => ['sucuk', 'tuna', 'beef_mince'].includes(x.food)),
        `${i}: ${r.id}`,
      );
    }
  }
});

test('Planindex ist pro Tag stabil, Wochenvariante ändert den Plan', () => {
  assert.equal(planIndex('2026-12-12', {}), planIndex('2026-12-12', {}));
  assert.notEqual(planIndex('2026-12-12', {}), planIndex('2026-12-12', { '2026-12-07': 5 }));
});

test('Tagessummen: nur abgehakte Mahlzeiten zählen als gegessen, Restaurant als Bereich', () => {
  const meals = buildDayPlan(0, settings);
  const day: DayLog = { date: '2026-12-12', meals, extras: [], water: [], tasks: {}, postureDone: [] };
  assert.equal(dayTotals(day).eaten.kcal, 0);
  day.meals[0].done = true;
  assert.equal(dayTotals(day).eaten.kcal, Math.round(mealNutrients(day.meals[0]).kcal));
  const est = estimateDish({ dishId: 'doner', size: 'normal', sauces: ['garlic'], extras: [] });
  day.extras.push({
    id: 'x',
    name: est.name,
    slot: 'lunch',
    time: '',
    kcal: est.kcal,
    protein: est.protein,
    carbs: est.carbs,
    fat: est.fat,
    kcalMin: est.kcalMin,
    kcalMax: est.kcalMax,
    estimate: true,
    source: 'restaurant',
  });
  const t = dayTotals(day);
  assert.ok(t.hasEstimates);
  assert.ok(t.eatenMax - t.eatenMin >= 200);
});

test('Dönerbude: Größe, Soßen und Extras verändern die Schätzung nachvollziehbar', () => {
  const normal = estimateDish({ dishId: 'doner', size: 'normal', sauces: [], extras: [] });
  const big = estimateDish({ dishId: 'doner', size: 'gross', sauces: ['garlic'], extras: ['cheese'] });
  assert.ok(big.kcal > normal.kcal);
  assert.ok(normal.kcalMin === 550 && normal.kcalMax === 750);
  assert.equal(normal.kcal, 650);
});

test('Vorschläge passen zum Restbedarf', () => {
  const s = suggestMeals(650, 40, 'dinner', []);
  assert.equal(s.length, 3);
  for (const x of s) assert.ok(x.nutrients.kcal > 350 && x.nutrients.kcal < 950, String(x.nutrients.kcal));
  assert.equal(suggestMeals(80, 0, undefined, []).length, 0);
});

test('Einkaufsliste fasst Mengen zusammen und berücksichtigt Portionen', () => {
  const meals = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => buildDayPlan(i, settings));
  const { items, restaurantMeals } = shoppingList(meals, 1, true);
  const keys = items.map((i) => i.key);
  assert.equal(new Set(keys).size, keys.length, 'keine doppelten Einträge');
  assert.ok(!keys.some((k) => k.startsWith('rest:')));
  const double = shoppingList(meals, 2, true).items;
  const banana1 = items.find((i) => i.key === 'banana')?.grams ?? 0;
  const banana2 = double.find((i) => i.key === 'banana')?.grams ?? 0;
  assert.ok(banana2 >= banana1 * 2 - 60);
  const withRest = shoppingList(meals, 1, false);
  assert.equal(
    withRest.items.some((i) => i.key.startsWith('rest:')),
    restaurantMeals > 0,
  );
});

test('Mengenangaben unterscheiden roh/trocken/gekocht', () => {
  assert.match(describeAmount({ food: 'rice', g: 100 }), /trocken, ≈ 250 g gekocht/);
  assert.match(describeAmount({ food: 'chicken', g: 140 }), /roh, ≈ 105 g gegart/);
  assert.match(describeAmount({ food: 'egg', g: 120 }), /2 × Ei/);
});
