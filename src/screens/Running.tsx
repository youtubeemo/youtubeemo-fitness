import { useEffect, useRef, useState } from 'react';
import { LuMapPin, LuPause, LuPlay, LuSquare, LuTimer, LuTrash2 } from 'react-icons/lu';
import { POSTURE_ROUTINE, POSTURE_STRENGTH, POSTURE_WARNING } from '../data/posture';
import { getExercise } from '../data/exercises';
import { BarChart } from '../components/charts';
import { ExerciseIllustration } from '../components/Illustration';
import {
  Check,
  Confirm,
  cx,
  Header,
  Note,
  NumberField,
  Page,
  Rating,
  Section,
  Segmented,
  Sheet,
} from '../components/ui';
import { formatDate, formatDuration, formatShort, weekStart, addDays } from '../lib/date';
import { fmtNum, pace } from '../lib/format';
import { uid } from '../lib/id';
import { useNav } from '../lib/nav';
import { recoveryScore } from '../lib/recovery';
import { distanceKm, jogPlan, runRecords } from '../lib/running';
import { ensureDay, haptic, useStore } from '../lib/store';
import { planForDate, programWeek } from '../lib/training';
import type { RunLog } from '../lib/types';

interface ActiveRun {
  startedAt: number;
  accMs: number;
  since: number | null;
  type: RunLog['type'];
  gps: boolean;
  km: number;
  last?: { lat: number; lon: number };
}

const KEY = 'fitness.activeRun';
const loadRun = (): ActiveRun | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};
const saveRun = (r: ActiveRun | null) => {
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r));
    else localStorage.removeItem(KEY);
  } catch {
    /* Speicher nicht verfügbar */
  }
};

