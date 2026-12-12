import { createContext, useContext } from 'react';
import type { DateKey, MealSlot } from './types';

export type Tab = 'today' | 'training' | 'nutrition' | 'progress' | 'profile';

export type Route =
  | { name: 'root' }
  | { name: 'workout'; sessionId: string }
  | { name: 'exercise'; exerciseId: string }
  | { name: 'equipment' }
  | { name: 'running' }
  | { name: 'posture' }
  | { name: 'program' }
  | { name: 'recipe'; recipeId: string; date?: DateKey; mealId?: string }
  | { name: 'doner'; slot?: MealSlot }
  | { name: 'shopping' }
  | { name: 'weekplan' }
  | { name: 'addfood'; slot?: MealSlot }
  | { name: 'water' }
  | { name: 'weight' }
  | { name: 'measurements' }
  | { name: 'photos' }
  | { name: 'stats' }
  | { name: 'report' }
  | { name: 'achievements' }
  | { name: 'checkin' }
  | {
      name: 'settings';
      section: 'profil' | 'training' | 'ernaehrung' | 'erinnerungen' | 'daten' | 'datenschutz';
    };

export interface Nav {
  tab: Tab;
  push: (r: Route) => void;
  pop: () => void;
  go: (tab: Tab, r?: Route) => void;
}

export const NavCtx = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavCtx);
  if (!n) throw new Error('NavCtx fehlt');
  return n;
}
