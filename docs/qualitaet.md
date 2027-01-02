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

**Stand, gezählt um 15 Uhr am gebauten Stand** (`npm run masken`, dann `npm run build -- --base=./`), sobald alle Listen für Verdecktes da sind. Tausend Dreiecke in Bild und nahem Schatten, einzelne Zeichnungen in beiden zusammen, dazu alle Texturen und Zeichenpuffer in MB nach der Fahrt über alle Blicke:

| | Stadt | Markt | Tisch | Bildspeicher |
|---|---|---|---|---|
| Telefon 440x752, „niedrig“ | 709 + 356, 1.433 | 438 + 276, 857 | 644 + 295, 1.260 | 144 |
| Telefon 440x752, „mittel“ | 940 + 451, 1.558 | 507 + 306, 878 | 1.067 + 440, 2.168 | 230 |
| Telefon 440x752, „hoch“ | 988 + 623, 1.618 | 517 + 315, 879 | 1.168 + 542, 2.289 | 425 |
| Tablet 1280x800, „niedrig“ | 1.033 + 438, 1.629 | 573 + 303, 785 | 1.074 + 474, 1.814 | 154 |
| Tablet 1280x800, „mittel“ | 1.242 + 535, 1.717 | 579 + 310, 800 | 1.792 + 710, 2.935 | 277 |
| Tablet 1280x800, „hoch“ | 1.325 + 715, 1.773 | 581 + 309, 794 | 2.029 + 857, 3.101 | 539 |

Blicke: Stadt `0, 6`, Neigung 0,55, Abstand 190; Markt `-12, 4`, 0,62, 45; Tisch `0, 0`, 0,75, 800. Telefon mit Dichte 3, Tablet mit 2. Wer etwas Größeres ändert, zählt neu und ersetzt die Tabelle. Zeiten entscheiden die echten Geräte mit `?diagnose`.

### Bild und Stufen

- **Nahe Schatten entstehen in jedem Bild neu**, auf jeder Stufe (`test/schatten.test.ts`). Eine ältere Karte lässt Bewegtes Schatten auf sich selbst werfen, und Wände blinken.
- **Der nahe Schattenkasten sitzt um den Blickpunkt**, auch in der Höhe, und reicht in Nahaufnahmen nur 14 Einheiten weit. Wer eine Einstellung baut, sieht darum auch Schatten von Händen, Nasen und Hüten. Liegt einer im Gesicht oder auf dem Wichtigsten im Bild, zuerst die Uhrzeit der Einstellung ändern.
- **Ein neues Schattenbild entsteht sofort auf der Grafikkarte** (`sunMap` in `shadows.ts`), nicht erst beim ersten Zeichnen. Sonst setzt three ein gewöhnliches Bild ein, und WebGL verwirft jeden Aufruf, der Schatten liest („Mismatch between texture format and sampler type“).
- **Kein Bildpunkt darf ungültig sein.** Ein einziger unendlicher oder negativer Wert blitzt über das Glühen als heller Hof auf. Darum gibt `Baker` jeder Ecke eine Normale (`test/tiles.test.ts`), und Farben und Normalen reisen als `centroid varying` zum Bildpunkt.
- **Die Tiefe läuft umgekehrt** (1 nah, 0 fern), wo der Browser es kann. Eigene Shader lesen sie über `linear` in `engine.ts`, Sichtkegel bekommen `reversedDepth` der Kamera, und gezeichnet wird nie mit einer nackten `THREE.Camera`.
- **Die automatische Stufe** (`view/stufe.ts`) behält einen Schritt nach unten nur, wenn er hilft. Ziel sind ruhige 30 Bilder je Sekunde: Darüber wird nie gesenkt, ab 28 gibt es Versuche nach oben.
  - Zäh ist, was im Mittel ohne das langsamste Zehntel unter 27 je Sekunde liegt. Klar unter 20 fällt die Entscheidung schon nach etwa 4 s.
  - Ist die tiefere Stufe nicht mindestens 15 % flüssiger, geht es zurück und in diesem Besuch nicht wieder hinunter: Dann liegt es nicht an dem, was wegfiel (Rechnen statt Zeichnen, gedeckelter Bildschirm). Zurück geht es im Schnitt oder in Ruhe, spätestens nach 10 s.
  - Hinauf geht es versuchsweise nach 20 ruhigen Sekunden (über 28 Bilder je Sekunde), im Schnitt oder bei ruhender Kamera; kommt 15 s lang keins von beiden, wie in der Tour, auch mitten im Bild. So kommt auch ein Gerät wieder hoch, das nur 30 zeigt. Ist die Stufe in diesem Besuch schon gefallen oder ein Versuch gescheitert, braucht es flotte Sekunden (über 50). Scheitert der Versuch, verdoppelt sich die Wartezeit, fällt die Stufe nach einem Versuch später wieder, wird sie achtmal so lang.
  - Stufe und Wartezeit bleiben drei Tage auf dem Gerät (`tischrand.stufe`), ein Versuch zählt bis zur Bewährung als gescheitert. Spätere Änderungen verlängern die Frist nicht, so heilt jede Fehleinschätzung von selbst. Wer eine andere Stufe wählt und zu „Automatisch“ zurückkehrt, löscht das Gemerkte, mit `?diagnose` und nach einem Bildverlust wird nichts gemerkt. Bilder, während derer noch vorbereitet wird, zählen nicht.
