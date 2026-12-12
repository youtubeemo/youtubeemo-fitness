import { useRef, useState } from 'react';
import {
  LuCamera,
  LuChevronLeft,
  LuChevronRight,
  LuDumbbell,
  LuFileDown,
  LuPlus,
  LuRuler,
  LuTrash2,
  LuTrophy,
} from 'react-icons/lu';
import { findExercise } from '../data/exercises';
import { BarChart, LineChart } from '../components/charts';
import { WeightSheet } from '../components/sheets';
import { Bar, Confirm, cx, Header, Note, NumberField, Page, Segmented, Sheet, Stat } from '../components/ui';
import { photoDelete, photoSet } from '../lib/db';
import { addDays, dateKey, diffDays, formatDate, formatShort, weekStart } from '../lib/date';
import { fmtInt, fmtNum } from '../lib/format';
import { uid } from '../lib/id';
import { resizeImage, usePhotoUrl } from '../lib/image';
import { useNav } from '../lib/nav';
import { ACHIEVEMENTS, reportWeek, weekReport } from '../lib/report';
import { useStore } from '../lib/store';
import { muscleVolume, personalRecords, sessionDurationMs, sessionVolume, topWeight } from '../lib/training';
import type { Measurement, PhotoMeta, PhotoView } from '../lib/types';
import {
  goalProgress,
  kcalAdvice,
  latestWeight,
  monthAverage,
  sortedWeights,
  weekAverage,
  weeklySeries,
} from '../lib/weight';

