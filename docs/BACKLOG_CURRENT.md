# Aktueller Backlog

Stand: 02.12.2026 · maßgeblich ist der jeweils gemergte Stand auf `main`.

| ID | Status | Nachweis / Restpunkt |
|---|---|---|
| S01 Performance und UI-Kontinuität | teilweise | V0.33.50 ersetzt den quadratischen Lesson-Lookup der Kompetenz-Integritätsprüfung durch einen linearen Index. Synthetische Baseline mit 5.000 Stunden/Nachweisen vor Änderung: Median 138,663 ms (7 Läufe, Node 22, gleiche Umgebung). Weitere Start-, Navigations-, Materialhub-, Korrektur- und Speicherbenchmarks bleiben offen. |
| S02 Soll/Ist und Stundenkarten | teilweise | V0.33.51 erkennt nun auch reine Inhaltsänderungen, aktualisiert ausschließlich unbestätigte/unvorbereitete Karten und zeigt bei bestätigten oder vorbereiteten Karten einen Konflikt statt zu überschreiben. V329, V3331 sowie V3348/V3349 bleiben erhalten. Kombinierte E2E-Abnahme T04–T06 bleibt offen. |
| S03 Wiederherstellung und Undo | teilweise | Lokale Rollbacks und private Sicherung vorhanden. Gezielte versionierte Wiederherstellungspunkte und T08-Gesamtfixture bleiben offen. |
| S04 Unterbrechbare Assistenten | teilweise | V0.33.52 speichert den reihenübergreifenden Kursdelta-Import kurs-/schuljahrspezifisch in IndexedDB, stellt ihn nach Navigation/Neustart wieder her, erzwingt bei geänderter Basis eine neue Prüfung und räumt ihn nach Commit bzw. bestätigtem Verwerfen auf. Kompetenzdelta und weitere kombinierte T09-Workflows bleiben offen. |
| S05 Regression und Abnahme | teilweise | Chrome-Dialogtests vorhanden. Echter Firefox-, Tastatur- und Small-Viewport-Lauf bleibt offen. |
| F01 Saisonale PowerPoint-Master | offen / blockiert | Mehrfachauswahl und Kompatibilitätsprüfung fehlen; echte saisonale Masterdateien wurden nicht bereitgestellt und werden nicht erfunden. |
| F02 Nachhaltige Lernrückmeldungen | offen | Fachbasis V293 vorhanden; belegbare Operator-/Strategierückmeldungen und T15 fehlen. |
| F03 Mathematik-Nachkorrektur | offen | Issue #8 ist bewusst nach Stabilisierung des Mathe-Druckworkflows umzusetzen; Lupe/Sonne und T16 fehlen. |
| F04 Kompetenzcockpit und LEB | teilweise | V3333–V3337 weitgehend vorhanden. E04-E2E fehlt; D03 bleibt ohne vollständige Konferenzquelle blockiert. |

## Datenschutz- und Quellenblocker

- Keine vollständige Übergabekonferenzquelle Religion 6/7: D03 bleibt teilweise.
- Keine produktive Freigabe neuer personenbezogener Funktionen ohne externe Datenschutzentscheidung.
- Keine saisonalen Masterbilder oder -PPTX im Repository/Handoff: Gestaltung der echten Vorlagen bleibt getrennt.
