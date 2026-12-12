// Ernährungslogik: Nährwertberechnung aus Zutaten, Tagesplaner, Restbedarf, Vorschläge, Einkaufsliste.
import { FOODS, getFood, type Food, type ShopCategory } from '../data/foods';
import {
  getRecipe,
  findRecipe,
  LATE_POOL,
  PLAN_POOLS,
  RECIPES,
  type Ingredient,
  type Recipe,
} from '../data/recipes';
import { diffDays, weekStart } from './date';
import { uid } from './id';
import type { AppData, DateKey, DayLog, MealSlot, PlannedMeal, Settings } from './types';

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function addN(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

export function roundN(n: Nutrients): Nutrients {
  return {
    kcal: Math.round(n.kcal),
    protein: Math.round(n.protein),
    carbs: Math.round(n.carbs),
    fat: Math.round(n.fat),
  };
}

export function foodNutrients(food: Food, grams: number): Nutrients {
  const k = grams / 100;
  return { kcal: food.kcal * k, protein: food.protein * k, carbs: food.carbs * k, fat: food.fat * k };
}

/** Rundet skalierte Mengen auf 5 g; Stückzutaten bleiben unverändert. */
export function scaledIngredients(recipe: Recipe, scale: number): Ingredient[] {
  return recipe.ingredients.map((ing) =>
    ing.fixed || scale === 1 ? { ...ing } : { ...ing, g: Math.max(5, Math.round((ing.g * scale) / 5) * 5) },
  );
}

export function recipeNutrients(recipe: Recipe, scale = 1): Nutrients {
  if (recipe.restaurant) {
    const r = recipe.restaurant;
    return { kcal: r.kcal * scale, protein: r.protein * scale, carbs: r.carbs * scale, fat: r.fat * scale };
  }
  return scaledIngredients(recipe, scale).reduce(
    (sum, ing) => addN(sum, foodNutrients(getFood(ing.food), ing.g)),
    ZERO,
  );
}

export function recipeCost(recipe: Recipe, scale = 1): number | undefined {
  if (recipe.restaurant) return undefined;
  let total = 0;
  for (const ing of scaledIngredients(recipe, scale)) {
    const food = getFood(ing.food);
    if (food.pricePerKg === undefined) return undefined;
    total += (food.pricePerKg * ing.g) / 1000;
  }
  return Math.round(total * 100) / 100;
}

export function mealNutrients(meal: PlannedMeal): Nutrients {
  const r = findRecipe(meal.recipeId);
  return r ? recipeNutrients(r, meal.scale) : ZERO;
}

export function recipeAllowed(recipe: Recipe, excluded: string[]): boolean {
  return !recipe.ingredients.some((i) => excluded.includes(i.food));
}

/** Text für eine Mengenangabe inkl. Roh-/Gekocht-Hinweis und Stückzahl. */
export function describeAmount(ing: Ingredient): string {
  const food = getFood(ing.food);
  const unit = food.unit ?? 'g';
  const extra: string[] = [];
  if (food.pieceG && food.pieceName) {
    const pieces = Math.round((ing.g / food.pieceG) * 2) / 2;
    if (pieces >= 0.5) extra.push(`≈ ${String(pieces).replace('.', ',')} × ${food.pieceName}`);
  }
  const cooked = food.cookedFactor ? Math.round((ing.g * food.cookedFactor) / 5) * 5 : 0;
  if (food.state === 'trocken') extra.push(cooked ? `trocken, ≈ ${cooked} g gekocht` : 'trocken');
  else if (food.state === 'roh')
    extra.push(cooked && food.cookedFactor !== 1 ? `roh, ≈ ${cooked} g gegart` : 'roh');
  return `${ing.g} ${unit}` + (extra.length ? ` (${extra.join(' · ')})` : '');
}

const EPOCH: DateKey = '2024-01-01';

function pickFromPool(pool: string[], index: number, excluded: string[]): string {
  for (let k = 0; k < pool.length; k++) {
    const id = pool[(((index + k) % pool.length) + pool.length) % pool.length];
    if (recipeAllowed(getRecipe(id), excluded)) return id;
  }
  // Fallback: irgendeine erlaubte Mahlzeit, notfalls die erste
  return pool[((index % pool.length) + pool.length) % pool.length];
}

/** Planvariante (0–27) eines Tages – 28 unterschiedliche Tagespläne in Rotation. */
export function planIndex(date: DateKey, variants: Record<DateKey, number>): number {
  const v = variants[weekStart(date)] ?? 0;
  return (((diffDays(date, EPOCH) + v) % 28) + 28) % 28;
}

/** Erzeugt einen Tagesplan, der rechnerisch auf das Kalorienziel skaliert ist. */
export function buildDayPlan(
  index: number,
  settings: Pick<Settings, 'kcalTarget' | 'excludedFoods'>,
): PlannedMeal[] {
  const ex = settings.excludedFoods;
  const ids: [MealSlot, string][] = [
    ['pre', pickFromPool(PLAN_POOLS.pre, index, ex)],
    ['post', pickFromPool(PLAN_POOLS.post, index, ex)],
    ['snack1', pickFromPool(PLAN_POOLS.snack1, index * 2 + 1, ex)],
    ['lunch', pickFromPool(PLAN_POOLS.lunch, index * 3 + 1, ex)],
    ['snack2', pickFromPool(PLAN_POOLS.snack2, index + 3, ex)],
    ['dinner', pickFromPool(PLAN_POOLS.dinner, index * 5 + 2, ex)],
  ];
  // Gleiches Gericht mittags und abends vermeiden
  if (ids[3][1] === ids[5][1]) ids[5][1] = pickFromPool(PLAN_POOLS.dinner, index * 5 + 3, ex);

  let meals: PlannedMeal[] = ids.map(([slot, recipeId]) => ({
    id: uid(),
    slot,
    recipeId,
    scale: 1,
    done: false,
  }));
  meals = fitToTarget(meals, settings.kcalTarget);
  const total = meals.reduce((s, m) => s + mealNutrients(m).kcal, 0);
  if (total < settings.kcalTarget - 150) {
    meals.push({
      id: uid(),
      slot: 'late',
      recipeId: pickFromPool(LATE_POOL, index, ex),
      scale: 1,
      done: false,
    });
    meals = fitToTarget(meals, settings.kcalTarget);
  }
  return meals;
}

/** Gemeinsamer Portionsfaktor für alle skalierbaren Zutaten (0,7–1,4), Restaurantgerichte bleiben fix. */
export function fitToTarget(meals: PlannedMeal[], target: number): PlannedMeal[] {
  let fixed = 0;
  let scalable = 0;
  for (const m of meals) {
    const r = getRecipe(m.recipeId);
    if (r.restaurant) {
      fixed += r.restaurant.kcal;
      continue;
    }
    for (const ing of r.ingredients) {
      const k = foodNutrients(getFood(ing.food), ing.g).kcal;
      if (ing.fixed) fixed += k;
      else scalable += k;
    }
  }
  const f = scalable > 0 ? Math.min(1.4, Math.max(0.7, (target - fixed) / scalable)) : 1;
  const scale = Math.round(f * 20) / 20;
  return meals.map((m) => ({ ...m, scale: getRecipe(m.recipeId).restaurant ? 1 : scale }));
}

export function newDayLog(date: DateKey, data: Pick<AppData, 'settings' | 'weekVariants'>): DayLog {
  const idx = planIndex(date, data.weekVariants);
  return {
    date,
    // Stabile IDs je Tag und Slot, damit Vorschau und gespeicherter Tag übereinstimmen
    meals: buildDayPlan(idx, data.settings).map((m) => ({ ...m, id: `${date}-${m.slot}` })),
    extras: [],
    water: [],
    tasks: {},
    postureDone: [],
    planVariant: idx,
  };
}

export interface DayTotals {
  eaten: Nutrients;
  planned: Nutrients;
  mealsDone: number;
  mealsTotal: number;
  hasEstimates: boolean;
  eatenMin: number;
  eatenMax: number;
}

export function dayTotals(day: DayLog | undefined): DayTotals {
  if (!day)
    return {
      eaten: ZERO,
      planned: ZERO,
      mealsDone: 0,
      mealsTotal: 0,
      hasEstimates: false,
      eatenMin: 0,
      eatenMax: 0,
    };
  let eaten = ZERO;
  let planned = ZERO;
  let hasEstimates = false;
  let eatenMin = 0;
  let eatenMax = 0;
  for (const m of day.meals) {
    const n = mealNutrients(m);
    planned = addN(planned, n);
    if (m.done) {
      eaten = addN(eaten, n);
      const r = findRecipe(m.recipeId);
      if (r?.restaurant) {
        hasEstimates = true;
        eatenMin += r.restaurant.kcalMin * m.scale;
        eatenMax += r.restaurant.kcalMax * m.scale;
      } else {
        eatenMin += n.kcal;
        eatenMax += n.kcal;
      }
    }
  }
  for (const e of day.extras) {
    const n = { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat };
    eaten = addN(eaten, n);
    planned = addN(planned, n);
    if (e.estimate) hasEstimates = true;
    eatenMin += e.kcalMin ?? e.kcal;
    eatenMax += e.kcalMax ?? e.kcal;
  }
  return {
    eaten: roundN(eaten),
    planned: roundN(planned),
    mealsDone: day.meals.filter((m) => m.done).length + day.extras.length,
    mealsTotal: day.meals.length + day.extras.length,
    hasEstimates,
    eatenMin: Math.round(eatenMin),
    eatenMax: Math.round(eatenMax),
  };
}

export interface Targets {
  kcal: number;
  proteinMin: number;
  proteinMax: number;
  fat: number;
  carbs: number;
}

export function targetsFrom(s: Settings): Targets {
  const proteinMid = (s.proteinMin + s.proteinMax) / 2;
  const carbs = Math.max(0, Math.round((s.kcalTarget - proteinMid * 4 - s.fatTarget * 9) / 4));
  return { kcal: s.kcalTarget, proteinMin: s.proteinMin, proteinMax: s.proteinMax, fat: s.fatTarget, carbs };
}

/** Offene Mahlzeiten und Vorschläge nach einer zusätzlichen (z. B. Restaurant-)Mahlzeit. */
export function remaining(day: DayLog | undefined, s: Settings): { kcal: number; protein: number } {
  const t = dayTotals(day);
  return { kcal: s.kcalTarget - t.eaten.kcal, protein: s.proteinMin - t.eaten.protein };
}

export interface Suggestion {
  recipe: Recipe;
  scale: number;
  nutrients: Nutrients;
}

/**
 * Schlägt Mahlzeiten vor, die zum verbleibenden Tagesbedarf passen.
 * Bewertet Abweichung von den Rest-Kalorien und bevorzugt eiweißreiche Optionen, wenn Eiweiß fehlt.
 */
export function suggestMeals(
  remainingKcal: number,
  remainingProtein: number,
  slot: MealSlot | undefined,
  excluded: string[],
  count = 3,
): Suggestion[] {
  if (remainingKcal < 120) return [];
  const candidates = RECIPES.filter(
    (r) => !r.restaurant && recipeAllowed(r, excluded) && (!slot || r.slots.includes(slot)),
  );
  const scored = candidates.map((recipe) => {
    const base = recipeNutrients(recipe, 1);
    const want = Math.min(
      remainingKcal,
      slot === 'late' || slot === 'snack1' || slot === 'snack2' ? 500 : 900,
    );
    const scale = Math.min(1.4, Math.max(0.6, Math.round((want / Math.max(1, base.kcal)) * 20) / 20));
    const n = recipeNutrients(recipe, scale);
    const kcalDiff = Math.abs(want - n.kcal) / Math.max(1, want);
    const proteinBonus = remainingProtein > 0 ? Math.min(1, n.protein / remainingProtein) * 0.4 : 0;
    return { recipe, scale, nutrients: roundN(n), score: kcalDiff - proteinBonus };
  });
  return scored
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map(({ recipe, scale, nutrients }) => ({ recipe, scale, nutrients }));
}

// ---------- Einkaufsliste ----------

export interface ShoppingItem {
  key: string;
  name: string;
  category: ShopCategory;
  grams: number;
  unit: string;
  pieces?: string;
  note?: string;
}

export const SHOP_CATEGORIES: ShopCategory[] = [
  'Obst und Gemüse',
  'Milchprodukte',
  'Fleisch',
  'Brot und Getreide',
  'Reis und Nudeln',
  'Snacks',
  'Getränke',
  'Sonstiges',
];

export function shoppingList(
  meals: PlannedMeal[],
  servings: number,
  excludeRestaurant: boolean,
): { items: ShoppingItem[]; restaurantMeals: number } {
  const totals = new Map<string, number>();
  const restaurant = new Map<string, number>();
  let restaurantMeals = 0;
  for (const m of meals) {
    const r = findRecipe(m.recipeId);
    if (!r) continue;
    if (r.restaurant) {
      restaurantMeals++;
      if (!excludeRestaurant) restaurant.set(r.name, (restaurant.get(r.name) ?? 0) + 1);
      continue;
    }
    for (const ing of scaledIngredients(r, m.scale)) {
      totals.set(ing.food, (totals.get(ing.food) ?? 0) + ing.g * servings);
    }
  }
  const items: ShoppingItem[] = [];
  for (const [foodId, grams] of totals) {
    const food = getFood(foodId);
    if (foodId === 'water') continue;
    const unit = food.unit ?? 'g';
    const rounded = grams >= 1000 ? Math.ceil(grams / 50) * 50 : Math.ceil(grams / 10) * 10;
    let pieces: string | undefined;
    if (food.pieceG && food.pieceName) pieces = `≈ ${Math.ceil(grams / food.pieceG)} × ${food.pieceName}`;
    items.push({
      key: foodId,
      name: food.name,
      category: food.category,
      grams: rounded,
      unit,
      pieces,
      note:
        food.halalNote ??
        (food.state === 'trocken' ? 'Trockengewicht' : food.state === 'roh' ? 'Rohgewicht' : undefined),
    });
  }
  for (const [name, count] of restaurant) {
    items.push({
      key: `rest:${name}`,
      name: `${name} (auswärts)`,
      category: 'Sonstiges',
      grams: count * servings,
      unit: '×',
      note: 'Kein Einkauf nötig – nur zur Übersicht',
    });
  }
  items.sort(
    (a, b) =>
      SHOP_CATEGORIES.indexOf(a.category) - SHOP_CATEGORIES.indexOf(b.category) ||
      a.name.localeCompare(b.name, 'de'),
  );
  return { items, restaurantMeals };
}

export function formatAmount(grams: number, unit: string): string {
  if (unit === '×') return `${grams} ×`;
  if (grams >= 1000)
    return `${(grams / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} ${unit === 'ml' ? 'l' : 'kg'}`;
  return `${grams} ${unit}`;
}

export function shoppingText(
  items: ShoppingItem[],
  custom: { name: string; done: boolean }[],
  hidden: Set<string>,
): string {
  const lines: string[] = ['Einkaufsliste'];
  for (const cat of SHOP_CATEGORIES) {
    const list = items.filter((i) => i.category === cat && !hidden.has(i.key));
    if (!list.length) continue;
    lines.push('', cat + ':');
    for (const i of list)
      lines.push(`- ${i.name}: ${formatAmount(i.grams, i.unit)}${i.pieces ? ` (${i.pieces})` : ''}`);
  }
  const extra = custom.filter((c) => !c.done);
  if (extra.length) {
    lines.push('', 'Eigene Produkte:');
    for (const c of extra) lines.push(`- ${c.name}`);
  }
  return lines.join('\n');
}

export function searchFoods(query: string): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOODS.filter((f) => f.id !== 'water');
  return FOODS.filter((f) => f.id !== 'water' && f.name.toLowerCase().includes(q));
}
