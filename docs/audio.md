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

## Ton der Folgen

`src/audio/film` begleitet erzählte Folgen. Der Erzähler ruft `sound.folge`: welche Einstellung beginnt, ob es dunkel ist, ob angehalten wurde, wann Schluss ist. Mehr erfährt der Ton nicht, alles Übrige liest er aus der gezeigten Welt.

- `szenen.ts`: welche Folge welchen Ton hat; eine Einstellung heißt `eilig/1.2`. Jede Folge hat ihre eigene Datei.
- `eilig.ts`: was zu jeder Einstellung klingt. Klänge hängen an ihrem Beginn oder an einem Ereignis danach, nie an Sekunden. Was dort nicht steht, schweigt, auch Glocken, Durchsagen und Gespräche. Ein neues Kapitel braucht dort seine Einstellungen und seinen `vorrat`.
- `weise.ts`: Herrn Eiligs Melodie. Sie bleibt immer vor dem Grundton hängen, nur `schliesse` führt sie bis zum Ende. Das ist die Pointe der Geschichte, darum gehört sie nicht ins Notenheft `scores.ts`.
- `uhren.ts`: die Uhren in seinem Schaufenster, verschieden oder alle im selben Takt.
- `platte.ts`: Karussellplatte, Chor, das Schnurren und das Schlaflied. Platte und Chor laufen über Schnitte weiter, nie zusammen. Geht der Strom aus, leiert die Platte aus. Das Schlaflied singt seine Strophe unter dem Schlussbild zu Ende; erst eine andere Welt beendet es.
- `filmton.ts`: führt Regie und hält die Bausteine der Szenen bereit, etwa `einmal`, `einmalImKapitel` und `stufen`. Damit klingt ein Augenblick genau einmal, auch wenn er mal vor und mal nach dem Schnitt liegt.

Seufzen, Gähnen, Schnarchen, Fiepen, Summen, das Geschenkband und der Pinsel sind gerechnet (`laut` und `summen` in `dsp.ts`), alles andere spielt mit den vorhandenen Aufnahmen. In 4.3 schweigt das Schnarchen gut drei Sekunden nach dem Text: Dann rufen die Kinder.
