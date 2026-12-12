// Lebensmitteldatenbank – Nährwerte je 100 g (bzw. 100 ml).
// Werte sind gerundete, typische Durchschnittswerte aus gängigen Nährwerttabellen (z. B. BLS/USDA)
// und Packungsangaben. Einzelne Produkte weichen ab – maßgeblich ist die Packung.
// Preise sind grobe Schätzungen für Discounter in Deutschland (Stand 2025/26) und nur Orientierung.

export type ShopCategory =
  | 'Obst und Gemüse'
  | 'Milchprodukte'
  | 'Fleisch'
  | 'Brot und Getreide'
  | 'Reis und Nudeln'
  | 'Snacks'
  | 'Getränke'
  | 'Sonstiges';

export interface Food {
  id: string;
  name: string;
  category: ShopCategory;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Bezugszustand der Nährwerte */
  state: 'roh' | 'trocken' | 'verzehrfertig';
  /** Gewichtsfaktor roh -> gekocht (z. B. Reis ≈ 2,5) */
  cookedFactor?: number;
  pieceG?: number;
  pieceName?: string;
  unit?: 'g' | 'ml';
  pricePerKg?: number;
  /** Hinweis zur Halal-Eignung */
  halalNote?: string;
}

const f = (
  id: string,
  name: string,
  category: ShopCategory,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  extra: Partial<Food> = {},
): Food => ({ id, name, category, kcal, protein, carbs, fat, state: 'verzehrfertig', ...extra });

const HALAL_MEAT = 'Nur mit Halal-Kennzeichnung kaufen.';

