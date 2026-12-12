import { useEffect, useRef, useState } from 'react';
import {
  LuArrowDown,
  LuArrowLeftRight,
  LuArrowUp,
  LuEllipsis,
  LuInfo,
  LuMinus,
  LuPause,
  LuPlay,
  LuPlus,
  LuSkipForward,
  LuTimer,
  LuTrophy,
} from 'react-icons/lu';
import { getExercise } from '../data/exercises';
import { Check, Confirm, cx, Header, Note, Page, Sheet, Toggle } from '../components/ui';
import { formatDate, formatDuration } from '../lib/date';
import { fmtInt, fmtNum, parseDecimal } from '../lib/format';
import { uid } from '../lib/id';
import { useNav } from '../lib/nav';
import { recoveryScore } from '../lib/recovery';
import { haptic, useStore } from '../lib/store';
import {
  alternativesFor,
  fmtKg,
  isAvailable,
  lastLog,
  newRecordsIn,
  personalRecords,
  progressionFor,
  sessionDurationMs,
  sessionVolume,
  suggestedWeight,
  type PR,
} from '../lib/training';
import type { ExerciseLog, WorkoutSession as Session } from '../lib/types';

function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function CellInput({
  value,
  onCommit,
  label,
  integer,
}: {
  value: number;
  onCommit: (n: number) => void;
  label: string;
  integer?: boolean;
}) {
  const [t, setT] = useState(String(value).replace('.', ','));
  useEffect(() => setT(String(value).replace('.', ',')), [value]);
  return (
    <input
      aria-label={label}
      className="num h-11 w-full min-w-0 rounded-xl border border-line bg-card2 text-center font-semibold outline-none focus:border-accent"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={t}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setT(e.target.value)}
      onBlur={() => {
        const n = parseDecimal(t);
        if (n === null || n < 0 || n > 1000 || (integer && !Number.isInteger(n)))
          setT(String(value).replace('.', ','));
        else onCommit(n);
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function WorkoutSession({ sessionId }: { sessionId: string }) {
  const { data, update, today, toast } = useStore();
  const nav = useNav();
  const session = data.sessions.find((s) => s.id === sessionId);
  const live = session?.status === 'active' || session?.status === 'paused';
  const now = useNow(true);
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(90);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [swapFor, setSwapFor] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [summary, setSummary] = useState<{ prs: PR[]; volume: number; duration: number } | null>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const restNotified = useRef(false);

  const restLeft = restEnd ? Math.max(0, Math.round((restEnd - now) / 1000)) : 0;
  useEffect(() => {
    if (restEnd && restLeft === 0 && !restNotified.current) {
      restNotified.current = true;
      haptic(data, [120, 80, 120]);
      toast('Pause vorbei – nächster Satz!', 'info');
      setRestEnd(null);
    }
  }, [restLeft, restEnd, data, toast]);

  if (!session)
    return (
      <Page>
        <Header title="Einheit" onBack={nav.pop} />
        <p className="px-5 text-muted">Diese Einheit existiert nicht mehr.</p>
      </Page>
    );

  const checkin = data.days[session.date]?.checkin;
  const recoveryOk = !checkin || recoveryScore(checkin).recommendation === 'normal';

  const mut = (fn: (s: Session) => void) =>
    update((x) => {
      const s = x.sessions.find((q) => q.id === sessionId);
      if (s) fn(s);
    });
  const mutEx = (i: number, fn: (e: ExerciseLog) => void) => mut((s) => fn(s.exercises[i]));

  const togglePause = () =>
    mut((s) => {
      if (s.status === 'paused' && s.pauseStartedAt) {
        s.pausedMs += Date.now() - new Date(s.pauseStartedAt).getTime();
        s.pauseStartedAt = undefined;
        s.status = 'active';
      } else if (s.status === 'active') {
        s.pauseStartedAt = new Date().toISOString();
        s.status = 'paused';
      }
    });

  const toggleSet = (i: number, k: number) => {
    const ex = session.exercises[i];
    const wasDone = ex.sets[k].done;
    mutEx(i, (e) => {
      e.sets[k].done = !e.sets[k].done;
    });
    if (!wasDone) {
      haptic(data, 12);
      if (live) {
        restNotified.current = false;
        setRestTotal(ex.restSec);
        setRestEnd(Date.now() + ex.restSec * 1000);
      }
    }
  };

  const finish = () => {
    const end = new Date();
    let finished: Session | undefined;
    update((x) => {
      const s = x.sessions.find((q) => q.id === sessionId);
      if (!s) return;
      if (s.pauseStartedAt) {
        s.pausedMs += end.getTime() - new Date(s.pauseStartedAt).getTime();
        s.pauseStartedAt = undefined;
      }
      s.status = 'done';
      s.endedAt = end.toISOString();
      finished = s;
    });
    setRestEnd(null);
    if (finished) {
      const all = data.sessions.map((q) => (q.id === sessionId ? finished! : q));
      setSummary({
        prs: newRecordsIn(finished, all),
        volume: sessionVolume(finished),
        duration: sessionDurationMs(finished),
      });
    }
    haptic(data, [30, 40, 30]);
  };

  const move = (i: number, dir: -1 | 1) =>
    mut((s) => {
      const j = i + dir;
      if (j < 0 || j >= s.exercises.length) return;
      [s.exercises[i], s.exercises[j]] = [s.exercises[j], s.exercises[i]];
    });

  const swap = (i: number, newId: string) => {
    const w = suggestedWeight(data, newId) ?? 0;
    mutEx(i, (e) => {
      e.swappedFrom = e.swappedFrom ?? e.exerciseId;
      e.exerciseId = newId;
      e.sets = e.sets.map((x) => ({ ...x, weight: x.done ? x.weight : w }));
    });
    setSwapFor(null);
    toast(`Ersetzt durch ${getExercise(newId).name}`);
  };

  const duration = sessionDurationMs(session, now);
  const doneSets = session.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  const totalSets = session.exercises.filter((e) => !e.skipped).reduce((a, e) => a + e.sets.length, 0);
  const prs = personalRecords(data.sessions.filter((s) => s.id !== sessionId));

  return (
    <Page>
      <Header
        title={session.title}
        subtitle={
          live
            ? session.status === 'paused'
              ? 'Pausiert'
              : 'Training läuft'
            : `Abgeschlossen · ${formatDate(session.date)}`
        }
        onBack={nav.pop}
        right={
          live ? (
            <button
              className="btn btn-sm"
              onClick={togglePause}
              aria-label={session.status === 'paused' ? 'Fortsetzen' : 'Pausieren'}
            >
              {session.status === 'paused' ? <LuPlay /> : <LuPause />}
            </button>
          ) : undefined
        }
      />
      <div className="px-4">
        <div className="card grid grid-cols-3 text-center">
          <div>
            <p className="text-[11px] text-muted">Dauer</p>
            <p className="num text-xl font-bold">{formatDuration(duration / 1000)}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted">Sätze</p>
            <p className="num text-xl font-bold">
              {doneSets}/{totalSets}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted">Volumen</p>
            <p className="num text-xl font-bold">{fmtInt(sessionVolume(session))}</p>
          </div>
        </div>
        {session.light && (
          <p className="mt-2 px-1 text-[13px] text-warn">
            Leichtere Variante: je Übung ein Satz weniger, 2–3 Wiederholungen in Reserve.
          </p>
        )}
        {session.status === 'paused' && (
          <div className="mt-2">
            <Note tone="warn">Einheit pausiert – die Pausenzeit zählt nicht zur Trainingsdauer.</Note>
          </div>
        )}
      </div>

      <div className="mt-3 space-y-3 px-4">
        {session.exercises.map((e, i) => {
          const ex = getExercise(e.exerciseId);
          const prev = lastLog(data.sessions, e.exerciseId, undefined, sessionId);
          const prog = live ? progressionFor(data, e.exerciseId, recoveryOk) : null;
          const pr = prs[e.exerciseId];
          return (
            <div key={`${e.exerciseId}-${i}`} className={cx('card', e.skipped && 'opacity-50')}>
              <div className="flex items-start gap-2">
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => nav.push({ name: 'exercise', exerciseId: e.exerciseId })}
                >
                  <p className="text-[17px] font-bold">
                    {ex.name} <LuInfo className="inline text-muted" size={14} />
                  </p>
                  <p className="text-xs text-muted">
                    Ziel {e.plannedSets} × {e.repMin === e.repMax ? e.repMax : `${e.repMin}–${e.repMax}`} ·
                    Pause {e.restSec} s{e.swappedFrom && ` · statt ${getExercise(e.swappedFrom).name}`}
                  </p>
                  <p className="text-xs text-muted">
                    {prev
                      ? `Letztes Mal: ${prev.log.sets
                          .filter((x) => x.done)
                          .map((x) => `${fmtNum(x.weight, 2)}×${x.reps}`)
                          .join(', ')}`
                      : 'Erstes Mal – leichtes Gewicht wählen, Technik lernen.'}
                    {pr && ` · Rekord ${fmtNum(pr.weight, 2)} kg×${pr.reps}`}
                  </p>
                </button>
                <button className="btn btn-sm" onClick={() => setMenuFor(i)} aria-label="Übungsoptionen">
                  <LuEllipsis />
                </button>
              </div>

              {prog && !e.sets.some((x) => x.done) && (
                <div className="mt-3 rounded-2xl bg-accent-soft p-3">
                  <p className="text-[13px] font-semibold text-accent">
                    Empfehlung: {fmtKg(prog.to)} statt {fmtKg(prog.from)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{prog.reason}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        update((x) => {
                          x.decisions.push({
                            id: uid(),
                            date: today,
                            kind: 'progression',
                            subject: e.exerciseId,
                            from: prog.from,
                            to: prog.to,
                            accepted: false,
                            reason: prog.reason,
                          });
                        })
                      }
                    >
                      Gewicht halten
                    </button>
                    <button
                      className="btn-primary btn-sm"
                      onClick={() =>
                        update((x) => {
                          x.decisions.push({
                            id: uid(),
                            date: today,
                            kind: 'progression',
                            subject: e.exerciseId,
                            from: prog.from,
                            to: prog.to,
                            accepted: true,
                            reason: prog.reason,
                          });
                          x.targets[e.exerciseId] = { weight: prog.to, since: today };
                          const s = x.sessions.find((q) => q.id === sessionId);
                          s?.exercises[i].sets.forEach((st) => !st.done && (st.weight = prog.to));
                        })
                      }
                    >
                      Übernehmen
                    </button>
                  </div>
                </div>
              )}

              {!e.skipped && (
                <div className="mt-3">
                  <div className="grid grid-cols-[28px_1fr_1fr_64px_44px] items-center gap-2 px-0.5 text-[11px] font-medium text-muted">
                    <span>Satz</span>
                    <span className="text-center">kg</span>
                    <span className="text-center">Wdh.</span>
                    <span className="text-center">RIR</span>
                    <span />
                  </div>
                  {e.sets.map((st, k) => {
                    const key = `${i}-${k}`;
                    return (
                      <div key={k} className="mt-1.5">
                        <div
                          className={cx(
                            'grid grid-cols-[28px_1fr_1fr_64px_44px] items-center gap-2 rounded-xl',
                            st.done && 'bg-accent-soft',
                          )}
                        >
                          <button
                            className="num text-center text-sm font-bold text-muted"
                            onClick={() => setExpanded(expanded === key ? null : key)}
                            aria-label={`Satz ${k + 1} Details`}
                          >
                            {k + 1}
                          </button>
                          <CellInput
                            label={`Satz ${k + 1} Gewicht`}
                            value={st.weight}
                            onCommit={(n) =>
                              mutEx(i, (x) => {
                                const old = x.sets[k].weight;
                                x.sets[k].weight = n;
                                // Folgesätze übernehmen das neue Gewicht, solange sie noch nicht erledigt und unverändert sind
                                for (let j = k + 1; j < x.sets.length; j++)
                                  if (!x.sets[j].done && x.sets[j].weight === old) x.sets[j].weight = n;
                              })
                            }
                          />
                          <CellInput
                            label={`Satz ${k + 1} Wiederholungen`}
                            integer
                            value={st.reps}
                            onCommit={(n) => mutEx(i, (x) => void (x.sets[k].reps = n))}
                          />
                          <select
                            aria-label={`Satz ${k + 1} RIR`}
                            className="num h-11 rounded-xl border border-line bg-card2 text-center"
                            value={st.rir ?? ''}
                            onChange={(ev) =>
                              mutEx(
                                i,
                                (x) =>
                                  void (x.sets[k].rir =
                                    ev.target.value === '' ? undefined : Number(ev.target.value)),
                              )
                            }
                          >
                            <option value="">–</option>
                            {[0, 1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                          <div className="flex justify-center">
                            <Check
                              done={st.done}
                              onClick={() => toggleSet(i, k)}
                              label={`Satz ${k + 1} abgeschlossen`}
                              size={34}
                            />
                          </div>
                        </div>
                        {expanded === key && (
                          <div className="mt-2 grid grid-cols-[1fr_2fr] gap-2 rounded-xl bg-card2 p-2">
                            <select
                              aria-label="Belastungsempfinden (RPE)"
                              className="h-10 rounded-lg border border-line bg-card px-2 text-sm"
                              value={st.rpe ?? ''}
                              onChange={(ev) =>
                                mutEx(
                                  i,
                                  (x) =>
                                    void (x.sets[k].rpe =
                                      ev.target.value === '' ? undefined : Number(ev.target.value)),
                                )
                              }
                            >
                              <option value="">RPE –</option>
                              {[5, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((n) => (
                                <option key={n} value={n}>
                                  RPE {String(n).replace('.', ',')}
                                </option>
                              ))}
                            </select>
                            <input
                              className="h-10 rounded-lg border border-line bg-card px-2 text-sm"
                              placeholder="Notiz zum Satz"
                              defaultValue={st.note ?? ''}
                              onBlur={(ev) =>
                                mutEx(i, (x) => void (x.sets[k].note = ev.target.value || undefined))
                              }
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex gap-1">
                      <button
                        className="btn btn-sm"
                        aria-label="Satz entfernen"
                        disabled={e.sets.length <= 1}
                        onClick={() => mutEx(i, (x) => void x.sets.pop())}
                      >
                        <LuMinus />
                      </button>
                      <button
                        className="btn btn-sm"
                        aria-label="Satz hinzufügen"
                        onClick={() =>
                          mutEx(
                            i,
                            (x) =>
                              void x.sets.push({
                                ...(x.sets.at(-1) ?? { weight: 0, reps: x.repMin }),
                                done: false,
                                note: undefined,
                              }),
                          )
                        }
                      >
                        <LuPlus />
                      </button>
                    </div>
                    <p className="text-[11px] text-muted">
                      RIR = Wiederholungen in Reserve · Satznummer antippen für RPE/Notiz
                    </p>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 border-t border-line pt-1">
                    <Toggle
                      label="Technik sauber"
                      checked={e.techniqueOk}
                      onChange={(v) => mutEx(i, (x) => void (x.techniqueOk = v))}
                    />
                    <Toggle
                      label="Schmerzen"
                      checked={e.pain}
                      onChange={(v) => mutEx(i, (x) => void (x.pain = v))}
                    />
                  </div>
                  {e.pain && (
                    <p className="mt-1 text-xs text-warn">
                      Bei Schmerzen die Übung beenden oder ersetzen. Es erfolgt keine Gewichtssteigerung.
                      Anhaltende Schmerzen bitte ärztlich abklären.
                    </p>
                  )}
                </div>
              )}
              {e.skipped && (
                <button className="btn btn-sm mt-2" onClick={() => mutEx(i, (x) => void (x.skipped = false))}>
                  Wieder aufnehmen
                </button>
              )}
            </div>
          );
        })}

        {live ? (
          <div className="grid grid-cols-[auto_1fr] gap-2 pt-2">
            <button className="btn-danger" onClick={() => setDiscardOpen(true)}>
              Verwerfen
            </button>
            <button className="btn-primary" onClick={() => setFinishOpen(true)}>
              Training beenden
            </button>
          </div>
        ) : (
          <button className="btn-danger w-full" onClick={() => setDiscardOpen(true)}>
            Einheit löschen
          </button>
        )}
        <p className="px-1 text-center text-[11px] text-muted">
          Alle Eingaben werden automatisch gespeichert – auch wenn du die App schließt.
        </p>
        {restEnd && <div className="h-24" aria-hidden />}
      </div>

      {/* Pausentimer */}
      {restEnd && restLeft > 0 && (
        <div
          className="fixed inset-x-0 z-40 px-4"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 84px)' }}
        >
          <div className="animate-rise mx-auto flex max-w-xl items-center gap-3 rounded-3xl bg-card p-3 shadow-2xl ring-1 ring-line">
            <LuTimer className="text-accent" size={22} />
            <div className="flex-1">
              <p className="text-xs text-muted">Pause</p>
              <p className="num text-2xl font-bold">{formatDuration(restLeft)}</p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${(restLeft / restTotal) * 100}%` }}
                />
              </div>
            </div>
            <button
              className="btn btn-sm"
              onClick={() => {
                setRestEnd((r) => (r ?? Date.now()) + 30000);
                setRestTotal((t) => t + 30);
              }}
            >
              +30 s
            </button>
            <button className="btn btn-sm" onClick={() => setRestEnd(null)} aria-label="Pause überspringen">
              <LuSkipForward />
            </button>
          </div>
        </div>
      )}

      <Sheet
        open={menuFor !== null}
        onClose={() => setMenuFor(null)}
        title={menuFor !== null ? getExercise(session.exercises[menuFor].exerciseId).name : ''}
      >
        {menuFor !== null && (
          <div className="grid gap-2">
            <button
              className="btn justify-start"
              onClick={() => {
                setSwapFor(menuFor);
                setMenuFor(null);
              }}
            >
              <LuArrowLeftRight /> Übung austauschen / Gerät besetzt
            </button>
            <button
              className="btn justify-start"
              onClick={() => {
                mutEx(menuFor, (x) => void (x.skipped = !x.skipped));
                setMenuFor(null);
              }}
            >
              <LuSkipForward />{' '}
              {session.exercises[menuFor].skipped ? 'Wieder aufnehmen' : 'Übung überspringen'}
            </button>
            <button
              className="btn justify-start"
              disabled={menuFor === 0}
              onClick={() => {
                move(menuFor, -1);
                setMenuFor(null);
              }}
            >
              <LuArrowUp /> Nach oben
            </button>
            <button
              className="btn justify-start"
              disabled={menuFor === session.exercises.length - 1}
              onClick={() => {
                move(menuFor, 1);
                setMenuFor(null);
              }}
            >
              <LuArrowDown /> Nach unten
            </button>
            <div className="grid grid-cols-2 gap-2">
              {[60, 90, 120, 150].map((sec) => (
                <button
                  key={sec}
                  className={
                    session.exercises[menuFor].restSec === sec
                      ? 'chip-on justify-center'
                      : 'chip justify-center'
                  }
                  onClick={() => mutEx(menuFor, (x) => void (x.restSec = sec))}
                >
                  Pause {sec} s
                </button>
              ))}
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={swapFor !== null} onClose={() => setSwapFor(null)} title="Alternative wählen">
        {swapFor !== null &&
          (() => {
            const cur = getExercise(session.exercises[swapFor].exerciseId);
            const alts = alternativesFor(cur.id, data.equipment, busy);
            return (
              <div className="space-y-3">
                <Toggle
                  label={`Gerät für „${cur.name}“ ist besetzt`}
                  checked={busy.includes(cur.equipmentId)}
                  onChange={(v) =>
                    setBusy((b) => (v ? [...b, cur.equipmentId] : b.filter((x) => x !== cur.equipmentId)))
                  }
                />
                {alts.length === 0 && (
                  <p className="text-sm text-muted">
                    Für diese Übung ist keine Alternative hinterlegt. Du kannst sie überspringen oder später
                    nachholen.
                  </p>
                )}
                {alts.map((a) => {
                  const ok = isAvailable(a, data.equipment, busy);
                  const eq = data.equipment.find((q) => q.id === a.equipmentId);
                  return (
                    <button
                      key={a.id}
                      className="card flex w-full items-center justify-between bg-card2 text-left"
                      onClick={() => swap(swapFor, a.id)}
                    >
                      <div>
                        <p className="font-semibold">{a.name}</p>
                        <p className="text-xs text-muted">
                          {eq?.name ?? 'Ohne Gerät'} ·{' '}
                          {ok
                            ? eq?.status === 'vorhanden'
                              ? 'vorhanden'
                              : 'Verfügbarkeit nicht bestätigt'
                            : 'nicht verfügbar'}
                        </p>
                      </div>
                      <span className={ok ? 'text-accent' : 'text-muted'}>›</span>
                    </button>
                  );
                })}
              </div>
            );
          })()}
      </Sheet>

      <Confirm
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        title="Training beenden?"
        text={
          doneSets < totalSets
            ? `${totalSets - doneSets} Sätze sind noch offen. Nicht abgehakte Sätze werden nicht gewertet.`
            : 'Alle Sätze erledigt – stark!'
        }
        confirmLabel="Beenden"
        onConfirm={finish}
      />
      <Confirm
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title={live ? 'Einheit verwerfen?' : 'Einheit löschen?'}
        text="Alle Eingaben dieser Einheit werden unwiderruflich gelöscht."
        confirmLabel="Löschen"
        danger
        onConfirm={() => {
          update((x) => {
            x.sessions = x.sessions.filter((q) => q.id !== sessionId);
          });
          nav.pop();
        }}
      />
      <Sheet
        open={!!summary}
        onClose={() => {
          setSummary(null);
          nav.pop();
        }}
        title="Training abgeschlossen 💪"
      >
        {summary && (
          <div className="space-y-3 pb-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-card2 p-3">
                <p className="text-xs text-muted">Dauer</p>
                <p className="num text-2xl font-bold">{formatDuration(summary.duration / 1000)}</p>
              </div>
              <div className="rounded-2xl bg-card2 p-3">
                <p className="text-xs text-muted">Volumen</p>
                <p className="num text-2xl font-bold">{fmtInt(summary.volume)} kg</p>
              </div>
            </div>
            {summary.prs.length > 0 ? (
              <div className="rounded-2xl bg-accent-soft p-3">
                <p className="flex items-center gap-2 font-semibold text-accent">
                  <LuTrophy /> Neue Bestleistungen
                </p>
                {summary.prs.map((p) => (
                  <p key={p.exerciseId} className="num text-sm">
                    {getExercise(p.exerciseId).name}: {fmtNum(p.weight, 2)} kg × {p.reps}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">Keine neuen Rekorde heute – Konstanz ist genauso wichtig.</p>
            )}
            <button
              className="btn-primary w-full"
              onClick={() => {
                setSummary(null);
                nav.pop();
              }}
            >
              Fertig
            </button>
          </div>
        )}
      </Sheet>
    </Page>
  );
}