- **Eigene Einstellungen** (`Own` in `contract.ts`) nehmen je Reihe die Werte einer Stufe aus `QUALITY`, eine zweite Tabelle gibt es nicht. Neue Shader brauchen die Effekte und eine Auflösung, mit der sich die Zahl der Proben je Bildpunkt ändert. Die Reihen sind unabhängig: Was an Teilen gezeichnet wird, hängt an `reihen` (`Engine.rows`), nicht an der Auflösung. Wer `pixel` ändert, bekommt dieselben Dreiecke.
- **Die Stufe wechselt vor dem Zeichnen.** Eine neue Auflösung leert die Leinwand, danach gerufen blitzt ein schwarzes Bild auf.
- **Ein Wechsel der Effekte oder der Probenzahl wird im Hintergrund vorbereitet** (`Engine.hole`): übersetzen, je ein Probedreieck, dann in einem Bild tauschen. Die Zahl der Proben je Bildpunkt wechselt erst dabei mit, sonst stünde das Bild anderthalb Sekunden. Scheitert das Vorbereiten, wird trotzdem getauscht. Was three beim Übersetzen unterscheidet, gehört in `sort` (`engine.ts`), und was erst später in die Szene kommt, braucht dort ein verborgenes Muster (Zugfenster in `cabin/view.ts`): Sonst meldet die Entwicklungsfassung `Engine.warm`, und das Bild stockt.

### Bildpunkte

- **„Effekte: Wenige“ rechnet jeden Bildpunkt einfacher** (`leicht` in `QUALITY`, `view/fassung.ts`), denn auf Tablets kosten die Bildpunkte am meisten. Derselbe Shadertext enthält beide Fassungen, `#ifdef LEICHT` trennt sie. „Mittel“ und „hoch“ setzen davon nur `HEIL`.
  - Es fehlen Relief (außer am Fels) und feines Korn, Glitzern, Halme und Spuren im Schnee, Werkstoffmuster außer Fugen und Brettern. Matt wird einfach beleuchtet, Rauschen aus einer Tabelle gelesen. Der Schatten wird dreimal statt fünfmal gefragt; einmal reicht nicht, dann werfen Drähte gestrichelte Schatten.
  - Fels ist eine vorab gerechnete Kachel (`view/fels.ts`, zweite Lage der Rauschtextur, das Gelände hat nur noch einen Platz frei). Sie wird von Osten, Süden oder oben aufgelegt, je nach Neigung ein- oder zweimal gelesen: Eine einzige schräge Richtung zog an steilen Wänden Schlieren, glattes Rauschen allein sah aus wie Tarnmuster.
  - `DRINNEN` nimmt der Zimmerhülle (`view/parlor.ts`) das `discard`, solange die Kamera im Zimmer steht. Manche Grafikkarten verwerfen Verdecktes sonst erst nach dem Rechnen (nicht belegt).
  - Gelände ohne Schnitte (`HEIL`) zeichnet auf jeder Stufe ein Shader ohne `discard`: Über der Stadt füllt solches Gelände mehr als das halbe Bild. Auf „niedrig“ gibt es noch einen kürzeren für Kacheln ohne Gegend mit eigenem Boden (`STADT`, Liste `GEGENDEN` in `floors.ts`). `Terrain` entscheidet je Kachel; wo eine Gegend hereinragt, gilt der längere.
  - Wer Bodenmuster oder Werkstoffe ändert, ändert beide Fassungen: `ground.ts` und `boden-leicht.ts`, in `surface.ts` beide Zweige.
