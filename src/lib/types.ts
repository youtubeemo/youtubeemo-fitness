// Zentrale Datentypen. Alle persönlichen Daten liegen ausschließlich lokal (IndexedDB).

export type DateKey = string; // YYYY-MM-DD in Europe/Berlin
export type MealSlot = 'pre' | 'post' | 'snack1' | 'lunch' | 'snack2' | 'dinner' | 'late';
export type Phase = 1 | 2 | 3;

export interface Profile {
  name: string;
  age: number;
  sex: 'm' | 'w';
  heightCm: number;
  startWeightKg: number;
  goalWeightKg: number;
  experience: 'anfaenger' | 'fortgeschritten';
  job: string;
  gym: string;
  trainingTime: 'morgens' | 'mittags' | 'abends';
  sessionMinutes: number;
  goals: string[];
}

export interface Reminder {
  id: string;
  label: string;
  time: string; // HH:MM
  enabled: boolean;
  weekdays: number[]; // 0 = Sonntag … 6 = Samstag
}

export interface Settings {
  theme: 'dark' | 'light';
  phase: Phase;
  programStart: DateKey;
  trainingDays: number[]; // Wochentage 0–6
  kcalTarget: number;
  proteinMin: number;
  proteinMax: number;
  fatTarget: number;
  waterTargetMl: number;
  weeklyGainMinKg: number;
  weeklyGainMaxKg: number;
  mealTimes: Record<MealSlot, string>;
  preferences: string;
  intolerances: string;
  excludedFoods: string[];
  reminders: Reminder[];
  shoppingServings: number;
  excludeRestaurantFromShopping: boolean;
  jogEnabled: boolean;
  postureEnabled: boolean;
  haptics: boolean;
  lastBackupAt?: string;
  onboardingDone: boolean;
  privacyAccepted: boolean;
}

export interface PlannedMeal {
  id: string;
  slot: MealSlot;
  recipeId: string;
  scale: number;
  done: boolean;
  time?: string;
}

export interface FoodEntry {
  id: string;
  name: string;
  slot: MealSlot;
  time: string; // ISO
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  kcalMin?: number;
  kcalMax?: number;
  estimate: boolean;
  source: 'custom' | 'food' | 'restaurant';
  detail?: string;
}

export interface WaterEntry {
  id: string;
  time: string; // ISO
  ml: number;
}

export interface Checkin {
  sleepHours: number;
  sleepQuality: number; // 1–5
  energy: number; // 1–5
  soreness: number; // 1–5 (5 = stark)
  stress: number; // 1–5 (5 = stark)
  pain: boolean;
  painNote: string;
  motivation: number; // 1–5
  warning: boolean; // akute Warnzeichen
  savedAt: string;
}

export interface DayLog {
  date: DateKey;
  meals: PlannedMeal[];
  extras: FoodEntry[];
  water: WaterEntry[];
  tasks: Record<string, boolean>;
  checkin?: Checkin;
  postureDone: string[];
  planVariant?: number;
}

export interface SetLog {
  weight: number;
  reps: number;
  rpe?: number;
  rir?: number;
  done: boolean;
  note?: string;
}

export interface ExerciseLog {
  exerciseId: string;
  plannedSets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  sets: SetLog[];
  skipped: boolean;
  techniqueOk: boolean;
  pain: boolean;
  swappedFrom?: string;
}

export interface WorkoutSession {
  id: string;
  date: DateKey;
  workoutId: string;
  title: string;
  startedAt: string;
  endedAt?: string;
  pausedMs: number;
  pauseStartedAt?: string;
  status: 'active' | 'paused' | 'done';
  exercises: ExerciseLog[];
  light: boolean;
}

export interface WeightEntry {
  date: DateKey;
  kg: number;
}

export interface Measurement {
  id: string;
  date: DateKey;
  bicepsL?: number;
  bicepsR?: number;
  chest?: number;
  shoulders?: number;
  belly?: number;
  waist?: number;
  thigh?: number;
}

export type PhotoView = 'front' | 'side' | 'back';

export interface PhotoMeta {
  id: string;
  date: DateKey;
  view: PhotoView;
  weightKg?: number;
  mime: string;
}

export interface RunLog {
  id: string;
  date: DateKey;
  type: 'jog' | 'walk' | 'interval';
  durationSec: number;
  distanceKm?: number;
  treadmillKmh?: number;
  inclinePct?: number;
  rpe?: number;
  gps: boolean;
  note?: string;
}

export interface Equipment {
  id: string;
  name: string;
  status: 'unbekannt' | 'vorhanden' | 'nicht_vorhanden';
  incrementKg: number;
  note: string;
  photoId?: string;
  custom: boolean;
}

export interface ExerciseTarget {
  weight: number;
  since: DateKey;
}

export interface Decision {
  id: string;
  date: DateKey;
  kind: 'progression' | 'kcal' | 'phase';
  subject: string;
  from: number;
  to: number;
  accepted: boolean;
  reason: string;
}

export interface CustomFood {
  id: string;
  name: string;
  portionG: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface ShoppingState {
  checked: string[];
  removed: string[];
  custom: { id: string; name: string; done: boolean }[];
}

export interface AppData {
  version: number;
  profile: Profile;
  settings: Settings;
  days: Record<DateKey, DayLog>;
  sessions: WorkoutSession[];
  weights: WeightEntry[];
  measurements: Measurement[];
  photos: PhotoMeta[];
  runs: RunLog[];
  equipment: Equipment[];
  targets: Record<string, ExerciseTarget>;
  decisions: Decision[];
  customFoods: CustomFood[];
  favorites: string[];
  workoutOverrides: Record<DateKey, string>;
  weekVariants: Record<DateKey, number>; // Montag der Woche -> Planvariante
  shopping: Record<DateKey, ShoppingState>;
  achievements: Record<string, DateKey>;
  dismissed: Record<string, DateKey>;
}
