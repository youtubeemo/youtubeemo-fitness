import { useState, type ReactNode } from 'react';
import {
  LuBed,
  LuChevronRight,
  LuDroplet,
  LuDumbbell,
  LuFlame,
  LuFootprints,
  LuHeartPulse,
  LuPersonStanding,
  LuScale,
  LuSparkles,
  LuTriangleAlert,
  LuUtensils,
} from 'react-icons/lu';
import { POSTURE_ROUTINE } from '../data/posture';
import { SLOT_LABELS } from '../data/recipes';
import { findRecipe } from '../data/recipes';
import { CheckinSheet, WeightSheet } from '../components/sheets';
import { Bar, Check, cx, Note, Page, Ring, Section } from '../components/ui';
import { diffDays, formatLong, greeting, minutesOfDay, parseTime } from '../lib/date';
import { fmtInt, fmtNum } from '../lib/format';
import { useNav } from '../lib/nav';
import { dayTotals, mealNutrients } from '../lib/nutrition';
import { recoveryScore } from '../lib/recovery';
import { coachTips } from '../lib/report';
import { jogPlan } from '../lib/running';
import { activeSession, createSession } from '../lib/session';
import { ensureDay, haptic, useStore, viewDay } from '../lib/store';
import { planForDate, programWeek } from '../lib/training';
import { goalProgress, latestWeight } from '../lib/weight';

const MOTIVATION = [
  'Konstanz schlägt Perfektion. Jeder Tag zählt.',
  'Muskeln wachsen in der Pause – Schlaf ist Training.',
  'Kleine Schritte, jede Woche. So entsteht Fortschritt.',
  'Saubere Technik zuerst, Gewicht kommt von selbst.',
  'Heute besser als letzte Woche – das reicht.',
  'Essen ist dein Baustoff. Jede Mahlzeit bringt dich näher an dein Ziel.',
  'Aufrechte Haltung beginnt mit einem starken Rücken.',
];

