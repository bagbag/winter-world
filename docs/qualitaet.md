# Qualitätsmaßstab

**Jemand schaut zu und sagt: „Schau mal, da hinten!“** Das verlangt in dieser Reihenfolge:

1. Aus der Ferne lockt etwas.
2. Beim Hinfahren geschieht dort etwas.
3. Aus der Nähe überrascht ein Detail.

## Was immer gilt

- **Ruhig, warm, humorvoll, auch für Kinder.** Eine Modellbahn im dunklen Bastelzimmer, kein Freizeitpark.
- **Der Tisch ist jederzeit fertig.** Halbes wird nicht gezeigt. Rohe Platte ist Absicht, eine Baulücke nicht.
- **Leben vor weiteren Bauten.** Ein Ort ist erst fertig, wenn Leute ihn benutzen.
- **Dicht und still im Wechsel.** Menschen an Orten bündeln, die Landschaft dazwischen ruhig halten, belebt durch Züge, Tiere und Licht.
- **Die Landschaft trägt das Fernbild.** Jede Region unterscheidet sich von oben in Grundfarbe, Relief und einem großen Alltagsgegenstand.
- **Innen so gut wie außen.** Räume bekommen gerichtetes Licht mit Schatten und dunklen Ecken, kein gleichmäßiges Glühen.
- **Maßstab** für Detail und Charme sind Weihnachtsmarkt und Geschenkefabrik.

## Bild prüfen

- Tag, Dämmerung und Nacht, aus 190, 60, 15 und 6 Einheiten Abstand, immer neben dem vorigen Stand.
- Nichts flackert, schwebt oder durchdringt sich. Nichts springt beim Heranfahren.
- Bei Stromausfall wird dunkel, was am Netz hängt, und nur das.
- Beschriftung ist lesbar und richtig geschrieben.
- Für die Augen genügen wenige gezielte Bilder. Lange Serien belegen nur die Plätze.

In der Entwicklungsfassung liegt alles Nötige unter `window.ww`: Welt `w`, Kamera `rig` (`rig.jump({ x, z, yaw, pitch, dist }, true)`), Uhr `w.hour`, `free()` für freie Kamera.

## Flächen am selben Platz

Zwei verschiedenfarbige Flächen in fast derselben Ebene flimmern, sobald sich die Kamera bewegt. `test/flaechen-*.test.ts` suchen sie an der fertigen Geometrie: Fahrzeuge, Figuren, Wichtel und was sie tragen, Bäume, Zimmer, Himmel, Stadt, Umland und Häuser, auch über Bauteilgrenzen hinweg. Die Meldung nennt Bauteil, Quellzeile, Ort, Größe und Abstand.

- **Beheben am Maß**, nicht mit `polygonOffset`: Was aufliegt, steht mindestens 4 mm vor (0,004 Einheiten), Schmales unter 5 cm mindestens 2 mm. Bündige Enden um 5 mm versetzen oder ineinanderstecken. In Reihen, die sich überlappen, jedes zweite Teil versetzen.
- **Was niemand sieht, zählt nicht**: Flächen im Inneren eines Körpers, unter dem Boden oder ohne freien Blick davor, gleiches Aussehen und Splitter. Woher der nötige Abstand kommt, steht am Anfang von `test/flaechen.ts`.
- **Auf links gedrehte Körper**: Läuft das Profil von `sweep` verkehrt herum, sieht man durch die Vorderseite auf das Innere. Der Prüfer behandelt solche Körper als durchsichtig, wie die Grafikkarte.
- **Unter dem Gelände** sieht die Kamera nur in die Geschenkefabrik (`hollows` in `camera/solids.ts`). Wer dort einen weiteren Raum öffnet, trägt ihn ein, sonst überspringt ihn der Prüfer.
- **Gemalte Muster** sieht der Prüfer nicht: Wellen, der helle Saum um die Eisschollen, Böden und Schnee entstehen erst im Shader auf einer einzigen Fläche. Eine gestrichelte Linie dort ist kein Streit um die Tiefe, sondern ein Muster mit einem Rand, der schmaler als ein Bildpunkt ist. Beheben im Shader, prüfen am Bild.
- **Nicht geprüft**: bewegte Teile in anderen als ihrer Ruhestellung, der Kater, das Taschentuch, die Haltestellentafel im Wagen, die gröbste Stufe von Figuren und Bäumen, Getragenes gegen den Körper, der es hält. Fernes flimmert während der Mitfahrt eher, weil dort die nahe Schnittebene dicht vor dem Auge liegt.

