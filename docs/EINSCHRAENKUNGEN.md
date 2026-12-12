# Bekannte Einschränkungen

- **Push-Benachrichtigungen:** Nicht umgesetzt. Echte Push-Nachrichten bei geschlossener App benötigen einen Push-Server (laufende
  Infrastruktur). Stattdessen: In-App-Erinnerungen (bei geöffneter App, optional als Mitteilung) und Kalenderexport (.ics) mit Alarmen.
- **GPS:** Nur nach Freigabe und nur, solange die App im Vordergrund und der Bildschirm an ist. Eine PWA kann auf iOS nicht zuverlässig im
  Hintergrund aufzeichnen; Distanzen können unvollständig sein. Gespeichert wird nur die Distanz, keine Route.
- **Haptik:** Safari auf dem iPhone unterstützt die Web-Vibration nicht; das Feedback greift nur auf unterstützten Geräten (z. B. Android).
- **Speicher:** iOS kann Website-Daten löschen (Speichermangel, Verlauf löschen, lange Inaktivität). Regelmäßige Backups sind nötig.
  Die App fragt „dauerhaften Speicher“ an; ob iOS ihn gewährt, entscheidet das System.
- **Geräte im Studio:** Die App kennt den Gerätepark deines Studios nicht. Alle Geräte sind zunächst „ungeprüft“ und müssen vor Ort
  bestätigt werden.
- **Nährwerte:** Lebensmittelwerte sind typische Tabellenwerte (gerundet); Packungsangaben haben Vorrang. Restaurantwerte sind grobe
  Schätzungen mit Bereichen. Preise sind grobe Schätzungen.
- **Halal:** Rezepte enthalten kein Schweinefleisch und keinen Alkohol; Fleisch ist mit dem Hinweis „nur mit Halal-Kennzeichnung kaufen“
  versehen. Zu Restaurants werden keine Halal-Aussagen gemacht.
- **Eiweiß im Plan:** Die Tagespläne liegen meist bei 120–170 g Eiweiß, also über dem Mindestziel – unbedenklich, aber oberhalb des
  angegebenen Bereichs.
- **Build-Werkzeug:** esbuild statt Vite-CLI (siehe Architektur). Die Typprüfung mit den offiziellen `@types/react` läuft in GitHub Actions;
  lokal wurde mangels Paketzugang mit einem Typ-Shim geprüft.
- **Keine medizinische Beratung:** Regelbasierte Hinweise, keine Diagnosen, keine Garantie einer Haltungskorrektur.
