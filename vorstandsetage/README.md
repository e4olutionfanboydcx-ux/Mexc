# Kontrollzentrum

Arbeitsoberfläche für ein Team aus KI-Agenten, gebaut als Claude Artifact. Kein Build-Schritt, keine Abhängigkeiten zur Laufzeit. Das Datenformat heißt aus der ersten Fassung weiter `vorstandsetage`.

## Denker und Arbeiter

Acht Denker, jeder mit bis zu fünf Arbeitern. Ein Auftrag läuft in drei Schritten:

1. Der Denker zerlegt ihn in Teilaufträge.
2. Die Arbeiter (Sucher, Rechner, Prüfer, Schreiber, Ordner) erledigen sie gleichzeitig oder in vorgegebener Reihenfolge.
3. Der Denker prüft die Lieferungen und urteilt. Fällt ein Arbeiter aus, benennt er die Lücke.

Denker laufen auf der stärksten Modellstufe, Arbeiter auf der schnellen. Bestimmte Modelle lassen sich in den Einstellungen festlegen.

Dasselbe Team gibt es für Claude Code in `../.claude`: `agents/denker-*.md`, `agents/arbeiter-*.md` und der Befehl `/stadt [Ziel]`. Ein Test hält beide Fassungen zusammen.

| Datei | Aufgabe |
|---|---|
| `js/team.js` | Die acht Denker |
| `js/arbeiter.js` | Die fünf Arbeiter, ihre Kontexte und das Rechenwerkzeug |
| `js/kern.js` | Reine Logik: Kontexte, Budgets, Reihenfolge, Punktekonto (ohne Browser testbar) |
| `js/zustand.js` | Zustand und privater, dauerhafter Speicher |
| `js/motor.js` | Einziger Weg zum Modell: Warteschlange, Arbeiter, Weitergabe, Abbruch, Sitzungen |
| `js/hirn.js`, `js/orte.js` | Gehirn: zeigt die echte Aufgabenliste, ruht ohne Arbeit |
| `js/ansichten.js`, `js/app.js` | Ansichten und Bedienung |
| `render/gehirn.py`, `render/ebenen.py` | Blender-Modell des Gehirns und seine Bildebenen |

## Prüfen

```
node --test tests/*.test.mjs              # Logik
node tests/e2e.cjs [Bildordner] [Filter]  # Oberfläche in Chromium, mit nachgebauter Claude-Umgebung
```

`tests/umgebung.js` ersetzt Claude nur im Test. Echte Modellantworten prüfen diese Tests nicht.

## Grenzen

- Agenten arbeiten nur, solange die Seite offen ist.
- Nach außen passiert nichts: keine E-Mails, Käufe oder Veröffentlichungen.
- Das Punktekonto ist in der Oberfläche unveränderlich, nicht auf Datenbankebene.