## Aufwand prüfen

- **Nahe Schatten entstehen in jedem Bild neu**, auf jeder Stufe (`test/schatten.test.ts`). Eine ältere Karte lässt Bewegtes Schatten auf sich selbst werfen, und Wände blinken.
- **Der nahe Schattenkasten sitzt um den Blickpunkt**, auch in der Höhe, und reicht in Nahaufnahmen nur 14 Einheiten weit. Wer eine Einstellung baut, sieht darum auch Schatten von Händen, Nasen und Hüten. Liegt einer im Gesicht oder auf dem Wichtigsten im Bild, zuerst die Uhrzeit der Einstellung ändern.
- **Kein Bildpunkt darf ungültig sein.** Ein einziger unendlicher oder negativer Wert blitzt über das Glühen als heller Hof auf. Darum gibt `Baker` jeder Ecke eine Normale (`test/tiles.test.ts`), und Farben und Normalen reisen als `centroid varying` zum Bildpunkt.
- **Die Tiefe läuft umgekehrt** (1 nah, 0 fern), wo der Browser es kann. Eigene Shader lesen sie über `linear` in `engine.ts`, Sichtkegel bekommen `reversedDepth` der Kamera, und gezeichnet wird nie mit einer nackten `THREE.Camera`.
- **Die automatische Stufe** (`view/stufe.ts`) behält einen Schritt nach unten nur, wenn er hilft. Ziel sind ruhige 30 Bilder je Sekunde: Darüber wird nie gesenkt, ab 28 gibt es Versuche nach oben.
  - Zäh ist, was im Mittel ohne das langsamste Zehntel unter 27 je Sekunde liegt. Klar unter 20 fällt die Entscheidung schon nach etwa 4 s.
  - Ist die tiefere Stufe nicht mindestens 15 % flüssiger, geht es zurück und in diesem Besuch nicht wieder hinunter: Dann liegt es nicht an dem, was wegfiel (Rechnen statt Zeichnen, gedeckelter Bildschirm). Zurück geht es im Schnitt oder in Ruhe, spätestens nach 10 s.
  - Hinauf geht es versuchsweise nach 20 ruhigen Sekunden (über 28 Bilder je Sekunde), im Schnitt oder bei ruhender Kamera; kommt 15 s lang keins von beiden, wie in der Tour, auch mitten im Bild. So kommt auch ein Gerät wieder hoch, das nur 30 zeigt. Ist die Stufe in diesem Besuch schon gefallen oder ein Versuch gescheitert, braucht es flotte Sekunden (über 50). Scheitert der Versuch, verdoppelt sich die Wartezeit, fällt die Stufe nach einem Versuch später wieder, wird sie achtmal so lang.
  - Stufe und Wartezeit bleiben drei Tage auf dem Gerät (`tischrand.stufe`), ein Versuch zählt bis zur Bewährung als gescheitert. Spätere Änderungen verlängern die Frist nicht, so heilt jede Fehleinschätzung von selbst. Wer eine andere Stufe wählt und zu „Automatisch“ zurückkehrt, löscht das Gemerkte, mit `?diagnose` und nach einem Bildverlust wird nichts gemerkt. Bilder, während derer noch vorbereitet wird, zählen nicht.