export function Progress() {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const [weightOpen, setWeightOpen] = useState(false);
  const [range, setRange] = useState<30 | 90 | 365>(90);
  const p = data.profile;
  const weights = sortedWeights(data.weights);
  const latest = latestWeight(weights);
  const wk = weekAverage(weights, weekStart(today));
  const prevWk = weekAverage(weights, addDays(weekStart(today), -7));
  const month = monthAverage(weights, today);
  const shown = weights.filter((w) => diffDays(today, w.date) < range);
  const weekly = weeklySeries(shown);
  const advice = kcalAdvice(data, today);
  const since = latest ? Math.round((latest.kg - p.startWeightKg) * 10) / 10 : null;
  const prog = goalProgress(p.startWeightKg, wk.avg ?? latest?.kg, p.goalWeightKg);

  const decide = (accepted: boolean) => {
    if (!advice.delta) return;
    const from = data.settings.kcalTarget;
    const to = from + advice.delta;
    update((x) => {
      x.decisions.push({
        id: uid(),
        date: today,
        kind: 'kcal',
        subject: 'kcal',
        from,
        to,
        accepted,
        reason: advice.message,
      });
      if (accepted) x.settings.kcalTarget = to;
    });
    toast(accepted ? `Kalorienziel jetzt ${fmtInt(to)} kcal` : 'Kalorienziel bleibt unverändert', 'info');
  };

  return (
    <Page>
      <Header
        title="Fortschritt"
        right={
          <button className="btn-primary btn-sm" onClick={() => setWeightOpen(true)}>
            <LuPlus /> Gewicht
          </button>
        }
      />
      <div className="space-y-3 px-4">
        <div className="card">
          <div className="grid grid-cols-3 gap-3">
            <Stat
              label="Aktuell"
              value={latest ? fmtNum(latest.kg, 1) : '–'}
              unit="kg"
              sub={latest ? formatShort(latest.date) : 'noch kein Wert'}
            />
            <Stat
              label="Wochenschnitt"
              value={wk.avg !== null ? fmtNum(wk.avg, 1) : '–'}
              unit="kg"
              sub={
                wk.avg !== null && prevWk.avg !== null
                  ? `${wk.avg - prevWk.avg >= 0 ? '+' : ''}${fmtNum(wk.avg - prevWk.avg, 2)} zur Vorwoche`
                  : `${wk.count} Messungen`
              }
            />
            <Stat
              label="30 Tage"
              value={month.avg !== null ? fmtNum(month.avg, 1) : '–'}
              unit="kg"
              sub={`${month.count} Messungen`}
            />
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-[13px]">
              <span className="text-muted">
                Start {fmtNum(p.startWeightKg, 1)} kg → Ziel {fmtNum(p.goalWeightKg, 1)} kg
              </span>
              <span className="num font-semibold">
                {since !== null ? `${since >= 0 ? '+' : ''}${fmtNum(since, 1)} kg` : ''}
              </span>
            </div>
            <Bar value={prog} className="mt-1.5" />
            <p className="mt-1 text-[11px] text-muted">
              {Math.round(prog * 100)} % zum Zielgewicht (Basis: Wochendurchschnitt)
            </p>
          </div>
        </div>

        <div className="card">
          <div className="mb-2">
            <Segmented
              small
              value={range}
              onChange={setRange}
              options={[
                { value: 30, label: '30 Tage' },
                { value: 90, label: '90 Tage' },
                { value: 365, label: '1 Jahr' },
              ]}
            />
          </div>
          <LineChart
            points={shown.map((w) => ({ label: formatShort(w.date), value: w.kg }))}
            goal={p.goalWeightKg}
            unit="kg"
          />
          {weekly.length > 1 && (
            <>
              <p className="mt-3 mb-1 text-xs font-semibold text-muted">Wochendurchschnitt</p>
              <LineChart
                points={weekly.map((w) => ({ label: formatShort(w.week), value: w.avg }))}
                unit="kg"
                height={130}
              />
            </>
          )}
          <button
            className="mt-2 text-sm font-semibold text-accent"
            onClick={() => nav.push({ name: 'weight' })}
          >
            Alle Messungen ›
          </button>
        </div>

        <div className="card">
          <p className="text-xs font-semibold text-muted uppercase">Kalorien-Check (wöchentlich)</p>
          <p className="mt-1 text-[14px] leading-snug">{advice.message}</p>
          {advice.delta !== undefined && (
            <>
              <p className="num mt-2 text-sm">
                Vorschlag: {fmtInt(data.settings.kcalTarget)} →{' '}
                <span className="font-bold text-accent">
                  {fmtInt(data.settings.kcalTarget + advice.delta)} kcal
                </span>
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button className="btn" onClick={() => decide(false)}>
                  Beibehalten
                </button>
                <button className="btn-primary" onClick={() => decide(true)}>
                  Übernehmen
                </button>
              </div>
            </>
          )}
          <p className="mt-2 text-[11px] text-muted">
            Regelbasiert aus Wochendurchschnitten. Änderungen nur nach deiner Bestätigung, kein aggressiver
            Kalorienabbau.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { icon: <LuDumbbell />, label: 'Training', r: { name: 'stats' as const } },
            { icon: <LuRuler />, label: 'Körpermaße', r: { name: 'measurements' as const } },
            { icon: <LuCamera />, label: 'Fotos', r: { name: 'photos' as const } },
            { icon: <LuFileDown />, label: 'Wochenbericht', r: { name: 'report' as const } },
            {
              icon: <LuTrophy />,
              label: `Erfolge (${Object.keys(data.achievements).length}/${ACHIEVEMENTS.length})`,
              r: { name: 'achievements' as const },
            },
          ].map((x) => (
            <button
              key={x.label}
              className="card flex items-center gap-3 active:scale-[0.98]"
              onClick={() => nav.push(x.r)}
            >
              <span className="text-accent">{x.icon}</span>
              <span className="text-[15px] font-semibold">{x.label}</span>
            </button>
          ))}
        </div>
      </div>
      {weightOpen && <WeightSheet open onClose={() => setWeightOpen(false)} />}
    </Page>
  );
}

