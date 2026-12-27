# Vorstandsetage

Arbeitsoberfläche für ein Team aus acht KI-Rollen, gebaut als Claude Artifact. Kein Build-Schritt, keine Abhängigkeiten zur Laufzeit.

| Datei | Aufgabe |
|---|---|
| `js/team.js` | Die acht Rollen: Auftrag, Methode, Stil, Prüfmaßstab, Grenzen |
| `js/kern.js` | Reine Logik: Kontexte, Budgets, Reihenfolge, Punktekonto (ohne Browser testbar) |
| `js/zustand.js` | Zustand und privater, dauerhafter Speicher |
| `js/motor.js` | Einziger Weg zum Modell: Warteschlange, Abbruch, Prüfung, Sitzungen |
| `js/ansichten.js`, `js/app.js` | Ansichten und Bedienung |
| `render/hq.py`, `render/bilder.py` | Blender-Szene der Etage und Bildverkleinerung |

## Prüfen

```
node --test tests/*.test.mjs     # Logik
node tests/e2e.cjs [Bildordner]  # Oberfläche in Chromium, mit nachgebauter Claude-Umgebung
```

`tests/umgebung.js` ersetzt Claude nur im Test. Echte Modellantworten prüfen diese Tests nicht.

## Grenzen

- Agenten arbeiten nur, solange die Seite offen ist.
- Nach außen passiert nichts: keine E-Mails, Käufe oder Veröffentlichungen.
- Das Punktekonto ist in der Oberfläche unveränderlich, nicht auf Datenbankebene.