- **Eigene Einstellungen** (`Own` in `contract.ts`) nehmen je Reihe die Werte einer Stufe aus `QUALITY`, eine zweite Tabelle gibt es nicht. Neue Shader braucht nur ein Wechsel der Effekte. Die Reihen sind unabhängig: Höhere Auflösung zeichnet dieselben Teile schärfer, nicht mehr davon (`Engine.rows`; über der Stadt „Niedrig“ und „Voll“ mit Rest „Niedrig“ je 3,28 Millionen Dreiecke bei viermal so vielen Bildpunkten). Auf einem M5 Pro kostet die Auflösung am meisten: dort 9,5 auf 13,3 ms, jede andere Reihe allein höchstens 1,5 ms.
- **„Effekte: Wenige“ rechnet jeden Bildpunkt einfacher** (`leicht` in `QUALITY`, `view/fassung.ts`). Anlass war das Galaxy Tab S8: Dort kosten die Bildpunkte am meisten. Derselbe Shadertext enthält beide Fassungen, `#ifdef LEICHT` trennt sie. „Mittel“ und „hoch“ setzen nie einen Schalter, behalten ihr Bild und bereiten auch nichts davon vor: Die einfachen Shader und ihre Texturen entstehen erst, wenn jemand oder die Automatik zu „Wenige“ wechselt.
  - Es fehlen Relief (außer am Fels) und feines Korn, Glitzern, Halme und Spuren im Schnee, Werkstoffmuster außer Fugen und Brettern. Matt wird einfach beleuchtet, der Schatten dreimal statt fünfmal gefragt, Rauschen aus einer Tabelle gelesen. Einmal fragen reicht nicht, dann werfen Drähte gestrichelte Schatten.
  - Fels ist eine vorab gerechnete Kachel (`view/fels.ts`, zweite Lage der Rauschtextur, das Gelände hat nur noch einen Platz frei). Sie wird von Osten, Süden oder oben aufgelegt, je nach Neigung ein- oder zweimal gelesen: Eine einzige schräge Richtung zog an steilen Wänden Schlieren, glattes Rauschen allein sah aus wie Tarnmuster.
  - Gemessen auf einem M5 Pro bei vielen Bildpunkten, neu zu alt: Stadt 0,48, Markt 0,38, Tisch und Meer 0,64. Der Boden allein kostet je Bildpunkt 0,35 bis 0,46 (Meer und Tisch eingerechnet), Gebautes in Stadt und Markt 0,32 bis 0,47. Auf dem Tablet ist es noch nicht gemessen.
  - `GANZ` und `DRINNEN` nehmen `discard` heraus, solange kein Guckloch offen ist und die Kamera im Zimmer steht. Manche Grafikkarten verwerfen Verdecktes sonst erst nach dem Rechnen. Auf dem M5 Pro bringt das nichts Messbares.
  - Wer Bodenmuster oder Werkstoffe ändert, ändert beide Fassungen: `ground.ts` und `boden-leicht.ts`, in `surface.ts` beide Zweige.