- **Gelesen wird nur, was man sieht**, auf jeder Stufe. Nah- und Fernkarte liest der Shader nur dort beide, wo sie überblenden (`bemalung` in `ground.ts`, `lightAt` in `material.ts`), Straßenschnee und Asphaltkorn nur auf der Straße, Rauschen am Wandfuß nur an Wänden. In einer Verzweigung braucht jeder Zugriff vorher gerechnete Ableitungen (`textureGrad`, `textureLod`), sonst entsteht an ihrem Rand ein Saum.
- **Bäume kennen weder Räume noch Tunnel** (`draussen` in `material.ts`, `test/wald.test.ts`). Wer einen Baum in ein Haus oder einen Tunnel stellt, gibt ihm ein anderes Material.
- **„Effekte: Wenige“ rechnet Bild und Glühen mit vier Byte je Bildpunkt** (`schmal` in `QUALITY`, R11G11B10F), sonst mit acht. Blau stuft gröber ab. An Himmel, Nebel, Rauch, Nacht und Dämmerung ist davon bei vierfachem Kontrast nichts zu sehen, ab zehnfachem kommen Stufen. Wo die Grafikkarte das Format nicht beschreiben kann, bleibt das breite. three liest es nicht zurück: Die Wache gegen ein schwarzes Bild (`Engine.probe`) kopiert sich die Mitte deshalb, und die kleinste Stufe des Glühens bleibt breit.
- **Schärfe geht vor Effekten** (`QUALITY`, `pixels` und `proben` in `engine.ts`). „Hoch“ zeichnet 2 Punkte je CSS-Pixel, „niedrig“ einen. „Mittel“ zeichnet 1,25, in kleinen Fenstern 1,6 bis 1,8, wenn es zusammen unter 1,1 Millionen Punkten bleibt (`KLEIN`): So wird ein Telefon schärfer, ein Tablet nicht langsamer. Dazwischen gibt es nichts, sonst zahlte ein großes Telefon mehr Punkte und die volle Kantenglättung.
  - Feine Bildpunkte ersetzen Kantenglättung: Ab 1,6 Punkten je CSS-Pixel halb so viele Proben, ab 2,5 ein Viertel, also keine.
  - Die Unschärfe rechnet in halber Auflösung, Scharfes nimmt `final` aus dem vollen Bild. Der Hof des Glühens wächst mit der Punktdichte mit, sonst würde er auf feinen Bildschirmen schmaler.
- **Obergrenze der Bildpunkte** (`MOST` in `engine.ts`): Stufen 5,2 Millionen, „Voll“ 4K (8,3 Millionen) und über 5,2 Millionen nur zwei Abtastungen. Die Leinwand hat keine eigene Tiefe, und die Ziele für Unschärfe und Verdeckung entstehen erst auf einer Stufe, die sie zeichnet. Mehr riskiert, dass der Browser die Grafik wegnimmt.
- **Schleifen im Shader brauchen eine feste Obergrenze** und brechen darin ab (Lampen in `interior.ts`). Stand die Grenze erst im Bild fest, rechnete Metal den ganzen Shader langsamer, auch ohne Raum im Bild.
- **Kacheln reichen Ort und Normale nur einmal weiter** (`packed` in `material.ts`): Sie stehen unverschoben, Netz und Welt sind dasselbe. Wer so ein Netz verschiebt, verschiebt seine Muster mit.

### Dreiecke

