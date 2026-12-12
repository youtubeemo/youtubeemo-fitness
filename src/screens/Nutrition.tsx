import { useState } from 'react';
import {
  LuBeef,
  LuChevronLeft,
  LuChevronRight,
  LuCopy,
  LuDroplet,
  LuPlus,
  LuRefreshCw,
  LuShare2,
  LuShoppingCart,
  LuCalendar,
  LuTrash2,
  LuUtensils,
} from 'react-icons/lu';
import { findRecipe, SLOT_LABELS, SLOT_ORDER } from '../data/recipes';
import {
  Bar,
  Check,
  Confirm,
  cx,
  Header,
  Note,
  NumberField,
  Page,
  Ring,
  Section,
  Toggle,
} from '../components/ui';
import {
  addDays,
  formatLong,
  formatShort,
  parseTime,
  timeOf,
  WEEKDAYS_SHORT,
  weekday,
  weekDays,
  weekStart,
} from '../lib/date';
import { fmtInt, fmtNum } from '../lib/format';
import { uid } from '../lib/id';
import { useNav } from '../lib/nav';
import {
  dayTotals,
  fitToTarget,
  formatAmount,
  mealNutrients,
  newDayLog,
  SHOP_CATEGORIES,
  shoppingList,
  shoppingText,
  suggestMeals,
  targetsFrom,
} from '../lib/nutrition';
import { ensureDay, haptic, useStore, viewDay } from '../lib/store';
import type { DateKey } from '../lib/types';