- **Ein Wechsel der Effekte wird im Hintergrund vorbereitet** (`Engine.hole`): übersetzen, je ein Probedreieck, dann in einem Bild tauschen. Das dauert beim ersten Mal einige Sekunden, längstes Bild 0,1 bis 0,3 s. Die Zahl der Proben je Bildpunkt wechselt erst dabei mit, sonst stünde das Bild anderthalb Sekunden. Scheitert das Vorbereiten, wird trotzdem getauscht. Was three beim Übersetzen unterscheidet, gehört in `sort` (`engine.ts`), und was erst später in die Szene kommt, braucht dort ein verborgenes Muster (Zugfenster in `cabin/view.ts`): Sonst meldet die Entwicklungsfassung `Engine.warm`, und das Bild stockt.
- **Obergrenze der Bildpunkte** (`MOST` in `engine.ts`): Stufen 5,2 Millionen, „Voll“ 4K (8,3 Millionen) und über 5,2 Millionen nur zwei Abtastungen. Geschätzt sind das 430 und 490 MB. Die Leinwand hat keine eigene Tiefe, und die Ziele für Unschärfe und Verdeckung entstehen erst auf einer Stufe, die sie zeichnet. Mehr riskiert, dass der Browser die Grafik wegnimmt.
- **Die Stufe wechselt vor dem Zeichnen.** Eine neue Auflösung leert die Leinwand, danach gerufen blitzt ein schwarzes Bild auf.
- **Wie fein eine Stufe zeichnet**, steht als `fein` in `QUALITY` (`engine.ts`), was die Werte bedeuten, an `Fein` in `view/fein.ts`. Sie gelten je Bild. „Mittel“ und „hoch“ teilen sich einen Satz, dort fehlt nur, was man nicht sieht. „Niedrig“ lässt mehr weg, auch bei Bewegtem. Was zu sehen ist, wirft auf jeder Stufe Schatten: Eine eigene Grenze nach Schattenpunkten ließ sie beim Zoomen mit einem Schlag verschwinden, weil der Schattenkasten in Stufen wächst.
  - Bauteile liegen in jedem Netz vom größten zum kleinsten, Kleines am Ende der Liste fällt weg.
  - Seile, Kabel und Girlanden haben eine eigene Grenze (`leinen`), damit nichts zu schweben scheint. `findeLeinen` in `view/fein.ts` erkennt sie an der Form: dünn, rund und sehr lang, oder gleiche Stücke gleicher Farbe Ende an Ende, zusammen mindestens 3 Einheiten lang. Wer ein Seil anders baut, prüft es auf „niedrig“ aus der Ferne.
  - Auf allen Stufen entfällt, was außerhalb des Bildes liegt und auch keinen Schatten hineinwirft (`SunShadow.trifft`).
  - Weiter geht es auf „niedrig“ nicht unbemerkt: Ab `teile` 0,9 fehlen über der Stadt die Stützen der Seilbahn, bei 1,1 schwebt ein Laternenkopf, ab `ganz` 1 fehlt die rote Kirchentür. Gibt steiles Gelände früher nach als auf „mittel“ (`KANTE` in `terrain.ts`), schließt sich der Anschnitt der Geschenkefabrik.
- **Das Gelände** (`view/terrain.ts`) zeichnet Kacheln von 32 Einheiten, und wo eine davon nur stellenweise fein sein muss, Blöcke von 8. Die Fehlergrenze ist auf jeder Stufe dieselbe wie mit den alten Kacheln von 40 Einheiten.
  - Ränder zu gröberen Nachbarn rücken im Shader auf deren Ecken. Darum gibt es keine Schürzen mehr, die in Räume ragen oder Schattenpunkte auf den Boden werfen. Ob alles lückenlos ist und überall in der Grenze bleibt, rechnet `test/gelaende.test.ts` nach. Wer `cellOf` ändert, ändert es auch dort.
  - Der Schatten lässt Blöcke weg, die ganz zur Sonne zeigen: three zeichnet in die Schattenkarte nur abgewandte Flächen. Bekommt das Geländematerial eine eigene `shadowSide`, gilt das nicht mehr.
  - Gerechnet wird nur an Kacheln, bei denen sich etwas ändert. Steht die Kamera, kostet die Wahl so viel wie früher, in Fahrt rund 0,05 ms mehr (ungebremst, in Node gemessen).
  - Dreiecke Bild und Schatten zusammen auf „niedrig“ bei 1493x793: Stadt 506.000 → 149.000, Markt 79.000 → 10.000, Tisch 324.000 → 159.000, Fahrt 321.000 → 75.000. „Mittel“: Stadt 765.000 → 242.000, Tisch 543.000 → 234.000.
