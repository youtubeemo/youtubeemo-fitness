import { defaultEquipment } from '../data/equipment';
import { DEFAULT_TRAINING_DAYS } from '../data/program';
import { dateKey } from './date';
import { uid } from './id';
import type { AppData, Profile, Reminder, Settings } from './types';

export const DATA_VERSION = 1;

export const DEFAULT_GOALS = [
  'Breitere Schultern',
  'Breiter Rücken und V-Form',
  'Größerer Bizeps',
  'Kräftiger Trizeps',
  'Muskulöse Brust',
  'Sichtbares Sixpack',
  'Verbesserte Körperhaltung',
  'Ausgewogener Muskelaufbau',
  'Gesunde Gewichtszunahme',
  'Verbesserte Ausdauer',
];

export function emptyProfile(): Profile {
  return {
    name: '',
    age: 0,
    sex: 'm',
    heightCm: 0,
    startWeightKg: 0,
    goalWeightKg: 0,
    experience: 'anfaenger',
    job: '',
    gym: '',
    trainingTime: 'morgens',
    sessionMinutes: 60,
    goals: [...DEFAULT_GOALS],
  };
}

function reminder(label: string, time: string, weekdays = [0, 1, 2, 3, 4, 5, 6]): Reminder {
  return { id: uid(), label, time, enabled: false, weekdays };
}

export function defaultSettings(today = dateKey()): Settings {
  return {
    theme: 'dark',
    phase: 1,
    programStart: today,
    trainingDays: [...DEFAULT_TRAINING_DAYS[1]],
    kcalTarget: 2700,
    proteinMin: 100,
    proteinMax: 120,
    fatTarget: 85,
    waterTargetMl: 2500,
    weeklyGainMinKg: 0.15,
    weeklyGainMaxKg: 0.3,
    mealTimes: {
      pre: '06:30',
      post: '08:00',
      snack1: '11:00',
      lunch: '13:30',
      snack2: '16:30',
      dinner: '20:00',
      late: '22:00',
    },
    preferences: '',
    intolerances: '',
    excludedFoods: [],
    reminders: [
      reminder('Morgendliches Training', '06:45'),
      reminder('Frühstück', '08:00'),
      reminder('Mittagessen', '13:30'),
      reminder('Abendessen', '20:00'),
      reminder('Wasser trinken', '10:00'),
      reminder('Gewicht erfassen', '06:15'),
      reminder('Schlafenszeit', '22:30'),
      reminder('Wöchentliche Körpermessung', '09:00', [0]),
    ],
    shoppingServings: 1,
    excludeRestaurantFromShopping: true,
    jogEnabled: true,
    postureEnabled: true,
    haptics: true,
    onboardingDone: false,
    privacyAccepted: false,
  };
}

export function createInitialData(today = dateKey()): AppData {
  return {
    version: DATA_VERSION,
    profile: emptyProfile(),
    settings: defaultSettings(today),
    days: {},
    sessions: [],
    weights: [],
    measurements: [],
    photos: [],
    runs: [],
    equipment: defaultEquipment(),
    targets: {},
    decisions: [],
    customFoods: [],
    favorites: [],
    workoutOverrides: {},
    weekVariants: {},
    shopping: {},
    achievements: {},
    dismissed: {},
  };
}

/**
 * Startschätzung des Energiebedarfs (Mifflin-St-Jeor × Aktivitätsfaktor + Überschuss für Aufbau).
 * Nur ein Ausgangswert – die App passt ihn später regelbasiert anhand des Gewichtsverlaufs an.
 */
export function suggestTargets(p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'startWeightKg'>): {
  kcal: number;
  proteinMin: number;
  proteinMax: number;
  fat: number;
  bmr: number;
} {
  const w = p.startWeightKg || 70;
  const bmr = 10 * w + 6.25 * (p.heightCm || 175) - 5 * (p.age || 30) + (p.sex === 'w' ? -161 : 5);
  // Stehender Beruf + tägliches Training ≈ 1,6; Überschuss ≈ 250 kcal für langsamen Aufbau
  const kcal = Math.round((bmr * 1.6 + 250) / 50) * 50;
  return {
    bmr: Math.round(bmr),
    kcal,
    proteinMin: Math.round((w * 1.7) / 5) * 5,
    proteinMax: Math.round((w * 2.0) / 5) * 5,
    fat: Math.round((kcal * 0.28) / 9 / 5) * 5,
  };
}
