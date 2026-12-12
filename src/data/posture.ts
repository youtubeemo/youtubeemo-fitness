// Tägliche Haltungsroutine (5–10 Minuten). Sanfte Mobilisation ohne Geräte.
// Ziel: Unterstützung einer aufrechten Haltung – keine Diagnose, keine Garantie einer Korrektur.
export interface PostureItem {
  exerciseId: string;
  label: string;
  seconds: number;
}

export const POSTURE_ROUTINE: PostureItem[] = [
  { exerciseId: 'mob_cat_cow', label: '10 × langsam', seconds: 60 },
  { exerciseId: 'mob_open_book', label: '8 × pro Seite', seconds: 90 },
  { exerciseId: 'mob_doorway_pec', label: '2 × 30 s pro Seite', seconds: 150 },
  { exerciseId: 'mob_thoracic_ext', label: '8–10 ×', seconds: 60 },
  { exerciseId: 'mob_wall_slide', label: '10 ×', seconds: 60 },
  { exerciseId: 'mob_scap_retraction', label: '12 × 3 s halten', seconds: 60 },
  { exerciseId: 'mob_chin_tuck', label: '10 × 3 s halten', seconds: 45 },
];

/** Kraftübungen im Studio, die die hintere Schulter- und Rückenmuskulatur stärken. */
export const POSTURE_STRENGTH = [
  'reverse_fly',
  'face_pull',
  'row_machine',
  'seated_cable_row',
  'cable_rear_delt',
];

export const POSTURE_WARNING =
  'Bei Schmerzen, Taubheitsgefühl, deutlicher Asymmetrie oder Bewegungseinschränkungen lass das bitte ärztlich oder physiotherapeutisch abklären. Die App stellt keine Diagnose und kann keine Korrektur der Schulterhaltung garantieren.';
