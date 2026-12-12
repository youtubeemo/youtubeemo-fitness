import { useState } from 'react';
import { LuArrowLeftRight, LuClock, LuCopy, LuStar, LuTrash2 } from 'react-icons/lu';
import { getFood } from '../data/foods';
import { findRecipe, PLAN_POOLS, RECIPES, SLOT_LABELS, SLOT_ORDER, LATE_POOL } from '../data/recipes';
import {
  DISHES,
  estimateDish,
  EXTRAS,
  SAUCES,
  SIZES,
  type DishChoice,
  type SizeId,
} from '../data/restaurant';
import {
  Check,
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
import { formatDate, minutesOfDay, parseTime } from '../lib/date';
import { fmtEuro, fmtInt, fmtNum } from '../lib/format';
import { uid } from '../lib/id';
import { useNav } from '../lib/nav';
import {
  dayTotals,
  describeAmount,
  fitToTarget,
  foodNutrients,
  recipeAllowed,
  recipeCost,
  recipeNutrients,
  roundN,
  scaledIngredients,
  searchFoods,
  suggestMeals,
} from '../lib/nutrition';
import { ensureDay, haptic, useStore, viewDay } from '../lib/store';
import type { DateKey, FoodEntry, MealSlot } from '../lib/types';

function slotForNow(times: Record<MealSlot, string>): MealSlot {
  const now = minutesOfDay();
  let best: MealSlot = 'pre';
  for (const s of SLOT_ORDER) if (parseTime(times[s]) - 60 <= now) best = s;
  return best;
}

function SlotPicker({ value, onChange }: { value: MealSlot; onChange: (s: MealSlot) => void }) {
  return (
    <div>
      <label className="label" htmlFor="slot">
        Mahlzeit
      </label>
      <select
        id="slot"
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value as MealSlot)}
      >
        {SLOT_ORDER.map((s) => (
          <option key={s} value={s}>
            {SLOT_LABELS[s]}
          </option>
        ))}
      </select>
    </div>
  );
}