export function WeightHistory() {
  const { data, update } = useStore();
  const nav = useNav();
  const [edit, setEdit] = useState<string | null>(null);
  const list = sortedWeights(data.weights).reverse();
  return (
    <Page>
      <Header title="Gewichtsverlauf" onBack={nav.pop} />
      <div className="px-4">
        {list.length === 0 ? (
          <p className="card text-center text-sm text-muted">Noch keine Messungen.</p>
        ) : (
          <div className="card py-1">
            {list.map((w, i) => (
              <div
                key={w.date}
                className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}
              >
                <button className="flex-1 text-left" onClick={() => setEdit(w.date)}>
                  <p className="num font-semibold">{fmtNum(w.kg, 1)} kg</p>
                  <p className="text-xs text-muted">{formatDate(w.date)}</p>
                </button>
                <button
                  className="btn btn-sm"
                  aria-label="Messung löschen"
                  onClick={() => update((x) => void (x.weights = x.weights.filter((q) => q.date !== w.date)))}
                >
                  <LuTrash2 />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {edit && <WeightSheet open date={edit} onClose={() => setEdit(null)} />}
    </Page>
  );
}

const MEASURE_FIELDS: { key: keyof Omit<Measurement, 'id' | 'date'>; label: string }[] = [
  { key: 'bicepsL', label: 'Bizeps links' },
  { key: 'bicepsR', label: 'Bizeps rechts' },
  { key: 'chest', label: 'Brustumfang' },
  { key: 'shoulders', label: 'Schulterumfang' },
  { key: 'belly', label: 'Bauchumfang' },
  { key: 'waist', label: 'Taillenumfang' },
  { key: 'thigh', label: 'Oberschenkel' },
];

export function Measurements() {
  const { data, update, toast } = useStore();
  const nav = useNav();
  const [form, setForm] = useState<Measurement | null>(null);
  const [field, setField] = useState<(typeof MEASURE_FIELDS)[number]['key']>('chest');
  const list = [...data.measurements].sort((a, b) => b.date.localeCompare(a.date));
  const series = [...list]
    .reverse()
    .filter((m) => m[field] !== undefined)
    .map((m) => ({ label: formatShort(m.date), value: m[field]! }));
  const first = [...list].reverse()[0];
  const last = list[0];
  return (
    <Page>
      <Header
        title="Körpermaße"
        onBack={nav.pop}
        right={
          <button
            className="btn-primary btn-sm"
            onClick={() => setForm({ ...(last ?? {}), id: uid(), date: dateKey() })}
          >
            <LuPlus /> Messen
          </button>
        }
      />
      <div className="space-y-3 px-4">
        <p className="text-[13px] text-muted">
          Wöchentlich oder monatlich, immer zur gleichen Tageszeit und an derselben Stelle messen (in cm).
        </p>
        <div className="card">
          <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1">
            {MEASURE_FIELDS.map((f) => (
              <button
                key={f.key}
                className={cx(field === f.key ? 'chip-on' : 'chip', 'shrink-0')}
                onClick={() => setField(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <LineChart points={series} unit="cm" />
        </div>
        {first && last && first.id !== last.id && (
          <div className="card grid grid-cols-2 gap-3">
            {MEASURE_FIELDS.filter((f) => first[f.key] !== undefined && last[f.key] !== undefined).map(
              (f) => {
                const d = last[f.key]! - first[f.key]!;
                return (
                  <Stat
                    key={f.key}
                    label={f.label}
                    value={`${d >= 0 ? '+' : ''}${fmtNum(d, 1)}`}
                    unit="cm"
                    sub={`seit ${formatShort(first.date)}`}
                  />
                );
              },
            )}
          </div>
        )}
        <div className="card py-1">
          {list.length === 0 && <p className="py-4 text-center text-sm text-muted">Noch keine Messungen.</p>}
          {list.map((m, i) => (
            <button
              key={m.id}
              className={cx('w-full py-2.5 text-left', i > 0 && 'border-t border-line')}
              onClick={() => setForm({ ...m })}
            >
              <p className="font-semibold">{formatDate(m.date)}</p>
              <p className="num text-xs text-muted">
                {MEASURE_FIELDS.filter((f) => m[f.key] !== undefined)
                  .map((f) => `${f.label.split(' ')[0]} ${fmtNum(m[f.key]!, 1)}`)
                  .join(' · ')}
              </p>
            </button>
          ))}
        </div>
      </div>
      <Sheet
        open={!!form}
        onClose={() => setForm(null)}
        title="Körpermaße"
        footer={
          <div className="grid grid-cols-[auto_1fr] gap-2">
            {form && data.measurements.some((m) => m.id === form.id) ? (
              <button
                className="btn-danger"
                aria-label="Messung löschen"
                onClick={() => {
                  update((x) => void (x.measurements = x.measurements.filter((m) => m.id !== form.id)));
                  setForm(null);
                }}
              >
                <LuTrash2 />
              </button>
            ) : (
              <span />
            )}
            <button
              className="btn-primary"
              onClick={() => {
                if (!form) return;
                update((x) => {
                  x.measurements = x.measurements.filter((m) => m.id !== form.id);
                  x.measurements.push(form);
                });
                setForm(null);
                toast('Maße gespeichert');
              }}
            >
              Speichern
            </button>
          </div>
        }
      >
        {form && (
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="mdate">
                Datum
              </label>
              <input
                id="mdate"
                type="date"
                className="input"
                value={form.date}
                onChange={(e) => e.target.value && setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MEASURE_FIELDS.map((f) => (
                <NumberField
                  key={f.key}
                  label={f.label}
                  value={form[f.key]}
                  onChange={(v) => setForm({ ...form, [f.key]: v })}
                  suffix="cm"
                  min={10}
                  max={250}
                />
              ))}
            </div>
          </div>
        )}
      </Sheet>
    </Page>
  );
}

function Photo({ meta, className, onClick }: { meta: PhotoMeta; className?: string; onClick?: () => void }) {
  const url = usePhotoUrl(meta.id);
  return (
    <button onClick={onClick} className={cx('relative overflow-hidden rounded-2xl bg-card2', className)}>
      {url && (
        <img
          src={url}
          alt={`Fortschrittsbild ${formatDate(meta.date)}`}
          className="h-full w-full object-cover"
        />
      )}
      <span className="num absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 pt-4 pb-1.5 text-left text-[11px] font-semibold text-white">
        {formatShort(meta.date)}
        {meta.weightKg ? ` · ${fmtNum(meta.weightKg, 1)} kg` : ''}
      </span>
    </button>
  );
}

const VIEWS: { value: PhotoView; label: string }[] = [
  { value: 'front', label: 'Vorne' },
  { value: 'side', label: 'Seite' },
  { value: 'back', label: 'Rücken' },
];

export function Photos() {
  const { data, update, toast, today } = useStore();
  const nav = useNav();
  const [view, setView] = useState<PhotoView>('front');
  const [compare, setCompare] = useState(false);
  const [sel, setSel] = useState<PhotoMeta | null>(null);
  const [del, setDel] = useState<PhotoMeta | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const list = data.photos.filter((p) => p.view === view).sort((a, b) => a.date.localeCompare(b.date));
  const [beforeId, setBeforeId] = useState<string | undefined>();
  const [afterId, setAfterId] = useState<string | undefined>();
  const before = list.find((p) => p.id === beforeId) ?? list[0];
  const after = list.find((p) => p.id === afterId) ?? list.at(-1);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const blob = await resizeImage(f, 1440);
      const id = uid();
      await photoSet(id, blob);
      const w = data.weights.find((q) => q.date === today)?.kg ?? latestWeight(data.weights)?.kg;
      update((x) => void x.photos.push({ id, date: today, view, weightKg: w, mime: 'image/jpeg' }));
      toast('Foto lokal gespeichert');
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <Page>
      <Header title="Fortschrittsbilder" onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <Segmented value={view} onChange={setView} options={VIEWS} />
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={() => fileRef.current?.click()}>
            <LuCamera /> Foto aufnehmen
          </button>
          <button className="btn" onClick={() => setCompare(!compare)} disabled={list.length < 2}>
            Vorher/Nachher
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="user"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        {compare && before && after && (
          <div className="card space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Photo meta={before} className="aspect-[3/4]" />
              <Photo meta={after} className="aspect-[3/4]" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                className="input"
                value={before.id}
                onChange={(e) => setBeforeId(e.target.value)}
                aria-label="Vorher-Bild"
              >
                {list.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDate(p.date)}
                  </option>
                ))}
              </select>
              <select
                className="input"
                value={after.id}
                onChange={(e) => setAfterId(e.target.value)}
                aria-label="Nachher-Bild"
              >
                {list.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDate(p.date)}
                  </option>
                ))}
              </select>
            </div>
            {before.weightKg && after.weightKg && (
              <p className="num text-center text-sm text-muted">
                {diffDays(after.date, before.date)} Tage · {after.weightKg - before.weightKg >= 0 ? '+' : ''}
                {fmtNum(after.weightKg - before.weightKg, 1)} kg
              </p>
            )}
          </div>
        )}
        {list.length === 0 ? (
          <p className="card text-center text-sm text-muted">
            Noch keine Bilder in dieser Ansicht. Tipp: gleiches Licht, gleiche Pose, gleicher Abstand.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {[...list].reverse().map((p) => (
              <Photo key={p.id} meta={p} className="aspect-[3/4]" onClick={() => setSel(p)} />
            ))}
          </div>
        )}
        <Note tone="info">
          Bilder werden ausschließlich lokal auf diesem Gerät (IndexedDB) gespeichert und nirgendwohin
          hochgeladen.
        </Note>
      </div>
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? formatDate(sel.date) : ''}>
        {sel && (
          <div className="space-y-3">
            <Photo meta={sel} className="aspect-[3/4] w-full" />
            <button
              className="btn-danger w-full"
              onClick={() => {
                setDel(sel);
                setSel(null);
              }}
            >
              <LuTrash2 /> Foto löschen
            </button>
          </div>
        )}
      </Sheet>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title="Foto löschen?"
        text="Das Foto wird unwiderruflich von diesem Gerät gelöscht."
        confirmLabel="Löschen"
        danger
        onConfirm={async () => {
          if (!del) return;
          await photoDelete(del.id);
          update((x) => void (x.photos = x.photos.filter((p) => p.id !== del.id)));
        }}
      />
    </Page>
  );
}

export function TrainingStats() {
  const { data, today } = useStore();
  const nav = useNav();
  const done = data.sessions.filter((s) => s.status === 'done').sort((a, b) => a.date.localeCompare(b.date));
  const usedIds = [
    ...new Set(
      done.flatMap((s) => s.exercises.filter((e) => e.sets.some((x) => x.done)).map((e) => e.exerciseId)),
    ),
  ];
  const [exId, setExId] = useState<string | undefined>(usedIds[0]);
  const [metric, setMetric] = useState<'weight' | 'reps'>('weight');
  const monday = weekStart(today);
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(monday, -7 * (7 - i)));
  const freq = weeks.map((w) => ({
    label: formatShort(w),
    value: done.filter((s) => s.date >= w && s.date <= addDays(w, 6)).length,
  }));
  const vol = weeks.map((w) => ({
    label: formatShort(w),
    value: done
      .filter((s) => s.date >= w && s.date <= addDays(w, 6))
      .reduce((a, s) => a + sessionVolume(s), 0),
  }));
  const series = exId
    ? done.flatMap((s) =>
        s.exercises
          .filter((e) => e.exerciseId === exId && e.sets.some((x) => x.done))
          .map((e) => ({
            label: formatShort(s.date),
            value:
              metric === 'weight'
                ? topWeight(e)
                : e.sets.filter((x) => x.done).reduce((a, x) => a + x.reps, 0),
          })),
      )
    : [];
  const prs = Object.values(personalRecords(data.sessions)).sort((a, b) => b.date.localeCompare(a.date));
  const groups = muscleVolume(data.sessions, addDays(today, -27), today);
  const totalMin = Math.round(done.reduce((a, s) => a + sessionDurationMs(s), 0) / 60000);
  return (
    <Page>
      <Header title="Trainingsfortschritt" onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <div className="card grid grid-cols-3 gap-3">
          <Stat label="Einheiten" value={done.length} />
          <Stat label="Trainingszeit" value={Math.round(totalMin / 60)} unit="Std." />
          <Stat label="Rekorde" value={prs.length} />
        </div>
        <div className="card">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Entwicklung je Gerät</p>
          {usedIds.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              Nach deinem ersten Training erscheinen hier Diagramme.
            </p>
          ) : (
            <>
              <select
                className="input mb-2"
                value={exId}
                onChange={(e) => setExId(e.target.value)}
                aria-label="Übung wählen"
              >
                {usedIds.map((id) => (
                  <option key={id} value={id}>
                    {findExercise(id)?.name ?? id}
                  </option>
                ))}
              </select>
              <Segmented
                small
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'weight', label: 'Gewicht' },
                  { value: 'reps', label: 'Wiederholungen' },
                ]}
              />
              <div className="mt-2">
                <LineChart
                  points={series}
                  unit={metric === 'weight' ? 'kg' : 'Wdh.'}
                  digits={metric === 'weight' ? 1 : 0}
                />
              </div>
            </>
          )}
        </div>
        <div className="card">
          <p className="text-xs font-semibold text-muted uppercase">Einheiten pro Woche</p>
          <BarChart points={freq} />
        </div>
        <div className="card">
          <p className="text-xs font-semibold text-muted uppercase">Trainingsvolumen pro Woche</p>
          <BarChart points={vol} unit="kg" />
        </div>
        <div className="card">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Sätze je Muskelgruppe (28 Tage)</p>
          {Object.keys(groups).length === 0 && <p className="text-sm text-muted">Noch keine Daten.</p>}
          {Object.entries(groups)
            .sort((a, b) => b[1] - a[1])
            .map(([g, n]) => (
              <div key={g} className="mb-2">
                <div className="flex justify-between text-[13px]">
                  <span>{g}</span>
                  <span className="num text-muted">{n} Sätze</span>
                </div>
                <Bar value={n / Math.max(...Object.values(groups))} />
              </div>
            ))}
        </div>
        <div className="card py-1">
          <p className="py-2 text-xs font-semibold text-muted uppercase">Persönliche Rekorde</p>
          {prs.length === 0 && <p className="pb-3 text-sm text-muted">Noch keine Rekorde.</p>}
          {prs.map((p) => (
            <div key={p.exerciseId} className="flex justify-between border-t border-line py-2.5 text-[14px]">
              <span>{findExercise(p.exerciseId)?.name}</span>
              <span className="num text-muted">
                {fmtNum(p.weight, 2)} kg × {p.reps} · {formatShort(p.date)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}

export function Report() {
  const { data, today } = useStore();
  const nav = useNav();
  const [monday, setMonday] = useState(reportWeek(today));
  const r = weekReport(data, monday, today);
  const isCurrent = monday === weekStart(today);
  return (
    <Page>
      <Header title="Wochenbericht" onBack={nav.pop} />
      <div className="flex items-center justify-between px-4">
        <button
          className="btn btn-sm"
          onClick={() => setMonday(addDays(monday, -7))}
          aria-label="Vorherige Woche"
        >
          <LuChevronLeft />
        </button>
        <span className="num text-[15px] font-semibold">
          {formatShort(r.monday)} – {formatShort(r.sunday)}
          {isCurrent && ' (laufend)'}
        </span>
        <button
          className="btn btn-sm"
          onClick={() => setMonday(addDays(monday, 7))}
          disabled={monday >= weekStart(today)}
          aria-label="Nächste Woche"
        >
          <LuChevronRight />
        </button>
      </div>
      <div className="mt-3 space-y-3 px-4">
        <div className="card grid grid-cols-2 gap-4">
          <Stat
            label="Ø Körpergewicht"
            value={r.avgWeight !== null ? fmtNum(r.avgWeight, 1) : '–'}
            unit="kg"
            sub={
              r.weightChange !== null
                ? `${r.weightChange >= 0 ? '+' : ''}${fmtNum(r.weightChange, 2)} kg zur Vorwoche`
                : undefined
            }
          />
          <Stat
            label="Ø Kalorien"
            value={r.avgKcal !== null ? fmtInt(r.avgKcal) : '–'}
            unit="kcal"
            sub={`${r.loggedDays} Tage erfasst`}
          />
          <Stat label="Ø Eiweiß" value={r.avgProtein ?? '–'} unit="g" />
          <Stat
            label="Krafttraining"
            value={`${r.sessions}/${r.plannedSessions}`}
            sub={`${r.trainingMinutes} Min. gesamt`}
          />
          <Stat label="Ausdauer" value={r.jogMinutes} unit="Min." />
          <Stat
            label="Ø Schlaf"
            value={r.avgSleep !== null ? fmtNum(r.avgSleep, 1) : '–'}
            unit="Std."
            sub={r.avgRecovery !== null ? `Regeneration ${r.avgRecovery}/100` : undefined}
          />
        </div>
        <div className="card py-1">
          <p className="py-2 text-xs font-semibold text-muted uppercase">Ziele</p>
          {r.goals.map((g) => (
            <div key={g.label} className="flex justify-between border-t border-line py-2.5 text-[14px]">
              <span>
                {g.reached ? '✅' : '⬜️'} {g.label}
              </span>
              <span className="num text-muted">{g.value}</span>
            </div>
          ))}
        </div>
        {r.records.length > 0 && (
          <div className="card">
            <p className="text-xs font-semibold text-muted uppercase">Neue Rekorde</p>
            {r.records.map((p, i) => (
              <p key={i} className="num mt-1 text-[14px]">
                🏆 {findExercise(p.exerciseId)?.name}: {fmtNum(p.weight, 2)} kg × {p.reps}
              </p>
            ))}
          </div>
        )}
        {r.recommendations.length > 0 && (
          <div className="card">
            <p className="text-xs font-semibold text-muted uppercase">Empfehlungen für die kommende Woche</p>
            <ul className="mt-1 space-y-1.5 text-[14px]">
              {r.recommendations.map((x) => (
                <li key={x}>• {x}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="px-1 text-[11px] text-muted">
          Wird beim Öffnen aus deinen lokal gespeicherten Daten berechnet. Sonntags siehst du die laufende
          Woche.
        </p>
      </div>
    </Page>
  );
}

export function Achievements() {
  const { data } = useStore();
  const nav = useNav();
  return (
    <Page>
      <Header title="Erfolge" onBack={nav.pop} />
      <div className="space-y-2 px-4">
        {ACHIEVEMENTS.map((a) => {
          const at = data.achievements[a.id];
          return (
            <div key={a.id} className={cx('card flex items-center gap-3', !at && 'opacity-50')}>
              <span
                className={cx(
                  'flex h-12 w-12 items-center justify-center rounded-2xl text-2xl',
                  at ? 'bg-accent-soft' : 'bg-card2',
                )}
              >
                {at ? '🏆' : '🔒'}
              </span>
              <div className="flex-1">
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs text-muted">{a.description}</p>
                {at && <p className="text-xs text-accent">Erreicht am {formatDate(at)}</p>}
              </div>
            </div>
          );
        })}
        <p className="px-1 pt-2 text-[11px] text-muted">
          Regenerationstage zählen als aktive Tage, wenn du Mobilisation oder einen Spaziergang abhakst.
          Ruhetage haben keine negativen Folgen.
        </p>
      </div>
    </Page>
  );
}
