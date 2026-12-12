import { useCallback, useEffect, useMemo, useState, type JSX } from 'react';
import { LuChartLine, LuDumbbell, LuHouse, LuUser, LuUtensils } from 'react-icons/lu';
import { cx, Toasts } from './components/ui';
import { dateKey } from './lib/date';
import { NavCtx, type Nav, type Route, type Tab } from './lib/nav';
import { dueReminders, showLocalNotification } from './lib/reminders';
import { activeSession } from './lib/session';
import { useStore } from './lib/store';
import { ExerciseDetail, EquipmentScreen } from './screens/ExerciseDetail';
import { Nutrition, Shopping, Water, WeekPlan } from './screens/Nutrition';
import { AddFood, Doner, RecipeDetail } from './screens/NutritionDetail';
import { Onboarding } from './screens/Onboarding';
import { Profile, Settings } from './screens/Profile';
import {
  Achievements,
  Measurements,
  Photos,
  Progress,
  Report,
  TrainingStats,
  WeightHistory,
} from './screens/Progress';
import { Posture, Running } from './screens/Running';
import { Today } from './screens/Today';
import { Program, Training } from './screens/Training';
import { WorkoutSession } from './screens/WorkoutSession';

const TABS: { id: Tab; label: string; icon: typeof LuHouse }[] = [
  { id: 'today', label: 'Heute', icon: LuHouse },
  { id: 'training', label: 'Training', icon: LuDumbbell },
  { id: 'nutrition', label: 'Ernährung', icon: LuUtensils },
  { id: 'progress', label: 'Fortschritt', icon: LuChartLine },
  { id: 'profile', label: 'Profil', icon: LuUser },
];

const ROOTS: Record<Tab, () => JSX.Element> = {
  today: Today,
  training: Training,
  nutrition: Nutrition,
  progress: Progress,
  profile: Profile,
};

function renderRoute(tab: Tab, r: Route) {
  switch (r.name) {
    case 'root': {
      const C = ROOTS[tab];
      return <C />;
    }
    case 'workout':
      return <WorkoutSession sessionId={r.sessionId} />;
    case 'exercise':
      return <ExerciseDetail exerciseId={r.exerciseId} />;
    case 'equipment':
      return <EquipmentScreen />;
    case 'running':
      return <Running />;
    case 'posture':
      return <Posture />;
    case 'program':
      return <Program />;
    case 'recipe':
      return <RecipeDetail recipeId={r.recipeId} date={r.date} mealId={r.mealId} />;
    case 'doner':
      return <Doner slot={r.slot} />;
    case 'shopping':
      return <Shopping />;
    case 'weekplan':
      return <WeekPlan />;
    case 'addfood':
      return <AddFood slot={r.slot} />;
    case 'water':
      return <Water />;
    case 'weight':
      return <WeightHistory />;
    case 'measurements':
      return <Measurements />;
    case 'photos':
      return <Photos />;
    case 'stats':
      return <TrainingStats />;
    case 'report':
      return <Report />;
    case 'achievements':
      return <Achievements />;
    case 'checkin':
      return <Today />;
    case 'settings':
      return <Settings section={r.section} />;
  }
}

function useServiceWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (!('serviceWorker' in navigator) || (location.hostname === 'localhost' && location.port === '5173'))
      return;
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          nw?.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(nw);
          });
        });
        const check = () => reg.update().catch(() => undefined);
        document.addEventListener(
          'visibilitychange',
          () => document.visibilityState === 'visible' && check(),
        );
      })
      .catch(() => undefined);
    // Nur bei einem Update neu laden – nicht beim allerersten Aktivieren des Service Workers
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded || !hadController) return;
      reloaded = true;
      location.reload();
    });
  }, []);
  return { waiting, apply: () => waiting?.postMessage('SKIP_WAITING') };
}

