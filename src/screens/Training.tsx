import { useState } from 'react';
import {
  LuBookOpen,
  LuCalendarClock,
  LuChevronRight,
  LuDumbbell,
  LuFootprints,
  LuPersonStanding,
  LuSettings,
} from 'react-icons/lu';
import { getExercise, EXERCISES } from '../data/exercises';
import { DEFAULT_TRAINING_DAYS, PHASE_INFO, allWorkouts, type Workout } from '../data/program';
import { Confirm, cx, Header, Note, Page, Section, Sheet } from '../components/ui';
import {
  addDays,
  formatDate,
  formatDuration,
  formatShort,
  WEEKDAYS_SHORT,
  weekday,
  weekDays,
  weekStart,
} from '../lib/date';
import { fmtInt } from '../lib/format';
import { uid } from '../lib/id';
import { useNav } from '../lib/nav';
import { averageRecovery, recoveryScore } from '../lib/recovery';
import { activeSession, createSession } from '../lib/session';
import { haptic, useStore } from '../lib/store';
import {
  phaseSuggestion,
  planForDate,
  programDay,
  programWeek,
  resolveExerciseId,
  sessionDurationMs,
  sessionVolume,
} from '../lib/training';
import type { DateKey, Phase } from '../lib/types';

export function Training() {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const s = data.settings;
  const week = programWeek(s, today);
  const plan = planForDate(data, today);
  const running = activeSession(data);
  const rec = data.days[today]?.checkin ? recoveryScore(data.days[today].checkin!) : null;
  const suggestion = phaseSuggestion(data, today, averageRecovery(data.days, today));
  const [preview, setPreview] = useState<{ date: DateKey; workout: Workout } | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [confirmPhase, setConfirmPhase] = useState<Phase | null>(null);
  const monday = weekStart(today);
  const doneToday = data.sessions.some((x) => x.date === today && x.status === 'done');
  const recent = [...data.sessions]
    .filter((x) => x.status === 'done')
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 8);

  const start = (w: Workout, date: DateKey = today) => {
    if (running) return nav.push({ name: 'workout', sessionId: running.id });
    const sess = createSession(data, date, w, rec?.recommendation === 'leichter');
    update((x) => void x.sessions.push(sess));
    haptic(data, 15);
    nav.push({ name: 'workout', sessionId: sess.id });
  };

  const postpone = () => {
    if (plan.kind !== 'strength') return;
    const tomorrow = addDays(today, 1);
    update((x) => {
      x.workoutOverrides[today] = 'rest';
      x.workoutOverrides[tomorrow] = plan.workout.id;
    });
    toast(`${plan.workout.title} auf morgen verschoben`);
  };

  const applyPhase = (to: Phase, accepted: boolean) => {
    update((x) => {
      x.decisions.push({
        id: uid(),
        date: today,
        kind: 'phase',
        subject: 'phase',
        from: x.settings.phase,
        to,
        accepted,
        reason: suggestion?.reason ?? 'Manuelle Änderung',
      });
      if (accepted) {
        x.settings.phase = to;
        x.settings.trainingDays = [...DEFAULT_TRAINING_DAYS[to]];
      }
    });
    if (accepted) toast(`${PHASE_INFO[to].title} aktiviert`);
  };

  return (
    <Page>
      <Header title="Training" subtitle={`Woche ${week} · Tag ${programDay(s, today)}`} />
      <div className="space-y-3 px-4">
        {running && (
          <button className="w-full" onClick={() => nav.push({ name: 'workout', sessionId: running.id })}>
            <Note tone="ok">Eine Einheit läuft noch: {running.title} – fortsetzen ›</Note>
          </button>
        )}

        {suggestion && (
          <div className="card border border-accent/40">
            <p className="text-xs font-semibold text-accent uppercase">Vorschlag</p>
            <p className="mt-1 font-bold">Bereit für {PHASE_INFO[suggestion.to].title}?</p>
            <p className="mt-1 text-[13px] text-muted">{suggestion.reason}</p>
            <p className="mt-1 text-[13px] text-muted">
              Wechsle nur, wenn du dich gut erholt fühlst. Du kannst jederzeit zurück.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn" onClick={() => applyPhase(suggestion.to, false)}>
                Noch nicht
              </button>
              <button className="btn-primary" onClick={() => setConfirmPhase(suggestion.to)}>
                Wechseln
              </button>
            </div>
          </div>
        )}

        <div className="card">
          <p className="text-xs font-semibold text-muted uppercase">{PHASE_INFO[s.phase].weeks}</p>
          <p className="text-lg font-bold">{PHASE_INFO[s.phase].title}</p>
          <ul className="mt-1 space-y-0.5 text-[13px] text-muted">
            {PHASE_INFO[s.phase].bullets.map((b) => (
              <li key={b}>• {b}</li>
            ))}
          </ul>
          <button
            className="mt-2 text-sm font-semibold text-accent"
            onClick={() => nav.push({ name: 'program' })}
          >
            Programm & Phasen ansehen ›
          </button>
        </div>

        <div className="card">
          <p className="text-xs font-medium text-muted">Heute</p>
          {plan.kind === 'strength' ? (
            <>
              <p className="text-xl font-bold">{plan.workout.title}</p>
              <p className="text-[13px] text-muted">{plan.workout.rirTarget}</p>
              <ul className="mt-2 space-y-1">
                {plan.workout.exercises.map((pe) => {
                  const r = resolveExerciseId(pe.exerciseId, data.equipment);
                  return (
                    <li key={pe.exerciseId}>
                      <button
                        className="flex w-full justify-between text-left text-[14px]"
                        onClick={() => nav.push({ name: 'exercise', exerciseId: r.id })}
                      >
                        <span>
                          {getExercise(r.id).name}
                          {r.substituted && <span className="text-xs text-warn"> (Ersatz)</span>}
                        </span>
                        <span className="num text-muted">
                          {rec?.recommendation === 'leichter' ? Math.max(1, pe.sets - 1) : pe.sets} ×{' '}
                          {pe.repMin === pe.repMax ? pe.repMax : `${pe.repMin}–${pe.repMax}`}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {doneToday ? (
                <p className="mt-3 font-semibold text-accent">✓ Heute erledigt</p>
              ) : (
                <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                  <button
                    className="btn-primary"
                    onClick={() => start(plan.workout)}
                    disabled={rec?.recommendation === 'abbruch'}
                  >
                    {running
                      ? 'Fortsetzen'
                      : rec?.recommendation === 'leichter'
                        ? 'Leichter starten'
                        : 'Training starten'}
                  </button>
                  <button className="btn" onClick={() => setMoveOpen(true)} aria-label="Training verschieben">
                    <LuCalendarClock />
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-xl font-bold">{plan.plan.title}</p>
              <ul className="mt-1 space-y-0.5 text-[13px] text-muted">
                {plan.plan.items.map((i) => (
                  <li key={i}>• {i}</li>
                ))}
              </ul>
              <button className="btn mt-3 w-full" onClick={() => nav.push({ name: 'posture' })}>
                Haltungsroutine öffnen
              </button>
            </>
          )}
        </div>
      </div>

      <Section title="Diese Woche">
        <div className="card py-1">
          {weekDays(monday).map((d, i) => {
            const p = planForDate(data, d);
            const done = data.sessions.some((x) => x.date === d && x.status === 'done');
            return (
              <button
                key={d}
                className={cx(
                  'flex w-full items-center gap-3 py-2.5 text-left',
                  i > 0 && 'border-t border-line',
                  d === today && 'font-semibold',
                )}
                onClick={() => p.kind === 'strength' && setPreview({ date: d, workout: p.workout })}
              >
                <span className={cx('w-9 text-sm', d === today ? 'text-accent' : 'text-muted')}>
                  {WEEKDAYS_SHORT[weekday(d)]}
                </span>
                <span className="flex-1 truncate text-[14px]">
                  {p.kind === 'strength' ? p.workout.title : p.plan.title}
                </span>
                {done ? (
                  <span className="text-accent">✓</span>
                ) : p.kind === 'strength' ? (
                  <LuDumbbell className="text-muted" />
                ) : null}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Bereiche">
        <div className="card py-1">
          {[
            { icon: <LuFootprints />, label: 'Morgendliches Joggen', r: { name: 'running' as const } },
            { icon: <LuPersonStanding />, label: 'Körperhaltung', r: { name: 'posture' as const } },
            { icon: <LuSettings />, label: 'Geräte verwalten', r: { name: 'equipment' as const } },
            { icon: <LuBookOpen />, label: 'Programm & Übungen', r: { name: 'program' as const } },
          ].map((x, i) => (
            <button
              key={x.label}
              className={cx('flex w-full items-center gap-3 py-3 text-left', i > 0 && 'border-t border-line')}
              onClick={() => nav.push(x.r)}
            >
              <span className="text-accent">{x.icon}</span>
              <span className="flex-1 text-[15px]">{x.label}</span>
              <LuChevronRight className="text-muted" />
            </button>
          ))}
        </div>
      </Section>

      <Section title="Letzte Einheiten">
        {recent.length === 0 ? (
          <p className="card text-center text-sm text-muted">Noch keine abgeschlossenen Einheiten.</p>
        ) : (
          <div className="card py-1">
            {recent.map((x, i) => (
              <button
                key={x.id}
                className={cx(
                  'flex w-full items-center gap-3 py-2.5 text-left',
                  i > 0 && 'border-t border-line',
                )}
                onClick={() => nav.push({ name: 'workout', sessionId: x.id })}
              >
                <div className="flex-1">
                  <p className="text-[15px] font-medium">{x.title}</p>
                  <p className="num text-xs text-muted">
                    {formatDate(x.date)} · {formatDuration(sessionDurationMs(x) / 1000)} ·{' '}
                    {fmtInt(sessionVolume(x))} kg Volumen
                  </p>
                </div>
                <LuChevronRight className="text-muted" />
              </button>
            ))}
          </div>
        )}
      </Section>

      <Sheet
        open={!!preview}
        onClose={() => setPreview(null)}
        title={preview ? `${preview.workout.title} · ${formatShort(preview.date)}` : ''}
      >
        {preview && (
          <div className="space-y-2">
            <p className="text-sm text-muted">{preview.workout.focus}</p>
            {preview.workout.exercises.map((pe) => (
              <div key={pe.exerciseId} className="flex justify-between border-b border-line py-2 text-[14px]">
                <span>{getExercise(resolveExerciseId(pe.exerciseId, data.equipment).id).name}</span>
                <span className="num text-muted">
                  {pe.sets} × {pe.repMin === pe.repMax ? pe.repMax : `${pe.repMin}–${pe.repMax}`}
                </span>
              </div>
            ))}
            {preview.date !== today && !running && (
              <button
                className="btn mt-2 w-full"
                onClick={() => {
                  const w = preview.workout;
                  setPreview(null);
                  start(w, today);
                }}
              >
                Stattdessen heute trainieren
              </button>
            )}
          </div>
        )}
      </Sheet>

      <Confirm
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Training verschieben?"
        text={
          <>
            {plan.kind === 'strength' && plan.workout.title} wird auf morgen verschoben, heute wird zum
            Regenerationstag. Die für morgen geplante Einheit wird dadurch ersetzt. Das ist völlig in Ordnung
            – Ruhetage haben keine negativen Folgen.
          </>
        }
        confirmLabel="Verschieben"
        onConfirm={postpone}
      />
      <Confirm
        open={confirmPhase !== null}
        onClose={() => setConfirmPhase(null)}
        title="Phase wechseln?"
        text={
          confirmPhase && (
            <>
              {PHASE_INFO[confirmPhase].title}: {PHASE_INFO[confirmPhase].bullets.join(' · ')}. Die
              Trainingstage werden auf{' '}
              {DEFAULT_TRAINING_DAYS[confirmPhase].map((d) => WEEKDAYS_SHORT[d]).join(', ')} gesetzt (änderbar
              in den Einstellungen).
            </>
          )
        }
        confirmLabel="Bestätigen"
        onConfirm={() => confirmPhase && applyPhase(confirmPhase, true)}
      />
    </Page>
  );
}

export function Program() {
  const { data } = useStore();
  const nav = useNav();
  const [tab, setTab] = useState<'plan' | 'uebungen'>('plan');
  return (
    <Page>
      <Header title="Programm" onBack={nav.pop} />
      <div className="px-4">
        <div className="mb-3 flex gap-2">
          <button className={tab === 'plan' ? 'chip-on' : 'chip'} onClick={() => setTab('plan')}>
            Phasen & Einheiten
          </button>
          <button className={tab === 'uebungen' ? 'chip-on' : 'chip'} onClick={() => setTab('uebungen')}>
            Übungsbibliothek
          </button>
        </div>
        {tab === 'plan' ? (
          <div className="space-y-3">
            {([1, 2, 3] as Phase[]).map((p) => (
              <div key={p} className={cx('card', data.settings.phase === p && 'border border-accent/50')}>
                <p className="text-xs font-semibold text-muted uppercase">
                  {PHASE_INFO[p].weeks} {data.settings.phase === p && '· aktiv'}
                </p>
                <p className="font-bold">{PHASE_INFO[p].title}</p>
                <ul className="mt-1 text-[13px] text-muted">
                  {PHASE_INFO[p].bullets.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="px-1 text-xs text-muted">
              Mindestens 90 Tage: Phase 1 (4 Wochen), Phase 2 (4 Wochen), danach Phase 3 fortlaufend.
              Phasenwechsel werden nur vorgeschlagen und erst nach deiner Bestätigung aktiv.
            </p>
            {allWorkouts().map((w) => (
              <div key={w.id} className="card">
                <p className="font-bold">{w.title}</p>
                <p className="text-xs text-muted">{w.focus}</p>
                {w.exercises.map((pe) => (
                  <button
                    key={pe.exerciseId}
                    className="flex w-full justify-between py-1 text-left text-[14px]"
                    onClick={() => nav.push({ name: 'exercise', exerciseId: pe.exerciseId })}
                  >
                    <span>{getExercise(pe.exerciseId).name}</span>
                    <span className="num text-muted">
                      {pe.sets} × {pe.repMin === pe.repMax ? pe.repMax : `${pe.repMin}–${pe.repMax}`}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="card py-1">
            {EXERCISES.map((e, i) => (
              <button
                key={e.id}
                className={cx(
                  'flex w-full items-center gap-3 py-2.5 text-left',
                  i > 0 && 'border-t border-line',
                )}
                onClick={() => nav.push({ name: 'exercise', exerciseId: e.id })}
              >
                <div className="flex-1">
                  <p className="text-[15px]">{e.name}</p>
                  <p className="text-xs text-muted">{e.muscles.join(', ')}</p>
                </div>
                <LuChevronRight className="text-muted" />
              </button>
            ))}
          </div>
        )}
      </div>
    </Page>
  );
}