export function Running() {
  const { data, update, today, toast } = useStore();
  const nav = useNav();
  const week = programWeek(data.settings, today);
  const rec = data.days[today]?.checkin ? recoveryScore(data.days[today].checkin!) : null;
  const plan = jogPlan(week, planForDate(data, today), rec);
  const [run, setRunState] = useState<ActiveRun | null>(loadRun);
  const [now, setNow] = useState(Date.now());
  const [form, setForm] = useState<Partial<RunLog> | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [del, setDel] = useState<RunLog | null>(null);
  const lastPhase = useRef<string>('');
  const setRun = (r: ActiveRun | null) => {
    setRunState(r);
    saveRun(r);
  };

  useEffect(() => {
    if (!run?.since) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [run?.since]);

  // Optionales GPS nur bei laufendem Timer, sichtbarem Bildschirm und erteilter Berechtigung
  useEffect(() => {
    if (!run?.gps || !run.since || !('geolocation' in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        if (pos.coords.accuracy > 35) return; // ungenaue Punkte verwerfen
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setRunState((cur) => {
          if (!cur) return cur;
          const add = cur.last ? distanceKm(cur.last, p) : 0;
          const next = { ...cur, last: p, km: cur.km + (add > 0.002 && add < 0.2 ? add : 0) };
          saveRun(next);
          return next;
        });
        setGpsError(null);
      },
      (err) => setGpsError(err.code === 1 ? 'Standortzugriff wurde nicht erlaubt.' : 'Kein GPS-Signal.'),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [run?.gps, run?.since]);

  const elapsedMs = run ? run.accMs + (run.since ? now - run.since : 0) : 0;
  const elapsed = Math.floor(elapsedMs / 1000);

  // Intervall-Hinweise
  let phaseText = '';
  if (run?.type === 'interval' && plan.intervals) {
    const { jogSec, walkSec, rounds } = plan.intervals;
    const cycle = jogSec + walkSec;
    const round = Math.floor(elapsed / cycle);
    const inCycle = elapsed % cycle;
    if (round >= rounds) phaseText = 'Geschafft – locker auslaufen';
    else
      phaseText =
        inCycle < jogSec
          ? `Runde ${round + 1}/${rounds}: Joggen · noch ${jogSec - inCycle} s`
          : `Runde ${round + 1}/${rounds}: Gehen · noch ${cycle - inCycle} s`;
  }
  useEffect(() => {
    const key = phaseText.split(' · ')[0];
    if (run?.since && key && key !== lastPhase.current) {
      if (lastPhase.current) haptic(data, [80, 60, 80]);
      lastPhase.current = key;
    }
  }, [phaseText, run?.since, data]);

  const start = (gps: boolean) => {
    const type: RunLog['type'] =
      plan.type === 'interval' ? 'interval' : plan.type === 'walk' ? 'walk' : 'jog';
    setRun({ startedAt: Date.now(), accMs: 0, since: Date.now(), type, gps, km: 0 });
    lastPhase.current = '';
    haptic(data, 15);
  };
  const pause = () => run && setRun({ ...run, accMs: elapsedMs, since: null });
  const resume = () => run && setRun({ ...run, since: Date.now() });
  const stop = () => {
    if (!run) return;
    setForm({
      date: today,
      type: run.type,
      durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
      distanceKm: run.gps && run.km > 0 ? Math.round(run.km * 100) / 100 : undefined,
      gps: run.gps,
      rpe: 4,
    });
    setRun(null);
  };
  const saveForm = () => {
    if (!form?.durationSec) return;
    const r: RunLog = {
      id: uid(),
      date: form.date ?? today,
      type: form.type ?? 'jog',
      durationSec: form.durationSec,
      distanceKm: form.distanceKm,
      treadmillKmh: form.treadmillKmh,
      inclinePct: form.inclinePct,
      rpe: form.rpe,
      gps: !!form.gps,
      note: form.note,
    };
    if (!r.distanceKm && r.treadmillKmh)
      r.distanceKm = Math.round(((r.treadmillKmh * r.durationSec) / 3600) * 100) / 100;
    update((x) => {
      x.runs.push(r);
      ensureDay(x, r.date).tasks['jog'] = true;
    });
    setForm(null);
    toast('Einheit gespeichert');
  };

  const runs = [...data.runs].sort((a, b) => b.date.localeCompare(a.date));
  const records = runRecords(data.runs);
  const monday = weekStart(today);
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(monday, -7 * (7 - i)));
  const weekly = weeks.map((w) => ({
    label: formatShort(w),
    value: Math.round(
      data.runs.filter((r) => r.date >= w && r.date <= addDays(w, 6)).reduce((a, r) => a + r.durationSec, 0) /
        60,
    ),
  }));

  return (
    <Page>
      <Header title="Ausdauer" subtitle="Morgendliches Joggen" onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <div className="card">
          <p className="text-xs text-muted">Heute empfohlen · Woche {week}</p>
          <p className="text-xl font-bold">{plan.title}</p>
          <p className="text-[14px] text-muted">{plan.text}</p>
        </div>

        {plan.type !== 'none' && (
          <div className="card text-center">
            <p className="num text-[56px] leading-none font-bold tracking-tight">{formatDuration(elapsed)}</p>
            {run?.type === 'interval' && <p className="mt-2 font-semibold text-accent">{phaseText}</p>}
            {run?.gps && (
              <p className="num mt-2 text-sm text-muted">
                <LuMapPin className="inline" /> {fmtNum(run.km, 2)} km · {pace(elapsed, run.km)}
              </p>
            )}
            {gpsError && <p className="mt-1 text-xs text-warn">{gpsError}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              {!run ? (
                <>
                  <button className="btn-primary col-span-2" onClick={() => start(false)}>
                    <LuPlay /> Timer starten
                  </button>
                  <button className="btn col-span-2" onClick={() => start(true)}>
                    <LuMapPin /> Mit GPS starten (optional)
                  </button>
                </>
              ) : (
                <>
                  {run.since ? (
                    <button className="btn" onClick={pause}>
                      <LuPause /> Pause
                    </button>
                  ) : (
                    <button className="btn" onClick={resume}>
                      <LuPlay /> Weiter
                    </button>
                  )}
                  <button className="btn-primary" onClick={stop}>
                    <LuSquare /> Beenden
                  </button>
                </>
              )}
            </div>
            <p className="mt-3 text-left text-[11px] leading-snug text-muted">
              GPS wird nur nach deiner Freigabe genutzt und nur, solange die App geöffnet und der Bildschirm
              an ist. Eine Web-App kann auf dem iPhone nicht zuverlässig im Hintergrund aufzeichnen – die
              Distanz kann daher unvollständig sein. Standortdaten werden nicht gespeichert, nur die
              berechnete Distanz.
            </p>
          </div>
        )}

        <button
          className="btn w-full"
          onClick={() => setForm({ date: today, type: 'jog', durationSec: 15 * 60, gps: false, rpe: 4 })}
        >
          <LuTimer /> Einheit manuell eintragen (z. B. Laufband)
        </button>
      </div>

      <Section title="Bestleistungen">
        <div className="grid grid-cols-3 gap-2">
          <div className="card p-3">
            <p className="text-[11px] text-muted">Längste Dauer</p>
            <p className="num font-bold">
              {records.longestSec ? formatDuration(records.longestSec.durationSec) : '–'}
            </p>
          </div>
          <div className="card p-3">
            <p className="text-[11px] text-muted">Weiteste Distanz</p>
            <p className="num font-bold">
              {records.longestKm ? `${fmtNum(records.longestKm.distanceKm!, 2)} km` : '–'}
            </p>
          </div>
          <div className="card p-3">
            <p className="text-[11px] text-muted">Bestes Tempo</p>
            <p className="num text-sm font-bold">
              {records.bestPace ? pace(records.bestPace.durationSec, records.bestPace.distanceKm) : '–'}
            </p>
          </div>
        </div>
      </Section>

      <Section title="Minuten pro Woche">
        <div className="card">
          <BarChart points={weekly} unit="Min." />
        </div>
      </Section>

      <Section title="Verlauf">
        {runs.length === 0 ? (
          <p className="card text-center text-sm text-muted">Noch keine Einheiten.</p>
        ) : (
          <div className="card py-1">
            {runs.slice(0, 30).map((r, i) => (
              <div
                key={r.id}
                className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}
              >
                <div className="flex-1">
                  <p className="text-[15px] font-medium">
                    {r.type === 'walk' ? 'Gehen' : r.type === 'interval' ? 'Intervall' : 'Joggen'} ·{' '}
                    {formatDuration(r.durationSec)}
                  </p>
                  <p className="num text-xs text-muted">
                    {formatDate(r.date)}
                    {r.distanceKm
                      ? ` · ${fmtNum(r.distanceKm, 2)} km · ${pace(r.durationSec, r.distanceKm)}`
                      : ''}
                    {r.treadmillKmh ? ` · Laufband ${fmtNum(r.treadmillKmh, 1)} km/h` : ''}
                    {r.inclinePct ? ` · ${fmtNum(r.inclinePct, 1)} % Steigung` : ''}
                    {r.rpe ? ` · Belastung ${r.rpe}/5` : ''}
                  </p>
                </div>
                <button className="btn btn-sm" onClick={() => setDel(r)} aria-label="Eintrag löschen">
                  <LuTrash2 />
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Sheet
        open={!!form}
        onClose={() => setForm(null)}
        title="Einheit speichern"
        footer={
          <button className="btn-primary w-full" onClick={saveForm} disabled={!form?.durationSec}>
            Speichern
          </button>
        }
      >
        {form && (
          <div className="space-y-4">
            <Segmented
              small
              value={form.type ?? 'jog'}
              onChange={(v) => setForm({ ...form, type: v })}
              options={[
                { value: 'jog', label: 'Joggen' },
                { value: 'interval', label: 'Intervall' },
                { value: 'walk', label: 'Gehen' },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="Dauer"
                value={form.durationSec ? Math.round((form.durationSec / 60) * 10) / 10 : undefined}
                onChange={(v) => setForm({ ...form, durationSec: v ? Math.round(v * 60) : undefined })}
                suffix="Min."
                min={0.5}
                max={300}
              />
              <NumberField
                label="Distanz (optional)"
                value={form.distanceKm}
                onChange={(v) => setForm({ ...form, distanceKm: v })}
                suffix="km"
                min={0}
                max={100}
              />
              <NumberField
                label="Laufband (optional)"
                value={form.treadmillKmh}
                onChange={(v) => setForm({ ...form, treadmillKmh: v })}
                suffix="km/h"
                min={0}
                max={25}
              />
              <NumberField
                label="Steigung (optional)"
                value={form.inclinePct}
                onChange={(v) => setForm({ ...form, inclinePct: v })}
                suffix="%"
                min={0}
                max={20}
              />
            </div>
            {form.durationSec && form.distanceKm ? (
              <p className="num text-sm text-muted">
                Durchschnittstempo: {pace(form.durationSec, form.distanceKm)}
              </p>
            ) : null}
            <div>
              <p className="label">Belastungsempfinden</p>
              <Rating
                value={form.rpe ?? 3}
                onChange={(v) => setForm({ ...form, rpe: v })}
                labels={['sehr leicht', 'sehr schwer']}
              />
            </div>
            <input
              className="input"
              placeholder="Notiz (optional)"
              value={form.note ?? ''}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </div>
        )}
      </Sheet>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title="Eintrag löschen?"
        text="Diese Ausdauereinheit wird entfernt."
        confirmLabel="Löschen"
        danger
        onConfirm={() => del && update((x) => void (x.runs = x.runs.filter((r) => r.id !== del.id)))}
      />
    </Page>
  );
}

export function Posture() {
  const { data, update, today } = useStore();
  const nav = useNav();
  const day = data.days[today];
  const done = day?.postureDone ?? [];
  const [timer, setTimer] = useState<{ id: string; end: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!timer) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [timer]);
  const left = timer ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : 0;
  useEffect(() => {
    if (timer && left === 0) {
      haptic(data, [100, 60, 100]);
      toggle(timer.id, true);
      setTimer(null);
    }
  }, [left, timer]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string, force?: boolean) =>
    update((x) => {
      const d = ensureDay(x, today);
      const has = d.postureDone.includes(id);
      if (force === true && has) return;
      d.postureDone =
        has && force !== true ? d.postureDone.filter((q) => q !== id) : [...new Set([...d.postureDone, id])];
    });
  const total = POSTURE_ROUTINE.reduce((a, p) => a + p.seconds, 0);

  return (
    <Page>
      <Header
        title="Körperhaltung"
        subtitle={`Tägliche Routine · ca. ${Math.round(total / 60)} Min.`}
        onBack={nav.pop}
      />
      <div className="space-y-3 px-4">
        <p className="text-[14px] text-muted">
          Ziel: aufrechte Haltung unterstützen und die hintere Schulter- und Rückenmuskulatur kräftigen.
          Sanfte Mobilisation ohne Geräte, Kräftigung im Studio an Maschinen und Kabelzügen.
        </p>
        <div className="card py-1">
          {POSTURE_ROUTINE.map((p, i) => {
            const ex = getExercise(p.exerciseId);
            const isDone = done.includes(p.exerciseId);
            const running = timer?.id === p.exerciseId;
            return (
              <div
                key={p.exerciseId}
                className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}
              >
                <Check done={isDone} onClick={() => toggle(p.exerciseId)} label={`${ex.name} abhaken`} />
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => nav.push({ name: 'exercise', exerciseId: ex.id })}
                >
                  <p className={cx('text-[15px] font-medium', isDone && 'text-muted line-through')}>
                    {ex.name}
                  </p>
                  <p className="text-xs text-muted">{p.label}</p>
                </button>
                <button
                  className={running ? 'btn-primary btn-sm num' : 'btn btn-sm num'}
                  onClick={() =>
                    setTimer(running ? null : { id: p.exerciseId, end: Date.now() + p.seconds * 1000 })
                  }
                >
                  {running ? (
                    formatDuration(left)
                  ) : (
                    <>
                      <LuTimer /> {p.seconds}s
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
        <p className="px-1 text-center text-sm text-muted">
          {done.length}/{POSTURE_ROUTINE.length} erledigt heute
        </p>
        <Note tone="warn">{POSTURE_WARNING}</Note>
      </div>
      <Section title="Kräftigung im Studio">
        <div className="grid grid-cols-2 gap-2">
          {POSTURE_STRENGTH.map((id) => {
            const ex = getExercise(id);
            return (
              <button
                key={id}
                className="card p-3 text-left"
                onClick={() => nav.push({ name: 'exercise', exerciseId: id })}
              >
                <ExerciseIllustration kind={ex.illustration} className="h-20 w-full" />
                <p className="mt-1 text-sm font-semibold">{ex.name}</p>
              </button>
            );
          })}
        </div>
      </Section>
    </Page>
  );
}
