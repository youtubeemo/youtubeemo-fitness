// Globaler Zustand: lädt Daten aus IndexedDB, speichert Änderungen automatisch (entprellt)
// und erkennt den Tageswechsel um Mitternacht (Europe/Berlin).
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { dateKey } from './date';
import { loadData, saveData } from './db';
import { newDayLog } from './nutrition';
import { newAchievements } from './report';
import type { AppData, DateKey, DayLog } from './types';

export interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'info' | 'warn';
}

interface Store {
  data: AppData;
  today: DateKey;
  update: (fn: (draft: AppData) => void) => void;
  replace: (next: AppData) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  toasts: Toast[];
  saveError: string | null;
}

const Ctx = createContext<Store | null>(null);

/** Liefert den Tageseintrag; legt ihn im Entwurf an, falls er fehlt (alte Tage werden nie überschrieben). */
export function ensureDay(d: AppData, date: DateKey): DayLog {
  if (!d.days[date]) d.days[date] = newDayLog(date, d);
  return d.days[date];
}

/** Vorschau eines Tages ohne Speichern (z. B. für zukünftige Tage im Wochenplan). */
export function viewDay(d: AppData, date: DateKey): DayLog {
  return d.days[date] ?? newDayLog(date, d);
}

export function haptic(d: AppData, pattern: number | number[] = 8): void {
  if (d.settings.haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* iOS Safari unterstützt keine Vibration */
    }
  }
}

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: AppData }) {
  const [data, setData] = useState<AppData | null>(initial ?? null);
  const [today, setToday] = useState<DateKey>(dateKey());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const pending = useRef<AppData | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const dataRef = useRef<AppData | null>(data);
  dataRef.current = data;

  const writing = useRef(false);
  // Jede Änderung wird sofort in IndexedDB geschrieben (Transaktion startet synchron),
  // damit auch ein abruptes Schließen der App keine Daten verliert. Schreibvorgänge werden zusammengefasst.
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (writing.current) return;
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    writing.current = true;
    saveData(next)
      .then(
        () => setSaveError(null),
        (e: unknown) => setSaveError(`Speichern fehlgeschlagen: ${(e as Error)?.message ?? e}`),
      )
      .finally(() => {
        writing.current = false;
        if (pending.current) flush();
      });
  }, []);

  const schedule = useCallback(
    (next: AppData) => {
      pending.current = next;
      flush();
    },
    [flush],
  );

  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const update = useCallback(
    (fn: (draft: AppData) => void) => {
      const cur = dataRef.current;
      if (!cur) return;
      const next = structuredClone(cur);
      fn(next);
      const fresh = newAchievements(next);
      for (const id of fresh) next.achievements[id] = dateKey();
      dataRef.current = next;
      setData(next);
      schedule(next);
      if (fresh.length) toast('Neuer Erfolg freigeschaltet! 🏆');
    },
    [schedule, toast],
  );

  const replace = useCallback(
    (next: AppData) => {
      dataRef.current = next;
      setData(next);
      pending.current = next;
      flush();
    },
    [flush],
  );

  // Laden
  useEffect(() => {
    if (initial) return;
    loadData().then(
      (d) => {
        const t = dateKey();
        if (d.settings.onboardingDone && !d.days[t]) d.days[t] = newDayLog(t, d);
        dataRef.current = d;
        setData(d);
      },
      (e: unknown) => setLoadError(String((e as Error)?.message ?? e)),
    );
  }, [initial]);

  // Tageswechsel um Mitternacht erkennen; neuer Tag bekommt einen neuen Plan, alte Tage bleiben erhalten.
  useEffect(() => {
    const tick = () => {
      const t = dateKey();
      setToday((prev) => (prev === t ? prev : t));
    };
    const id = window.setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  useEffect(() => {
    const d = dataRef.current;
    if (d && d.settings.onboardingDone && !d.days[today]) update((draft) => void ensureDay(draft, today));
  }, [today, data?.settings.onboardingDone, update]);

  // Beim Verlassen sofort speichern
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);

  const value = useMemo(
    () => (data ? { data, today, update, replace, toast, toasts, saveError } : null),
    [data, today, update, replace, toast, toasts, saveError],
  );

  if (loadError)
    return (
      <div className="p-8 pt-24 text-center">
        <p className="text-lg font-semibold">Daten konnten nicht geladen werden.</p>
        <p className="mt-2 text-sm text-muted">{loadError}</p>
        <p className="mt-4 text-sm text-muted">
          Privater Modus oder gesperrter Speicher? Bitte Safari im normalen Modus verwenden.
        </p>
      </div>
    );
  if (!value)
    return (
      <div className="flex h-dvh items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-line border-t-accent" />
      </div>
    );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider fehlt');
  return s;
}
