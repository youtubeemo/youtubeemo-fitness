# Architektur

## Stack

- **React 19 + TypeScript (strict)** – UI
- **Tailwind CSS 4** – Designsystem (Tokens in `src/styles.css`, Dark/Light über `data-theme`)
- **Lucide-Icons** über `react-icons/lu`
- **esbuild** – Bundling (`scripts/build.mjs`); Tailwind wird über die offizielle JS-API (`compile()`) kompiliert
- **IndexedDB** – lokale Datenhaltung (`src/lib/db.ts`)
- **Service Worker** – Offline-Cache, generiert beim Build aus `src/sw.template.js`
- **Web App Manifest** – Standalone-Modus, Icons
- **GitHub Actions + GitHub Pages** – CI/CD

> Hinweis: Statt der Vite-CLI wird esbuild direkt verwendet (Vite nutzt esbuild intern ebenfalls). Grund: In der Entwicklungsumgebung
> war keine Paketinstallation möglich, die eigene Pipeline ließ sich dagegen vollständig lokal bauen und testen. Ein späterer Umstieg auf
> Vite ist ohne Codeänderungen an der App möglich.

## Ordnerstruktur

```
src/
  data/        Allgemeine Vorlagen: Übungen, Geräte, Programm, Lebensmittel, Rezepte, Dönerbude, Haltung
  lib/         Fachlogik ohne UI (rein, testbar) + Store/DB
    date.ts        Kalendertage in Europe/Berlin, DST-sichere Datumsarithmetik
    db.ts          IndexedDB (Stores "kv" und "photos"), Schema- und Datenmigration
    store.tsx      React-Context: Laden, sofortiges Speichern, Tageswechsel, Erfolge
    nutrition.ts   Nährwerte aus Zutaten, 28-Tage-Planer, Restbedarf, Vorschläge, Einkaufsliste
    training.ts    Tagesplan, Alternativen, Double Progression, Rekorde, Phasenvorschläge
    weight.ts      Durchschnitte und regelbasierte Kalorienanpassung
    recovery.ts    Regenerationswertung, Warnzeichen
    report.ts      Wochenbericht, Erfolge, Coach-Hinweise
    running.ts     Ausdauer-Empfehlung, Bestleistungen, GPS-Distanz
    backup.ts      Backup-Validierung, CSV-Export
    reminders.ts   In-App-Erinnerungen, .ics-Export
  components/  UI-Bausteine, Diagramme (SVG), Illustrationen (SVG)
  screens/     Bildschirme der fünf Bereiche
tests/unit     Logik-Tests
tests/e2e      Playwright-Tests (iPhone-Viewport, offline, Backup)
```

## Datenmodell

Ein Datensatz `AppData` (siehe `src/lib/types.ts`) wird unter dem Schlüssel `data` im Store `kv` gespeichert; Fotos liegen als Blob im
Store `photos`. Tagesdaten sind nach Datumsschlüssel (`YYYY-MM-DD`, Europe/Berlin) abgelegt – ein neuer Tag erzeugt einen neuen Eintrag,
alte Tage werden nie überschrieben. `migrateData()` bringt ältere Daten und Backups auf den aktuellen Stand.

## Regeln (keine KI)

- **Double Progression:** Steigerung nur, wenn alle geplanten Sätze die obere Wiederholungszahl erreichen, Technik sauber, keine Schmerzen,
  RIR ≥ 1 (falls erfasst) und Regeneration „gut“ – immer mit Bestätigung, kleinste Gerätestufe.
- **Phasen:** Vorschlag ab Woche 5 bzw. 9 bei ≥ 75 % absolvierten Einheiten (4 Wochen), ohne Schmerzmeldungen und ohne schlechte Regeneration.
- **Kalorien:** Wochendurchschnitte; ≥ 4 Messungen je Woche nötig; Stagnation über 2 Wochen bei ausreichender Ernährung → +100/150 kcal;
  2 Wochen deutlich zu schnell → −100 kcal. Jede Änderung muss bestätigt werden.
- **Regeneration:** Punktwertung 0–100 → normal / leichter / Ruhetag; Warnzeichen → Abbruch und Hinweis auf ärztliche Hilfe.