- **Wie fein eine Stufe zeichnet**, steht als `fein` in `QUALITY` (`engine.ts`), was die Werte bedeuten, an `Fein` in `view/fein.ts`. Sie gelten je Bild. „Mittel“ und „hoch“ teilen sich einen Satz, dort fehlt nur, was man nicht sieht. „Niedrig“ lässt mehr weg, auch bei Bewegtem.
  - Bauteile liegen in jedem Netz vom größten zum kleinsten, Kleines am Ende der Liste fällt weg.
  - Auf allen Stufen entfällt, was außerhalb des Bildes liegt und auch keinen Schatten hineinwirft (`SunShadow.trifft`). Was nur Schatten ins Bild wirft, zeichnet die Kamera nicht (`imBild` in `tiles.ts`).
  - Seile, Kabel und Girlanden haben eine eigene Grenze (`leinen`), damit nichts zu schweben scheint. `findeLeinen` in `view/fein.ts` erkennt sie an der Form: dünn, rund und sehr lang, oder gleiche Stücke gleicher Farbe Ende an Ende, zusammen mindestens 3 Einheiten lang. Wer ein Seil anders baut, prüft es auf „niedrig“ aus der Ferne.
  - Weiter geht es auf „niedrig“ nicht unbemerkt: Ab `teile` 0,9 fehlen über der Stadt die Stützen der Seilbahn, bei 1,1 schwebt ein Laternenkopf, ab `ganz` 1 fehlt die rote Kirchentür. Gibt steiles Gelände früher nach als auf „mittel“ (`KANTE` in `terrain.ts`), schließt sich der Anschnitt der Geschenkefabrik.
- **Was von den Kacheln niemand sehen kann, entfällt** (`view/masken.ts`): Rückwände, Böden, was hinter anderem steckt, und ebenso, was im Schatten von anderem liegt. `npm run masken` rechnet das je Kachel vor, das Gerät lädt die Pakete (zusammen rund 1,5 MB) nach dem ersten Bild, die nächsten zuerst. Fehlt eines oder passt es nicht, zeichnet die Kachel wie gebaut.
  - Maßstab ist das gebaute Bild: höchstens ein halber Bildpunkt daneben. Vier Stufen je nach Abstand, im Schatten ebenso viele, jede für Vormittag, Nachmittag und Mond.
  - Zwei Netze auf denselben Ecken: das gebaute und eines nur mit dem, was bleibt (`Fassung`). Ihre Zellen teilen sich neu nach dem, was bleibt, auf „niedrig“ feiner (`zelle` in `QUALITY`). Feiner als dort kostet mehr Zeichnungen als vorher.
  - Zusammen brauchen sie unter 20 MB. Liegen über 8 MB auf der Grafikkarte, geht die am längsten unbenutzte Liste. Ohne Pakete bleiben rund 3 MB für die Nummern der Bauteile.
  - Bewegtes, Areale mit eigenem Netz und das Zimmer haben keine Masken.
  - **Was zusammen ein Muster ergibt, zählt als Ganzes** (`Geo.alsGanzes`): Fachwerk und das Gitter eines Auslegers bleiben oder fehlen gemeinsam und werfen auch gemeinsam Schatten. Für Bewegtes ist das der einzige Weg dorthin, so bei Hafenkran, Fischkran und Pinzette; am Kran im Bauhof steht der Ausleger fest.
- **Schatten ohne Maske wirft auf jeder Stufe nur, was mindestens einen halben Schattenpunkt dick ist** (`kleinsterWerfer` in `fein.ts`), also Bewegtes und Kacheln, deren Paket noch fehlt. Der Punkt zählt dafür so, als wüchse der Schattenkasten stetig (`punkt` in `shadows.ts`). Der Kasten wächst in Stufen von einem Viertel: Nach dem wirklichen Punkt verschwänden beim Zoomen viele Schatten mit einem Schlag (`test/fein.test.ts`). Auf „niedrig“ erscheinen Schatten von Zaunlatten und Gittern aus der Ferne deshalb erst mit dem Paket.
- **Festes zerfällt in Zellen** (`view/zellen.ts`), in Kacheln wie in Arealen und im Zimmer. Was mehr als 36.000 Ecken hat, teilt sich nach dem Ort seiner Teile in Viertel, Großes (ab 0,7) und Leinen getrennt vom Übrigen. Bild und Schatten nehmen je nur die Zellen, die sie brauchen, und ein einziger Aufruf zeichnet die Stücke (`Streckennetz` in `strecken.ts`).
  - Wie klein etwas sein darf, misst ein Abstand für die ganze Kachel: Von jeder Zelle aus gemessen, verlor ein Haus über der Stadt sein Fachwerk.
  - Kleinere Zellen sparen Dreiecke und kosten Zeichnungen, die WebKit einzeln nachbildet. Mit 18.000 Ecken wären es am Tisch fast dreimal so viele Zeichnungen für fast gleich viele Dreiecke. Lücken zwischen zwei Stücken mitzuzeichnen spart fast keine Zeichnung und zeigt Kleinkram, der fehlen soll.
  - Das Zimmer hat je Wand ein Netz. Als ein einziges stand es immer im Bild.
  - `test/aufwand.test.ts` zählt ohne Browser nach, was Festes an vier Blicken kostet. Wer dort anstößt, zeichnet etwas außerhalb des Bildes oder feiner als sichtbar, oder hat viel gebaut. three selbst läuft dort nicht mit: Ob es `Streckennetz` nach einem Update noch wie ein `BatchedMesh` zeichnet, zeigt nur ein Blick in den Browser.
