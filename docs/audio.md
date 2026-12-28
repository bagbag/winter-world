# Tonaufnahmen

`public/audio` und `src/audio/takes.ts` entstehen aus freien Originalaufnahmen. `tools/audio` baut beides neu. Das braucht nur, wer einen Klang ändert oder hinzufügt.

- `quellen.json`: je Quelle Titel, Urheber, Seite und Lizenz, je Aufnahme die Adresse. Die Originale liegen nicht im Projekt.
- `rezept.mjs`: welche Stelle welcher Aufnahme zu welchem Klang wird. Die Felder erklärt der Kopf der Datei.

## Neu bauen

1. Einen Arbeitsordner außerhalb des Projekts anlegen und starten:
   `npm run -s browser -- node tools/audio/bauen.mjs <Arbeitsordner>`
2. Der erste Lauf nennt alle fehlenden Aufnahmen mit Adresse. Sie kommen nach `<Arbeitsordner>/quellen`, benannt wie angegeben und mit ihrer Endung, Archive entpackt in einen Ordner dieses Namens.
3. Denselben Befehl wiederholen, bis er die Zahl der Klänge meldet. Ein Lauf endet nach zehn Sekunden und macht beim nächsten Mal weiter. Von Grund auf sind es etwa fünfzehn.

Erst der letzte Lauf schreibt ins Projekt. Mit einem zweiten Ordner als Ziel lässt sich das Ergebnis vorher ansehen. Eine andere Chromium-Fassung kodiert etwas anders: Dann ändern sich Dateien und Prüfsummen, obwohl der Klang derselbe ist.

## Neuer Klang

Aufnahme und Quelle in `quellen.json` eintragen, Rezept schreiben, neu bauen, dann den Namen in `src/audio` oder in der `sound.ts` eines Areals verwenden. Erlaubt sind gemeinfreie Aufnahmen, CC0 und CC BY. Die Oberfläche liest `SOURCES` für „Mitwirkende“, damit die Namensnennung stimmt.

`erste` in `quellen.json` heißt: Nur so viele Bytes vom Anfang der Datei werden gelesen. `bis` ist die Höchstdauer in Sekunden, sonst gelten 120.