- **Kacheln, die nur Schatten ins Bild werfen**, zeichnet die Kamera nicht (`imBild` in `tiles.ts`). three prüfte mit der Kugel, am Markt waren das 95.000 Dreiecke.
- **Der Wald** (`view/forest.ts`) zeichnet nur Bäume, die ins Bild ragen, und nur Schatten, die hineinfallen. Geprüft wird je Baum, außer die ganze Zelle liegt im Bild.
  - Die Kugel eines Baums schließt Sturm, Schütteln und die hüpfende Mütze ein (`ausschlag`, `umriss`). Wer `SWAY` ändert, ändert sie mit. `test/wald.test.ts` rechnet jede Ecke nach.
  - Jeder Baum behält seinen Platz im Netz, solange er zu sehen ist. In der Fahrt geht so nur hinüber, wer kommt oder umzieht: 0,5 bis 7 statt 6 bis 46 KB je Bild. Zusammengeschoben wären es bis 79 KB.
  - Gleiche Ecken stehen nur einmal im Netz. Das spart je nach Gegend 15 bis 58 % der Eckenrechnungen, am meisten bei Streichhölzern, Laubbäumen und den Bäumen des Umlands, am wenigsten bei Stadttannen und Flaschenbürsten.
  - Dreiecke des Walds, Bild und Schatten, auf „niedrig“ bei 1280x720: Stadt 218.000 → 180.000, Markt 135.000 → 8.000, Gasse nah 193.000 → 69.000, Wald nah 74.000 → 20.000, Tisch unverändert 325.000. Die Rechenzeit je Bild bleibt gleich, und Bäume außerhalb des Bildes wechseln ihre Form sofort.
- **Nahdetails kommen in Häppchen** (`Tiles.work`). Bei vierfach gebremstem Prozessor dauert keins länger als etwa 7 ms, außer einem einzelnen `build` eines Orts: Das läuft am Stück, der größte braucht dann 45 ms. Große Orte deshalb in mehrere `places` teilen.
- **Budget je Areal** steht an seinem Grundstück in `plots.ts`. Was eine Region zwischen ihren Arealen baut, begrenzt `budget` in ihrem Plan, dort zählt der Test auch die Lampen. `test/budget.test.ts` zählt feste, nahe und bewegte Dreiecke nach (Bewegtes in feinster Stufe), auch in Regionen, die noch nicht eingeschaltet sind. Weihnachtsmarkt und Werkstatt bauen eigene Netze, dort greift nur die Grenze für Festes.
- **Eine höhere Grenze braucht einen Grund**, der neben ihr steht. Erst ausdünnen, was niemand sieht: runde Körper mit zu vielen Seiten, Kleinstes unter 0,05 Einheiten.
- **Aufrufe, Figuren und Rechenzeit** des Budgets prüft noch niemand automatisch, ebenso die Lampen der Areale.
- **Das Rechnen je Bild** bremst Handys mehr als die Bildpunkte. Gespart wird nur, was am Bild nichts ändert:
  - Sammelnetze stellen ihre Liste selbst zusammen (`sieben` in `fein.ts`) und entfallen, wenn kein Teil zu sehen ist. Nach einem Update von three zuerst `test/fein.test.ts` laufen lassen: Die Liste greift auf Inneres von `BatchedMesh` zu.
  - Was nur Schatten wirft, liegt auf einer eigenen Ebene (`nurSchatten`).
  - Gemessen am 1.1. auf „niedrig“, Prozessor vierfach gebremst, alt und neu abwechselnd. Bei 30 Bildern je Sekunde: Stadt 18,2 → 16,6 ms, Markt 14,7 → 13,2, Tisch 15,6 → 13,7, Fahrt 17,5 → 15,5, bei 15 Bildern 6 bis 10 % weniger. Der Rest verteilt sich auf viele kleine Posten; der größte verbliebene Hebel sind die rund 110 Aufrufe der Kacheln.
  - Verworfen: Areale und Figuren öfter aussetzen lassen, solange sich kaum etwas rührt. Das sparte noch einmal 3 bis 8 %, aber auf langsamen Geräten kam die Antwort auf einen Tipp später, und aus acht Bildern Pause wurde für die Areale ein Zeitsprung.