- **Einzelne Teile zu vergröbern ist verworfen:** Aus der Ferne spart es auf „niedrig“ 10 bis 17 % der Dreiecke, aber was eng aufeinanderliegt, versinkt ineinander. Die Farbringe der Kessel an der Ladestation verschwanden.
- **Das Gelände** (`view/terrain.ts`) zeichnet Kacheln von 32 Einheiten, und wo eine davon nur stellenweise fein sein muss, Blöcke von 8.
  - Ränder zu gröberen Nachbarn rücken im Shader auf deren Ecken, Schürzen braucht es nicht. Ob alles lückenlos ist und überall in der Grenze bleibt, rechnet `test/gelaende.test.ts` nach. Wer `cellOf` ändert, ändert es auch dort.
  - Der Schatten lässt Blöcke weg, die ganz zur Sonne zeigen: three zeichnet in die Schattenkarte nur abgewandte Flächen. Bekommt das Geländematerial eine eigene `shadowSide`, gilt das nicht mehr.
- **Der Wald** (`view/forest.ts`) zeichnet nur Bäume, die ins Bild ragen, und nur Schatten, die hineinfallen. Geprüft wird je Baum, außer die ganze Zelle liegt im Bild.
  - Schatten wirft immer dieselbe Form, die ferne ohne Schneesaum und Wölbung (`schlicht` an `TreeShape`), im Umriss höchstens 0,13 Einheiten anders (`test/wald.test.ts`).
  - Die Kugel eines Baums schließt Sturm, Schütteln und die hüpfende Mütze ein (`ausschlag`, `umriss`). Wer `SWAY` ändert, ändert sie mit. `test/wald.test.ts` rechnet jede Ecke nach.
  - Jeder Baum behält seinen Platz im Netz, solange er zu sehen ist. In der Fahrt geht so nur hinüber, wer kommt oder umzieht; zusammengeschoben wäre es ein Vielfaches.
- **Budget je Areal** steht an seinem Grundstück in `plots.ts`. Was eine Region zwischen ihren Arealen baut, begrenzt `budget` in ihrem Plan, dort zählt der Test auch die Lampen. `test/budget.test.ts` zählt feste, nahe und bewegte Dreiecke nach (Bewegtes in feinster Stufe), auch in Regionen, die noch nicht eingeschaltet sind. Weihnachtsmarkt und Werkstatt bauen ihre Kleinigkeiten als eigene Netze, für die greift nur die Gesamtgrenze. Aufrufe, Figuren, Rechenzeit und die Lampen der Areale prüft noch niemand automatisch.
- **Eine höhere Grenze braucht einen Grund**, der neben ihr steht. Erst ausdünnen, was niemand sieht: runde Körper mit zu vielen Seiten, Kleinstes unter 0,05 Einheiten.

### Rechnen je Bild

Es bremst Handys mehr als die Bildpunkte. Gespart wird nur, was am Bild nichts ändert.