export function Nutrition() {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const [date, setDate] = useState<DateKey>(today);
  const [rebuild, setRebuild] = useState(false);
  const s = data.settings;
  const day = viewDay(data, date);
  const t = dayTotals(day);
  const tg = targetsFrom(s);
  const water = day.water.reduce((a, w) => a + w.ml, 0);
  const remainingKcal = s.kcalTarget - t.eaten.kcal;
  const remainingProtein = s.proteinMin - t.eaten.protein;
  const isFuture = date > today;
  const openMeals = day.meals.filter((m) => !m.done);
  const suggestions =
    date === today && openMeals.length === 0
      ? suggestMeals(remainingKcal, remainingProtein, undefined, s.excludedFoods)
      : [];

  const toggleMeal = (id: string) => {
    update((x) => {
      const m = ensureDay(x, date).meals.find((q) => q.id === id);
      if (m) m.done = !m.done;
    });
    haptic(data);
  };

  const refit = () => {
    update((x) => {
      const d = ensureDay(x, date);
      const eaten = dayTotals(d).eaten.kcal;
      const open = d.meals.filter((m) => !m.done);
      const fitted = fitToTarget(open, Math.max(200, s.kcalTarget - eaten));
      d.meals = d.meals.map((m) => fitted.find((f) => f.id === m.id) ?? m);
    });
    toast('Offene Mahlzeiten an den Restbedarf angepasst');
  };

  const regenerate = () => {
    update((x) => {
      const d = ensureDay(x, date);
      const fresh = newDayLog(date, {
        ...x,
        weekVariants: { ...x.weekVariants, [weekStart(date)]: Math.floor(Math.random() * 27) + 1 },
      });
      d.meals = [
        ...d.meals.filter((m) => m.done),
        ...fresh.meals.filter((m) => !d.meals.some((q) => q.done && q.slot === m.slot)),
      ];
    });
    toast('Neue Mahlzeiten für diesen Tag');
  };

  const sorted = [...day.meals].sort(
    (a, b) => parseTime(a.time ?? s.mealTimes[a.slot]) - parseTime(b.time ?? s.mealTimes[b.slot]),
  );

  return (
    <Page>
      <Header title="Ernährung" subtitle="Halal · persönlicher Plan" />
      <div className="flex items-center justify-between px-4">
        <button className="btn btn-sm" onClick={() => setDate(addDays(date, -1))} aria-label="Vorheriger Tag">
          <LuChevronLeft />
        </button>
        <button className="text-[15px] font-semibold" onClick={() => setDate(today)}>
          {date === today ? 'Heute' : formatLong(date)}
        </button>
        <button className="btn btn-sm" onClick={() => setDate(addDays(date, 1))} aria-label="Nächster Tag">
          <LuChevronRight />
        </button>
      </div>

      <div className="mt-3 space-y-3 px-4">
        <div className="card">
          <div className="flex items-center gap-4">
            <Ring value={t.eaten.kcal / s.kcalTarget} size={112} stroke={10} label="Kalorien">
              <span className="num text-2xl leading-none font-bold">{fmtInt(t.eaten.kcal)}</span>
              <span className="text-[11px] text-muted">von {fmtInt(s.kcalTarget)} kcal</span>
            </Ring>
            <div className="flex-1 space-y-2">
              {[
                {
                  l: 'Eiweiß',
                  v: t.eaten.protein,
                  goal: tg.proteinMin,
                  txt: `${t.eaten.protein} / ${tg.proteinMin}–${tg.proteinMax} g`,
                },
                {
                  l: 'Kohlenhydrate',
                  v: t.eaten.carbs,
                  goal: tg.carbs,
                  txt: `${t.eaten.carbs} / ${tg.carbs} g`,
                },
                { l: 'Fett', v: t.eaten.fat, goal: tg.fat, txt: `${t.eaten.fat} / ${tg.fat} g` },
              ].map((m) => (
                <div key={m.l}>
                  <div className="flex justify-between text-[12px]">
                    <span className="text-muted">{m.l}</span>
                    <span className="num font-semibold">{m.txt}</span>
                  </div>
                  <Bar value={m.v / m.goal} />
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-center text-[14px]">
            {remainingKcal > 0 ? (
              <>
                Noch <span className="num font-bold">{fmtInt(remainingKcal)} kcal</span> und{' '}
                <span className="num font-bold">{Math.max(0, remainingProtein)} g Eiweiß</span> offen
              </>
            ) : (
              <span className="font-semibold text-accent">Kalorienziel erreicht 👍</span>
            )}
          </p>
          {t.hasEstimates && (
            <p className="mt-1 text-center text-xs text-warn">
              Enthält Restaurant-Schätzwerte: realistisch {fmtInt(t.eatenMin)}–{fmtInt(t.eatenMax)} kcal
              gegessen
            </p>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[
            { icon: <LuBeef size={20} />, label: 'Dönerbude', go: () => nav.push({ name: 'doner' }) },
            { icon: <LuPlus size={20} />, label: 'Essen +', go: () => nav.push({ name: 'addfood' }) },
            {
              icon: <LuShoppingCart size={20} />,
              label: 'Einkauf',
              go: () => nav.push({ name: 'shopping' }),
            },
            { icon: <LuCalendar size={20} />, label: 'Woche', go: () => nav.push({ name: 'weekplan' }) },
          ].map((a) => (
            <button
              key={a.label}
              className="card flex flex-col items-center gap-1 p-3 active:scale-95"
              onClick={a.go}
            >
              <span className="text-accent">{a.icon}</span>
              <span className="text-[11px] font-medium">{a.label}</span>
            </button>
          ))}
        </div>

        <button
          className="card flex w-full items-center gap-3 text-left"
          onClick={() => nav.push({ name: 'water' })}
        >
          <LuDroplet className="text-info" size={24} />
          <div className="flex-1">
            <p className="num font-semibold">
              {fmtNum(water / 1000, 2)} / {fmtNum(s.waterTargetMl / 1000, 1)} l Wasser
            </p>
            <Bar value={water / s.waterTargetMl} color="var(--app-info)" className="mt-1" />
          </div>
          <LuChevronRight className="text-muted" />
        </button>
      </div>

      <Section
        title={isFuture ? 'Geplante Mahlzeiten (Vorschau)' : 'Mahlzeiten'}
        action={
          <button
            className="flex items-center gap-1 text-sm font-semibold text-accent"
            onClick={() => setRebuild(true)}
          >
            <LuRefreshCw size={14} /> Neu
          </button>
        }
      >
        <div className="card py-1">
          {sorted.map((m, i) => {
            const r = findRecipe(m.recipeId);
            const n = mealNutrients(m);
            return (
              <div key={m.id} className={cx('flex items-center gap-3 py-3', i > 0 && 'border-t border-line')}>
                <Check done={m.done} onClick={() => toggleMeal(m.id)} label={`${r?.name} abhaken`} />
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => nav.push({ name: 'recipe', recipeId: m.recipeId, date, mealId: m.id })}
                >
                  <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                    {m.time ?? s.mealTimes[m.slot]} · {SLOT_LABELS[m.slot]}
                  </p>
                  <p className={cx('truncate text-[15px] font-medium', m.done && 'text-muted line-through')}>
                    {r?.name}
                    {m.scale !== 1 && <span className="text-xs text-muted"> ×{fmtNum(m.scale, 2)}</span>}
                  </p>
                  <p className="num text-xs text-muted">
                    {r?.restaurant ? `≈ ${r.restaurant.kcalMin}–${r.restaurant.kcalMax}` : fmtInt(n.kcal)}{' '}
                    kcal · {Math.round(n.protein)} g E · {Math.round(n.carbs)} g KH · {Math.round(n.fat)} g F
                    {r?.restaurant && ' · Schätzwert'}
                  </p>
                </button>
                <LuChevronRight className="text-muted" />
              </div>
            );
          })}
          {day.extras.map((e) => (
            <div key={e.id} className="flex items-center gap-3 border-t border-line py-3">
              <Check done onClick={() => {}} label={e.name} />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                  {timeOf(e.time)} · {SLOT_LABELS[e.slot]} {e.source === 'restaurant' && '· Dönerbude'}
                </p>
                <p className="truncate text-[15px] font-medium">{e.name}</p>
                <p className="num text-xs text-muted">
                  {e.estimate
                    ? `≈ ${fmtInt(e.kcalMin ?? e.kcal)}–${fmtInt(e.kcalMax ?? e.kcal)} kcal (Schätzung)`
                    : `${fmtInt(e.kcal)} kcal`}{' '}
                  · {Math.round(e.protein)} g E{e.detail ? ` · ${e.detail}` : ''}
                </p>
              </div>
              <button
                className="btn btn-sm"
                aria-label={`${e.name} entfernen`}
                onClick={() =>
                  update(
                    (x) =>
                      void (ensureDay(x, date).extras = ensureDay(x, date).extras.filter(
                        (q) => q.id !== e.id,
                      )),
                  )
                }
              >
                <LuTrash2 />
              </button>
            </div>
          ))}
          {sorted.length === 0 && day.extras.length === 0 && (
            <p className="py-4 text-center text-sm text-muted">Keine Mahlzeiten geplant.</p>
          )}
        </div>
        {date === today &&
          openMeals.length > 0 &&
          t.eaten.kcal > 0 &&
          Math.abs(remainingKcal - openMeals.reduce((a, m) => a + mealNutrients(m).kcal, 0)) > 250 && (
            <button className="btn mt-2 w-full" onClick={refit}>
              Offene Mahlzeiten an Restbedarf anpassen
            </button>
          )}
      </Section>

      {suggestions.length > 0 && remainingKcal > 200 && (
        <Section title="Passt noch heute rein">
          <div className="space-y-2">
            {suggestions.map((sg) => (
              <button
                key={sg.recipe.id}
                className="card flex w-full items-center gap-3 text-left"
                onClick={() => nav.push({ name: 'recipe', recipeId: sg.recipe.id, date })}
              >
                <LuUtensils className="text-accent" />
                <div className="flex-1">
                  <p className="font-medium">{sg.recipe.name}</p>
                  <p className="num text-xs text-muted">
                    {fmtInt(sg.nutrients.kcal)} kcal · {sg.nutrients.protein} g Eiweiß
                  </p>
                </div>
                <LuChevronRight className="text-muted" />
              </button>
            ))}
          </div>
        </Section>
      )}

      <Confirm
        open={rebuild}
        onClose={() => setRebuild(false)}
        title="Tagesplan neu zusammenstellen?"
        text="Offene Mahlzeiten dieses Tages werden durch eine andere Kombination ersetzt. Bereits abgehakte Mahlzeiten bleiben erhalten."
        confirmLabel="Neu zusammenstellen"
        onConfirm={regenerate}
      />
    </Page>
  );
}

export function Water() {
  const { data, today, update } = useStore();
  const nav = useNav();
  const day = viewDay(data, today);
  const total = day.water.reduce((a, w) => a + w.ml, 0);
  const goal = data.settings.waterTargetMl;
  const [custom, setCustom] = useState<number | undefined>();
  const add = (ml: number) => {
    if (!ml || ml <= 0 || ml > 3000) return;
    update((x) => void ensureDay(x, today).water.push({ id: uid(), time: new Date().toISOString(), ml }));
    haptic(data);
  };
  return (
    <Page>
      <Header title="Wasser" onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <div className="card flex flex-col items-center py-6">
          <Ring value={total / goal} size={180} stroke={14} color="var(--app-info)" label="Trinkfortschritt">
            <span className="num text-4xl font-bold">{fmtNum(total / 1000, 2)}</span>
            <span className="text-sm text-muted">von {fmtNum(goal / 1000, 1)} l</span>
          </Ring>
          <p className="mt-3 text-[15px]">
            {total >= goal ? 'Trinkziel erreicht 💧' : `Noch ${fmtInt(goal - total)} ml`}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[150, 250, 330, 500, 1000].map((ml) => (
            <button key={ml} className="btn" onClick={() => add(ml)}>
              +{fmtInt(ml)} ml
            </button>
          ))}
          <button className="btn" onClick={() => add(custom ?? 0)} disabled={!custom}>
            + Eigene
          </button>
        </div>
        <NumberField
          label="Individuelle Menge"
          value={custom}
          onChange={setCustom}
          suffix="ml"
          min={1}
          max={3000}
          integer
        />
        <div className="card py-1">
          <p className="py-2 text-xs font-semibold text-muted uppercase">Trinkverlauf heute</p>
          {day.water.length === 0 && <p className="pb-3 text-sm text-muted">Noch nichts getrunken.</p>}
          {[...day.water].reverse().map((w) => (
            <div key={w.id} className="flex items-center justify-between border-t border-line py-2.5">
              <span className="num">
                {timeOf(w.time)} Uhr · {fmtInt(w.ml)} ml
              </span>
              <button
                className="btn btn-sm"
                aria-label="Eintrag entfernen"
                onClick={() =>
                  update(
                    (x) =>
                      void (ensureDay(x, today).water = ensureDay(x, today).water.filter(
                        (q) => q.id !== w.id,
                      )),
                  )
                }
              >
                <LuTrash2 />
              </button>
            </div>
          ))}
        </div>
        <NumberField
          label="Tägliches Trinkziel"
          value={goal}
          onChange={(v) => v && update((x) => void (x.settings.waterTargetMl = Math.round(v)))}
          suffix="ml"
          min={500}
          max={6000}
          integer
        />
        <Note tone="info">
          Das Trinkziel ist individuell. Wenn du früher Nierensteine hattest oder andere Vorerkrankungen
          bestehen, stimme die Trinkmenge bitte mit deiner Ärztin oder deinem Arzt ab. Die App empfiehlt keine
          pauschal übermäßige Flüssigkeitsaufnahme.
        </Note>
      </div>
    </Page>
  );
}

export function WeekPlan() {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const [monday, setMonday] = useState(weekStart(today));
  const [confirm, setConfirm] = useState(false);
  const rebuildWeek = () => {
    update((x) => {
      x.weekVariants[monday] = Math.floor(Math.random() * 27) + 1;
      for (const d of weekDays(monday)) {
        const existing = x.days[d];
        if (d < today) continue;
        if (!existing) continue;
        const fresh = newDayLog(d, x);
        existing.meals = [
          ...existing.meals.filter((m) => m.done),
          ...fresh.meals.filter((m) => !existing.meals.some((q) => q.done && q.slot === m.slot)),
        ];
      }
    });
    toast('Wochenplan neu zusammengestellt');
  };
  return (
    <Page>
      <Header title="Wochenplan" onBack={nav.pop} />
      <div className="flex items-center justify-between px-4">
        <button
          className="btn btn-sm"
          onClick={() => setMonday(addDays(monday, -7))}
          aria-label="Vorherige Woche"
        >
          <LuChevronLeft />
        </button>
        <span className="num text-[15px] font-semibold">
          {formatShort(monday)} – {formatShort(addDays(monday, 6))}
        </span>
        <button
          className="btn btn-sm"
          onClick={() => setMonday(addDays(monday, 7))}
          aria-label="Nächste Woche"
        >
          <LuChevronRight />
        </button>
      </div>
      <div className="mt-3 space-y-2 px-4">
        {weekDays(monday).map((d) => {
          const day = viewDay(data, d);
          const t = dayTotals(day);
          return (
            <div key={d} className={cx('card', d === today && 'ring-1 ring-accent/60')}>
              <div className="flex items-baseline justify-between">
                <p className="font-bold">
                  {WEEKDAYS_SHORT[weekday(d)]} {formatShort(d)}
                </p>
                <p className="num text-xs text-muted">
                  {fmtInt(t.planned.kcal)} kcal · {t.planned.protein} g E
                </p>
              </div>
              <ul className="mt-1 space-y-0.5">
                {[...day.meals]
                  .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
                  .map((m) => (
                    <li key={m.id}>
                      <button
                        className="w-full truncate text-left text-[13px] text-muted"
                        onClick={() =>
                          nav.push({ name: 'recipe', recipeId: m.recipeId, date: d, mealId: m.id })
                        }
                      >
                        {m.done ? '✓ ' : ''}
                        {findRecipe(m.recipeId)?.name}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          );
        })}
        <button className="btn w-full" onClick={() => setConfirm(true)}>
          <LuRefreshCw /> Wochenplan neu zusammenstellen
        </button>
        <p className="px-1 text-xs text-muted">
          28 unterschiedliche Tagespläne rotieren automatisch. Portionen werden rechnerisch auf dein
          Kalorienziel ({fmtInt(data.settings.kcalTarget)} kcal) skaliert. Ausgeschlossene Lebensmittel
          stellst du im Profil unter Ernährung ein.
        </p>
      </div>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Woche neu zusammenstellen?"
        text="Für heute und die kommenden Tage dieser Woche wird eine andere Kombination gewählt. Vergangene Tage und abgehakte Mahlzeiten bleiben unverändert."
        confirmLabel="Neu zusammenstellen"
        onConfirm={rebuildWeek}
      />
    </Page>
  );
}

export function Shopping() {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const [monday, setMonday] = useState(weekStart(today));
  const [showHidden, setShowHidden] = useState(false);
  const [newItem, setNewItem] = useState('');
  const s = data.settings;
  const days = weekDays(monday).filter((d) => d >= today || monday > today);
  const meals = days.flatMap((d) => viewDay(data, d).meals);
  const { items, restaurantMeals } = shoppingList(meals, s.shoppingServings, s.excludeRestaurantFromShopping);
  const st = data.shopping[monday] ?? { checked: [], removed: [], custom: [] };
  const hidden = new Set(st.removed);
  const mut = (fn: (x: typeof st) => void) =>
    update((x) => {
      const cur = x.shopping[monday] ?? { checked: [], removed: [], custom: [] };
      fn(cur);
      x.shopping[monday] = cur;
    });
  const text = shoppingText(
    items.filter((i) => !st.checked.includes(i.key)),
    st.custom,
    hidden,
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Einkaufsliste kopiert');
    } catch {
      toast('Kopieren nicht möglich', 'warn');
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Einkaufsliste', text });
      } catch {
        /* abgebrochen */
      }
    } else copy();
  };
  return (
    <Page>
      <Header title="Einkaufsliste" onBack={nav.pop} />
      <div className="flex items-center justify-between px-4">
        <button
          className="btn btn-sm"
          onClick={() => setMonday(addDays(monday, -7))}
          aria-label="Vorherige Woche"
          disabled={monday <= weekStart(today)}
        >
          <LuChevronLeft />
        </button>
        <span className="num text-[15px] font-semibold">
          {monday === weekStart(today)
            ? 'Rest dieser Woche'
            : `${formatShort(monday)} – ${formatShort(addDays(monday, 6))}`}
        </span>
        <button
          className="btn btn-sm"
          onClick={() => setMonday(addDays(monday, 7))}
          aria-label="Nächste Woche"
        >
          <LuChevronRight />
        </button>
      </div>
      <div className="mt-3 space-y-3 px-4">
        <div className="card space-y-1 py-2">
          <div className="flex items-center justify-between py-1">
            <span className="text-[15px]">Portionen (Personen)</span>
            <div className="flex items-center gap-2">
              <button
                className="btn btn-sm"
                onClick={() =>
                  update(
                    (x) => void (x.settings.shoppingServings = Math.max(1, x.settings.shoppingServings - 1)),
                  )
                }
              >
                −
              </button>
              <span className="num w-6 text-center font-bold">{s.shoppingServings}</span>
              <button
                className="btn btn-sm"
                onClick={() =>
                  update(
                    (x) => void (x.settings.shoppingServings = Math.min(6, x.settings.shoppingServings + 1)),
                  )
                }
              >
                +
              </button>
            </div>
          </div>
          <Toggle
            label="Restaurantmahlzeiten ausschließen"
            hint={restaurantMeals ? `${restaurantMeals} Dönerbude-Mahlzeit(en) im Zeitraum` : undefined}
            checked={s.excludeRestaurantFromShopping}
            onChange={(v) => update((x) => void (x.settings.excludeRestaurantFromShopping = v))}
          />
          <Toggle label="Als vorhanden markierte anzeigen" checked={showHidden} onChange={setShowHidden} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn" onClick={copy}>
            <LuCopy /> Kopieren
          </button>
          <button className="btn" onClick={share}>
            <LuShare2 /> Teilen
          </button>
        </div>
        {SHOP_CATEGORIES.map((cat) => {
          const list = items.filter((i) => i.category === cat && (showHidden || !hidden.has(i.key)));
          if (!list.length) return null;
          return (
            <div key={cat}>
              <h2 className="h-section">{cat}</h2>
              <div className="card py-1">
                {list.map((i, k) => {
                  const done = st.checked.includes(i.key);
                  const isHidden = hidden.has(i.key);
                  return (
                    <div
                      key={i.key}
                      className={cx(
                        'flex items-center gap-3 py-2.5',
                        k > 0 && 'border-t border-line',
                        isHidden && 'opacity-50',
                      )}
                    >
                      <Check
                        done={done}
                        onClick={() =>
                          mut(
                            (x) =>
                              void (x.checked = done
                                ? x.checked.filter((q) => q !== i.key)
                                : [...x.checked, i.key]),
                          )
                        }
                        label={`${i.name} abhaken`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className={cx('text-[15px]', done && 'text-muted line-through')}>{i.name}</p>
                        <p className="num text-xs text-muted">
                          {formatAmount(i.grams, i.unit)}
                          {i.pieces ? ` · ${i.pieces}` : ''}
                          {i.note ? ` · ${i.note}` : ''}
                        </p>
                      </div>
                      <button
                        className="btn btn-sm text-xs"
                        onClick={() =>
                          mut(
                            (x) =>
                              void (x.removed = isHidden
                                ? x.removed.filter((q) => q !== i.key)
                                : [...x.removed, i.key]),
                          )
                        }
                      >
                        {isHidden ? 'Zurück' : 'Vorhanden'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        <h2 className="h-section">Eigene Produkte</h2>
        <div className="card py-1">
          {st.custom.map((c, k) => (
            <div key={c.id} className={cx('flex items-center gap-3 py-2.5', k > 0 && 'border-t border-line')}>
              <Check
                done={c.done}
                onClick={() =>
                  mut(
                    (x) =>
                      void (x.custom = x.custom.map((q) => (q.id === c.id ? { ...q, done: !q.done } : q))),
                  )
                }
                label={`${c.name} abhaken`}
              />
              <span className={cx('flex-1', c.done && 'text-muted line-through')}>{c.name}</span>
              <button
                className="btn btn-sm"
                aria-label="Entfernen"
                onClick={() => mut((x) => void (x.custom = x.custom.filter((q) => q.id !== c.id)))}
              >
                <LuTrash2 />
              </button>
            </div>
          ))}
          <form
            className="flex gap-2 py-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newItem.trim()) return;
              mut((x) => void x.custom.push({ id: uid(), name: newItem.trim(), done: false }));
              setNewItem('');
            }}
          >
            <input
              className="input"
              placeholder="z. B. Küchenrolle"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
            />
            <button className="btn-primary" type="submit" aria-label="Hinzufügen">
              <LuPlus />
            </button>
          </form>
        </div>
        <p className="px-1 text-xs text-muted">
          Mengen sind Roh-/Trockengewichte, zusammengefasst und aufgerundet. Preise im Rezept sind grobe
          Schätzungen.
        </p>
      </div>
    </Page>
  );
}
