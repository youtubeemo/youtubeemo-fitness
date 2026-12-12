import { useRef, useState } from 'react';
import { LuCamera, LuPlus, LuTrash2 } from 'react-icons/lu';
import { EXERCISES, getExercise } from '../data/exercises';
import { LineChart } from '../components/charts';
import { ExerciseIllustration } from '../components/Illustration';
import {
  Confirm,
  cx,
  Header,
  Note,
  NumberField,
  Page,
  Section,
  Segmented,
  Sheet,
  TextField,
} from '../components/ui';
import { photoDelete, photoSet } from '../lib/db';
import { formatShort } from '../lib/date';
import { fmtNum } from '../lib/format';
import { uid } from '../lib/id';
import { resizeImage, usePhotoUrl } from '../lib/image';
import { useNav } from '../lib/nav';
import { useStore } from '../lib/store';
import { alternativesFor, equipmentOf, isAvailable, personalRecords, topWeight } from '../lib/training';
import type { Equipment as Eq } from '../lib/types';

export function ExerciseDetail({ exerciseId }: { exerciseId: string }) {
  const { data } = useStore();
  const nav = useNav();
  const ex = getExercise(exerciseId);
  const eq = equipmentOf(ex, data.equipment);
  const alts = alternativesFor(exerciseId, data.equipment);
  const history = data.sessions
    .filter((s) => s.status === 'done')
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((s) =>
      s.exercises
        .filter((e) => e.exerciseId === exerciseId && e.sets.some((x) => x.done))
        .map((e) => ({ label: formatShort(s.date), value: topWeight(e) })),
    );
  const pr = personalRecords(data.sessions)[exerciseId];
  const photo = usePhotoUrl(eq?.photoId);
  return (
    <Page>
      <Header
        title={ex.name}
        subtitle={ex.kind === 'kraft' ? 'Kraftübung' : 'Mobilisation'}
        onBack={nav.pop}
      />
      <div className="space-y-3 px-4">
        <div className="card overflow-hidden p-0">
          {photo ? (
            <img src={photo} alt={`Foto: ${eq?.name}`} className="h-56 w-full object-cover" />
          ) : (
            <div className="bg-card2 px-6 py-2">
              <ExerciseIllustration kind={ex.illustration} className="mx-auto h-48 w-full" />
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 p-4">
            {ex.muscles.map((m) => (
              <span key={m} className={m === ex.primary ? 'chip-on' : 'chip'}>
                {m}
              </span>
            ))}
          </div>
        </div>
        <div className="card grid grid-cols-3 text-center">
          <div>
            <p className="text-[11px] text-muted">Sätze</p>
            <p className="num text-xl font-bold">{ex.defaultSets}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted">{ex.durationSec ? 'Dauer' : 'Wiederholungen'}</p>
            <p className="num text-xl font-bold">
              {ex.durationSec
                ? `${ex.durationSec} s`
                : ex.repMin === ex.repMax
                  ? ex.repMax
                  : `${ex.repMin}–${ex.repMax}`}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted">Pause</p>
            <p className="num text-xl font-bold">{ex.restSec ? `${ex.restSec} s` : '–'}</p>
          </div>
        </div>
        {ex.kind === 'kraft' && (
          <p className="px-1 text-xs text-muted">
            Sätze und Wiederholungen richten sich im Training nach deiner aktuellen Phase.
          </p>
        )}
        {eq && (
          <button className="w-full text-left" onClick={() => nav.push({ name: 'equipment' })}>
            <Note
              tone={eq.status === 'nicht_vorhanden' ? 'danger' : eq.status === 'vorhanden' ? 'ok' : 'info'}
            >
              Gerät: {eq.name} –{' '}
              {eq.status === 'vorhanden'
                ? 'im Studio bestätigt'
                : eq.status === 'nicht_vorhanden'
                  ? 'nicht vorhanden'
                  : 'Verfügbarkeit noch nicht geprüft'}{' '}
              ›
            </Note>
          </button>
        )}
      </div>
      <Section title="Geräteeinstellung">
        <p className="card text-[15px] leading-relaxed">{ex.setup}</p>
      </Section>
      <Section title="Ausführung">
        <ol className="card space-y-2">
          {ex.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-snug">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Körperhaltung & Atmung">
        <div className="card space-y-2 text-[15px] leading-snug">
          <p>
            <span className="font-semibold">Haltung: </span>
            {ex.posture}
          </p>
          <p>
            <span className="font-semibold">Atmung: </span>
            {ex.breathing}
          </p>
        </div>
      </Section>
      <Section title="Häufige Fehler">
        <ul className="card space-y-1.5 text-[15px]">
          {ex.mistakes.map((m) => (
            <li key={m} className="flex gap-2">
              <span className="text-danger">✕</span> {m}
            </li>
          ))}
        </ul>
      </Section>
      {alts.length > 0 && (
        <Section title="Alternativen">
          <div className="card py-1">
            {alts.map((a, i) => (
              <button
                key={a.id}
                className={cx(
                  'flex w-full justify-between py-2.5 text-left',
                  i > 0 && 'border-t border-line',
                )}
                onClick={() => nav.push({ name: 'exercise', exerciseId: a.id })}
              >
                <span>{a.name}</span>
                <span
                  className={cx('text-xs', isAvailable(a, data.equipment) ? 'text-muted' : 'text-danger')}
                >
                  {isAvailable(a, data.equipment)
                    ? (equipmentOf(a, data.equipment)?.name ?? 'ohne Gerät')
                    : 'nicht verfügbar'}
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}
      {ex.kind === 'kraft' && (
        <Section title="Dein Verlauf">
          <div className="card">
            <LineChart points={history} unit="kg" digits={1} />
            {pr && (
              <p className="num mt-2 text-sm text-muted">
                Bestleistung: {fmtNum(pr.weight, 2)} kg × {pr.reps} ({formatShort(pr.date)})
              </p>
            )}
          </div>
        </Section>
      )}
    </Page>
  );
}

function EquipmentPhoto({ id }: { id?: string }) {
  const url = usePhotoUrl(id);
  if (!url)
    return (
      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-card2 text-muted">
        <LuCamera />
      </div>
    );
  return <img src={url} alt="" className="h-14 w-14 rounded-xl object-cover" />;
}

export function EquipmentScreen() {
  const { data, update, toast } = useStore();
  const nav = useNav();
  const [edit, setEdit] = useState<Eq | null>(null);
  const [del, setDel] = useState<Eq | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const counts = { vorhanden: 0, unbekannt: 0, nicht_vorhanden: 0 };
  for (const e of data.equipment) counts[e.status]++;
  const usedBy = (id: string) => EXERCISES.filter((x) => x.equipmentId === id).map((x) => x.name);

  const save = (e: Eq) => {
    update((x) => {
      const i = x.equipment.findIndex((q) => q.id === e.id);
      if (i >= 0) x.equipment[i] = e;
      else x.equipment.push(e);
    });
    setEdit(null);
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file || !edit) return;
    try {
      const blob = await resizeImage(file, 1024);
      const id = edit.photoId ?? uid();
      await photoSet(id, blob);
      setEdit({ ...edit, photoId: id });
      toast('Foto gespeichert (nur lokal)');
    } catch (err) {
      toast((err as Error).message, 'warn');
    }
  };

  return (
    <Page>
      <Header title="Geräte" subtitle={data.profile.gym || 'Mein Studio'} onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <Note tone="info">
          Die App weiß nicht, welche Geräte in deinem Studio stehen. Markiere vor Ort, was vorhanden ist.
          Nicht vorhandene Geräte werden im Plan automatisch durch Alternativen ersetzt.
        </Note>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="card p-3">
            <p className="num text-xl font-bold text-accent">{counts.vorhanden}</p>
            <p className="text-[11px] text-muted">vorhanden</p>
          </div>
          <div className="card p-3">
            <p className="num text-xl font-bold">{counts.unbekannt}</p>
            <p className="text-[11px] text-muted">ungeprüft</p>
          </div>
          <div className="card p-3">
            <p className="num text-xl font-bold text-danger">{counts.nicht_vorhanden}</p>
            <p className="text-[11px] text-muted">fehlt</p>
          </div>
        </div>
        <div className="card py-1">
          {data.equipment.map((e, i) => (
            <button
              key={e.id}
              className={cx(
                'flex w-full items-center gap-3 py-2.5 text-left',
                i > 0 && 'border-t border-line',
              )}
              onClick={() => setEdit({ ...e })}
            >
              <EquipmentPhoto id={e.photoId} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{e.name}</p>
                <p
                  className={cx(
                    'text-xs',
                    e.status === 'vorhanden'
                      ? 'text-accent'
                      : e.status === 'nicht_vorhanden'
                        ? 'text-danger'
                        : 'text-muted',
                  )}
                >
                  {e.status === 'vorhanden'
                    ? 'Vorhanden'
                    : e.status === 'nicht_vorhanden'
                      ? 'Nicht vorhanden'
                      : 'Nicht geprüft'}
                  {e.incrementKg > 0 && ` · Schritt ${fmtNum(e.incrementKg, 2)} kg`}
                </p>
              </div>
            </button>
          ))}
        </div>
        <button
          className="btn w-full"
          onClick={() =>
            setEdit({ id: uid(), name: '', status: 'vorhanden', incrementKg: 2.5, note: '', custom: true })
          }
        >
          <LuPlus /> Eigenes Gerät hinzufügen
        </button>
      </div>

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.name || 'Neues Gerät'}
        footer={
          <div className="grid grid-cols-[auto_1fr] gap-2">
            {edit?.custom && data.equipment.some((q) => q.id === edit.id) ? (
              <button
                className="btn-danger"
                onClick={() => {
                  setDel(edit);
                  setEdit(null);
                }}
                aria-label="Gerät löschen"
              >
                <LuTrash2 />
              </button>
            ) : (
              <span />
            )}
            <button className="btn-primary" disabled={!edit?.name.trim()} onClick={() => edit && save(edit)}>
              Speichern
            </button>
          </div>
        }
      >
        {edit && (
          <div className="space-y-4">
            <TextField
              label="Bezeichnung"
              value={edit.name}
              onChange={(v) => setEdit({ ...edit, name: v })}
            />
            <div>
              <p className="label">Status im Studio</p>
              <Segmented
                small
                value={edit.status}
                onChange={(v) => setEdit({ ...edit, status: v })}
                options={[
                  { value: 'vorhanden', label: 'Vorhanden' },
                  { value: 'unbekannt', label: 'Ungeprüft' },
                  { value: 'nicht_vorhanden', label: 'Fehlt' },
                ]}
              />
            </div>
            <NumberField
              label="Kleinste Gewichtsstufe"
              value={edit.incrementKg}
              onChange={(v) => setEdit({ ...edit, incrementKg: v ?? 0 })}
              suffix="kg"
              min={0}
              max={20}
            />
            <div>
              <label className="label" htmlFor="eqnote">
                Notiz (z. B. Sitzhöhe 4, Position 2)
              </label>
              <textarea
                id="eqnote"
                className="input min-h-20 py-2"
                value={edit.note}
                onChange={(ev) => setEdit({ ...edit, note: ev.target.value })}
              />
            </div>
            <div className="flex items-center gap-3">
              <EquipmentPhoto id={edit.photoId} />
              <button className="btn flex-1" onClick={() => fileRef.current?.click()}>
                <LuCamera /> {edit.photoId ? 'Foto ersetzen' : 'Foto aufnehmen'}
              </button>
              {edit.photoId && (
                <button
                  className="btn"
                  aria-label="Foto entfernen"
                  onClick={async () => {
                    await photoDelete(edit.photoId!);
                    setEdit({ ...edit, photoId: undefined });
                  }}
                >
                  <LuTrash2 />
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(ev) => onPhoto(ev.target.files?.[0])}
              />
            </div>
            {!edit.custom && usedBy(edit.id).length > 0 && (
              <p className="text-xs text-muted">Verwendet für: {usedBy(edit.id).join(', ')}</p>
            )}
          </div>
        )}
      </Sheet>
      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        title="Gerät löschen?"
        text={`„${del?.name}“ wird entfernt.`}
        confirmLabel="Löschen"
        danger
        onConfirm={() => {
          if (!del) return;
          if (del.photoId) photoDelete(del.photoId);
          update((x) => void (x.equipment = x.equipment.filter((q) => q.id !== del.id)));
        }}
      />
    </Page>
  );
}