- **In Ruhe bleibt die Auswahl.** Kacheln, Gelände und Wald wählen erst neu, wenn der Blick, die Stufe oder ein Schattenpunkt sich ändert oder die Sonne sich um 0,15 Grad gedreht hat (`SunShadow.stand`, `Gewählt` in `fein.ts`). Was noch erscheint oder die Form wechselt, wählt weiter in jedem Bild, ebenso jede Fahrt. In Sammelnetzen (`sammelnetz`) gilt dasselbe je Teil: Gefragt wird nur nach dem, was sich bewegt hat. Leute (`folk.ts`) fragen weiter jedes Mal.
- **Kacheln fahren im Zug** (`Streckenzug` in `strecken.ts`). three stellt Material, Licht und Schatten nur einmal ein, danach wechseln bloß die Ecken. Die Zahl der Aufrufe bleibt, aber für three ist es ein Netz.
  - Ein Netz darf mit, sobald three es einmal gezeichnet hat. Wer Kacheln ein zweites Material oder eine eigene Lage gibt, braucht dafür einen zweiten Zug. Der Zug verlässt sich darauf, dass three nach dem Zeichnen Shader und Ecken eingestellt lässt; das prüft `test/streckenzug.test.ts`, nach einem Update von three zuerst laufen lassen.
  - Die Reihenfolge im Zug ist die von three, von vorn nach hinten (`View.tiefe`). In anderer Reihenfolge flimmern Flächen, die genau aufeinander liegen.
- Sammelnetze stellen ihre Liste selbst zusammen (`sieben` in `fein.ts`) und entfallen, wenn kein Teil zu sehen ist. Nach einem Update von three zuerst `test/fein.test.ts` laufen lassen: Die Liste greift auf Inneres von `BatchedMesh` zu.
- **Was weder zu sehen ist noch ins Bild schattet, wird nicht gestellt.** Von Leuten entfällt dann, was sie tragen, von Fahrzeugen jedes Teil (`dabei` in `fein.ts`); ihr Licht, ihr Dampf, ihr Weg und ihre Tiere gelten weiter.
- Was nur Schatten wirft, liegt auf einer eigenen Ebene (`nurSchatten`).
- Zeichnet ein Material mehrere Arten von Netz (einzelne, Sammelnetz, Exemplare, Exemplare mit eigenen Farben), sucht three seinen Shader in jedem Bild neu. Bewegtes hat deshalb je Art ein eigenes (`matMoving`, `matMovingBatch`, `matMovingInstanced`). Einige gemischte bleiben, etwa `matTree` und `matStatic`. Dasselbe kostet das Glas an Bahnhof und Schule, das three in zwei Zügen zeichnet. `forceSinglePass` spart das, ändert am Bahnhof aber das Bild.
- Äste ohne eigenes Netz hängen nicht in der Szene (`stutze` in `scenery.ts`), sonst geht three sie in jedem Bild zweimal durch. Was daraus für Areale folgt, steht an `View` in `contract.ts`.
- Verworfen: Areale und Figuren öfter aussetzen lassen, solange sich kaum etwas rührt. Auf langsamen Geräten kam die Antwort auf einen Tipp später, und aus acht Bildern Pause wurde für die Areale ein Zeitsprung.

### Laden

- **Der Start misst sich an der Zeit bis zum Startknopf** und am längsten Stück, in dem der Browser nicht malen kann. Lang am Stück sind noch die Areale und das Auswerten des Programms. Was beim Aufbau viele Ecken anfasst, kommt ohne ein Objekt je Ecke aus: `kasten`, `kugel` und `kastenBei` in `view/huelle.ts` rechnen dasselbe wie three.
- **Schriften sind vor der ersten Tafel geladen** (`view/schriften.ts`). Der Start wartet höchstens 3 s darauf (`FRIST`), sonst hielte ihn eine hängende für immer auf (`test/schriften.test.ts`). `malNach` malt nur dann ein zweites Mal, wenn doch eine fehlte.
- **Nahdetails kommen in Häppchen** (`Tiles.work`) von wenigen Millisekunden, außer einem einzelnen `build` eines Orts: Das läuft am Stück. Große Orte deshalb in mehrere `places` teilen.

### Bildspeicher