export function Today() {
  const { data, today, update } = useStore();
  const nav = useNav();
  const [weightOpen, setWeightOpen] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const day = viewDay(data, today);
  const s = data.settings;
  const plan = planForDate(data, today);
  const week = programWeek(s, today);
  const totals = dayTotals(day);
  const water = day.water.reduce((a, w) => a + w.ml, 0);
  const rec = day.checkin ? recoveryScore(day.checkin) : null;
  const jog = jogPlan(week, plan, rec);
  const sessionToday = data.sessions.find((x) => x.date === today && x.status === 'done');
  const running = activeSession(data);
  const runToday = data.runs.some((r) => r.date === today);
  const weightToday = data.weights.some((w) => w.date === today);
  const latest = latestWeight(data.weights);
  const current = latest?.kg ?? data.profile.startWeightKg;
  const progress = goalProgress(data.profile.startWeightKg, current, data.profile.goalWeightKg);
  const postureCount = day.postureDone.length;
  const tips = coachTips(data, today).slice(0, 4);
  const name = data.profile.name.split(' ')[0];
  const nowMin = minutesOfDay();

  const toggleTask = (id: string) =>
    update((x) => {
      const d = ensureDay(x, today);
      d.tasks[id] = !d.tasks[id];
    });

  const tasks: { id: string; label: string; auto: boolean; icon: ReactNode; go?: () => void }[] = [
    {
      id: 'checkin',
      label: 'Regenerations-Check-in',
      auto: !!day.checkin,
      icon: <LuHeartPulse />,
      go: () => setCheckinOpen(true),
    },
    {
      id: 'weight',
      label: 'Gewicht erfassen',
      auto: weightToday,
      icon: <LuScale />,
      go: () => setWeightOpen(true),
    },
    plan.kind === 'strength'
      ? {
          id: 'training',
          label: plan.workout.title,
          auto: !!sessionToday,
          icon: <LuDumbbell />,
          go: () => nav.go('training'),
        }
      : { id: 'rest', label: 'Regeneration & lockere Bewegung', auto: false, icon: <LuBed /> },
    ...(s.jogEnabled && jog.type !== 'none'
      ? [
          {
            id: 'jog',
            label: `${jog.title} (${jog.minMinutes}${jog.maxMinutes !== jog.minMinutes ? `–${jog.maxMinutes}` : ''} Min.)`,
            auto: runToday,
            icon: <LuFootprints />,
            go: () => nav.go('training', { name: 'running' }),
          },
        ]
      : []),
    ...(s.postureEnabled
      ? [
          {
            id: 'posture',
            label: `Haltungsroutine (${postureCount}/${POSTURE_ROUTINE.length})`,
            auto: postureCount >= POSTURE_ROUTINE.length,
            icon: <LuPersonStanding />,
            go: () => nav.go('training', { name: 'posture' }),
          },
        ]
      : []),
    {
      id: 'meals',
      label: `Mahlzeiten (${day.meals.filter((m) => m.done).length}/${day.meals.length})`,
      auto: day.meals.length > 0 && day.meals.every((m) => m.done),
      icon: <LuUtensils />,
      go: () => nav.go('nutrition'),
    },
    {
      id: 'water',
      label: `Trinkziel (${fmtNum(water / 1000, 1)} / ${fmtNum(s.waterTargetMl / 1000, 1)} l)`,
      auto: water >= s.waterTargetMl,
      icon: <LuDroplet />,
      go: () => nav.go('nutrition', { name: 'water' }),
    },
  ];
  const doneTasks = tasks.filter((t) => t.auto || day.tasks[t.id]).length;

  const startTraining = () => {
    if (plan.kind !== 'strength') return;
    if (running) {
      nav.go('training', { name: 'workout', sessionId: running.id });
      return;
    }
    const sess = createSession(data, today, plan.workout, rec?.recommendation === 'leichter');
    update((x) => {
      x.sessions.push(sess);
    });
    haptic(data, 15);
    nav.go('training', { name: 'workout', sessionId: sess.id });
  };

  const backupDays = s.lastBackupAt ? diffDays(today, s.lastBackupAt.slice(0, 10)) : null;
  const hasData = data.sessions.length + data.weights.length > 3;
  const nextMeals = day.meals
    .map((m) => ({ m, t: parseTime(m.time ?? s.mealTimes[m.slot]) }))
    .sort((a, b) => a.t - b.t);

  return (
    <Page>
      <header className="pt-safe px-5 pb-2">
        <p className="text-[13px] font-semibold tracking-wide text-muted uppercase">{formatLong(today)}</p>
        <h1 className="h-title">
          {greeting()}
          {name ? `, ${name}!` : '!'}
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          {plan.kind === 'strength' ? (
            <>
              Heute steht <span className="font-semibold text-fg">{plan.workout.title}</span> auf deinem
              Trainingsplan.
            </>
          ) : (
            <>
              Heute ist <span className="font-semibold text-fg">{plan.plan.title}</span> – Erholung gehört zum
              Plan.
            </>
          )}
        </p>
      </header>

      <div className="space-y-3 px-4">
        {hasData && (backupDays === null || backupDays >= 14) && (
          <button
            className="w-full text-left"
            onClick={() => nav.go('profile', { name: 'settings', section: 'daten' })}
          >
            <Note tone="warn">
              {backupDays === null
                ? 'Du hast noch kein Backup erstellt.'
                : `Letztes Backup vor ${backupDays} Tagen.`}{' '}
              Lokale Daten können vom System gelöscht werden – jetzt sichern ›
            </Note>
          </button>
        )}

        {rec?.recommendation === 'abbruch' && (
          <Note tone="danger">
            <LuTriangleAlert className="mr-1 inline" /> {rec.advice[0]}
          </Note>
        )}

        {/* Tagesfortschritt */}
        <div className="card flex items-center gap-4">
          <Ring value={doneTasks / tasks.length} size={92} stroke={9} label="Tagesfortschritt">
            <span className="num text-2xl font-bold">{Math.round((doneTasks / tasks.length) * 100)}%</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">Tagesziele</p>
            <p className="num text-xl font-bold">
              {doneTasks} von {tasks.length} erledigt
            </p>
            <p className="mt-1 text-[13px] leading-snug text-muted">
              {MOTIVATION[diffDays(today, '2024-01-01') % MOTIVATION.length]}
            </p>
          </div>
        </div>

        {/* Ringe */}
        <div className="grid grid-cols-4 gap-2">
          {[
            {
              label: 'Training',
              v:
                plan.kind === 'strength' ? (sessionToday ? 1 : running ? 0.5 : 0) : day.tasks['rest'] ? 1 : 0,
              text: plan.kind === 'strength' ? (sessionToday ? '✓' : running ? '…' : '0/1') : 'Ruhe',
              go: () => nav.go('training'),
            },
            {
              label: 'Kalorien',
              v: totals.eaten.kcal / s.kcalTarget,
              text: `${Math.round((totals.eaten.kcal / s.kcalTarget) * 100)}%`,
              go: () => nav.go('nutrition'),
            },
            {
              label: 'Eiweiß',
              v: totals.eaten.protein / s.proteinMin,
              text: `${totals.eaten.protein} g`,
              go: () => nav.go('nutrition'),
            },
            {
              label: 'Wasser',
              v: water / s.waterTargetMl,
              text: `${fmtNum(water / 1000, 1)} l`,
              color: 'var(--app-info)',
              go: () => nav.go('nutrition', { name: 'water' }),
            },
          ].map((r) => (
            <button
              key={r.label}
              onClick={r.go}
              className="card flex flex-col items-center gap-1 p-2.5 active:scale-[0.97]"
            >
              <Ring value={r.v} size={58} stroke={6} color={r.color} label={r.label}>
                <span className="num text-[13px] font-bold">{r.text}</span>
              </Ring>
              <span className="text-[11px] font-medium text-muted">{r.label}</span>
            </button>
          ))}
        </div>

        {/* Gewicht & Check-in */}
        <div className="grid grid-cols-2 gap-2">
          <button className="card text-left active:scale-[0.98]" onClick={() => setWeightOpen(true)}>
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <LuScale /> Körpergewicht
            </p>
            <p className="num mt-1 text-[26px] leading-none font-bold">
              {current ? fmtNum(current, 1) : '–'}
              <span className="text-sm text-muted"> kg</span>
            </p>
            <p className="mt-1 text-xs text-muted">Ziel {fmtNum(data.profile.goalWeightKg, 1)} kg</p>
            <Bar value={progress} className="mt-2" />
            <p className="mt-1 text-[11px] text-muted">
              {Math.round(progress * 100)} % zum Ziel{weightToday ? '' : ' · heute noch nicht gewogen'}
            </p>
          </button>
          <button className="card text-left active:scale-[0.98]" onClick={() => setCheckinOpen(true)}>
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <LuHeartPulse /> Regeneration
            </p>
            {rec ? (
              <>
                <p className="num mt-1 text-[26px] leading-none font-bold">
                  {rec.score}
                  <span className="text-sm text-muted">/100</span>
                </p>
                <p
                  className={cx(
                    'mt-1 text-xs font-semibold',
                    rec.level === 'gut'
                      ? 'text-accent'
                      : rec.level === 'mittel'
                        ? 'text-warn'
                        : 'text-danger',
                  )}
                >
                  {rec.title}
                </p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                  <LuBed /> {fmtNum(day.checkin!.sleepHours, 1)} Std. Schlaf
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-[15px] font-semibold">Check-in starten</p>
                <p className="mt-1 text-xs text-muted">Schlaf, Energie, Muskelkater – 30 Sekunden</p>
              </>
            )}
          </button>
        </div>

        {/* Training */}
        <div className="card">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <LuDumbbell /> Heutiges Training · Woche {week}
            </p>
            {plan.kind === 'strength' && (
              <span className="text-xs text-muted">{plan.workout.exercises.length} Übungen</span>
            )}
          </div>
          {plan.kind === 'strength' ? (
            <>
              <p className="mt-1 text-lg font-bold">{plan.workout.title}</p>
              <p className="text-[13px] text-muted">
                {plan.workout.exercises.length} Übungen · ca. {data.profile.sessionMinutes} Min. ·{' '}
                {plan.workout.rirTarget}
              </p>
              {rec?.recommendation === 'leichter' && (
                <p className="mt-2 text-[13px] text-warn">
                  Empfehlung heute: leichtere Variante (ein Satz weniger je Übung).
                </p>
              )}
              {rec?.recommendation === 'ruhetag' && (
                <p className="mt-2 text-[13px] text-warn">
                  Deine Regeneration ist niedrig – ein Ruhetag ist heute völlig in Ordnung.
                </p>
              )}
              {sessionToday ? (
                <p className="mt-3 flex items-center gap-2 font-semibold text-accent">
                  ✓ Erledigt – starke Leistung!
                </p>
              ) : rec?.recommendation === 'abbruch' ? null : (
                <button className="btn-primary mt-3 w-full" onClick={startTraining}>
                  {running ? 'Training fortsetzen' : 'Training starten'}
                </button>
              )}
            </>
          ) : (
            <>
              <p className="mt-1 text-lg font-bold">{plan.plan.title}</p>
              <ul className="mt-1 space-y-0.5 text-[13px] text-muted">
                {plan.plan.items.map((i) => (
                  <li key={i}>• {i}</li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Tagesaufgaben */}
        <div className="card py-2">
          {tasks.map((t, i) => {
            const done = t.auto || !!day.tasks[t.id];
            return (
              <div
                key={t.id}
                className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}
              >
                <Check
                  done={done}
                  onClick={() => (t.auto ? t.go?.() : toggleTask(t.id))}
                  label={`${t.label} abhaken`}
                />
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => t.go?.()}>
                  <span className="text-muted">{t.icon}</span>
                  <span className={cx('truncate text-[15px]', done && 'text-muted line-through')}>
                    {t.label}
                  </span>
                </button>
                {t.go && <LuChevronRight className="text-muted" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mahlzeiten */}
      <Section
        title="Geplante Mahlzeiten"
        action={
          <button className="text-sm font-semibold text-accent" onClick={() => nav.go('nutrition')}>
            Alle
          </button>
        }
      >
        <div className="card py-1">
          {nextMeals.map(({ m, t }, i) => {
            const r = findRecipe(m.recipeId);
            const n = mealNutrients(m);
            const due = !m.done && t <= nowMin;
            return (
              <div
                key={m.id}
                className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}
              >
                <Check
                  done={m.done}
                  onClick={() => {
                    update((x) => {
                      const mm = ensureDay(x, today).meals.find((q) => q.id === m.id);
                      if (mm) mm.done = !mm.done;
                    });
                    haptic(data);
                  }}
                  label={`${r?.name} abhaken`}
                />
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() =>
                    nav.go('nutrition', { name: 'recipe', recipeId: m.recipeId, date: today, mealId: m.id })
                  }
                >
                  <p className={cx('truncate text-[15px] font-medium', m.done && 'text-muted line-through')}>
                    {r?.name}
                  </p>
                  <p className={cx('text-xs', due ? 'text-warn' : 'text-muted')}>
                    {m.time ?? s.mealTimes[m.slot]} · {SLOT_LABELS[m.slot]} · {fmtInt(n.kcal)} kcal
                  </p>
                </button>
              </div>
            );
          })}
          {day.extras.map((e) => (
            <div key={e.id} className="flex items-center gap-3 border-t border-line py-2.5">
              <Check done onClick={() => nav.go('nutrition')} label={e.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] text-muted">{e.name}</p>
                <p className="text-xs text-muted">
                  {e.estimate
                    ? `≈ ${fmtInt(e.kcalMin ?? e.kcal)}–${fmtInt(e.kcalMax ?? e.kcal)} kcal (Schätzung)`
                    : `${fmtInt(e.kcal)} kcal`}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="card mt-2 flex items-center gap-3">
          <LuFlame className="text-accent" size={22} />
          <div className="flex-1">
            <p className="num text-[15px] font-semibold">
              {fmtInt(totals.eaten.kcal)} / {fmtInt(s.kcalTarget)} kcal · {totals.eaten.protein} /{' '}
              {s.proteinMin}–{s.proteinMax} g Eiweiß
            </p>
            <p className="text-xs text-muted">
              {s.kcalTarget - totals.eaten.kcal > 0
                ? `Noch ca. ${fmtInt(Math.round((s.kcalTarget - totals.eaten.kcal) / 50) * 50)} kcal offen`
                : 'Kalorienziel erreicht'}
              {totals.hasEstimates && ' · enthält Schätzwerte'}
            </p>
          </div>
        </div>
      </Section>

      {tips.length > 0 && (
        <Section title="Dein Coach">
          <div className="space-y-2">
            {tips.map((t) => (
              <div key={t.id} className="card flex gap-3">
                <LuSparkles
                  className={cx(
                    'mt-0.5 shrink-0',
                    t.tone === 'warnung'
                      ? 'text-danger'
                      : t.tone === 'hinweis'
                        ? 'text-warn'
                        : t.tone === 'positiv'
                          ? 'text-accent'
                          : 'text-info',
                  )}
                />
                <p className="text-[14px] leading-snug">{t.text}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 px-1 text-[11px] text-muted">
            Regelbasierte Hinweise aus deinen gespeicherten Daten – keine KI.
          </p>
        </Section>
      )}

      {weightOpen && <WeightSheet open onClose={() => setWeightOpen(false)} />}
      {checkinOpen && <CheckinSheet open onClose={() => setCheckinOpen(false)} />}
    </Page>
  );
}
