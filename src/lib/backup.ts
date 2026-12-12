// Backup (JSON) mit Validierung sowie CSV-Exporte. Alles passiert lokal im Browser.
import { findExercise } from '../data/exercises';
import { isDateKey } from './date';
import { migrateData } from './db';
import type { AppData } from './types';

export const BACKUP_APP = 'fitness-pwa';
export const BACKUP_FORMAT = 1;

export interface BackupPhoto {
  id: string;
  mime: string;
  base64: string;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  data: AppData;
  photos?: BackupPhoto[];
}

export interface BackupSummary {
  exportedAt: string;
  name: string;
  days: number;
  sessions: number;
  weights: number;
  runs: number;
  measurements: number;
  photos: number;
}

export type ValidationResult =
  | { ok: true; backup: BackupFile; summary: BackupSummary; warnings: string[] }
  | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Prüft Struktur und Plausibilität einer Backup-Datei, bevor irgendetwas überschrieben wird. */
export function validateBackup(text: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Die Datei ist kein gültiges JSON.'] };
  }
  if (!isObj(parsed)) return { ok: false, errors: ['Unerwartetes Dateiformat.'] };
  if (parsed.app !== BACKUP_APP) errors.push('Die Datei stammt nicht aus dieser Fitness-App.');
  if (!isNum(parsed.format) || parsed.format > BACKUP_FORMAT)
    errors.push('Das Backup-Format wird von dieser App-Version nicht unterstützt. Bitte App aktualisieren.');
  const d = parsed.data;
  if (!isObj(d)) errors.push('Es fehlen die Anwendungsdaten.');
  if (errors.length) return { ok: false, errors };
  const data = d as Record<string, unknown>;

  if (!isObj(data.profile)) errors.push('Profil fehlt oder ist ungültig.');
  if (!isObj(data.settings)) errors.push('Einstellungen fehlen oder sind ungültig.');
  if (data.days !== undefined && !isObj(data.days)) errors.push('Tagesdaten sind ungültig.');
  for (const key of [
    'sessions',
    'weights',
    'measurements',
    'photos',
    'runs',
    'equipment',
    'decisions',
    'customFoods',
  ]) {
    if (data[key] !== undefined && !Array.isArray(data[key])) errors.push(`Feld „${key}“ ist ungültig.`);
  }
  if (errors.length) return { ok: false, errors };

  if (isObj(data.days)) {
    for (const [k, v] of Object.entries(data.days)) {
      if (!isDateKey(k) || !isObj(v)) {
        errors.push(`Ungültiger Tageseintrag: ${k}`);
        break;
      }
    }
  }
  for (const w of (data.weights as unknown[]) ?? []) {
    if (!isObj(w) || !isDateKey(w.date) || !isNum(w.kg) || w.kg < 20 || w.kg > 400) {
      errors.push('Mindestens ein Gewichtseintrag ist ungültig.');
      break;
    }
  }
  for (const s of (data.sessions as unknown[]) ?? []) {
    if (!isObj(s) || !isDateKey(s.date) || !Array.isArray(s.exercises)) {
      errors.push('Mindestens eine Trainingseinheit ist ungültig.');
      break;
    }
    for (const e of s.exercises as unknown[]) {
      if (!isObj(e) || typeof e.exerciseId !== 'string' || !Array.isArray(e.sets)) {
        errors.push('Mindestens eine Übung in einer Trainingseinheit ist ungültig.');
        break;
      }
      if (!findExercise(e.exerciseId))
        warnings.push(`Unbekannte Übung „${e.exerciseId}“ wird übernommen, aber nicht angezeigt.`);
    }
  }
  if (Array.isArray(parsed.photos)) {
    for (const p of parsed.photos as unknown[]) {
      if (
        !isObj(p) ||
        typeof p.id !== 'string' ||
        typeof p.base64 !== 'string' ||
        typeof p.mime !== 'string'
      ) {
        errors.push('Mindestens ein Foto im Backup ist beschädigt.');
        break;
      }
    }
  }
  if (errors.length) return { ok: false, errors };

  const migrated = migrateData(data as Partial<AppData>);
  const backup: BackupFile = {
    app: BACKUP_APP,
    format: parsed.format as number,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
    data: migrated,
    photos: (parsed.photos as BackupPhoto[] | undefined) ?? [],
  };
  if (migrated.photos.length && !backup.photos?.length)
    warnings.push(
      'Das Backup enthält Foto-Einträge, aber keine Bilddateien. Diese Fotos werden nicht angezeigt.',
    );
  return {
    ok: true,
    backup,
    warnings: [...new Set(warnings)],
    summary: {
      exportedAt: backup.exportedAt,
      name: migrated.profile.name,
      days: Object.keys(migrated.days).length,
      sessions: migrated.sessions.length,
      weights: migrated.weights.length,
      runs: migrated.runs.length,
      measurements: migrated.measurements.length,
      photos: backup.photos?.length ?? 0,
    },
  };
}

export function buildBackup(data: AppData, photos: BackupPhoto[] = []): BackupFile {
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), data, photos };
}

// ---------- CSV ----------

function csvCell(v: unknown): string {
  if (v === undefined || v === null) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Semikolon-getrennt mit BOM – öffnet sich korrekt in Excel/Numbers (deutsch). */
export function toCsv(header: string[], rows: unknown[][]): string {
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}

export function workoutsCsv(data: AppData): string {
  const rows: unknown[][] = [];
  for (const s of [...data.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    if (s.status !== 'done') continue;
    for (const e of s.exercises) {
      e.sets.forEach((set, i) => {
        if (!set.done) return;
        rows.push([
          s.date,
          s.title,
          findExercise(e.exerciseId)?.name ?? e.exerciseId,
          i + 1,
          set.weight,
          set.reps,
          set.rpe,
          set.rir,
          set.note,
        ]);
      });
    }
  }
  return toCsv(
    [
      'Datum',
      'Training',
      'Übung',
      'Satz',
      'Gewicht (kg)',
      'Wiederholungen',
      'Belastung (RPE)',
      'RIR',
      'Notiz',
    ],
    rows,
  );
}

export function weightsCsv(data: AppData): string {
  const rows = [...data.weights].sort((a, b) => a.date.localeCompare(b.date)).map((w) => [w.date, w.kg]);
  return toCsv(['Datum', 'Gewicht (kg)'], rows);
}

export function runsCsv(data: AppData): string {
  const rows = [...data.runs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => [
      r.date,
      r.type === 'jog' ? 'Joggen' : r.type === 'walk' ? 'Gehen' : 'Intervall',
      Math.round((r.durationSec / 60) * 10) / 10,
      r.distanceKm,
      r.distanceKm ? Math.round((r.durationSec / 60 / r.distanceKm) * 100) / 100 : '',
      r.treadmillKmh,
      r.inclinePct,
      r.rpe,
    ]);
  return toCsv(
    [
      'Datum',
      'Art',
      'Dauer (min)',
      'Distanz (km)',
      'Tempo (min/km)',
      'Laufband (km/h)',
      'Steigung (%)',
      'Belastung',
    ],
    rows,
  );
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function base64ToBlob(base64: string, mime: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function downloadText(filename: string, text: string, mime: string): void {
  downloadBlob(filename, new Blob([text], { type: mime }));
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Teilen über das iOS-Teilen-Menü (z. B. „In Dateien sichern“), sonst Download. */
export async function shareOrDownload(
  filename: string,
  text: string,
  mime: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], filename, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
    }
  }
  downloadText(filename, text, mime);
  return 'downloaded';
}