export const FOODS: Food[] = [
  // Obst und Gemüse
  f('banana', 'Banane', 'Obst und Gemüse', 89, 1.1, 20, 0.3, {
    pieceG: 120,
    pieceName: 'Banane',
    pricePerKg: 1.6,
  }),
  f('apple', 'Apfel', 'Obst und Gemüse', 52, 0.3, 12, 0.2, {
    pieceG: 180,
    pieceName: 'Apfel',
    pricePerKg: 2.5,
  }),
  f('berries_frozen', 'Beerenmischung (TK)', 'Obst und Gemüse', 45, 0.8, 8.5, 0.4, { pricePerKg: 4.5 }),
  f('strawberries', 'Erdbeeren', 'Obst und Gemüse', 32, 0.7, 5.5, 0.3, { pricePerKg: 6 }),
  f('blueberries', 'Heidelbeeren', 'Obst und Gemüse', 57, 0.7, 12, 0.3, { pricePerKg: 10 }),
  f('dates', 'Datteln (getrocknet)', 'Obst und Gemüse', 282, 2.5, 66, 0.4, {
    pieceG: 8,
    pieceName: 'Dattel',
    pricePerKg: 6,
  }),
  f('orange', 'Orange', 'Obst und Gemüse', 47, 0.9, 9.5, 0.1, {
    pieceG: 160,
    pieceName: 'Orange',
    pricePerKg: 2.2,
  }),
  f('cucumber', 'Gurke', 'Obst und Gemüse', 15, 0.7, 2.6, 0.1, {
    pieceG: 400,
    pieceName: 'Gurke',
    pricePerKg: 1.8,
  }),
  f('tomato', 'Tomaten', 'Obst und Gemüse', 18, 0.9, 2.9, 0.2, {
    pieceG: 100,
    pieceName: 'Tomate',
    pricePerKg: 3,
  }),
  f('paprika', 'Paprika', 'Obst und Gemüse', 31, 1, 6, 0.3, {
    pieceG: 160,
    pieceName: 'Paprika',
    pricePerKg: 4,
  }),
  f('onion', 'Zwiebeln', 'Obst und Gemüse', 40, 1.1, 8, 0.1, {
    pieceG: 80,
    pieceName: 'Zwiebel',
    pricePerKg: 1.5,
  }),
  f('lettuce', 'Salat (Eisberg/Römer)', 'Obst und Gemüse', 15, 1.2, 2.2, 0.2, { pricePerKg: 3 }),
  f('veg_frozen', 'Gemüsemischung (TK)', 'Obst und Gemüse', 50, 2.5, 7, 0.4, { pricePerKg: 2.5 }),
  f('broccoli', 'Brokkoli', 'Obst und Gemüse', 34, 2.8, 4, 0.4, { pricePerKg: 3.5 }),
  f('spinach', 'Blattspinat (TK)', 'Obst und Gemüse', 23, 2.9, 1.4, 0.4, { pricePerKg: 2.5 }),
  f('carrot', 'Karotten', 'Obst und Gemüse', 41, 0.9, 7.6, 0.2, {
    pieceG: 80,
    pieceName: 'Karotte',
    pricePerKg: 1.3,
  }),
  f('potato', 'Kartoffeln', 'Obst und Gemüse', 77, 2, 16, 0.1, {
    state: 'roh',
    cookedFactor: 1,
    pricePerKg: 1.3,
  }),
  // Milchprodukte & Eier
  f('yogurt', 'Naturjoghurt 3,5 %', 'Milchprodukte', 66, 4, 4.7, 3.5, { pricePerKg: 1.8 }),
  f('skyr', 'Skyr natur', 'Milchprodukte', 63, 11, 4, 0.2, { pricePerKg: 3.2 }),
  f('quark', 'Magerquark', 'Milchprodukte', 67, 12, 4, 0.3, { pricePerKg: 2.6 }),
  f('milk', 'Milch 3,5 %', 'Milchprodukte', 64, 3.4, 4.8, 3.6, { unit: 'ml', pricePerKg: 1.1 }),
  f('egg', 'Eier', 'Milchprodukte', 143, 12.6, 0.7, 9.5, {
    state: 'roh',
    pieceG: 60,
    pieceName: 'Ei',
    pricePerKg: 5,
  }),
  f('gouda', 'Gouda 45 % i. Tr.', 'Milchprodukte', 356, 25, 0, 28, { pricePerKg: 9 }),
  f('feta', 'Hirtenkäse / Feta', 'Milchprodukte', 264, 14, 4, 21, { pricePerKg: 8 }),
  f('cottage', 'Körniger Frischkäse', 'Milchprodukte', 98, 11, 3.4, 4.3, { pricePerKg: 4 }),
  f('butter', 'Butter', 'Milchprodukte', 741, 0.7, 0.6, 83, { pricePerKg: 9 }),
  // Fleisch & Fisch
  f('chicken', 'Hähnchenbrustfilet', 'Fleisch', 110, 23.5, 0, 1.5, {
    state: 'roh',
    cookedFactor: 0.75,
    pricePerKg: 10,
    halalNote: HALAL_MEAT,
  }),
  f('beef_mince', 'Rinderhackfleisch', 'Fleisch', 220, 19, 0, 16, {
    state: 'roh',
    cookedFactor: 0.75,
    pricePerKg: 10,
    halalNote: HALAL_MEAT,
  }),
  f('beef_stew', 'Rindergulasch', 'Fleisch', 140, 21, 0, 6, {
    state: 'roh',
    cookedFactor: 0.7,
    pricePerKg: 14,
    halalNote: HALAL_MEAT,
  }),
  f('sucuk', 'Sucuk (Rind)', 'Fleisch', 430, 17, 2, 39, { pricePerKg: 14, halalNote: HALAL_MEAT }),
  f('tuna', 'Thunfisch in Wasser (abgetropft)', 'Fleisch', 116, 26, 0, 1, { pricePerKg: 13 }),
  // Brot & Getreide
  f('oats', 'Haferflocken', 'Brot und Getreide', 370, 13.5, 59, 7, { state: 'trocken', pricePerKg: 1.3 }),
  f('granola', 'Granola / Knuspermüsli', 'Brot und Getreide', 450, 9, 63, 17, { pricePerKg: 6 }),
  f('bread_whole', 'Vollkornbrot', 'Brot und Getreide', 215, 7.5, 39, 1.5, {
    pieceG: 50,
    pieceName: 'Scheibe',
    pricePerKg: 4,
  }),
  f('toast', 'Toastbrot', 'Brot und Getreide', 260, 8, 48, 3.5, {
    pieceG: 25,
    pieceName: 'Scheibe',
    pricePerKg: 2,
  }),
  f('pide', 'Fladenbrot (Pide)', 'Brot und Getreide', 260, 8.5, 51, 1.8, { pricePerKg: 3.5 }),
  f('wrap', 'Weizen-Wraps', 'Brot und Getreide', 300, 8.5, 50, 7, {
    pieceG: 62,
    pieceName: 'Wrap',
    pricePerKg: 5.5,
  }),
  f('bulgur', 'Bulgur', 'Reis und Nudeln', 342, 12, 69, 1.3, {
    state: 'trocken',
    cookedFactor: 2.5,
    pricePerKg: 2.5,
  }),
  f('rice', 'Reis (Basmati/Langkorn)', 'Reis und Nudeln', 355, 7.5, 78, 0.7, {
    state: 'trocken',
    cookedFactor: 2.5,
    pricePerKg: 2.2,
  }),
  f('pasta', 'Nudeln (Hartweizen)', 'Reis und Nudeln', 359, 12.5, 71, 1.5, {
    state: 'trocken',
    cookedFactor: 2.2,
    pricePerKg: 1.5,
  }),
  f('lentils_red', 'Rote Linsen', 'Reis und Nudeln', 330, 24, 48, 1.5, {
    state: 'trocken',
    cookedFactor: 2.3,
    pricePerKg: 3,
  }),
  f('chickpeas', 'Kichererbsen (Dose, abgetropft)', 'Sonstiges', 125, 7.5, 16, 2.6, { pricePerKg: 3 }),
  f('kidney', 'Kidneybohnen (Dose, abgetropft)', 'Sonstiges', 90, 6.5, 13, 0.6, { pricePerKg: 3 }),
  f('passata', 'Passierte Tomaten', 'Sonstiges', 33, 1.4, 5.5, 0.2, { pricePerKg: 1.5 }),
  f('olive_oil', 'Olivenöl', 'Sonstiges', 884, 0, 0, 100, { unit: 'ml', pricePerKg: 9 }),
  f('honey', 'Honig', 'Sonstiges', 304, 0.3, 82, 0, { pricePerKg: 8 }),
  f('peanut_butter', 'Erdnussmus', 'Snacks', 600, 25, 14, 50, { pricePerKg: 7 }),
  f('almonds', 'Mandeln', 'Snacks', 580, 21, 8, 50, { pricePerKg: 12 }),
  f('trail_mix', 'Studentenfutter', 'Snacks', 470, 13, 40, 30, { pricePerKg: 10 }),
  f('rice_cakes', 'Reiswaffeln', 'Snacks', 390, 8, 81, 3, {
    pieceG: 8,
    pieceName: 'Reiswaffel',
    pricePerKg: 6,
  }),
  f('hummus', 'Hummus', 'Snacks', 250, 7.5, 12, 18, { pricePerKg: 8 }),
  // Getränke
  f('ayran', 'Ayran', 'Getränke', 36, 1.7, 2.4, 2, { unit: 'ml', pricePerKg: 2 }),
  f('water', 'Wasser', 'Getränke', 0, 0, 0, 0, { unit: 'ml', pricePerKg: 0.2 }),
];

const byId = new Map(FOODS.map((x) => [x.id, x]));

export function getFood(id: string): Food {
  const x = byId.get(id);
  if (!x) throw new Error(`Unbekanntes Lebensmittel: ${id}`);
  return x;
}

export function findFood(id: string): Food | undefined {
  return byId.get(id);
}
