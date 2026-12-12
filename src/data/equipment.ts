// Allgemeine Geräteliste. Der Status ist bewusst „unbekannt“, bis du ihn im Studio selbst bestätigst –
// die App behauptet nicht, dass ein bestimmtes Gerät in deinem Studio vorhanden ist.
import type { Equipment } from '../lib/types';

const base: [string, string, number][] = [
  ['chest_press', 'Brustpresse (Maschine)', 2.5],
  ['incline_press', 'Schrägbank-Brustpresse (Maschine)', 2.5],
  ['pec_deck', 'Butterfly / Reverse-Butterfly-Maschine', 2.5],
  ['cable_single', 'Kabelzug (einzeln, höhenverstellbar)', 2.5],
  ['cable_dual', 'Doppel-Kabelzug / Cable Crossover', 2.5],
  ['cable_row', 'Kabelrudern sitzend', 2.5],
  ['row_machine', 'Rudermaschine (Brustauflage)', 2.5],
  ['lat_pulldown', 'Latzug-Maschine', 2.5],
  ['assisted_pullup', 'Klimmzugmaschine mit Unterstützung', 2.5],
  ['shoulder_press', 'Schulterpresse (Maschine)', 2.5],
  ['lateral_raise', 'Seitheben-Maschine', 2.5],
  ['biceps_machine', 'Bizepsmaschine', 2.5],
  ['triceps_machine', 'Trizepsmaschine', 2.5],
  ['ab_machine', 'Bauchmaschine', 2.5],
  ['back_extension', 'Rückenstrecker-Maschine', 2.5],
  ['leg_press', 'Beinpresse', 5],
  ['hack_squat', 'Hackenschmidt-Maschine', 5],
  ['leg_extension', 'Beinstrecker', 2.5],
  ['leg_curl', 'Beinbeuger', 2.5],
  ['calf_machine', 'Wadenmaschine', 5],
  ['treadmill', 'Laufband', 0],
];

export function defaultEquipment(): Equipment[] {
  return base.map(([id, name, inc]) => ({
    id,
    name,
    status: 'unbekannt',
    incrementKg: inc,
    note: '',
    custom: false,
  }));
}

/** Gerätefreie Übungen (Mobilisation) sind immer verfügbar. */
export const NO_EQUIPMENT = 'none';