- **Tafeln und Schaltpult kosten wenige Aufrufe.** Aus der Ferne waren es am Tisch 32 von 273 für ein paar hundert Bildpunkte.
  - Gemalte Tafeln gehören auf einen Bogen (`Signs` in `signs.ts`): Areale über `site.sign`, Häuser, Trafos mit Tunneln und das Zimmer haben je einen eigenen. Wie stark Lampen eine Tafel beleuchten, steht an ihren Ecken und trennt keine Bögen. `sign()` mit eigenem Netz bleibt für die beiden leuchtenden Tafeln der Geschenkefabrik.
  - Jede Tafel beginnt auf einem Raster von 16 Punkten und hat einen Saum in ihrer Farbe. Unter 96 Punkten Höhe genügen 8, sonst verschwimmt über der Stadt der Rahmen am Bahnhof.
  - Ändert sich der Text im Lauf der Zeit, steht `wechselt` an der Tafel. Diese vier teilen sich einen kleinen Bogen: Ein neuer Aushang lädt 0,5 statt 2,1 Millionen Punkte hoch, ein Stempel 0,5 statt 4,2.
  - Tafeln verschwinden nicht mit der Entfernung, auch die der Häuser nicht mehr. Auf einem Bogen kosten sie nichts, und einen fehlenden Farbtupfer sieht man.
  - Am Pult liegt Festes in einem Netz, das nur auf „niedrig“ nach Größe ausdünnt (`graded`), Hebel und Lämpchen samt dem Schalter des Klebebandrads in einem Sammelnetz (`Movers` mit dem Material des Zimmers). Das bleibt auf jeder Stufe vollständig, sonst fehlten am Tisch die roten und gelben Tupfer.
  - Aufrufe des Hauptbilds auf „Niedrig“ bei 1280x720, 15 Uhr: Stadt 186 → 168, Markt 72 → 68, Tisch 273 → 241, Pult nah 61 → 47. Vierfach gebremst sank die Zeit für `render` in jedem Lauf um 0,1 bis 0,5 ms (Tisch 7,6 → 7,2, Stadt 6,6 → 6,2), das ganze Bild schwankt stärker als das. Texturen und Leinwände zusammen brauchen auf „Niedrig“ beim Aufbau höchstens 196 statt 187 MB, denn die Bögen kommen auf einmal statt nach und nach; ist alles einmal gesehen, sind es 189 statt 192.
- **Bildzeiten** misst `tools/measure.mjs`. Auf dem Rechner arbeitet oft ein zweites Projekt auf der Grafikkarte, einzelne Millisekunden sagen deshalb wenig. Es gilt:
  - Erster Beleg sind Dreiecke, Aufrufe und gezeichnete Bildpunkte. Sie sind genau.
  - Zeiten vergleicht nur `vergleich`: alter und neuer Stand im selben Lauf abwechselnd, mehrmals wiederholt. Genannt wird das Verhältnis neu zu alt, für das ruhigste Zehntel der Bilder und für die Mitte.
  - Derselbe Lauf zählt abweichende Bildpunkte. Wer beschleunigt, darf nichts Sichtbares ändern.
  - `--alone` hält alle anderen auf. Nur nehmen, wo es ohne nicht geht, etwa für die Startzeit.
  - Der Bodenshader ist der größte Posten: am Tisch und über der Stadt grob 45 % der GPU-Zeit (M5 Pro). Die Zahl stammt aus `EXT_disjoint_timer_query_webgl2` und ist unsicher, siehe unten. Vorbereitete Muster sind verworfen (`docs/offen.md`).
  - Die Zeitabfrage der Grafikkarte täuscht bei Dreiecken: Ohne Schattenbild meldete sie sogar mehr Zeit. Dafür zehn Bilder am Stück zeichnen, mit `readPixels` abwarten und das ruhigste Zehntel vieler verschränkter Proben vergleichen, immer mit einer unveränderten Kontrolle.
  - Ohne solche Messung wird keine Zeit behauptet. Telefone und Safari sind bisher nicht gemessen. Auf einem M5 Pro braucht die Tischansicht mit neun Gegenden, neben anderer Arbeit gemessen, in der Mitte rund 18 ms (mittel) und 20 ms (hoch, bei Tag), im ruhigsten Zehntel 14 und 16 ms. Schwächere Rechner liegen darüber.
