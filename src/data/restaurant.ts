// Dönerbude-Modus: Schätzwerte für eine normale Portion. Restaurantportionen schwanken stark,
// daher werden immer Bereiche angezeigt. Werte sind grobe Orientierungen, keine Messwerte.
// Die App macht keine Aussagen zur Halal-Zertifizierung einzelner Restaurants.

export interface Dish {
  id: string;
  name: string;
  portion: string;
  kcalMin: number;
  kcalMax: number;
  protein: number;
  carbs: number;
  fat: number;
  meats: string[];
  sauces: boolean;
}

export const DISHES: Dish[] = [
  {
    id: 'doner',
    name: 'Döner',
    portion: '≈ 350–400 g',
    kcalMin: 550,
    kcalMax: 750,
    protein: 35,
    carbs: 62,
    fat: 28,
    meats: ['Kalb/Rind', 'Hähnchen'],
    sauces: true,
  },
  {
    id: 'durum',
    name: 'Dürüm',
    portion: '≈ 400 g',
    kcalMin: 600,
    kcalMax: 850,
    protein: 38,
    carbs: 70,
    fat: 30,
    meats: ['Kalb/Rind', 'Hähnchen'],
    sauces: true,
  },
  {
    id: 'lahmacun',
    name: 'Lahmacun',
    portion: '1 Stück mit Salat',
    kcalMin: 300,
    kcalMax: 450,
    protein: 15,
    carbs: 50,
    fat: 12,
    meats: ['Rind (Hackfleisch-Belag)'],
    sauces: true,
  },
  {
    id: 'lahmacun_meat',
    name: 'Lahmacun mit Fleisch',
    portion: '1 Stück, gefüllt',
    kcalMin: 550,
    kcalMax: 800,
    protein: 35,
    carbs: 62,
    fat: 26,
    meats: ['Kalb/Rind', 'Hähnchen'],
    sauces: true,
  },
  {
    id: 'plate_rice',
    name: 'Dönerteller mit Reis',
    portion: '≈ 500–600 g',
    kcalMin: 800,
    kcalMax: 1100,
    protein: 50,
    carbs: 95,
    fat: 38,
    meats: ['Kalb/Rind', 'Hähnchen'],
    sauces: true,
  },
  {
    id: 'plate_fries',
    name: 'Dönerteller mit Pommes',
    portion: '≈ 500–600 g',
    kcalMin: 900,
    kcalMax: 1300,
    protein: 48,
    carbs: 100,
    fat: 55,
    meats: ['Kalb/Rind', 'Hähnchen'],
    sauces: true,
  },
  {
    id: 'kofte_bread',
    name: 'Köfte im Brot',
    portion: '≈ 350 g',
    kcalMin: 600,
    kcalMax: 850,
    protein: 34,
    carbs: 65,
    fat: 34,
    meats: ['Rind/Kalb'],
    sauces: true,
  },
  {
    id: 'chicken_skewer',
    name: 'Hähnchenspieß im Brot',
    portion: '≈ 350 g',
    kcalMin: 550,
    kcalMax: 750,
    protein: 42,
    carbs: 62,
    fat: 22,
    meats: ['Hähnchen'],
    sauces: true,
  },
  {
    id: 'lentil_soup',
    name: 'Linsensuppe',
    portion: '1 Schale (≈ 350 ml)',
    kcalMin: 180,
    kcalMax: 300,
    protein: 12,
    carbs: 34,
    fat: 6,
    meats: [],
    sauces: false,
  },
  {
    id: 'ayran',
    name: 'Ayran',
    portion: '250 ml',
    kcalMin: 80,
    kcalMax: 110,
    protein: 4.5,
    carbs: 6,
    fat: 5,
    meats: [],
    sauces: false,
  },
  {
    id: 'fries',
    name: 'Pommes',
    portion: 'mittel (≈ 200 g)',
    kcalMin: 500,
    kcalMax: 650,
    protein: 7,
    carbs: 70,
    fat: 28,
    meats: [],
    sauces: true,
  },
];

export interface Addon {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const SAUCES: Addon[] = [
  { id: 'garlic', name: 'Knoblauchsoße', kcal: 90, protein: 0.5, carbs: 2, fat: 9 },
  { id: 'herb', name: 'Kräutersoße', kcal: 70, protein: 0.5, carbs: 2, fat: 7 },
  { id: 'hot', name: 'Scharfe Soße', kcal: 15, protein: 0.3, carbs: 3, fat: 0.2 },
  { id: 'cocktail', name: 'Cocktailsoße', kcal: 80, protein: 0.3, carbs: 4, fat: 7 },
];

export const EXTRAS: Addon[] = [
  { id: 'cheese', name: 'Hirtenkäse', kcal: 80, protein: 5, carbs: 1, fat: 6 },
  { id: 'extra_meat', name: 'Extra Fleisch', kcal: 150, protein: 15, carbs: 1, fat: 10 },
  { id: 'extra_salad', name: 'Extra Salat', kcal: 15, protein: 1, carbs: 2, fat: 0.2 },
];

export const SIZES = [
  { id: 'klein', name: 'Klein', factor: 0.8 },
  { id: 'normal', name: 'Normal', factor: 1 },
  { id: 'gross', name: 'Groß', factor: 1.3 },
] as const;

export type SizeId = (typeof SIZES)[number]['id'];

export interface DishChoice {
  dishId: string;
  size: SizeId;
  meat?: string;
  sauces: string[];
  extras: string[];
}

export interface DishEstimate {
  name: string;
  detail: string;
  kcal: number;
  kcalMin: number;
  kcalMax: number;
  protein: number;
  carbs: number;
  fat: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function estimateDish(choice: DishChoice): DishEstimate {
  const dish = DISHES.find((d) => d.id === choice.dishId);
  if (!dish) throw new Error('Unbekanntes Gericht');
  const size = SIZES.find((s) => s.id === choice.size) ?? SIZES[1];
  // Hähnchen ist meist etwas fettärmer als Kalb/Rind-Drehspieß
  const meatFactor = choice.meat === 'Hähnchen' ? 0.92 : 1;
  const addons = [
    ...SAUCES.filter((s) => choice.sauces.includes(s.id)),
    ...EXTRAS.filter((e) => choice.extras.includes(e.id)),
  ];
  const add = addons.reduce(
    (a, x) => ({
      kcal: a.kcal + x.kcal,
      protein: a.protein + x.protein,
      carbs: a.carbs + x.carbs,
      fat: a.fat + x.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const kcalMin = Math.round(dish.kcalMin * size.factor * meatFactor + add.kcal * 0.7);
  const kcalMax = Math.round(dish.kcalMax * size.factor * meatFactor + add.kcal * 1.3);
  const fatFactor = choice.meat === 'Hähnchen' ? 0.85 : 1;
  const protein = r1(dish.protein * size.factor + add.protein);
  const carbs = r1(dish.carbs * size.factor + add.carbs);
  const fat = r1(dish.fat * size.factor * fatFactor + add.fat);
  const detail = [size.name, choice.meat, addons.length ? addons.map((a) => a.name).join(', ') : undefined]
    .filter(Boolean)
    .join(' · ');
  return {
    name: dish.name,
    detail,
    kcal: Math.round((kcalMin + kcalMax) / 2),
    kcalMin,
    kcalMax,
    protein,
    carbs,
    fat,
  };
}