- **Wie fein ein Bild im Speicher liegt**, folgt daraus, was man darauf erkennen muss, nicht aus dem Gerät (`MAP_SIZES` in `maps.ts`).
  - Die Bemalung des ganzen Tisches ist auf jeder Stufe mindestens so dicht wie der weiteste Nahausschnitt, sonst sieht man dessen Rand; die Werte stehen an `MapSizes`. „Mittel“ ist dichter: Mit 2048 statt 3072 Punkten Breite litten ferne Haltelinien und die Ziffern auf der Platine sichtbar.
  - Ein Strich ist mindestens so breit wie ein Punkt der Karte: Aufdruck und dünnes Kupfer der Platine zerfielen sonst in Stücke.
  - Nicht kleiner geht es beim Straßenschnee: Er hat keinen Nahausschnitt, und bei halber Breite verschwinden Reifenspuren (0,42 breit). Wechselt die Stufe, wird er umkopiert, sonst gingen die Spuren verloren. Auch die Farbe des Tisches bleibt auf „mittel“ bei 2048, darunter verblasst der rosa Filz, und die Karte vom Eis: Bei halber Breite werden Risse zu Zickzack.
  - Schilder sind aus nächster Nähe nicht zu fein. Gespart ist an den Farben: Ein Bogen sagt nur, wo Schrift und wo Rahmen ist, die Farben stehen an den Ecken der Tafel (`druck` in `signs.ts`).
- **Tafeln und Schaltpult kosten wenige Aufrufe.**
  - Gemalte Tafeln gehören auf einen Bogen (`Signs` in `signs.ts`): Areale über `site.sign`, Häuser, Trafos mit Tunneln und das Zimmer haben je einen eigenen. Jede Tafel hat genau drei Farben: Grund, Schrift und Rahmen. Wie stark Lampen eine Tafel beleuchten, steht an ihren Ecken und trennt keine Bögen. `sign()` mit eigenem Netz bleibt für die beiden leuchtenden Tafeln der Geschenkefabrik.
  - Jede Tafel beginnt auf einem Raster von 16 Punkten und hat einen Saum aus ihrem Grund. Unter 96 Punkten Höhe genügen 8, sonst verschwimmt über der Stadt der Rahmen am Bahnhof.
  - Ändert sich der Text im Lauf der Zeit, steht `wechselt` an der Tafel. Diese teilen sich einen kleinen Bogen, sonst ginge für jeden Aushang der große hinüber.
  - Pfeile ◀ ▶ bekommen U+FE0E dahinter, sonst malt das iPhone ein buntes Emoji (`test/schilder.test.ts`).
  - Tafeln verschwinden nicht mit der Entfernung. Auf einem Bogen kosten sie nichts, und einen fehlenden Farbtupfer sieht man.
  - Am Pult liegt Festes in einem Netz, das nur auf „niedrig“ nach Größe ausdünnt (`graded` in `zellen.ts`), Hebel und Lämpchen samt dem Schalter des Klebebandrads in einem Sammelnetz (`Movers` mit dem Material des Zimmers). Das bleibt auf jeder Stufe vollständig, sonst fehlten am Tisch die roten und gelben Tupfer.

### Hochladen

- **Hochgeladen wird vor dem ersten Durchgang, und nur, was sich geändert hat** (`hochladen.ts`, gerufen in `Engine.render`). Grafikkarten in Telefonen zeichnen in Kacheln und müssten für jede Textur mitten im Bild unterbrechen; mit Kantenglättung verändert das sogar einzelne Bildpunkte.
  - Ein Sammelnetz hat für Schatten und Bild je eine Liste. Lagen, Farben und Knochen liegen nur von den Teilen auf der Grafikkarte, die einer der beiden zeigt, lückenlos hintereinander. Wer Nummern aus `getIndirectIndex` liest, meint diesen Platz und nicht die Nummer des Teils.
  - Texturen, die so lange leben wie die Seite und sich oft ändern, meldet `vorab` an. Ruht alles, geht von Listen, Lagen und Knochen nichts hinüber.
  - Die Tabelle der Innenräume geht zeilenweise hinüber. Wer in `table` schreibt, ruft danach `zeile`. Ferne Räume kommen viertelweise am Stück dran, verstreut würde daraus wieder fast die ganze Tabelle.
  - Puffer, von denen nur ein Teil gilt (Rauch, Funken, Lampen, Fußspuren, Zähne der Reißverschlussbahn), melden mit `addUpdateRange` nur diesen. Dabei beachten: Länge 0 lädt alles; nach dem Anlegen bleibt die Liste stehen; was nicht im Bild ist, lädt nicht, die Liste wächst also; und was erst nach `Sky.update` funkt, muss noch in dieselbe Strecke.
  - Nicht gelohnt: Lagen von Verborgenem überspringen. Alle `updateMatrix` eines Bilds kosten zusammen fast nichts, und `Movers` liest auch von Verborgenem, wie nah es ist.
  - Messen: `texSubImage2D` und `copyTextureToTexture` zählen und dabei auf `getRenderTarget()` achten. Während `main` gebunden ist, kommt nur, was zum ersten Mal ins Bild gerät.
