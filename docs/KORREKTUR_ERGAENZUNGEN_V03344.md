# Korrekturergänzungen auf V0.33.43

Stand: 29.11.2026. Diese Ergänzung schließt die noch offenen Teile der Korrekturdiagnose aus Issue #156, ohne Rohpunkte, Originaldateien oder bestehende Auswertungen zu migrieren.

- Die 5/6-Warnschwelle ist in der Oberfläche konfigurierbar; Standard ist 30 %, gewarnt wird nur bei Überschreitung.
- „Nicht werten“ ist zunächst eine unverbindliche Vorschau und wird erst nach ausdrücklicher Bestätigung in das Aufgabenraster übernommen. Rohpunkte bleiben erhalten.
- Verknüpfte LEB-Kompetenznachweise werden nach einer bestätigten Bewertungsregeländerung zur erneuten fachlichen Prüfung markiert.
- `taskGroupId` und `dependsOnItemIds` können beim vollständigen ChatGPT-Import oder über einen isolierten Miniimport ergänzt werden. Unbekannte IDs, Selbstbezüge und Zyklen werden abgewiesen.
- Änderungen an Aufgaben mit abhängigen Teilaufgaben werden vor der Bestätigung sichtbar benannt.

Nachweise: `tests/korrektur-ergaenzungen-v3344.test.cjs`, `tests/korrekturdiagnose-v3338-browser.mjs` und der vollständige Browser-Smoke. Ein echter Firefox-UI-Lauf bleibt mangels installierter Firefox-Binary offen.
