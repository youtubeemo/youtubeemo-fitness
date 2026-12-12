import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LuBell,
  LuChevronRight,
  LuDatabase,
  LuDumbbell,
  LuShield,
  LuSmartphone,
  LuUser,
  LuUtensils,
} from 'react-icons/lu';
import { FOODS } from '../data/foods';
import { DEFAULT_TRAINING_DAYS, PHASE_INFO } from '../data/program';
import { SLOT_LABELS, SLOT_ORDER } from '../data/recipes';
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
  Toggle,
} from '../components/ui';
import {
  base64ToBlob,
  blobToBase64,
  buildBackup,
  runsCsv,
  shareOrDownload,
  validateBackup,
  weightsCsv,
  workoutsCsv,
  type BackupPhoto,
  type ValidationResult,
} from '../lib/backup';
import {
  clearAll,
  kvDelete,
  kvGet,
  kvSet,
  photoGet,
  photoKeys,
  photoSet,
  requestPersistentStorage,
} from '../lib/db';
import { DEFAULT_GOALS, createInitialData } from '../lib/defaults';
import { dateKey, formatDate, WEEKDAYS_SHORT } from '../lib/date';
import { uid } from '../lib/id';
import { useNav, type Route } from '../lib/nav';
import { buildIcs } from '../lib/reminders';
import { useStore } from '../lib/store';
import type { AppData, Phase } from '../lib/types';

export const APP_VERSION = '1.0.0';

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function Profile() {
  const { data, update } = useStore();
  const nav = useNav();
  const p = data.profile;
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage
      ?.persisted?.()
      .then(setPersisted)
      .catch(() => setPersisted(null));
  }, []);
  const links: { icon: ReactNode; label: string; r: Route }[] = [
    { icon: <LuUser />, label: 'Profil & Ziele', r: { name: 'settings', section: 'profil' } },
    { icon: <LuDumbbell />, label: 'Training', r: { name: 'settings', section: 'training' } },
    { icon: <LuUtensils />, label: 'Ernährung', r: { name: 'settings', section: 'ernaehrung' } },
    { icon: <LuBell />, label: 'Erinnerungen', r: { name: 'settings', section: 'erinnerungen' } },
    { icon: <LuDatabase />, label: 'Daten & Backup', r: { name: 'settings', section: 'daten' } },
    { icon: <LuShield />, label: 'Datenschutz', r: { name: 'settings', section: 'datenschutz' } },
  ];
  return (
    <Page>
      <Header title="Profil" />
      <div className="space-y-3 px-4">
        <div className="card flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-2xl font-bold text-accent-ink">
            {p.name.slice(0, 1).toUpperCase() || '?'}
          </div>
          <div>
            <p className="text-xl font-bold">{p.name || 'Ohne Namen'}</p>
            <p className="text-sm text-muted">
              {p.age} Jahre · {p.heightCm} cm · Ziel {p.goalWeightKg} kg
            </p>
            <p className="text-sm text-muted">{p.gym}</p>
          </div>
        </div>
        <div className="card py-1">
          {links.map((l, i) => (
            <button
              key={l.label}
              className={cx('flex w-full items-center gap-3 py-3 text-left', i > 0 && 'border-t border-line')}
              onClick={() => nav.push(l.r)}
            >
              <span className="text-accent">{l.icon}</span>
              <span className="flex-1 text-[15px]">{l.label}</span>
              <LuChevronRight className="text-muted" />
            </button>
          ))}
        </div>
        <div className="card space-y-3">
          <div>
            <p className="label">Darstellung</p>
            <Segmented
              value={data.settings.theme}
              onChange={(v) => update((x) => void (x.settings.theme = v))}
              options={[
                { value: 'dark', label: 'Dark Mode' },
                { value: 'light', label: 'Light Mode' },
              ]}
            />
          </div>
          <Toggle
            label="Haptisches Feedback"
            hint="Nur wenn das Gerät es unterstützt (iPhone-Safari unterstützt keine Web-Vibration)"
            checked={data.settings.haptics}
            onChange={(v) => update((x) => void (x.settings.haptics = v))}
          />
        </div>
        {!isStandalone() && (
          <Note tone="info">
            <LuSmartphone className="mr-1 inline" /> Zum Installieren: in Safari auf „Teilen“ tippen → „Zum
            Home-Bildschirm“. Danach startet die App im Vollbild und funktioniert offline.
          </Note>
        )}
        <p className="px-1 text-center text-[11px] text-muted">
          Fitness v{APP_VERSION} · Daten nur lokal
          {persisted !== null && ` · Speicher ${persisted ? 'dauerhaft' : 'nicht dauerhaft geschützt'}`}
        </p>
      </div>
    </Page>
  );
}

