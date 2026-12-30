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

## Der erste Tipp

Was auf einen Tipp antwortet, klingt beim ersten Mal: Fehlt die Aufnahme noch, lädt sie vor allen anderen, und die ganze Gruppe von Schlägen folgt mit gleichen Abständen, höchstens eine Sekunde zu spät (`GEDULD` in `scape.ts`). Was kein Tipp ist, etwa Schritte, Uhren und Glocken, bleibt dann aus, Folgen behalten ihre genauen Zeiten. Damit das selten vorkommt, holt `bank.ts` nach dem Einschalten still die Aufnahmen aus `antworten.ts`, gepackt knapp 4 MB; wer Daten spart, lädt nur, was er antippt. Ein neuer Klang für etwas zum Antippen gehört in diese Liste, `test/ton-erster.test.ts` prüft es.

## Feuerwerk

`feuerwerk.ts` setzt jede Rakete aus echten Aufnahmen zusammen: Abschuss, Pfeifen, Knall, Prasseln oder Funkenregen, Echo, Leute am Kai. In `feuerwerk` stehen erst drei tiefe, dann vier helle Knalle; jede Rakete mischt einen von jeder Sorte, damit es auch auf dem Handy wummst. Die Knalle laufen über den Weg `himmel` in `scape.ts`. Auf dem Weg `welt` nähme ihnen die Fernfärbung alles unter 220 Hz.

## Wer Musik macht

Es spielt immer nur einer, `Conductor` in `music.ts` sucht ihn aus. Radio und Karussellplatte hören mitten im Stück auf, sobald man Chor oder Kapelle auf der Bühne hört, ob gerufen oder nach Spielplan (`auftritt`). Nach Spielplan warten sie, bis Glocken und andere Musikanten fertig sind; wer sie ruft, hört sie gleich.

## Kleine Schauspiele am Tag

`schauspiele.ts` vertont Mütze, Schneeball, Seifenblase und Papierflieger (`sim/szenen.ts`), die Pfote am Rahmen steht bei der Katze in `kinds.ts`. Jeder Klang hängt an der Laufzeit des Schauspiels oder an seiner Bewegung. Wer später dazukommt, hört nichts nach.

## Ton der Folgen

`src/audio/film` begleitet erzählte Folgen. Der Erzähler ruft `sound.folge`: welche Einstellung beginnt, ob es dunkel ist, ob angehalten wurde, wann Schluss ist. Mehr erfährt der Ton nicht, alles Übrige liest er aus der gezeigten Welt.

- `szenen.ts`: welche Folge welchen Ton hat; eine Einstellung heißt `eilig/1.2`. Jede Folge hat ihre eigene Datei.
- `eilig.ts`: was zu jeder Einstellung klingt. Klänge hängen an ihrem Beginn oder an einem Ereignis danach, nie an Sekunden. Was dort nicht steht, schweigt, auch Glocken, Durchsagen und Gespräche. Ein neues Kapitel braucht dort seine Einstellungen und seinen `vorrat`.
- `weise.ts`: Herrn Eiligs Melodie. Sie bleibt immer vor dem Grundton hängen, nur `schliesse` führt sie bis zum Ende. Das ist die Pointe der Geschichte, darum gehört sie nicht ins Notenheft `scores.ts`.
- `uhren.ts`: die Uhren in seinem Schaufenster, verschieden oder alle im selben Takt.
- `platte.ts`: Karussellplatte, Chor, das Schnurren und das Schlaflied. Platte und Chor laufen über Schnitte weiter, nie zusammen. Geht der Strom aus, leiert die Platte aus. Das Schlaflied singt seine Strophe unter dem Schlussbild zu Ende; erst eine andere Welt beendet es.
- `hatschi.ts`, `huegel.ts`, `flieger.ts`, `stopp.ts`: dasselbe für die Folgen 2 bis 5, jede mit ihrer eigenen kleinen Melodie. Ein Kapitel ohne `vorrat` bleibt still. Was gerechnet wird und auf den Punkt kommen muss, etwa der Nieser, steht zusätzlich in `laute`.
- `stueck.ts`: spielt diese Melodien. Sie halten mitten im Ton an und gehen mit demselben Ton weiter, dürfen schneller und langsamer werden und ohne ihren letzten Ton auslaufen. Notiert sind sie in der Oktave ab c', wo Kinder singen; jede beginnt anders, darauf achtet `test/filmton.test.ts`.
- `grund.ts`: leiser Dauerklang unter einer Einstellung, wo in der Welt keine Quelle dafür steht, etwa Wind oder Feuer.
- `filmton.ts`: führt Regie und hält die Bausteine der Szenen bereit, etwa `einmal`, `einmalImKapitel`, `stufen`, `sobald` (jemand nimmt eine Haltung ein) und `gang` (Schritte). Damit klingt ein Augenblick genau einmal, auch wenn er mal vor und mal nach dem Schnitt liegt.

Seufzen, Gähnen, Schnarchen, ein verschlafenes „Hm?“, Fiepen, Luftholen, Niesen, Schniefen, Summen, ein Windstoß, das Geschenkband und der Pinsel sind gerechnet (`laut` und `summen` in `dsp.ts`), alles andere spielt mit den vorhandenen Aufnahmen. In Folge 1 schweigt in 4.3a das Schnarchen gut drei Sekunden nach dem Text: Dann rufen die Kinder. Er hebt kurz den Kopf, „Hm?“, und schläft weiter.