export function RecipeDetail({
  recipeId,
  date,
  mealId,
}: {
  recipeId: string;
  date?: DateKey;
  mealId?: string;
}) {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const d = date ?? today;
  const day = viewDay(data, d);
  const meal = mealId ? day.meals.find((m) => m.id === mealId) : undefined;
  const recipe = findRecipe(meal?.recipeId ?? recipeId);
  const [swapOpen, setSwapOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyDate, setCopyDate] = useState<DateKey>(d);
  const [addSlot, setAddSlot] = useState<MealSlot>(recipe?.slots[0] ?? 'lunch');
  const [copySlot, setCopySlot] = useState<MealSlot>(meal?.slot ?? 'lunch');
  if (!recipe)
    return (
      <Page>
        <Header title="Mahlzeit" onBack={nav.pop} />
      </Page>
    );
  const scale = meal?.scale ?? 1;
  const n = roundN(recipeNutrients(recipe, scale));
  const cost = recipeCost(recipe, scale);
  const fav = data.favorites.includes(recipe.id);
  const mutMeal = (fn: (m: NonNullable<typeof meal>) => void) =>
    update((x) => {
      const m = ensureDay(x, d).meals.find((q) => q.id === mealId);
      if (m) fn(m);
    });
  const pool = meal
    ? meal.slot === 'late'
      ? LATE_POOL
      : PLAN_POOLS[meal.slot as Exclude<MealSlot, 'late'>]
    : [];
  const alternatives = meal
    ? [...new Set([...pool, ...RECIPES.filter((r) => r.slots.includes(meal.slot)).map((r) => r.id)])]
        .filter((id) => id !== recipe.id)
        .map((id) => findRecipe(id)!)
        .filter((r) => recipeAllowed(r, data.settings.excludedFoods))
    : RECIPES.filter((r) => r.id !== recipe.id && r.slots.some((s) => recipe.slots.includes(s))).slice(0, 4);

  return (
    <Page>
      <Header
        title={recipe.name}
        subtitle={meal ? `${SLOT_LABELS[meal.slot]} · ${formatDate(d)}` : 'Rezept'}
        onBack={nav.pop}
      />
      <div className="space-y-3 px-4">
        <div className="card grid grid-cols-4 text-center">
          {[
            { l: 'kcal', v: recipe.restaurant ? `≈${fmtInt(n.kcal)}` : fmtInt(n.kcal) },
            { l: 'Eiweiß', v: `${n.protein} g` },
            { l: 'KH', v: `${n.carbs} g` },
            { l: 'Fett', v: `${n.fat} g` },
          ].map((x) => (
            <div key={x.l}>
              <p className="num text-lg font-bold">{x.v}</p>
              <p className="text-[11px] text-muted">{x.l}</p>
            </div>
          ))}
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[13px] text-muted">
          <span>
            <LuClock className="inline" /> {recipe.prepMin ? `${recipe.prepMin} Min.` : 'ohne Zubereitung'}
          </span>
          {cost !== undefined && <span>≈ {fmtEuro(cost)} (Schätzung)</span>}
          {recipe.portable && <span>🥡 gut zum Mitnehmen</span>}
        </p>
        {recipe.restaurant && (
          <Note tone="warn">
            Restaurantgericht – Schätzwert {recipe.restaurant.kcalMin}–{recipe.restaurant.kcalMax} kcal.
            Halal-Herkunft bitte direkt im Restaurant erfragen; die App macht dazu keine Angaben.
          </Note>
        )}

        {meal && (
          <div className="card space-y-3">
            <div className="flex items-center gap-3">
              <Check
                done={meal.done}
                onClick={() => {
                  mutMeal((m) => void (m.done = !m.done));
                  haptic(data);
                }}
                label="Mahlzeit abhaken"
              />
              <span className="flex-1 font-semibold">{meal.done ? 'Gegessen' : 'Als gegessen abhaken'}</span>
              <button
                className={cx('btn btn-sm', fav && 'text-warn')}
                aria-label="Favorit"
                onClick={() =>
                  update(
                    (x) =>
                      void (x.favorites = fav
                        ? x.favorites.filter((f) => f !== recipe.id)
                        : [...x.favorites, recipe.id]),
                  )
                }
              >
                <LuStar />
              </button>
            </div>
            {!recipe.restaurant && (
              <div className="flex items-center justify-between">
                <span className="text-[15px]">Portionsgröße</span>
                <div className="flex items-center gap-2">
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      mutMeal((m) => void (m.scale = Math.max(0.5, Math.round((m.scale - 0.1) * 20) / 20)))
                    }
                  >
                    −
                  </button>
                  <span className="num w-14 text-center font-bold">{fmtNum(meal.scale * 100, 0)} %</span>
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      mutMeal((m) => void (m.scale = Math.min(2, Math.round((m.scale + 0.1) * 20) / 20)))
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between">
              <label htmlFor="mtime" className="text-[15px]">
                Uhrzeit
              </label>
              <input
                id="mtime"
                type="time"
                className="input w-32"
                value={meal.time ?? data.settings.mealTimes[meal.slot]}
                onChange={(e) => e.target.value && mutMeal((m) => void (m.time = e.target.value))}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button className="btn btn-sm" onClick={() => setSwapOpen(true)}>
                <LuArrowLeftRight /> Tauschen
              </button>
              <button className="btn btn-sm" onClick={() => setCopyOpen(true)}>
                <LuCopy /> Kopieren
              </button>
              <button
                className="btn btn-sm text-danger"
                onClick={() => {
                  update(
                    (x) =>
                      void (ensureDay(x, d).meals = ensureDay(x, d).meals.filter((q) => q.id !== mealId)),
                  );
                  nav.pop();
                }}
              >
                <LuTrash2 /> Entfernen
              </button>
            </div>
          </div>
        )}

        {!meal && (
          <div className="card space-y-3">
            <SlotPicker value={addSlot} onChange={setAddSlot} />
            <button
              className="btn-primary w-full"
              onClick={() => {
                update(
                  (x) =>
                    void ensureDay(x, d).meals.push({
                      id: uid(),
                      slot: addSlot,
                      recipeId: recipe.id,
                      scale: 1,
                      done: false,
                    }),
                );
                toast(`Zum ${formatDate(d)} hinzugefügt`);
                nav.pop();
              }}
            >
              Zum Plan hinzufügen
            </button>
          </div>
        )}
      </div>

      {!recipe.restaurant && (
        <>
          <Section title="Zutaten">
            <ul className="card space-y-2">
              {scaledIngredients(recipe, scale).map((ing) => (
                <li key={ing.food} className="flex justify-between gap-3 text-[14px]">
                  <span>
                    {getFood(ing.food).name}
                    {getFood(ing.food).halalNote && (
                      <span className="block text-[11px] text-warn">{getFood(ing.food).halalNote}</span>
                    )}
                  </span>
                  <span className="num shrink-0 text-right text-muted">{describeAmount(ing)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 px-1 text-[11px] text-muted">
              Mengen = Roh- bzw. Trockengewicht. Nährwerte werden aus diesen Mengen berechnet.
            </p>
          </Section>
        </>
      )}
      <Section title="Zubereitung">
        <ol className="card space-y-2">
          {recipe.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-[14px] leading-snug">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-card2 text-xs font-bold">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </Section>
      {alternatives.length > 0 && !meal && (
        <Section title="Alternativen">
          <div className="card py-1">
            {alternatives.map((r, i) => (
              <button
                key={r.id}
                className={cx('w-full py-2.5 text-left', i > 0 && 'border-t border-line')}
                onClick={() => nav.push({ name: 'recipe', recipeId: r.id, date: d })}
              >
                {r.name}
              </button>
            ))}
          </div>
        </Section>
      )}

      <Sheet open={swapOpen} onClose={() => setSwapOpen(false)} title="Mahlzeit austauschen">
        <div className="space-y-2">
          {alternatives.map((r) => {
            const nn = roundN(recipeNutrients(r, r.restaurant ? 1 : scale));
            return (
              <button
                key={r.id}
                className="card flex w-full items-center justify-between bg-card2 text-left"
                onClick={() => {
                  mutMeal((m) => {
                    m.recipeId = r.id;
                    if (r.restaurant) m.scale = 1;
                  });
                  setSwapOpen(false);
                  nav.pop();
                  nav.push({ name: 'recipe', recipeId: r.id, date: d, mealId });
                }}
              >
                <div>
                  <p className="font-semibold">{r.name}</p>
                  <p className="num text-xs text-muted">
                    {r.restaurant ? '≈ ' : ''}
                    {fmtInt(nn.kcal)} kcal · {nn.protein} g Eiweiß
                  </p>
                </div>
                <span className="text-accent">›</span>
              </button>
            );
          })}
        </div>
      </Sheet>
      <Sheet
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        title="Mahlzeit kopieren"
        footer={
          <button
            className="btn-primary w-full"
            onClick={() => {
              update(
                (x) =>
                  void ensureDay(x, copyDate).meals.push({
                    id: uid(),
                    slot: copySlot,
                    recipeId: recipe.id,
                    scale,
                    done: false,
                  }),
              );
              setCopyOpen(false);
              toast(`Kopiert nach ${formatDate(copyDate)}`);
            }}
          >
            Kopieren
          </button>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="cdate">
              Datum
            </label>
            <input
              id="cdate"
              type="date"
              className="input"
              value={copyDate}
              onChange={(e) => e.target.value && setCopyDate(e.target.value)}
            />
          </div>
          <SlotPicker value={copySlot} onChange={setCopySlot} />
        </div>
      </Sheet>
    </Page>
  );
}

export function Doner({ slot: initialSlot }: { slot?: MealSlot }) {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const [choice, setChoice] = useState<DishChoice>({
    dishId: 'doner',
    size: 'normal',
    meat: 'Kalb/Rind',
    sauces: [],
    extras: [],
  });
  const [slot, setSlot] = useState<MealSlot>(initialSlot ?? slotForNow(data.settings.mealTimes));
  const [override, setOverride] = useState<{ kcal?: number; protein?: number; carbs?: number; fat?: number }>(
    {},
  );
  const [replacePlanned, setReplacePlanned] = useState(true);
  const [saved, setSaved] = useState(false);
  const dish = DISHES.find((d) => d.id === choice.dishId)!;
  const est = estimateDish(choice);
  const val = {
    kcal: override.kcal ?? est.kcal,
    protein: override.protein ?? est.protein,
    carbs: override.carbs ?? est.carbs,
    fat: override.fat ?? est.fat,
  };
  const planned = viewDay(data, today).meals.find((m) => m.slot === slot && !m.done);
  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const save = () => {
    const entry: FoodEntry = {
      id: uid(),
      name: est.name,
      slot,
      time: new Date().toISOString(),
      ...val,
      kcalMin: override.kcal ? undefined : est.kcalMin,
      kcalMax: override.kcal ? undefined : est.kcalMax,
      estimate: true,
      source: 'restaurant',
      detail: est.detail,
    };
    update((x) => {
      const d = ensureDay(x, today);
      d.extras.push(entry);
      if (replacePlanned && planned) d.meals = d.meals.filter((m) => m.id !== planned.id);
    });
    haptic(data, 15);
    setSaved(true);
  };

  if (saved) {
    const day = viewDay(data, today);
    const t = dayTotals(day);
    const rem = data.settings.kcalTarget - t.eaten.kcal;
    const open = day.meals.filter((m) => !m.done);
    const sugg =
      open.length === 0
        ? suggestMeals(
            rem,
            data.settings.proteinMin - t.eaten.protein,
            undefined,
            data.settings.excludedFoods,
          )
        : [];
    return (
      <Page>
        <Header title="Eingetragen ✓" onBack={nav.pop} />
        <div className="space-y-3 px-4">
          <div className="card">
            <p className="text-sm text-muted">Restbedarf heute</p>
            <p className="num text-3xl font-bold">{rem > 0 ? `${fmtInt(rem)} kcal` : 'Ziel erreicht'}</p>
            <p className="num text-sm text-muted">
              Eiweiß: noch {Math.max(0, data.settings.proteinMin - t.eaten.protein)} g
            </p>
          </div>
          <Note tone="ok">
            Alles gut – eine Mahlzeit von der Dönerbude passt in einen ausgewogenen Plan. Iss den Rest des
            Tages ganz normal weiter.
          </Note>
          {open.length > 0 && rem > 0 && (
            <button
              className="btn-primary w-full"
              onClick={() => {
                update((x) => {
                  const d = ensureDay(x, today);
                  const fitted = fitToTarget(
                    d.meals.filter((m) => !m.done),
                    Math.max(200, rem),
                  );
                  d.meals = d.meals.map((m) => fitted.find((f) => f.id === m.id) ?? m);
                });
                toast('Restliche Mahlzeiten angepasst');
                nav.pop();
              }}
            >
              Restliche {open.length} Mahlzeiten an Restbedarf anpassen
            </button>
          )}
          {sugg.map((sg) => (
            <button
              key={sg.recipe.id}
              className="card flex w-full justify-between text-left"
              onClick={() => nav.push({ name: 'recipe', recipeId: sg.recipe.id, date: today })}
            >
              <span>{sg.recipe.name}</span>
              <span className="num text-sm text-muted">{fmtInt(sg.nutrients.kcal)} kcal</span>
            </button>
          ))}
          <button className="btn w-full" onClick={nav.pop}>
            Fertig
          </button>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <Header title="Dönerbude" subtitle="Schnell eintragen" onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <div className="grid grid-cols-2 gap-2">
          {DISHES.map((d) => (
            <button
              key={d.id}
              className={cx('card p-3 text-left transition', choice.dishId === d.id && 'ring-2 ring-accent')}
              onClick={() => {
                setChoice({ dishId: d.id, size: 'normal', meat: d.meats[0], sauces: [], extras: [] });
                setOverride({});
              }}
            >
              <p className="font-semibold">{d.name}</p>
              <p className="num text-xs text-muted">
                {d.kcalMin}–{d.kcalMax} kcal
              </p>
            </button>
          ))}
        </div>
        <div className="card space-y-4">
          <div>
            <p className="label">Portion · {dish.portion}</p>
            <Segmented<SizeId>
              value={choice.size}
              onChange={(v) => {
                setChoice({ ...choice, size: v });
                setOverride({});
              }}
              options={SIZES.map((s) => ({ value: s.id, label: s.name }))}
            />
          </div>
          {dish.meats.length > 0 && (
            <div>
              <p className="label">Fleischsorte</p>
              <div className="flex flex-wrap gap-2">
                {dish.meats.map((m) => (
                  <button
                    key={m}
                    className={choice.meat === m ? 'chip-on' : 'chip'}
                    onClick={() => {
                      setChoice({ ...choice, meat: m });
                      setOverride({});
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
          {dish.sauces && (
            <div>
              <p className="label">Soßen</p>
              <div className="flex flex-wrap gap-2">
                {SAUCES.map((s) => (
                  <button
                    key={s.id}
                    className={choice.sauces.includes(s.id) ? 'chip-on' : 'chip'}
                    onClick={() => {
                      setChoice({ ...choice, sauces: toggle(choice.sauces, s.id) });
                      setOverride({});
                    }}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="label">Extras</p>
            <div className="flex flex-wrap gap-2">
              {EXTRAS.map((s) => (
                <button
                  key={s.id}
                  className={choice.extras.includes(s.id) ? 'chip-on' : 'chip'}
                  onClick={() => {
                    setChoice({ ...choice, extras: toggle(choice.extras, s.id) });
                    setOverride({});
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <p className="text-xs font-semibold text-warn uppercase">Schätzwert</p>
          <p className="num text-3xl font-bold">
            {override.kcal ? fmtInt(override.kcal) : `${fmtInt(est.kcalMin)}–${fmtInt(est.kcalMax)}`}{' '}
            <span className="text-base text-muted">kcal</span>
          </p>
          <p className="text-xs text-muted">
            Gerechnet wird mit {fmtInt(val.kcal)} kcal. Werte bei Bedarf korrigieren:
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <NumberField
              label="Kalorien"
              value={val.kcal}
              onChange={(v) => setOverride({ ...override, kcal: v })}
              suffix="kcal"
              min={0}
              max={4000}
            />
            <NumberField
              label="Eiweiß"
              value={val.protein}
              onChange={(v) => setOverride({ ...override, protein: v })}
              suffix="g"
              min={0}
              max={300}
            />
            <NumberField
              label="Kohlenhydrate"
              value={val.carbs}
              onChange={(v) => setOverride({ ...override, carbs: v })}
              suffix="g"
              min={0}
              max={500}
            />
            <NumberField
              label="Fett"
              value={val.fat}
              onChange={(v) => setOverride({ ...override, fat: v })}
              suffix="g"
              min={0}
              max={300}
            />
          </div>
        </div>

        <div className="card space-y-3">
          <SlotPicker value={slot} onChange={setSlot} />
          {planned && (
            <label className="flex items-center gap-3 text-[14px]">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--app-accent)]"
                checked={replacePlanned}
                onChange={(e) => setReplacePlanned(e.target.checked)}
              />
              Ersetzt die geplante Mahlzeit „{findRecipe(planned.recipeId)?.name}“
            </label>
          )}
          <button className="btn-primary w-full" onClick={save}>
            Eintragen
          </button>
        </div>
        <p className="px-1 text-[11px] text-muted">
          Restaurant-Nährwerte sind grobe Schätzungen auf Basis typischer Portionen. Die App macht keine
          Aussagen zur Halal-Zertifizierung einzelner Restaurants – bitte vor Ort nachfragen.
        </p>
      </div>
    </Page>
  );
}

export function AddFood({ slot: initialSlot }: { slot?: MealSlot }) {
  const { data, today, update, toast } = useStore();
  const nav = useNav();
  const [tab, setTab] = useState<'db' | 'eigen' | 'fav'>('db');
  const [slot, setSlot] = useState<MealSlot>(initialSlot ?? slotForNow(data.settings.mealTimes));
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<{ id: string; custom: boolean } | null>(null);
  const [grams, setGrams] = useState<number | undefined>(100);
  const [own, setOwn] = useState({
    name: '',
    kcal: undefined as number | undefined,
    protein: 0 as number | undefined,
    carbs: 0 as number | undefined,
    fat: 0 as number | undefined,
    portionG: 100 as number | undefined,
    save: false,
  });

  const add = (entry: Omit<FoodEntry, 'id' | 'time' | 'slot'>) => {
    update(
      (x) =>
        void ensureDay(x, today).extras.push({ ...entry, id: uid(), time: new Date().toISOString(), slot }),
    );
    haptic(data);
    toast(`${entry.name} eingetragen`);
  };

  const foods = searchFoods(q);
  const customs = data.customFoods.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const selFood = sel && !sel.custom ? getFood(sel.id) : undefined;
  const selCustom = sel && sel.custom ? data.customFoods.find((c) => c.id === sel.id) : undefined;

  return (
    <Page>
      <Header title="Essen hinzufügen" onBack={nav.pop} />
      <div className="space-y-3 px-4">
        <SlotPicker value={slot} onChange={setSlot} />
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'db', label: 'Lebensmittel' },
            { value: 'eigen', label: 'Eigenes' },
            { value: 'fav', label: 'Favoriten' },
          ]}
        />
        {tab === 'db' && (
          <>
            <input
              className="input"
              placeholder="Suchen, z. B. Skyr"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <div className="card py-1">
              {customs.map((c) => (
                <button
                  key={c.id}
                  className="flex w-full justify-between border-b border-line py-2.5 text-left"
                  onClick={() => {
                    setSel({ id: c.id, custom: true });
                    setGrams(c.portionG);
                  }}
                >
                  <span>
                    {c.name} <span className="text-xs text-accent">eigen</span>
                  </span>
                  <span className="num text-xs text-muted">
                    {fmtInt(c.kcal)} kcal / {c.portionG} g
                  </span>
                </button>
              ))}
              {foods.map((f) => (
                <button
                  key={f.id}
                  className="flex w-full justify-between border-b border-line py-2.5 text-left last:border-0"
                  onClick={() => {
                    setSel({ id: f.id, custom: false });
                    setGrams(f.pieceG ?? 100);
                  }}
                >
                  <span>{f.name}</span>
                  <span className="num text-xs text-muted">
                    {f.kcal} kcal / 100 {f.unit ?? 'g'}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        {tab === 'eigen' && (
          <div className="card space-y-3">
            <TextField
              label="Bezeichnung"
              value={own.name}
              onChange={(v) => setOwn({ ...own, name: v })}
              placeholder="z. B. Simit vom Bäcker"
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Kalorien"
                value={own.kcal}
                onChange={(v) => setOwn({ ...own, kcal: v })}
                suffix="kcal"
                min={0}
                max={4000}
              />
              <NumberField
                label="Eiweiß"
                value={own.protein}
                onChange={(v) => setOwn({ ...own, protein: v })}
                suffix="g"
                min={0}
                max={300}
              />
              <NumberField
                label="Kohlenhydrate"
                value={own.carbs}
                onChange={(v) => setOwn({ ...own, carbs: v })}
                suffix="g"
                min={0}
                max={500}
              />
              <NumberField
                label="Fett"
                value={own.fat}
                onChange={(v) => setOwn({ ...own, fat: v })}
                suffix="g"
                min={0}
                max={300}
              />
            </div>
            <label className="flex items-center gap-3 text-[14px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={own.save}
                onChange={(e) => setOwn({ ...own, save: e.target.checked })}
              />
              Als eigenes Lebensmittel speichern (Portion {own.portionG ?? 100} g)
            </label>
            <button
              className="btn-primary w-full"
              disabled={!own.name.trim() || own.kcal === undefined}
              onClick={() => {
                const e = {
                  name: own.name.trim(),
                  kcal: own.kcal ?? 0,
                  protein: own.protein ?? 0,
                  carbs: own.carbs ?? 0,
                  fat: own.fat ?? 0,
                };
                add({ ...e, estimate: false, source: 'custom' });
                if (own.save)
                  update((x) => void x.customFoods.push({ id: uid(), ...e, portionG: own.portionG ?? 100 }));
                setOwn({
                  name: '',
                  kcal: undefined,
                  protein: 0,
                  carbs: 0,
                  fat: 0,
                  portionG: 100,
                  save: false,
                });
              }}
            >
              Eintragen
            </button>
          </div>
        )}
        {tab === 'fav' && (
          <div className="card py-1">
            {data.favorites.length === 0 && data.customFoods.length === 0 && (
              <p className="py-4 text-center text-sm text-muted">
                Markiere Mahlzeiten mit ★, um sie hier zu sehen.
              </p>
            )}
            {data.favorites.map((id) => {
              const r = findRecipe(id);
              if (!r) return null;
              const nn = roundN(recipeNutrients(r));
              return (
                <button
                  key={id}
                  className="flex w-full justify-between border-b border-line py-2.5 text-left last:border-0"
                  onClick={() => {
                    update(
                      (x) =>
                        void ensureDay(x, today).meals.push({
                          id: uid(),
                          slot,
                          recipeId: id,
                          scale: 1,
                          done: true,
                        }),
                    );
                    toast(`${r.name} eingetragen`);
                  }}
                >
                  <span>★ {r.name}</span>
                  <span className="num text-xs text-muted">{fmtInt(nn.kcal)} kcal</span>
                </button>
              );
            })}
            {data.customFoods.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between border-b border-line py-2.5 last:border-0"
              >
                <button
                  className="flex-1 text-left"
                  onClick={() =>
                    add({
                      name: c.name,
                      kcal: c.kcal,
                      protein: c.protein,
                      carbs: c.carbs,
                      fat: c.fat,
                      estimate: false,
                      source: 'custom',
                    })
                  }
                >
                  {c.name} <span className="num text-xs text-muted">· {fmtInt(c.kcal)} kcal</span>
                </button>
                <button
                  className="btn btn-sm"
                  aria-label="Eigenes Lebensmittel löschen"
                  onClick={() =>
                    update((x) => void (x.customFoods = x.customFoods.filter((q2) => q2.id !== c.id)))
                  }
                >
                  <LuTrash2 />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <Sheet
        open={!!sel}
        onClose={() => setSel(null)}
        title={selFood?.name ?? selCustom?.name ?? ''}
        footer={
          <button
            className="btn-primary w-full"
            disabled={!grams}
            onClick={() => {
              if (!grams) return;
              if (selFood) {
                const nn = roundN(foodNutrients(selFood, grams));
                add({
                  name: `${selFood.name} (${grams} ${selFood.unit ?? 'g'})`,
                  ...nn,
                  estimate: false,
                  source: 'food',
                });
              } else if (selCustom) {
                const k = grams / selCustom.portionG;
                add({
                  name: `${selCustom.name} (${grams} g)`,
                  kcal: Math.round(selCustom.kcal * k),
                  protein: Math.round(selCustom.protein * k),
                  carbs: Math.round(selCustom.carbs * k),
                  fat: Math.round(selCustom.fat * k),
                  estimate: false,
                  source: 'custom',
                });
              }
              setSel(null);
            }}
          >
            Eintragen
          </button>
        }
      >
        <div className="space-y-3">
          <NumberField
            label="Menge"
            value={grams}
            onChange={setGrams}
            suffix={selFood?.unit ?? 'g'}
            min={1}
            max={3000}
          />
          {selFood?.pieceG && (
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((n) => (
                <button key={n} className="chip" onClick={() => setGrams(selFood.pieceG! * n)}>
                  {n} × {selFood.pieceName}
                </button>
              ))}
            </div>
          )}
          {grams && selFood && (
            <p className="num text-sm text-muted">
              {(() => {
                const nn = roundN(foodNutrients(selFood, grams));
                return `${fmtInt(nn.kcal)} kcal · ${nn.protein} g Eiweiß · ${nn.carbs} g KH · ${nn.fat} g Fett`;
              })()}
            </p>
          )}
          {selFood?.state !== 'verzehrfertig' && selFood && (
            <p className="text-xs text-warn">
              Nährwerte beziehen sich auf das {selFood.state === 'trocken' ? 'Trockengewicht' : 'Rohgewicht'}.
            </p>
          )}
          <p className="text-xs text-muted">
            Typische Durchschnittswerte – maßgeblich ist die Nährwertangabe auf der Packung.
          </p>
        </div>
      </Sheet>
    </Page>
  );
}