- **Hochgeladen wird vor dem ersten Durchgang, und nur, was sich geändert hat** (`hochladen.ts`, gerufen in `Engine.render`). Grafikkarten in Telefonen zeichnen in Kacheln und müssten für jede Textur mitten im Bild unterbrechen; mit Kantenglättung verändert das sogar einzelne Bildpunkte.
  - Ein Sammelnetz hat für Schatten und Bild je eine Liste. Lagen, Farben und Knochen liegen nur von den Teilen auf der Grafikkarte, die einer der beiden zeigt, lückenlos hintereinander. Wer Nummern aus `getIndirectIndex` liest, meint diesen Platz und nicht die Nummer des Teils.
  - Texturen, die so lange leben wie die Seite und sich oft ändern, meldet `vorab` an. Ruht alles, geht von Listen, Lagen und Knochen nichts hinüber. Auf „Niedrig“ (1493x793) waren es je Bild in der Stadt 1257 KB, am Markt 1106, über dem Tisch 1038; seit auch die Innenräume nur Streifen schicken, sind es 134, 122 und 164.
  - Die Tabelle der Innenräume geht zeilenweise hinüber. Wer in `table` schreibt, ruft danach `zeile`. Ferne Räume kommen viertelweise am Stück dran, verstreut würde daraus wieder fast die ganze Tabelle.
  - Puffer, von denen nur ein Teil gilt (Rauch, Funken, Lampen, Fußspuren, Zähne der Reißverschlussbahn), melden mit `addUpdateRange` nur diesen. Dabei beachten: Länge 0 lädt alles; nach dem Anlegen bleibt die Liste stehen; was nicht im Bild ist, lädt nicht, die Liste wächst also; und was erst nach `Sky.update` funkt, muss noch in dieselbe Strecke. In der Stadt sind es damit 22 statt 77 KB, am Markt 34 statt 112.
  - Nicht gelohnt: Lagen von Verborgenem überspringen. Alle rund 1550 `updateMatrix` eines Bilds kosten ungebremst grob 0,1 ms, und `Movers` liest auch von Verborgenem, wie nah es ist.
  - Messen: `texSubImage2D` und `copyTextureToTexture` zählen und dabei auf `getRenderTarget()` achten. Während `main` gebunden ist, kommt nur, was zum ersten Mal ins Bild gerät.
- **`flat` nur für Werte, die an allen Ecken eines Dreiecks gleich sind.** `Engine` stellt die Grafikkarte auf die erste Ecke um (`WEBGL_provoking_vertex`), sonst belegt Safari vor WebKit 7626.1.17 Gigabytes: über der Stadt nach drei Sekunden 7,2 statt 0,85 GB (WebKit am Mac).
- **Jedes Ziel nur einmal anfassen.** `Engine.render` löscht `main` nicht selbst, das tut three nach dem Schatten. Reifenspuren zu sammeln lohnt nicht: Fast immer fährt ein Räumer, und seine Spur muss sofort da sein. Auch nicht, bis eine ins Bild kommt: In Stadt, Markt und Rundgang ist in jedem Bild eine frische zu sehen. Den Lampenschein malt `GroundMaps.shine` nur neu, wenn sich etwas Sichtbares ändert, am Tag also fast nie.

## Verhalten prüfen

- `test/sim.test.ts` (drei Tage, nur die Stadt) und `test/sim-*.test.ts` (je ein Tag, ganze Welt) suchen Zusammenstöße und Stillstand. Jede neue Regel für Züge, Autos oder Leute muss sie bestehen.
- Zwei gleiche Läufe liefern dasselbe Ergebnis.
- Wer einen Fehler behebt, zeigt ihn zuerst in einem Test, wenn er sonst unbemerkt zurückkäme.

Wie Prüfungen gestartet werden und warum nur vier zugleich laufen, steht in der [README](../README.md).