- **`flat` nur für Werte, die an allen Ecken eines Dreiecks gleich sind.** `Engine` stellt die Grafikkarte auf die erste Ecke um (`WEBGL_provoking_vertex`), sonst belegt Safari vor WebKit 7626.1.17 über der Stadt in Sekunden Gigabytes.
- **Jedes Ziel nur einmal anfassen.** `Engine.render` löscht `main` nicht selbst, das tut three nach dem Schatten. Den Lampenschein malt `GroundMaps.shine` nur neu, wenn sich etwas Sichtbares ändert, am Tag also fast nie. Reifenspuren zu sammeln lohnt nicht: Fast immer fährt ein Räumer, und seine Spur muss sofort da sein. Angefasst wird aber nur das Rechteck um alle Spuren (`GroundMaps.snow`).
- **Die Tiefe des Bilds wird verworfen, sobald es gezeichnet ist** (`Engine.zeichne`), denn Telefone müssten sie sonst ganz in den Speicher schreiben. Sie bleibt mit Unschärfe oder Verdeckung und eine Sekunde lang, nachdem `distances` nach ihr gefragt hat (Tippen, Zeigen). Die erste solche Frage zeichnet das Bild ohne Schatten noch einmal. Wer die Tiefe sonst noch lesen will, sagt es dort an. Mit Kantenglättung gehen immer alle Proben, Farbe und Tiefe: three hat sie da schon zum fertigen Bild verrechnet.
- **Schattenkarten schreiben kein Farbbild** (`nurTiefe` in `shadows.ts`). three legt immer eines an, das niemand liest. Es wird nur abgehängt, sein Speicher bleibt belegt.
- **Ein kleines Loch in einer großen Fläche gehört ins Netz** (`flaecheMitLoch` in `wasser.ts`: Eisloch, Luftblase im Harzmeer), nicht als `discard` in den Shader. Das bremst auf vielen Grafikkarten die ganze Fläche.

### Zeiten messen

- **Erster Beleg sind Dreiecke, Aufrufe und gezeichnete Bildpunkte.** Sie sind genau. Auf dem Rechner arbeitet oft ein zweites Projekt auf der Grafikkarte, einzelne Millisekunden sagen deshalb wenig. Ohne Messung nach diesen Regeln wird keine Zeit behauptet.
- Zeiten vergleicht nur `vergleich` in `tools/measure.mjs`: alter und neuer Stand im selben Lauf abwechselnd, mehrmals wiederholt. Genannt wird das Verhältnis neu zu alt, für das ruhigste Zehntel der Bilder und für die Mitte. Derselbe Lauf zählt abweichende Bildpunkte. Wer beschleunigt, darf nichts Sichtbares ändern.
- `--alone` hält alle anderen auf. Nur nehmen, wo es ohne nicht geht, etwa für die Startzeit.
- Die Zeitabfrage der Grafikkarte (`EXT_disjoint_timer_query_webgl2`) täuscht bei Dreiecken: Ohne Schattenbild meldete sie sogar mehr Zeit. Dafür zehn Bilder am Stück zeichnen, mit `readPixels` abwarten und das ruhigste Zehntel vieler verschränkter Proben vergleichen, immer mit einer unveränderten Kontrolle.
- Der Bodenshader ist der größte Posten der Grafikkarte. Vorbereitete Muster sind verworfen (`docs/offen.md`).

## Verhalten prüfen

- `test/sim.test.ts` (drei Tage, nur die Stadt) und `test/sim-*.test.ts` (je ein Tag, ganze Welt) suchen Zusammenstöße und Stillstand. Jede neue Regel für Züge, Autos oder Leute muss sie bestehen.
- Zwei gleiche Läufe liefern dasselbe Ergebnis.
- Wer einen Fehler behebt, zeigt ihn zuerst in einem Test, wenn er sonst unbemerkt zurückkäme.

Wie Prüfungen gestartet werden und warum nur vier zugleich laufen, steht in der [README](../README.md).