function useReminders() {
  const { data, toast } = useStore();
  useEffect(() => {
    const KEY = 'fitness.firedReminders';
    const tick = () => {
      let fired: Record<string, string> = {};
      try {
        fired = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      } catch {
        /* leer */
      }
      const due = dueReminders(data.settings.reminders, new Date(), fired);
      if (!due.length) return;
      for (const r of due) {
        fired[r.id] = dateKey();
        toast(`⏰ ${r.label}`, 'info');
        showLocalNotification('Fitness', r.label);
      }
      try {
        localStorage.setItem(KEY, JSON.stringify(fired));
      } catch {
        /* leer */
      }
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [data.settings.reminders, toast]);
}

export function App() {
  const { data, saveError } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({
    today: [{ name: 'root' }],
    training: [{ name: 'root' }],
    nutrition: [{ name: 'root' }],
    progress: [{ name: 'root' }],
    profile: [{ name: 'root' }],
  });
  const sw = useServiceWorker();
  useReminders();

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', data.settings.theme === 'dark' ? '#000000' : '#f2f2f7');
  }, [data.settings.theme]);

  const scrollTop = () => window.scrollTo({ top: 0 });
  const push = useCallback(
    (r: Route) => {
      setStacks((s) => ({ ...s, [tab]: [...s[tab], r] }));
      scrollTop();
    },
    [tab],
  );
  const pop = useCallback(() => {
    setStacks((s) => ({ ...s, [tab]: s[tab].length > 1 ? s[tab].slice(0, -1) : s[tab] }));
    scrollTop();
  }, [tab]);
  const go = useCallback((t: Tab, r?: Route) => {
    setTab(t);
    setStacks((s) => ({ ...s, [t]: r ? [{ name: 'root' }, r] : s[t] }));
    scrollTop();
  }, []);
  const nav: Nav = useMemo(() => ({ tab, push, pop, go }), [tab, push, pop, go]);

  if (!data.settings.onboardingDone) {
    return (
      <>
        <Onboarding />
        <Toasts />
      </>
    );
  }

  const current = stacks[tab][stacks[tab].length - 1];
  const running = activeSession(data);
  const onWorkout = current.name === 'workout';

  return (
    <NavCtx.Provider value={nav}>
      <main key={`${tab}-${stacks[tab].length}-${current.name}`}>{renderRoute(tab, current)}</main>

      {sw.waiting && (
        <div className="fixed inset-x-0 top-0 z-50 px-4 pt-[max(env(safe-area-inset-top),12px)]">
          <button
            className="mx-auto flex w-full max-w-xl items-center justify-between rounded-2xl bg-card2 px-4 py-3 text-left shadow-xl ring-1 ring-line"
            onClick={sw.apply}
          >
            <span className="text-sm font-semibold">Neue Version verfügbar</span>
            <span className="text-sm font-bold text-accent">Aktualisieren</span>
          </button>
        </div>
      )}
      {saveError && (
        <div className="fixed inset-x-4 top-[max(env(safe-area-inset-top),12px)] z-50 rounded-2xl bg-danger px-4 py-3 text-sm font-semibold text-white">
          {saveError}
        </div>
      )}

      {running && !onWorkout && (
        <button
          className="fixed inset-x-4 z-30 mx-auto flex max-w-xl items-center justify-between rounded-2xl bg-accent px-4 py-3 text-accent-ink shadow-xl"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 76px)' }}
          onClick={() => go('training', { name: 'workout', sessionId: running.id })}
        >
          <span className="text-sm font-bold">
            {running.status === 'paused' ? 'Pausiert' : 'Training läuft'}: {running.title}
          </span>
          <span className="text-sm font-bold">Öffnen ›</span>
        </button>
      )}

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}
        aria-label="Hauptnavigation"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {TABS.map((t) => {
            const active = t.id === tab;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                className={cx(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 pt-1.5 text-[10.5px] font-semibold transition',
                  active ? 'text-accent' : 'text-muted',
                )}
                onClick={() => (
                  active ? setStacks((s) => ({ ...s, [t.id]: [{ name: 'root' }] })) : setTab(t.id),
                  scrollTop()
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={24} strokeWidth={active ? 2.4 : 2} />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>
      <Toasts />
    </NavCtx.Provider>
  );
}
