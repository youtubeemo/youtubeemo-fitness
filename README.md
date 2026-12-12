# Fitness – persönliche Fitness- & Ernährungs-PWA

Eine installierbare Web-App (PWA) für Training, Ernährung und Fortschritt – optimiert fürs iPhone, komplett auf Deutsch, Premium-Dark-Mode.
**Alle persönlichen Daten bleiben lokal auf dem Gerät** (IndexedDB). Kein Konto, kein Server, keine Tracker, keine KI-API, keine laufenden Kosten.

Das Repository enthält ausschließlich Anwendungscode und allgemeine Planvorlagen. Das persönliche Profil wird beim ersten Start in der App eingerichtet.

## Funktionen

| Bereich | Inhalt |
| --- | --- |
| **Heute** | Datum, Wochentag, automatischer Tagesplan (Europe/Berlin, Wechsel um Mitternacht), Tagesziele zum Abhaken, Fortschrittsringe (Training, Kalorien, Eiweiß, Wasser), Gewicht & Ziel, Regenerations-Check-in, geplante Mahlzeiten, regelbasierter Coach, Backup-Erinnerung |
| **Training** | 3-Phasen-Programm ≥ 90 Tage (Ganzkörper → OK/UK → 5er-Split), Phasenwechsel nur als bestätigter Vorschlag, Trainingsmodus (kg, Wdh., RIR, RPE, Notiz, Satz erledigt), automatischer Pausentimer, vorherige Gewichte, Rekorde, Übung überspringen/austauschen/verschieben, Training verschieben/pausieren, Dauer & Volumen, Zwischenspeicherung, Double Progression mit Bestätigung, 38 Übungen mit Detailansicht und eigenen Illustrationen, Geräteverwaltung mit Fotos und Alternativen, Joggen (Timer, Intervalle, optional GPS, Laufband, Bestleistungen), Haltungsroutine |
| **Ernährung** | 28 rotierende Halal-Tagespläne, auf Kalorienziel skaliert und **aus Zutaten berechnet** (roh/trocken/gekocht), Rezepte mit Mengen, Zubereitung, Zeit, Kostenschätzung; abhaken, tauschen, Portion, Uhrzeit, kopieren, Favoriten, ausschließen, Woche neu zusammenstellen; Dönerbude-Modus mit Schätzbereichen; eigenes Essen & Lebensmitteldatenbank; Wassertracker; Einkaufsliste |
| **Fortschritt** | Gewicht (Tag/Woche/Monat, Diagramme, Ziel), regelbasierte Kalorienanpassung, Körpermaße, Fortschrittsbilder (lokal) mit Vorher/Nachher, Trainingsstatistik je Gerät/Muskelgruppe, Wochenbericht, Erfolge |
| **Profil** | Alle Einstellungen, Dark/Light Mode, Erinnerungen (In-App + Kalenderexport .ics), JSON-Backup (Export/Import mit Validierung und Rückgängig), CSV-Export, Zurücksetzen mit Bestätigung |

## Entwicklung

```bash
npm install
npm run dev        # Build im Watch-Modus + Server auf http://localhost:5173
npm run build      # Produktionsbuild nach dist/
npm run preview    # dist/ auf http://localhost:4173 ausliefern
npm test           # Unit-Tests (node:test via tsx)
npm run test:e2e   # End-to-End-Tests (Playwright, Chromium)
npm run typecheck  # TypeScript strict
npm run lint       # Prettier-Prüfung
```

Voraussetzung: Node.js ≥ 20. Für E2E-Tests einmalig `npx playwright install chromium`.

## Veröffentlichung (GitHub Pages)

1. Repository `fitness` anlegen und Code pushen (Branch `main`).
2. *Settings → Pages → Source: GitHub Actions*.
3. Der Workflow `.github/workflows/deploy.yml` testet, baut und veröffentlicht automatisch unter `https://<benutzer>.github.io/fitness/`.

Alle Pfade sind relativ – die App funktioniert in jedem Unterverzeichnis.

Weitere Dokumentation: [Architektur](docs/ARCHITEKTUR.md) · [Installation auf dem iPhone](docs/INSTALLATION-IPHONE.md) · [Bekannte Einschränkungen](docs/EINSCHRAENKUNGEN.md)
