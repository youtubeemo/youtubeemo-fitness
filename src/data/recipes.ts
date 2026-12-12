// Mahlzeitenvorlagen. Alle Mengen sind Rohgewichte bzw. Trockengewichte (Reis, Nudeln, Bulgur,
// Linsen, Haferflocken). Nährwerte werden zur Laufzeit aus Zutaten und Mengen berechnet.
// Halal: kein Schweinefleisch, kein Alkohol; Fleisch nur mit Halal-Kennzeichnung.
import type { MealSlot } from '../lib/types';

export interface Ingredient {
  food: string;
  g: number;
  /** Stückzutaten (Ei, Banane, Wrap) werden beim Skalieren nicht verändert */
  fixed?: boolean;
}

export interface Recipe {
  id: string;
  name: string;
  slots: MealSlot[];
  ingredients: Ingredient[];
  steps: string[];
  prepMin: number;
  portable?: boolean;
  /** Restaurantgericht: Schätzwerte statt Zutaten */
  restaurant?: {
    kcal: number;
    kcalMin: number;
    kcalMax: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

const i = (food: string, g: number, fixed = false): Ingredient => ({ food, g, fixed });

export const RECIPES: Recipe[] = [
  // ---------- Vor dem Training (ca. 06:30) ----------
  {
    id: 'pre_banana',
    name: 'Banane & Wasser',
    slots: ['pre', 'late'],
    ingredients: [i('banana', 120, true)],
    steps: ['Banane schälen, dazu ein Glas Wasser trinken.'],
    prepMin: 1,
    portable: true,
  },
  {
    id: 'pre_banana_dates',
    name: 'Banane mit Datteln',
    slots: ['pre'],
    ingredients: [i('banana', 120, true), i('dates', 24, true)],
    steps: ['Banane und 3 Datteln essen, Wasser trinken.'],
    prepMin: 1,
    portable: true,
  },
  {
    id: 'pre_apple_almonds',
    name: 'Apfel & ein paar Mandeln',
    slots: ['pre', 'snack1'],
    ingredients: [i('apple', 180, true), i('almonds', 15)],
    steps: ['Apfel waschen, mit einer kleinen Handvoll Mandeln essen.'],
    prepMin: 1,
    portable: true,
  },
  {
    id: 'pre_toast_honey',
    name: 'Toast mit Honig',
    slots: ['pre'],
    ingredients: [i('toast', 50, true), i('honey', 15)],
    steps: ['2 Scheiben Toast toasten und dünn mit Honig bestreichen.'],
    prepMin: 3,
  },
  // ---------- Nach dem Training / Frühstück (ca. 08:00) ----------
  {
    id: 'bf_yogurt_granola',
    name: 'Joghurt-Granola-Bowl mit Früchten',
    slots: ['post'],
    ingredients: [
      i('yogurt', 200),
      i('skyr', 100),
      i('granola', 60),
      i('banana', 120, true),
      i('berries_frozen', 100),
    ],
    steps: [
      'Joghurt und Skyr in einer Schüssel verrühren.',
      'Beeren (TK am Vorabend auftauen) und Bananenscheiben darauf geben.',
      'Granola darüberstreuen.',
    ],
    prepMin: 5,
  },
  {
    id: 'bf_overnight_oats',
    name: 'Overnight Oats mit Beeren',
    slots: ['post'],
    ingredients: [i('oats', 80), i('milk', 250), i('skyr', 100), i('berries_frozen', 100), i('honey', 10)],
    steps: [
      'Am Vorabend Haferflocken, Milch und Skyr in einem Glas verrühren.',
      'Beeren darauf geben, über Nacht kühl stellen.',
      'Morgens mit Honig süßen.',
    ],
    prepMin: 5,
    portable: true,
  },
  {
    id: 'bf_menemen',
    name: 'Menemen mit Fladenbrot',
    slots: ['post', 'dinner'],
    ingredients: [
      i('egg', 180, true),
      i('tomato', 150),
      i('paprika', 100),
      i('olive_oil', 10),
      i('pide', 100),
      i('feta', 30),
    ],
    steps: [
      'Paprika würfeln und in Olivenöl 3 Minuten anbraten.',
      'Gewürfelte Tomaten zugeben, 4 Minuten köcheln.',
      '3 Eier verquirlen, unterrühren und stocken lassen.',
      'Mit zerbröseltem Hirtenkäse und Fladenbrot servieren.',
    ],
    prepMin: 15,
  },
  {
    id: 'bf_shake',
    name: 'Bananen-Hafer-Shake',
    slots: ['post', 'snack2'],
    ingredients: [
      i('milk', 350),
      i('oats', 50),
      i('banana', 120, true),
      i('peanut_butter', 20),
      i('skyr', 100),
    ],
    steps: [
      'Alle Zutaten 30–40 Sekunden im Mixer pürieren.',
      'Sofort trinken oder in einer Flasche mitnehmen.',
    ],
    prepMin: 4,
    portable: true,
  },
  {
    id: 'bf_egg_sandwich',
    name: 'Käse-Ei-Sandwich & Apfel',
    slots: ['post', 'snack2'],
    ingredients: [
      i('bread_whole', 100, true),
      i('egg', 120, true),
      i('gouda', 30),
      i('tomato', 80),
      i('cucumber', 80),
      i('apple', 180, true),
    ],
    steps: [
      '2 Eier 9 Minuten hart kochen, abschrecken und in Scheiben schneiden.',
      'Brot mit Käse, Ei, Tomate und Gurke belegen.',
      'Apfel dazu essen.',
    ],
    prepMin: 12,
    portable: true,
  },
  {
    id: 'bf_quark_bowl',
    name: 'Quark-Beeren-Bowl mit Haferflocken',
    slots: ['post'],
    ingredients: [
      i('quark', 200),
      i('milk', 100),
      i('oats', 50),
      i('berries_frozen', 150),
      i('honey', 15),
      i('almonds', 15),
    ],
    steps: [
      'Quark mit Milch cremig rühren.',
      'Haferflocken, Beeren und Honig unterheben.',
      'Mit Mandeln toppen.',
    ],
    prepMin: 5,
  },
  {
    id: 'bf_sucuk_egg',
    name: 'Sucuk mit Ei & Pide',
    slots: ['post'],
    ingredients: [i('egg', 120, true), i('sucuk', 40), i('pide', 100), i('tomato', 100), i('cucumber', 100)],
    steps: [
      'Sucuk in dünne Scheiben schneiden und ohne Öl in der Pfanne anbraten.',
      '2 Eier darüber schlagen und stocken lassen.',
      'Mit Pide, Tomate und Gurke servieren.',
    ],
    prepMin: 10,
  },
  // ---------- Vormittag (ca. 11:00) ----------
  {
    id: 'sn_skyr_apple',
    name: 'Skyr & Apfel',
    slots: ['snack1', 'snack2'],
    ingredients: [i('skyr', 200), i('apple', 180, true)],
    steps: ['Skyr in eine Dose füllen, Apfel dazu einpacken.'],
    prepMin: 2,
    portable: true,
  },
  {
    id: 'sn_trail_banana',
    name: 'Studentenfutter & Banane',
    slots: ['snack1', 'late'],
    ingredients: [i('trail_mix', 40), i('banana', 120, true)],
    steps: ['Eine Handvoll Studentenfutter und eine Banane einpacken.'],
    prepMin: 1,
    portable: true,
  },
  {
    id: 'sn_cottage_bread',
    name: 'Vollkornbrot mit körnigem Frischkäse',
    slots: ['snack1', 'snack2'],
    ingredients: [i('bread_whole', 100, true), i('cottage', 100), i('cucumber', 80)],
    steps: ['2 Scheiben Brot mit Frischkäse bestreichen, mit Gurkenscheiben belegen.'],
    prepMin: 4,
    portable: true,
  },
  {
    id: 'sn_ricecake_pb',
    name: 'Reiswaffeln mit Erdnussmus & Banane',
    slots: ['snack1'],
    ingredients: [i('rice_cakes', 32, true), i('peanut_butter', 20), i('banana', 120, true)],
    steps: ['4 Reiswaffeln dünn mit Erdnussmus bestreichen, Bananenscheiben darauf legen.'],
    prepMin: 3,
    portable: true,
  },
  {
    id: 'sn_eggs_paprika',
    name: 'Gekochte Eier mit Paprika & Brot',
    slots: ['snack1'],
    ingredients: [i('egg', 120, true), i('paprika', 150), i('bread_whole', 50, true)],
    steps: ['2 Eier hart kochen (am Vorabend), Paprika in Streifen schneiden, mit 1 Scheibe Brot einpacken.'],
    prepMin: 12,
    portable: true,
  },
  // ---------- Mittagessen (ca. 13:30) ----------
  {
    id: 'lu_rice_chicken',
    name: 'Reis mit Hähnchen & Gemüse',
    slots: ['lunch', 'dinner'],
    ingredients: [i('rice', 100), i('chicken', 140), i('veg_frozen', 200), i('olive_oil', 10)],
    steps: [
      'Reis nach Packungsanleitung kochen (ca. 12 Min.).',
      'Hähnchen würfeln, mit Paprikapulver, Salz und Pfeffer würzen und in Olivenöl 6–8 Min. durchbraten.',
      'Gemüse zugeben und 5 Min. mitbraten.',
      'Tipp: doppelte Menge kochen und als Meal-Prep in den Salon mitnehmen.',
    ],
    prepMin: 20,
    portable: true,
  },
  {
    id: 'lu_bolognese',
    name: 'Nudeln Bolognese (Rind)',
    slots: ['lunch', 'dinner'],
    ingredients: [
      i('pasta', 110),
      i('beef_mince', 120),
      i('passata', 200),
      i('onion', 50),
      i('olive_oil', 5),
    ],
    steps: [
      'Zwiebel fein würfeln, in Öl glasig dünsten.',
      'Hackfleisch zugeben und krümelig braten.',
      'Passierte Tomaten zugeben, würzen, 10 Min. köcheln.',
      'Nudeln kochen und mit der Soße mischen.',
    ],
    prepMin: 25,
    portable: true,
  },
  {
    id: 'lu_kofte_potatoes',
    name: 'Köfte mit Ofenkartoffeln & Joghurt',
    slots: ['lunch', 'dinner'],
    ingredients: [
      i('potato', 350),
      i('beef_mince', 120),
      i('onion', 30),
      i('olive_oil', 10),
      i('lettuce', 80),
      i('tomato', 100),
      i('yogurt', 80),
    ],
    steps: [
      'Kartoffeln in Spalten schneiden, mit der Hälfte des Öls und Salz mischen, 30 Min. bei 200 °C backen.',
      'Hack mit fein geriebener Zwiebel, Kreuzkümmel, Salz und Pfeffer verkneten, kleine Köfte formen.',
      'Köfte im restlichen Öl 8–10 Min. rundum braten.',
      'Mit Salat, Tomate und Joghurt servieren.',
    ],
    prepMin: 40,
  },
  {
    id: 'lu_chicken_wrap',
    name: 'Hähnchen-Wraps',
    slots: ['lunch', 'dinner'],
    ingredients: [
      i('wrap', 124, true),
      i('chicken', 130),
      i('lettuce', 50),
      i('tomato', 80),
      i('yogurt', 60),
      i('feta', 30),
      i('olive_oil', 5),
    ],
    steps: [
      'Hähnchen in Streifen schneiden, würzen und in Öl durchbraten.',
      'Wraps mit Joghurt bestreichen, Salat, Tomate, Hähnchen und Hirtenkäse darauf verteilen.',
      'Fest einrollen und in Folie einwickeln – ideal zum Mitnehmen.',
    ],
    prepMin: 15,
    portable: true,
  },
  {
    id: 'lu_lentil_soup',
    name: 'Linsensuppe mit Brot & Ayran',
    slots: ['lunch', 'dinner'],
    ingredients: [
      i('lentils_red', 80),
      i('onion', 50),
      i('carrot', 80),
      i('olive_oil', 10),
      i('butter', 5),
      i('pide', 100),
      i('ayran', 250),
    ],
    steps: [
      'Zwiebel und Karotte würfeln, in Öl anschwitzen.',
      'Linsen abspülen, mit 600 ml Wasser zugeben, 20 Min. köcheln.',
      'Pürieren, mit Salz, Kreuzkümmel und Paprika abschmecken, Butter unterrühren.',
      'Mit Pide und Ayran servieren. Hält sich 3 Tage im Kühlschrank.',
    ],
    prepMin: 30,
    portable: true,
  },
  {
    id: 'lu_bulgur_chicken',
    name: 'Bulgur-Pfanne mit Hähnchen',
    slots: ['lunch', 'dinner'],
    ingredients: [
      i('bulgur', 90),
      i('chicken', 130),
      i('paprika', 100),
      i('tomato', 100),
      i('olive_oil', 10),
      i('yogurt', 80),
    ],
    steps: [
      'Bulgur mit der doppelten Menge kochendem Wasser übergießen, 10 Min. quellen lassen.',
      'Hähnchen würfeln und in Öl braten, Paprika und Tomate zugeben.',
      'Bulgur untermischen, würzen, mit Joghurt servieren.',
    ],
    prepMin: 20,
    portable: true,
  },
  {
    id: 'lu_doner',
    name: 'Döner von der Dönerbude',
    slots: ['lunch', 'dinner'],
    ingredients: [],
    steps: [
      'Normale Größe, viel Salat. Frag nach Fleischsorte und Halal-Herkunft direkt vor Ort.',
      'Nährwerte sind Schätzwerte – passe sie nach dem Essen bei Bedarf im Dönerbude-Modus an.',
    ],
    prepMin: 0,
    restaurant: { kcal: 650, kcalMin: 550, kcalMax: 750, protein: 35, carbs: 62, fat: 28 },
  },
  // ---------- Nachmittag (ca. 16:30) ----------
  {
    id: 'sn_milk_shake',
    name: 'Bananen-Milch-Shake',
    slots: ['snack2'],
    ingredients: [i('milk', 300), i('banana', 120, true), i('oats', 30), i('peanut_butter', 15)],
    steps: ['Alles im Mixer pürieren und in eine Flasche füllen.'],
    prepMin: 3,
    portable: true,
  },
  {
    id: 'sn_yogurt_granola',
    name: 'Joghurt mit Granola',
    slots: ['snack2', 'snack1'],
    ingredients: [i('yogurt', 200), i('granola', 40), i('honey', 10)],
    steps: ['Joghurt in eine Dose füllen, Granola separat einpacken und vor dem Essen darüberstreuen.'],
    prepMin: 2,
    portable: true,
  },
  {
    id: 'sn_tuna_sandwich',
    name: 'Thunfisch-Sandwich',
    slots: ['snack2'],
    ingredients: [i('bread_whole', 100, true), i('tuna', 80), i('yogurt', 30), i('cucumber', 60)],
    steps: [
      'Thunfisch mit Joghurt, Salz und Pfeffer verrühren.',
      'Auf Brot streichen und mit Gurke belegen.',
    ],
    prepMin: 5,
    portable: true,
  },
  {
    id: 'sn_hummus_veg',
    name: 'Hummus mit Gemüse & Fladenbrot',
    slots: ['snack2'],
    ingredients: [i('hummus', 60), i('carrot', 100), i('paprika', 100), i('pide', 60)],
    steps: ['Karotten und Paprika in Sticks schneiden, mit Hummus und Fladenbrot einpacken.'],
    prepMin: 5,
    portable: true,
  },
  {
    id: 'sn_skyr_berries',
    name: 'Skyr mit Beeren & Mandeln',
    slots: ['snack2', 'snack1'],
    ingredients: [i('skyr', 200), i('berries_frozen', 100), i('almonds', 20)],
    steps: ['Skyr mit aufgetauten Beeren mischen, Mandeln darüber.'],
    prepMin: 2,
    portable: true,
  },
  {
    id: 'sn_cheese_bread',
    name: 'Käsebrot & Apfel',
    slots: ['snack2'],
    ingredients: [i('bread_whole', 100, true), i('gouda', 40), i('apple', 180, true)],
    steps: ['2 Scheiben Brot mit Käse belegen, Apfel dazu.'],
    prepMin: 3,
    portable: true,
  },
  // ---------- Abendessen (ca. 20:00) ----------
  {
    id: 'di_chicken_rice_pan',
    name: 'Hähnchen-Reis-Pfanne mit Brokkoli',
    slots: ['dinner', 'lunch'],
    ingredients: [
      i('rice', 90),
      i('chicken', 130),
      i('broccoli', 150),
      i('carrot', 80),
      i('olive_oil', 10),
      i('yogurt', 80),
    ],
    steps: [
      'Reis kochen.',
      'Hähnchen würfeln und in Öl anbraten, Brokkoli und Karotten zugeben, 6 Min. braten.',
      'Reis untermischen, würzen, mit Knoblauch-Joghurt servieren.',
    ],
    prepMin: 25,
  },
  {
    id: 'di_goulash_potatoes',
    name: 'Rindergulasch mit Kartoffeln',
    slots: ['dinner'],
    ingredients: [
      i('beef_stew', 150),
      i('potato', 350),
      i('onion', 80),
      i('paprika', 100),
      i('passata', 100),
      i('olive_oil', 10),
    ],
    steps: [
      'Fleisch scharf anbraten, Zwiebeln und Paprika zugeben.',
      'Passierte Tomaten und 300 ml Wasser zugeben, zugedeckt 75–90 Min. schmoren.',
      'Kartoffeln kochen (20 Min.) und dazu servieren.',
      'Tipp: größere Menge kochen, schmeckt aufgewärmt noch besser.',
    ],
    prepMin: 100,
  },
  {
    id: 'di_pasta_chicken_spinach',
    name: 'Nudeln mit Hähnchen, Spinat & Feta',
    slots: ['dinner', 'lunch'],
    ingredients: [
      i('pasta', 100),
      i('chicken', 120),
      i('spinach', 100),
      i('feta', 40),
      i('olive_oil', 10),
      i('tomato', 100),
    ],
    steps: [
      'Nudeln kochen.',
      'Hähnchen in Streifen in Öl braten, Spinat und Tomatenwürfel zugeben.',
      'Nudeln untermischen, Hirtenkäse darüber bröseln.',
    ],
    prepMin: 20,
    portable: true,
  },
  {
    id: 'di_chickpea_stew',
    name: 'Kichererbsen-Eintopf mit Hack & Reis',
    slots: ['dinner', 'lunch'],
    ingredients: [
      i('chickpeas', 150),
      i('beef_mince', 100),
      i('passata', 150),
      i('onion', 50),
      i('rice', 70),
      i('olive_oil', 5),
    ],
    steps: [
      'Zwiebel und Hack in Öl anbraten.',
      'Kichererbsen und passierte Tomaten zugeben, 15 Min. köcheln.',
      'Mit Reis servieren.',
    ],
    prepMin: 30,
    portable: true,
  },
  {
    id: 'di_potatoes_cottage',
    name: 'Ofenkartoffeln mit Hähnchen & Frischkäse-Dip',
    slots: ['dinner'],
    ingredients: [
      i('potato', 400),
      i('chicken', 120),
      i('cottage', 100),
      i('cucumber', 100),
      i('olive_oil', 10),
    ],
    steps: [
      'Kartoffeln halbieren, mit Öl und Salz 35 Min. bei 200 °C backen.',
      'Hähnchen würzen und braten oder mit in den Ofen legen (20 Min.).',
      'Frischkäse mit Gurkenwürfeln und Kräutern verrühren und dazu servieren.',
    ],
    prepMin: 40,
  },
  {
    id: 'di_chili',
    name: 'Chili con Carne (Rind) mit Reis',
    slots: ['dinner', 'lunch'],
    ingredients: [
      i('beef_mince', 110),
      i('kidney', 120),
      i('passata', 200),
      i('paprika', 100),
      i('onion', 50),
      i('rice', 70),
    ],
    steps: [
      'Hack mit Zwiebel anbraten, Paprika zugeben.',
      'Bohnen und passierte Tomaten zugeben, mit Chili, Kreuzkümmel, Salz würzen, 20 Min. köcheln.',
      'Mit Reis servieren. Gut für Meal-Prep.',
    ],
    prepMin: 35,
    portable: true,
  },
  {
    id: 'di_chicken_skewer_bulgur',
    name: 'Hähnchenspieße mit Bulgur & Cacık',
    slots: ['dinner'],
    ingredients: [
      i('chicken', 130),
      i('bulgur', 80),
      i('paprika', 100),
      i('onion', 50),
      i('olive_oil', 10),
      i('yogurt', 100),
      i('cucumber', 80),
    ],
    steps: [
      'Hähnchen, Paprika und Zwiebel in Stücke schneiden, mit Öl und Gewürzen marinieren, aufspießen.',
      'In der Pfanne oder im Ofen 12–15 Min. garen.',
      'Bulgur quellen lassen. Joghurt mit geriebener Gurke und etwas Knoblauch zu Cacık verrühren.',
    ],
    prepMin: 30,
  },
  // ---------- Optional (ca. 22:00) ----------
  {
    id: 'late_quark_honey',
    name: 'Magerquark mit Honig',
    slots: ['late'],
    ingredients: [i('quark', 200), i('honey', 15)],
    steps: ['Quark mit Honig verrühren.'],
    prepMin: 2,
  },
  {
    id: 'late_milk_banana',
    name: 'Glas Milch & Banane',
    slots: ['late'],
    ingredients: [i('milk', 300), i('banana', 120, true)],
    steps: ['Ein großes Glas Milch und eine Banane.'],
    prepMin: 1,
  },
];

const byId = new Map(RECIPES.map((r) => [r.id, r]));

export function findRecipe(id: string): Recipe | undefined {
  return byId.get(id);
}

export function getRecipe(id: string): Recipe {
  const r = byId.get(id);
  if (!r) throw new Error(`Unbekannte Mahlzeit: ${id}`);
  return r;
}

/** Feste Pools je Slot für die Tagespläne (Reihenfolge = Rotation). */
export const PLAN_POOLS: Record<Exclude<MealSlot, 'late'>, string[]> = {
  pre: ['pre_banana', 'pre_banana_dates', 'pre_apple_almonds', 'pre_toast_honey'],
  post: [
    'bf_yogurt_granola',
    'bf_overnight_oats',
    'bf_menemen',
    'bf_shake',
    'bf_egg_sandwich',
    'bf_quark_bowl',
    'bf_sucuk_egg',
  ],
  snack1: ['sn_skyr_apple', 'sn_trail_banana', 'sn_cottage_bread', 'sn_ricecake_pb', 'sn_eggs_paprika'],
  lunch: [
    'lu_rice_chicken',
    'lu_bolognese',
    'lu_kofte_potatoes',
    'lu_chicken_wrap',
    'lu_lentil_soup',
    'lu_bulgur_chicken',
    'lu_doner',
  ],
  snack2: [
    'sn_milk_shake',
    'sn_yogurt_granola',
    'sn_tuna_sandwich',
    'sn_hummus_veg',
    'sn_skyr_berries',
    'sn_cheese_bread',
  ],
  dinner: [
    'di_chicken_rice_pan',
    'di_goulash_potatoes',
    'di_pasta_chicken_spinach',
    'di_chickpea_stew',
    'di_potatoes_cottage',
    'di_chili',
    'di_chicken_skewer_bulgur',
  ],
};

export const LATE_POOL = ['late_quark_honey', 'late_milk_banana', 'sn_trail_banana', 'pre_banana'];

export const SLOT_LABELS: Record<MealSlot, string> = {
  pre: 'Vor dem Training',
  post: 'Frühstück nach dem Training',
  snack1: 'Snack am Vormittag',
  lunch: 'Mittagessen',
  snack2: 'Snack am Nachmittag',
  dinner: 'Abendessen',
  late: 'Optionaler Spätsnack',
};

export const SLOT_ORDER: MealSlot[] = ['pre', 'post', 'snack1', 'lunch', 'snack2', 'dinner', 'late'];