export function Settings({
  section,
}: {
  section: 'profil' | 'training' | 'ernaehrung' | 'erinnerungen' | 'daten' | 'datenschutz';
}) {
  const nav = useNav();
  const titles = {
    profil: 'Profil & Ziele',
    training: 'Training',
    ernaehrung: 'Ernährung',
    erinnerungen: 'Erinnerungen',
    daten: 'Daten & Backup',
    datenschutz: 'Datenschutz',
  };
  return (
    <Page>
      <Header title={titles[section]} onBack={nav.pop} />
      {section === 'profil' && <ProfileSettings />}
      {section === 'training' && <TrainingSettings />}
      {section === 'ernaehrung' && <NutritionSettings />}
      {section === 'erinnerungen' && <ReminderSettings />}
      {section === 'daten' && <DataSettings />}
      {section === 'datenschutz' && <Privacy />}
    </Page>
  );
}

function ProfileSettings() {
  const { data, update } = useStore();
  const p = data.profile;
  const set = (fn: (x: AppData) => void) => update(fn);
  return (
    <div className="space-y-3 px-4">
      <div className="card space-y-3">
        <TextField label="Name" value={p.name} onChange={(v) => set((x) => void (x.profile.name = v))} />
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Alter"
            value={p.age}
            onChange={(v) => v && set((x) => void (x.profile.age = v))}
            suffix="J."
            min={14}
            max={100}
            integer
          />
          <NumberField
            label="Körpergröße"
            value={p.heightCm}
            onChange={(v) => v && set((x) => void (x.profile.heightCm = v))}
            suffix="cm"
            min={120}
            max={230}
          />
          <NumberField
            label="Startgewicht"
            value={p.startWeightKg}
            onChange={(v) => v && set((x) => void (x.profile.startWeightKg = v))}
            suffix="kg"
            min={30}
            max={300}
          />
          <NumberField
            label="Zielgewicht"
            value={p.goalWeightKg}
            onChange={(v) => v && set((x) => void (x.profile.goalWeightKg = v))}
            suffix="kg"
            min={30}
            max={300}
          />
        </div>
        <div>
          <p className="label">Geschlecht (für die Energieschätzung)</p>
          <Segmented
            value={p.sex}
            onChange={(v) => set((x) => void (x.profile.sex = v))}
            options={[
              { value: 'm', label: 'Männlich' },
              { value: 'w', label: 'Weiblich' },
            ]}
          />
        </div>
        <div>
          <p className="label">Trainingserfahrung</p>
          <Segmented
            value={p.experience}
            onChange={(v) => set((x) => void (x.profile.experience = v))}
            options={[
              { value: 'anfaenger', label: 'Anfänger' },
              { value: 'fortgeschritten', label: 'Fortgeschritten' },
            ]}
          />
        </div>
        <TextField label="Beruf" value={p.job} onChange={(v) => set((x) => void (x.profile.job = v))} />
        <TextField
          label="Fitnessstudio"
          value={p.gym}
          onChange={(v) => set((x) => void (x.profile.gym = v))}
        />
      </div>
      <Section title="Körperliche Ziele">
        <div className="flex flex-wrap gap-2">
          {DEFAULT_GOALS.map((g) => (
            <button
              key={g}
              className={p.goals.includes(g) ? 'chip-on' : 'chip'}
              onClick={() =>
                set(
                  (x) =>
                    void (x.profile.goals = x.profile.goals.includes(g)
                      ? x.profile.goals.filter((q) => q !== g)
                      : [...x.profile.goals, g]),
                )
              }
            >
              {g}
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}

function TrainingSettings() {
  const { data, update } = useStore();
  const nav = useNav();
  const s = data.settings;
  const [phase, setPhase] = useState<Phase | null>(null);
  return (
    <div className="space-y-3 px-4">
      <div className="card space-y-3">
        <div>
          <p className="label">Trainingsphase</p>
          <Segmented
            value={s.phase}
            onChange={(v) => v !== s.phase && setPhase(v)}
            options={[
              { value: 1, label: 'Phase 1' },
              { value: 2, label: 'Phase 2' },
              { value: 3, label: 'Phase 3' },
            ]}
          />
          <p className="mt-1 text-xs text-muted">{PHASE_INFO[s.phase].title}</p>
        </div>
        <div>
          <label className="label" htmlFor="pstart">
            Programmstart
          </label>
          <input
            id="pstart"
            type="date"
            className="input"
            value={s.programStart}
            onChange={(e) => e.target.value && update((x) => void (x.settings.programStart = e.target.value))}
          />
        </div>
        <div>
          <p className="label">Trainingstage (empfohlen: {PHASE_INFO[s.phase].perWeek})</p>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button
                key={d}
                className={cx(
                  'h-10 flex-1 rounded-xl text-sm font-semibold',
                  s.trainingDays.includes(d) ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted',
                )}
                onClick={() =>
                  update(
                    (x) =>
                      void (x.settings.trainingDays = x.settings.trainingDays.includes(d)
                        ? x.settings.trainingDays.filter((q) => q !== d)
                        : [...x.settings.trainingDays, d]),
                  )
                }
              >
                {WEEKDAYS_SHORT[d]}
              </button>
            ))}
          </div>
          {s.trainingDays.length > PHASE_INFO[s.phase].perWeek && (
            <p className="mt-1 text-xs text-warn">
              Mehr Tage als für diese Phase empfohlen – achte auf ausreichende Regeneration.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="ttime">
              Trainingszeit
            </label>
            <select
              id="ttime"
              className="input"
              value={data.profile.trainingTime}
              onChange={(e) =>
                update(
                  (x) => void (x.profile.trainingTime = e.target.value as AppData['profile']['trainingTime']),
                )
              }
            >
              <option value="morgens">morgens</option>
              <option value="mittags">mittags</option>
              <option value="abends">abends</option>
            </select>
          </div>
          <NumberField
            label="Trainingsdauer"
            value={data.profile.sessionMinutes}
            onChange={(v) => v && update((x) => void (x.profile.sessionMinutes = v))}
            suffix="Min."
            min={20}
            max={180}
            integer
          />
        </div>
        <Toggle
          label="Morgendliches Joggen anzeigen"
          checked={s.jogEnabled}
          onChange={(v) => update((x) => void (x.settings.jogEnabled = v))}
        />
        <Toggle
          label="Tägliche Haltungsroutine"
          checked={s.postureEnabled}
          onChange={(v) => update((x) => void (x.settings.postureEnabled = v))}
        />
      </div>
      <button className="btn w-full" onClick={() => nav.push({ name: 'equipment' })}>
        Verfügbare Fitnessgeräte verwalten
      </button>
      <Confirm
        open={phase !== null}
        onClose={() => setPhase(null)}
        title="Phase manuell ändern?"
        text={
          phase
            ? `${PHASE_INFO[phase].title}. Trainingstage werden auf ${DEFAULT_TRAINING_DAYS[phase].map((d) => WEEKDAYS_SHORT[d]).join(', ')} gesetzt.`
            : ''
        }
        confirmLabel="Ändern"
        onConfirm={() =>
          phase &&
          update((x) => {
            x.decisions.push({
              id: uid(),
              date: dateKey(),
              kind: 'phase',
              subject: 'phase',
              from: x.settings.phase,
              to: phase,
              accepted: true,
              reason: 'Manuelle Änderung',
            });
            x.settings.phase = phase;
            x.settings.trainingDays = [...DEFAULT_TRAINING_DAYS[phase]];
          })
        }
      />
    </div>
  );
}

function NutritionSettings() {
  const { data, update } = useStore();
  const s = data.settings;
  const [q, setQ] = useState('');
  return (
    <div className="space-y-3 px-4">
      <div className="card space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Kalorienziel"
            value={s.kcalTarget}
            onChange={(v) => v && update((x) => void (x.settings.kcalTarget = Math.round(v)))}
            suffix="kcal"
            min={1200}
            max={6000}
            integer
          />
          <NumberField
            label="Fett"
            value={s.fatTarget}
            onChange={(v) => v && update((x) => void (x.settings.fatTarget = v))}
            suffix="g"
            min={20}
            max={250}
          />
          <NumberField
            label="Eiweiß min."
            value={s.proteinMin}
            onChange={(v) => v && update((x) => void (x.settings.proteinMin = v))}
            suffix="g"
            min={30}
            max={300}
          />
          <NumberField
            label="Eiweiß max."
            value={s.proteinMax}
            onChange={(v) => v && update((x) => void (x.settings.proteinMax = v))}
            suffix="g"
            min={30}
            max={300}
          />
          <NumberField
            label="Zunahme min./Woche"
            value={s.weeklyGainMinKg}
            onChange={(v) => v !== undefined && update((x) => void (x.settings.weeklyGainMinKg = v))}
            suffix="kg"
            min={0}
            max={1}
          />
          <NumberField
            label="Zunahme max./Woche"
            value={s.weeklyGainMaxKg}
            onChange={(v) => v !== undefined && update((x) => void (x.settings.weeklyGainMaxKg = v))}
            suffix="kg"
            min={0}
            max={1}
          />
        </div>
        <p className="text-xs text-muted">
          Kohlenhydrate ergeben sich aus dem verbleibenden Kalorienbedarf. Alle Werte sind Startschätzungen.
        </p>
        <NumberField
          label="Trinkziel"
          value={s.waterTargetMl}
          onChange={(v) => v && update((x) => void (x.settings.waterTargetMl = Math.round(v)))}
          suffix="ml"
          min={500}
          max={6000}
          integer
        />
      </div>
      <Section title="Mahlzeitenzeiten">
        <div className="card py-1">
          {SLOT_ORDER.map((slot, i) => (
            <div
              key={slot}
              className={cx('flex items-center justify-between py-2', i > 0 && 'border-t border-line')}
            >
              <label htmlFor={`t-${slot}`} className="text-[15px]">
                {SLOT_LABELS[slot]}
              </label>
              <input
                id={`t-${slot}`}
                type="time"
                className="input w-32"
                value={s.mealTimes[slot]}
                onChange={(e) =>
                  e.target.value && update((x) => void (x.settings.mealTimes[slot] = e.target.value))
                }
              />
            </div>
          ))}
        </div>
      </Section>
      <Section title="Vorlieben & Unverträglichkeiten">
        <div className="card space-y-3">
          <TextField
            label="Ernährungsvorlieben"
            value={s.preferences}
            onChange={(v) => update((x) => void (x.settings.preferences = v))}
            placeholder="z. B. Joghurt, Granola, Döner"
          />
          <TextField
            label="Unverträglichkeiten"
            value={s.intolerances}
            onChange={(v) => update((x) => void (x.settings.intolerances = v))}
            placeholder="z. B. Laktose"
          />
          <p className="text-xs text-muted">
            Die Textfelder dienen als Notiz. Damit Lebensmittel im Plan nicht vorkommen, unten ausschließen.
          </p>
        </div>
      </Section>
      <Section title={`Ausgeschlossene Lebensmittel (${s.excludedFoods.length})`}>
        <input className="input mb-2" placeholder="Suchen" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {FOODS.filter((f) => f.id !== 'water' && f.name.toLowerCase().includes(q.toLowerCase())).map(
            (f) => {
              const ex = s.excludedFoods.includes(f.id);
              return (
                <button
                  key={f.id}
                  className={ex ? 'chip bg-danger/20 text-danger' : 'chip'}
                  onClick={() =>
                    update(
                      (x) =>
                        void (x.settings.excludedFoods = ex
                          ? x.settings.excludedFoods.filter((q2) => q2 !== f.id)
                          : [...x.settings.excludedFoods, f.id]),
                    )
                  }
                >
                  {ex ? '✕ ' : ''}
                  {f.name}
                </button>
              );
            },
          )}
        </div>
        <p className="mt-2 text-xs text-muted">
          Gilt für neu erstellte Tagespläne und Vorschläge. Bestehende Tage über „Neu“ im Ernährungsbereich
          neu zusammenstellen.
        </p>
      </Section>
    </div>
  );
}

function ReminderSettings() {
  const { data, update, toast } = useStore();
  const [perm, setPerm] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  return (
    <div className="space-y-3 px-4">
      <Note tone="info">
        Erinnerungen erscheinen in der App, solange sie geöffnet ist. Für Erinnerungen bei geschlossener App
        exportiere sie in deinen iPhone-Kalender – dieser meldet sich zuverlässig. Echte
        Push-Benachrichtigungen würden einen Server erfordern und sind deshalb nicht eingebaut.
      </Note>
      <div className="card py-1">
        {data.settings.reminders.map((r, i) => (
          <div key={r.id} className={cx('py-2', i > 0 && 'border-t border-line')}>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <Toggle
                  label={r.label}
                  checked={r.enabled}
                  onChange={(v) => update((x) => void (x.settings.reminders[i].enabled = v))}
                />
              </div>
              <input
                type="time"
                aria-label={`${r.label} Uhrzeit`}
                className="input w-28"
                value={r.time}
                onChange={(e) =>
                  e.target.value && update((x) => void (x.settings.reminders[i].time = e.target.value))
                }
              />
            </div>
            {r.enabled && (
              <div className="mt-1 flex gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button
                    key={d}
                    className={cx(
                      'h-8 flex-1 rounded-lg text-xs font-semibold',
                      r.weekdays.includes(d) ? 'bg-accent-soft text-accent' : 'bg-card2 text-muted',
                    )}
                    onClick={() =>
                      update((x) => {
                        const rr = x.settings.reminders[i];
                        rr.weekdays = rr.weekdays.includes(d)
                          ? rr.weekdays.filter((q) => q !== d)
                          : [...rr.weekdays, d];
                      })
                    }
                  >
                    {WEEKDAYS_SHORT[d]}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {perm !== 'unsupported' && perm !== 'granted' && (
        <button
          className="btn w-full"
          onClick={async () => {
            const res = await Notification.requestPermission();
            setPerm(res);
            toast(
              res === 'granted'
                ? 'Mitteilungen erlaubt (nur bei geöffneter App)'
                : 'Mitteilungen nicht erlaubt',
              'info',
            );
          }}
        >
          Mitteilungen erlauben (bei geöffneter App)
        </button>
      )}
      <button
        className="btn-primary w-full"
        disabled={!data.settings.reminders.some((r) => r.enabled)}
        onClick={async () => {
          const res = await shareOrDownload(
            'fitness-erinnerungen.ics',
            buildIcs(data.settings.reminders),
            'text/calendar',
          );
          if (res !== 'cancelled') toast('Kalenderdatei erstellt – in Kalender öffnen');
        }}
      >
        Aktive Erinnerungen als Kalender exportieren
      </button>
      <p className="px-1 text-xs text-muted">
        Die .ics-Datei auf dem iPhone öffnen und „Alle hinzufügen“ wählen. Termine wiederholen sich
        wöchentlich und haben eine Erinnerung.
      </p>
    </div>
  );
}

function DataSettings() {
  const { data, replace, update, toast } = useStore();
  const [withPhotos, setWithPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState('');
  const [undo, setUndo] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    kvGet<{ at: string }>('preImport').then((v) => setUndo(v?.at ?? null));
    navigator.storage
      ?.persisted?.()
      .then(setPersisted)
      .catch(() => undefined);
    navigator.storage
      ?.estimate?.()
      .then((e) => e.usage !== undefined && setUsage(`${(e.usage / 1024 / 1024).toFixed(1)} MB belegt`))
      .catch(() => undefined);
  }, []);

  const exportBackup = async () => {
    setBusy(true);
    try {
      const photos: BackupPhoto[] = [];
      if (withPhotos) {
        for (const key of await photoKeys()) {
          const blob = await photoGet(String(key));
          if (blob)
            photos.push({
              id: String(key),
              mime: blob.type || 'image/jpeg',
              base64: await blobToBase64(blob),
            });
        }
      }
      const res = await shareOrDownload(
        `fitness-backup-${dateKey()}.json`,
        JSON.stringify(buildBackup(data, photos)),
        'application/json',
      );
      if (res !== 'cancelled') {
        update((x) => void (x.settings.lastBackupAt = new Date().toISOString()));
        toast('Backup erstellt');
      }
    } catch (e) {
      toast(`Backup fehlgeschlagen: ${(e as Error).message}`, 'warn');
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setResult(validateBackup(await f.text()));
    if (fileRef.current) fileRef.current.value = '';
  };

  const doImport = async () => {
    if (!result?.ok) return;
    setBusy(true);
    try {
      // Sicherung des aktuellen Stands, damit der Import rückgängig gemacht werden kann
      await kvSet('preImport', { at: new Date().toISOString(), data });
      for (const p of result.backup.photos ?? []) await photoSet(p.id, base64ToBlob(p.base64, p.mime));
      const next = {
        ...result.backup.data,
        settings: { ...result.backup.data.settings, onboardingDone: true, privacyAccepted: true },
      };
      replace(next);
      setUndo(new Date().toISOString());
      setResult(null);
      toast('Backup wiederhergestellt');
    } catch (e) {
      toast(`Import fehlgeschlagen: ${(e as Error).message}`, 'warn');
    } finally {
      setBusy(false);
    }
  };

  const doUndo = async () => {
    const prev = await kvGet<{ data: AppData }>('preImport');
    if (!prev) return;
    replace(prev.data);
    await kvDelete('preImport');
    setUndo(null);
    toast('Vorheriger Stand wiederhergestellt');
  };

  const counts = `${Object.keys(data.days).length} Tage · ${data.sessions.length} Einheiten · ${data.weights.length} Gewichte · ${data.photos.length} Fotos`;

  return (
    <div className="space-y-3 px-4">
      <Note tone="warn">
        Deine Daten liegen nur auf diesem iPhone. iOS kann Website-Daten löschen (z. B. bei Speichermangel
        oder wenn die App lange nicht geöffnet wurde). Erstelle regelmäßig ein Backup und speichere es in
        „Dateien“ oder iCloud Drive.
      </Note>
      <div className="card space-y-2">
        <p className="text-sm text-muted">{counts}</p>
        <p className="text-sm text-muted">
          Letztes Backup:{' '}
          {data.settings.lastBackupAt ? formatDate(data.settings.lastBackupAt.slice(0, 10)) : 'noch nie'}
          {usage && ` · ${usage}`}
        </p>
        <Toggle
          label="Fotos ins Backup aufnehmen"
          hint="Größere Datei"
          checked={withPhotos}
          onChange={setWithPhotos}
        />
        <button className="btn-primary w-full" onClick={exportBackup} disabled={busy}>
          {busy ? 'Bitte warten…' : 'Backup exportieren (JSON)'}
        </button>
        <button className="btn w-full" onClick={() => fileRef.current?.click()} disabled={busy}>
          Backup importieren
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        {undo && (
          <button className="btn w-full" onClick={doUndo}>
            Letzten Import rückgängig machen
          </button>
        )}
      </div>
      <Section title="CSV-Export">
        <div className="grid grid-cols-3 gap-2">
          <button
            className="btn btn-sm"
            onClick={() => shareOrDownload(`training-${dateKey()}.csv`, workoutsCsv(data), 'text/csv')}
          >
            Training
          </button>
          <button
            className="btn btn-sm"
            onClick={() => shareOrDownload(`gewicht-${dateKey()}.csv`, weightsCsv(data), 'text/csv')}
          >
            Gewicht
          </button>
          <button
            className="btn btn-sm"
            onClick={() => shareOrDownload(`ausdauer-${dateKey()}.csv`, runsCsv(data), 'text/csv')}
          >
            Ausdauer
          </button>
        </div>
      </Section>
      <Section title="Speicher">
        <div className="card space-y-2">
          <p className="text-sm">
            {persisted ? 'Dauerhafter Speicher ist aktiv.' : 'Dauerhafter Speicher ist nicht bestätigt.'}
          </p>
          {!persisted && (
            <button
              className="btn w-full"
              onClick={async () => {
                const ok = await requestPersistentStorage();
                setPersisted(ok);
                toast(
                  ok
                    ? 'Dauerhafter Speicher aktiviert'
                    : 'Der Browser hat dauerhaften Speicher nicht gewährt',
                  'info',
                );
              }}
            >
              Dauerhaften Speicher anfragen
            </button>
          )}
        </div>
      </Section>
      <Section title="Zurücksetzen">
        <button className="btn-danger w-full" onClick={() => setResetOpen(true)}>
          Alle Daten löschen
        </button>
      </Section>

      <Sheet
        open={!!result}
        onClose={() => setResult(null)}
        title="Backup prüfen"
        footer={
          result?.ok ? (
            <div className="grid grid-cols-2 gap-2">
              <button className="btn" onClick={() => setResult(null)}>
                Abbrechen
              </button>
              <button className="btn-danger" onClick={doImport} disabled={busy}>
                Daten ersetzen
              </button>
            </div>
          ) : undefined
        }
      >
        {result && !result.ok && (
          <div className="space-y-2">
            <Note tone="danger">
              Das Backup kann nicht importiert werden. Deine aktuellen Daten bleiben unverändert.
            </Note>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        {result?.ok && (
          <div className="space-y-3 text-[14px]">
            <p>
              Backup vom{' '}
              {result.summary.exportedAt
                ? new Date(result.summary.exportedAt).toLocaleString('de-DE')
                : 'unbekannten Datum'}
              {result.summary.name && ` (${result.summary.name})`}:
            </p>
            <div className="rounded-2xl bg-card2 p-3">
              <p>
                {result.summary.days} Tage · {result.summary.sessions} Einheiten · {result.summary.weights}{' '}
                Gewichte · {result.summary.runs} Läufe · {result.summary.measurements} Messungen ·{' '}
                {result.summary.photos} Fotos
              </p>
            </div>
            <p className="text-muted">Aktuell auf diesem Gerät: {counts}</p>
            {result.warnings.map((w) => (
              <Note key={w} tone="warn">
                {w}
              </Note>
            ))}
            <Note tone="warn">
              Beim Import werden die aktuellen Daten ersetzt. Der aktuelle Stand wird vorher automatisch
              gesichert und kann mit „Letzten Import rückgängig machen“ wiederhergestellt werden.
            </Note>
          </div>
        )}
      </Sheet>

      <Sheet
        open={resetOpen}
        onClose={() => {
          setResetOpen(false);
          setResetText('');
        }}
        title="Alle Daten löschen?"
        footer={
          <button
            className="btn-danger w-full"
            disabled={resetText.trim().toUpperCase() !== 'LÖSCHEN'}
            onClick={async () => {
              await clearAll();
              localStorage.clear();
              replace(createInitialData());
              setResetOpen(false);
              setResetText('');
            }}
          >
            Endgültig löschen
          </button>
        }
      >
        <div className="space-y-3">
          <Note tone="danger">
            Alle Trainings-, Ernährungs- und Gewichtsdaten sowie alle Fotos werden unwiderruflich von diesem
            Gerät gelöscht.
          </Note>
          <p className="text-sm">Zur Bestätigung bitte LÖSCHEN eingeben:</p>
          <input
            className="input"
            value={resetText}
            onChange={(e) => setResetText(e.target.value)}
            autoCapitalize="characters"
            aria-label="Bestätigung"
          />
        </div>
      </Sheet>
    </div>
  );
}

export function PrivacyText() {
  return (
    <div className="space-y-3 text-[14px] leading-relaxed">
      <p>
        <span className="font-semibold">Alles bleibt auf deinem Gerät.</span> Profil, Trainings, Mahlzeiten,
        Gewicht, Körpermaße und Fortschrittsbilder werden ausschließlich lokal im Browser-Speicher (IndexedDB)
        deines iPhones gespeichert.
      </p>
      <p>
        <span className="font-semibold">Keine Übertragung.</span> Es gibt kein Konto, keinen Server, keine
        Analyse-, Werbe- oder Tracking-Dienste und keine KI-Schnittstellen. Die App lädt nach der Installation
        nur ihre eigenen Programmdateien.
      </p>
      <p>
        <span className="font-semibold">Backups liegen bei dir.</span> Ein Backup ist eine JSON-Datei, die du
        selbst speicherst (z. B. in „Dateien“). Wer diese Datei hat, kann deine Daten lesen – bewahre sie
        sicher auf.
      </p>
      <p>
        <span className="font-semibold">Daten können verloren gehen.</span> iOS kann Website-Daten löschen,
        etwa bei Speichermangel, beim Löschen des Safari-Verlaufs oder wenn die App längere Zeit nicht genutzt
        wurde. Die App erinnert dich daher regelmäßig an ein Backup.
      </p>
      <p>
        <span className="font-semibold">Keine medizinische Beratung.</span> Die App gibt allgemeine,
        regelbasierte Hinweise und stellt keine Diagnosen. Bei Beschwerden wende dich an Ärztin, Arzt oder
        Physiotherapie.
      </p>
    </div>
  );
}

function Privacy() {
  return (
    <div className="px-4">
      <div className="card">
        <PrivacyText />
      </div>
    </div>
  );
}
