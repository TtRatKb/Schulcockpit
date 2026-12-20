# Private LEB-Kompetenzmatrix V0.33.34

Die Funktion ist standardmäßig gesperrt und muss pro Kurs nach einer expliziten Geräte-/Schulfreigabe aktiviert werden. Sie verwendet ausschließlich stabile IDs aus der bestehenden privaten Klassenliste. Namen und Bewertungen werden nicht im normalen `state`, in Standard-Backups, Prompts oder Planungsexporten gespeichert.

Bewertungen liegen als eigener Datensatz im bestehenden privaten IndexedDB-Store. E, TE, NNE, offen, abwesend und nicht beurteilbar bleiben getrennt. Es gibt keine Vorbelegung und keine automatische Mittelung. Änderungen behalten die frühere Fassung. Backup, Wiederherstellung und Löschung betreffen nur die private Kompetenzmatrix; Klassenlisten und Klausurauswertungen bleiben erhalten.

## V0.33.79 — getrennte Nachweise, Nachprüfungen und LEB-Endbewertungen

Eigenständige Leistungsnachweise sind aus „Auswertung & Rückgabe“ nach Fachkurs erreichbar. Bestehende Arbeitsblätter bleiben unverändert nutzbar; neue Nachweisarten sind (digitale) Mappen, Unterrichtsbeobachtungen und sonstige Nachweise. Der Classtime-Import prüft das bekannte S-SESSION-XLSX-Schema, verlangt bestätigte Kompetenz- und Teilnehmerzuordnungen und speichert nur numerische Punkte und stabile lokale IDs im privaten LEB-Datensatz. Mehrere Fragen derselben Kompetenz werden nach erreichten/maximalen Punkten zusammengefasst; fehlende Werte führen nicht zu null Punkten oder einer endgültigen Einstufung. Reimport derselben Session im selben Katalog überschreibt keine Daten.

Die abschließende Einschätzung steht in einem eigenen privaten Feld `finalAssessmentsV3379`. Rechecks bleiben in `manualAssessmentsV3353` als einzelne datierte Einträge mit Korrekturhistorie. Frühere eigene Bewertungen bleiben sichtbar als historische Orientierung; sie werden nicht automatisch als endgültige LEB-Entscheidung übernommen. Die private Sicherung umfasst beide Felder und die Nachweise. Das normale Planungsbackup enthält weiterhin keine individuellen Bewertungen.
