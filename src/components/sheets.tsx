import { useState } from 'react';
import { dateKey, formatDate } from '../lib/date';
import { WARNING_TEXT, recoveryScore } from '../lib/recovery';
import { ensureDay, haptic, useStore } from '../lib/store';
import type { Checkin, DateKey } from '../lib/types';
import { latestWeight } from '../lib/weight';
import { Note, NumberField, Rating, Sheet, Toggle } from './ui';

export function WeightSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date?: DateKey }) {
  const { data, update, today, toast } = useStore();
  const day = date ?? today;
  const existing = data.weights.find((w) => w.date === day);
  const [kg, setKg] = useState<number | undefined>(
    existing?.kg ?? latestWeight(data.weights)?.kg ?? (data.profile.startWeightKg || undefined),
  );
  const [d, setD] = useState<DateKey>(day);
  const save = () => {
    if (!kg || kg < 30 || kg > 300) return;
    update((x) => {
      x.weights = x.weights.filter((w) => w.date !== d);
      x.weights.push({ date: d, kg: Math.round(kg * 10) / 10 });
    });
    haptic(data);
    toast('Gewicht gespeichert');
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Gewicht erfassen"
      footer={
        <button className="btn-primary w-full" onClick={save} disabled={!kg || kg < 30 || kg > 300}>
          Speichern
        </button>
      }
    >
      <div className="space-y-3">
        <NumberField label="Körpergewicht" value={kg} onChange={setKg} suffix="kg" min={30} max={300} />
        <div>
          <label className="label" htmlFor="wdate">
            Datum
          </label>
          <input
            id="wdate"
            type="date"
            className="input"
            value={d}
            max={dateKey()}
            onChange={(e) => e.target.value && setD(e.target.value)}
          />
        </div>
        <p className="text-xs text-muted">
          Tipp: morgens nach dem Toilettengang und vor dem Frühstück wiegen. Tägliche Schwankungen sind normal
          – die App wertet Wochendurchschnitte aus.
          {existing &&
            ` Für den ${formatDate(day)} ist bereits ${existing.kg} kg gespeichert und wird ersetzt.`}
        </p>
      </div>
    </Sheet>
  );
}

const emptyCheckin = (): Checkin => ({
  sleepHours: 7.5,
  sleepQuality: 3,
  energy: 3,
  soreness: 2,
  stress: 2,
  pain: false,
  painNote: '',
  motivation: 4,
  warning: false,
  savedAt: '',
});

export function CheckinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, update, today } = useStore();
  const [c, setC] = useState<Checkin>(data.days[today]?.checkin ?? emptyCheckin());
  const set = <K extends keyof Checkin>(k: K, v: Checkin[K]) => setC((p) => ({ ...p, [k]: v }));
  const result = recoveryScore(c);
  const save = () => {
    update((x) => {
      ensureDay(x, today).checkin = { ...c, savedAt: new Date().toISOString() };
    });
    haptic(data);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Regenerations-Check-in"
      footer={
        <button className="btn-primary w-full" onClick={save}>
          Check-in speichern
        </button>
      }
    >
      <div className="space-y-5">
        <NumberField
          label="Schlafdauer"
          value={c.sleepHours}
          onChange={(v) => set('sleepHours', v ?? 0)}
          suffix="Std."
          min={0}
          max={16}
        />
        <div>
          <p className="label">Schlafqualität</p>
          <Rating
            value={c.sleepQuality}
            onChange={(v) => set('sleepQuality', v)}
            labels={['schlecht', 'sehr gut']}
          />
        </div>
        <div>
          <p className="label">Energielevel</p>
          <Rating
            value={c.energy}
            onChange={(v) => set('energy', v)}
            labels={['erschöpft', 'voller Energie']}
          />
        </div>
        <div>
          <p className="label">Muskelkater</p>
          <Rating value={c.soreness} onChange={(v) => set('soreness', v)} labels={['keiner', 'stark']} />
        </div>
        <div>
          <p className="label">Stress</p>
          <Rating value={c.stress} onChange={(v) => set('stress', v)} labels={['entspannt', 'sehr hoch']} />
        </div>
        <div>
          <p className="label">Motivation</p>
          <Rating value={c.motivation} onChange={(v) => set('motivation', v)} labels={['gering', 'hoch']} />
        </div>
        <Toggle
          label="Schmerzen"
          hint="z. B. Gelenk-, Rücken- oder Schulterschmerzen"
          checked={c.pain}
          onChange={(v) => set('pain', v)}
        />
        {c.pain && (
          <input
            className="input"
            placeholder="Wo? (optional)"
            value={c.painNote}
            onChange={(e) => set('painNote', e.target.value)}
          />
        )}
        <Toggle
          label="Akute Warnzeichen"
          hint="Brustschmerzen, starke Atemnot, Schwindel oder Ohnmacht"
          checked={c.warning}
          onChange={(v) => set('warning', v)}
        />
        {c.warning && <Note tone="danger">{WARNING_TEXT}</Note>}
        <div className="rounded-2xl bg-card2 p-4">
          <p className="text-sm text-muted">Einschätzung</p>
          <p className="text-lg font-bold">
            {result.title} <span className="num text-muted">· {result.score}/100</span>
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
            {result.advice.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted">
            Einfache Punktwertung zur Orientierung – keine medizinische Diagnose.
          </p>
        </div>
      </div>
    </Sheet>
  );
}
