import { useRef, useState } from 'react';
import { LuShieldCheck } from 'react-icons/lu';
import { DEFAULT_TRAINING_DAYS } from '../data/program';
import { Note, NumberField, Segmented, TextField } from '../components/ui';
import { base64ToBlob, validateBackup } from '../lib/backup';
import { photoSet, requestPersistentStorage } from '../lib/db';
import { suggestTargets } from '../lib/defaults';
import { dateKey, WEEKDAYS_SHORT } from '../lib/date';
import { newDayLog } from '../lib/nutrition';
import { useStore } from '../lib/store';
import type { Profile } from '../lib/types';
import { PrivacyText } from './Profile';

export function Onboarding() {
  const { data, update, replace, toast } = useStore();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>({ ...data.profile });
  const [targets, setTargets] = useState<{
    kcal: number;
    proteinMin: number;
    proteinMax: number;
    fat: number;
    water: number;
  } | null>(null);
  const [importErr, setImportErr] = useState<string[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const profileValid =
    p.name.trim() && p.age >= 14 && p.heightCm >= 120 && p.startWeightKg >= 30 && p.goalWeightKg >= 30;

  const toTargets = () => {
    const t = suggestTargets(p);
    setTargets({ kcal: t.kcal, proteinMin: t.proteinMin, proteinMax: t.proteinMax, fat: t.fat, water: 2500 });
    setStep(2);
  };

  const finish = () => {
    if (!targets) return;
    const today = dateKey();
    update((x) => {
      x.profile = p;
      x.settings.kcalTarget = targets.kcal;
      x.settings.proteinMin = targets.proteinMin;
      x.settings.proteinMax = targets.proteinMax;
      x.settings.fatTarget = targets.fat;
      x.settings.waterTargetMl = targets.water;
      x.settings.programStart = today;
      x.settings.phase = 1;
      x.settings.trainingDays = [...DEFAULT_TRAINING_DAYS[1]];
      x.settings.onboardingDone = true;
      x.settings.privacyAccepted = true;
      x.weights = [{ date: today, kg: p.startWeightKg }];
      x.days[today] = newDayLog(today, x);
    });
    requestPersistentStorage();
  };

  const restore = async (f: File | undefined) => {
    if (!f) return;
    const r = validateBackup(await f.text());
    if (!r.ok) {
      setImportErr(r.errors);
      return;
    }
    for (const ph of r.backup.photos ?? []) await photoSet(ph.id, base64ToBlob(ph.base64, ph.mime));
    replace({
      ...r.backup.data,
      settings: { ...r.backup.data.settings, onboardingDone: true, privacyAccepted: true },
    });
    toast('Backup wiederhergestellt');
  };

  return (
    <div className="pt-safe pb-safe mx-auto min-h-dvh max-w-xl px-5">
      <div className="mt-4 mb-6 flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-line'}`} />
        ))}
      </div>

      {step === 0 && (
        <div className="animate-rise space-y-5">
          <div>
            <p className="text-[13px] font-semibold tracking-wide text-accent uppercase">Willkommen</p>
            <h1 className="h-title">Dein persönlicher Fitnesscoach</h1>
            <p className="mt-2 text-muted">
              Training, Ernährung und Fortschritt – abgestimmt auf dich. Ohne Konto, ohne Abo, ohne Cloud.
            </p>
          </div>
          <div className="card">
            <p className="mb-3 flex items-center gap-2 font-bold">
              <LuShieldCheck className="text-accent" size={22} /> Datenschutz & lokale Speicherung
            </p>
            <PrivacyText />
          </div>
          <button className="btn-primary w-full" onClick={() => setStep(1)}>
            Verstanden – Profil einrichten
          </button>
          <button className="btn w-full" onClick={() => fileRef.current?.click()}>
            Vorhandenes Backup wiederherstellen
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => restore(e.target.files?.[0])}
          />
          {importErr && (
            <Note tone="danger">
              {importErr.map((e) => (
                <span key={e} className="block">
                  {e}
                </span>
              ))}
            </Note>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="animate-rise space-y-4">
          <h1 className="h-title">Über dich</h1>
          <p className="text-sm text-muted">
            Diese Angaben bleiben auf deinem Gerät und lassen sich jederzeit in den Einstellungen ändern.
          </p>
          <TextField
            label="Vorname"
            value={p.name}
            onChange={(v) => setP({ ...p, name: v })}
            placeholder="Dein Name"
          />
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Alter"
              value={p.age || undefined}
              onChange={(v) => setP({ ...p, age: v ?? 0 })}
              suffix="J."
              min={14}
              max={100}
              integer
            />
            <NumberField
              label="Körpergröße"
              value={p.heightCm || undefined}
              onChange={(v) => setP({ ...p, heightCm: v ?? 0 })}
              suffix="cm"
              min={120}
              max={230}
            />
            <NumberField
              label="Aktuelles Gewicht"
              value={p.startWeightKg || undefined}
              onChange={(v) => setP({ ...p, startWeightKg: v ?? 0 })}
              suffix="kg"
              min={30}
              max={300}
            />
            <NumberField
              label="Zielgewicht"
              value={p.goalWeightKg || undefined}
              onChange={(v) => setP({ ...p, goalWeightKg: v ?? 0 })}
              suffix="kg"
              min={30}
              max={300}
            />
          </div>
          <div>
            <p className="label">Geschlecht (für die Energieschätzung)</p>
            <Segmented
              value={p.sex}
              onChange={(v) => setP({ ...p, sex: v })}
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
              onChange={(v) => setP({ ...p, experience: v })}
              options={[
                { value: 'anfaenger', label: 'Anfänger' },
                { value: 'fortgeschritten', label: 'Fortgeschritten' },
              ]}
            />
          </div>
          <TextField
            label="Fitnessstudio"
            value={p.gym}
            onChange={(v) => setP({ ...p, gym: v })}
            placeholder="Name deines Studios"
          />
          <TextField
            label="Beruf (optional)"
            value={p.job}
            onChange={(v) => setP({ ...p, job: v })}
            placeholder="z. B. überwiegend stehend"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ot">
                Trainingszeit
              </label>
              <select
                id="ot"
                className="input"
                value={p.trainingTime}
                onChange={(e) => setP({ ...p, trainingTime: e.target.value as Profile['trainingTime'] })}
              >
                <option value="morgens">morgens</option>
                <option value="mittags">mittags</option>
                <option value="abends">abends</option>
              </select>
            </div>
            <NumberField
              label="Dauer"
              value={p.sessionMinutes}
              onChange={(v) => setP({ ...p, sessionMinutes: v ?? 60 })}
              suffix="Min."
              min={20}
              max={180}
              integer
            />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button className="btn" onClick={() => setStep(0)}>
              Zurück
            </button>
            <button className="btn-primary" disabled={!profileValid} onClick={toTargets}>
              Weiter
            </button>
          </div>
        </div>
      )}

      {step === 2 && targets && (
        <div className="animate-rise space-y-4">
          <h1 className="h-title">Deine Startwerte</h1>
          <p className="text-sm text-muted">
            Geschätzt aus Größe, Gewicht und Alter (Mifflin-St-Jeor, Aktivitätsfaktor 1,6 für stehenden Beruf
            + Training, ca. +250 kcal für langsamen Aufbau). Die App prüft später wöchentlich deinen
            Gewichtsverlauf und schlägt Anpassungen vor.
          </p>
          <div className="card grid grid-cols-2 gap-3">
            <NumberField
              label="Kalorien"
              value={targets.kcal}
              onChange={(v) => v && setTargets({ ...targets, kcal: Math.round(v) })}
              suffix="kcal"
              min={1200}
              max={6000}
              integer
            />
            <NumberField
              label="Fett"
              value={targets.fat}
              onChange={(v) => v && setTargets({ ...targets, fat: v })}
              suffix="g"
              min={20}
              max={250}
            />
            <NumberField
              label="Eiweiß min."
              value={targets.proteinMin}
              onChange={(v) => v && setTargets({ ...targets, proteinMin: v })}
              suffix="g"
              min={30}
              max={300}
            />
            <NumberField
              label="Eiweiß max."
              value={targets.proteinMax}
              onChange={(v) => v && setTargets({ ...targets, proteinMax: v })}
              suffix="g"
              min={30}
              max={300}
            />
            <NumberField
              label="Trinkziel"
              value={targets.water}
              onChange={(v) => v && setTargets({ ...targets, water: Math.round(v) })}
              suffix="ml"
              min={500}
              max={6000}
              integer
            />
          </div>
          <div className="card">
            <p className="font-bold">Phase 1 – Eingewöhnung</p>
            <p className="text-sm text-muted">
              3 Ganzkörper-Einheiten pro Woche (
              {DEFAULT_TRAINING_DAYS[1].map((d) => WEEKDAYS_SHORT[d]).join(', ')}), je 2 Arbeitssätze, nur
              Maschinen und Kabelzüge. Trainingstage kannst du in den Einstellungen ändern.
            </p>
          </div>
          <Note tone="info">
            Wenn du gesundheitliche Einschränkungen hast (z. B. frühere Nierensteine), stimme Trink- und
            Ernährungsziele bitte ärztlich ab.
          </Note>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn" onClick={() => setStep(1)}>
              Zurück
            </button>
            <button className="btn-primary" onClick={finish}>
              Los geht’s
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
