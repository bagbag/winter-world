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
- **Die automatische Stufe** (`view/stufe.ts`) fällt nach anhaltend zähen Bildern und versucht es nach 20 flotten Sekunden wieder höher, nur im Schnitt oder bei ruhender Kamera. Scheitert ein Versuch, verdoppelt sich die Wartezeit.
- **Eigene Einstellungen** (`Own` in `contract.ts`) nehmen je Reihe die Werte einer Stufe aus `QUALITY`, eine zweite Tabelle gibt es nicht. Neue Shader braucht nur ein Wechsel der Effekte. Die Reihen sind unabhängig: Höhere Auflösung zeichnet dieselben Teile schärfer, nicht mehr davon (`Engine.rows`; über der Stadt „Niedrig“ und „Voll“ mit Rest „Niedrig“ je 3,28 Millionen Dreiecke bei viermal so vielen Bildpunkten). Auf einem M5 Pro kostet die Auflösung am meisten: dort 9,5 auf 13,3 ms, jede andere Reihe allein höchstens 1,5 ms.
- **„Effekte: Wenige“ rechnet jeden Bildpunkt einfacher** (`leicht` in `QUALITY`, `view/fassung.ts`). Anlass war das Galaxy Tab S8: Dort kosten die Bildpunkte am meisten. Derselbe Shadertext enthält beide Fassungen, `#ifdef LEICHT` trennt sie. „Mittel“ und „hoch“ setzen nie einen Schalter, behalten ihr Bild und bereiten auch nichts davon vor: Die einfachen Shader und ihre Texturen entstehen erst, wenn jemand oder die Automatik zu „Wenige“ wechselt.
  - Es fehlen Relief (außer am Fels) und feines Korn, Glitzern, Halme und Spuren im Schnee, Werkstoffmuster außer Fugen und Brettern. Matt wird einfach beleuchtet, der Schatten dreimal statt fünfmal gefragt, Rauschen aus einer Tabelle gelesen. Einmal fragen reicht nicht, dann werfen Drähte gestrichelte Schatten.
  - Fels ist eine vorab gerechnete Kachel (`view/fels.ts`, zweite Lage der Rauschtextur, das Gelände hat nur noch einen Platz frei). Sie wird von Osten, Süden oder oben aufgelegt, je nach Neigung ein- oder zweimal gelesen: Eine einzige schräge Richtung zog an steilen Wänden Schlieren, glattes Rauschen allein sah aus wie Tarnmuster.
  - Gemessen auf einem M5 Pro bei vielen Bildpunkten, neu zu alt: Stadt 0,48, Markt 0,38, Tisch und Meer 0,64. Der Boden allein kostet je Bildpunkt 0,35 bis 0,46 (Meer und Tisch eingerechnet), Gebautes in Stadt und Markt 0,32 bis 0,47. Auf dem Tablet ist es noch nicht gemessen.
  - `GANZ` und `DRINNEN` nehmen `discard` heraus, solange kein Guckloch offen ist und die Kamera im Zimmer steht. Manche Grafikkarten verwerfen Verdecktes sonst erst nach dem Rechnen. Auf dem M5 Pro bringt das nichts Messbares.
  - Wer Bodenmuster oder Werkstoffe ändert, ändert beide Fassungen: `ground.ts` und `boden-leicht.ts`, in `surface.ts` beide Zweige.
- **Ein Wechsel der Effekte wird im Hintergrund vorbereitet** (`Engine.hole`): übersetzen, je ein Probedreieck, dann in einem Bild tauschen. Das dauert beim ersten Mal einige Sekunden, längstes Bild 0,1 bis 0,3 s. Die Zahl der Proben je Bildpunkt wechselt erst dabei mit, sonst stünde das Bild anderthalb Sekunden. Scheitert das Vorbereiten, wird trotzdem getauscht. Was three beim Übersetzen unterscheidet, gehört in `sort` (`engine.ts`), und was erst später in die Szene kommt, braucht dort ein verborgenes Muster (Zugfenster in `cabin/view.ts`): Sonst meldet die Entwicklungsfassung `Engine.warm`, und das Bild stockt.
- **Obergrenze der Bildpunkte** (`MOST` in `engine.ts`): Stufen 5,2 Millionen, „Voll“ 4K (8,3 Millionen) und über 5,2 Millionen nur zwei Abtastungen. Geschätzt sind das 450 und 520 MB. Mehr riskiert, dass der Browser die Grafik wegnimmt.
- **Die Stufe wechselt vor dem Zeichnen.** Eine neue Auflösung leert die Leinwand, danach gerufen blitzt ein schwarzes Bild auf.
- **Wie fein eine Stufe zeichnet**, steht als `fein` in `QUALITY` (`engine.ts`), was die Werte bedeuten, an `Fein` in `view/fein.ts`. Sie gelten je Bild. „Mittel“ und „hoch“ teilen sich einen Satz, dort fehlt nur, was man nicht sieht. „Niedrig“ lässt mehr weg, auch bei Bewegtem. Was zu sehen ist, wirft auf jeder Stufe Schatten: Eine eigene Grenze nach Schattenpunkten ließ sie beim Zoomen mit einem Schlag verschwinden, weil der Schattenkasten in Stufen wächst.
  - Bauteile liegen in jedem Netz vom größten zum kleinsten, Kleines am Ende der Liste fällt weg.
  - Seile, Kabel und Girlanden haben eine eigene Grenze (`leinen`), damit nichts zu schweben scheint. `findeLeinen` in `view/fein.ts` erkennt sie an der Form: dünn, rund und sehr lang, oder gleiche Stücke gleicher Farbe Ende an Ende, zusammen mindestens 3 Einheiten lang. Wer ein Seil anders baut, prüft es auf „niedrig“ aus der Ferne.
  - Auf allen Stufen entfällt, was außerhalb des Bildes liegt und auch keinen Schatten hineinwirft (`SunShadow.trifft`).
  - Weiter geht es auf „niedrig“ nicht unbemerkt: Ab `teile` 0,9 fehlen über der Stadt die Stützen der Seilbahn, bei 1,1 schwebt ein Laternenkopf, ab `ganz` 1 fehlt die rote Kirchentür. Gibt steiles Gelände früher nach als auf „mittel“ (`KANTE` in `terrain.ts`), schließt sich der Anschnitt der Geschenkefabrik.
- **Budget je Areal** steht an seinem Grundstück in `plots.ts`. Was eine Region zwischen ihren Arealen baut, begrenzt `budget` in ihrem Plan, dort zählt der Test auch die Lampen. `test/budget.test.ts` zählt feste, nahe und bewegte Dreiecke nach (Bewegtes in feinster Stufe), auch in Regionen, die noch nicht eingeschaltet sind. Weihnachtsmarkt und Werkstatt bauen eigene Netze, dort greift nur die Grenze für Festes.
- **Eine höhere Grenze braucht einen Grund**, der neben ihr steht. Erst ausdünnen, was niemand sieht: runde Körper mit zu vielen Seiten, Kleinstes unter 0,05 Einheiten.
- **Aufrufe, Figuren und Rechenzeit** des Budgets prüft noch niemand automatisch, ebenso die Lampen der Areale.
- **Das Rechnen je Bild** bremst Handys mehr als die Bildpunkte. Gespart wird nur, was am Bild nichts ändert:
  - Sammelnetze stellen ihre Liste selbst zusammen (`sieben` in `fein.ts`) und entfallen, wenn kein Teil zu sehen ist. Unveränderte Lagen werden nicht hochgeladen. Nach einem Update von three zuerst `test/fein.test.ts` laufen lassen: Die Liste greift auf Inneres von `BatchedMesh` zu.
  - Was nur Schatten wirft, liegt auf einer eigenen Ebene (`nurSchatten`).
  - Gemessen am 1.1. auf „niedrig“, Prozessor vierfach gebremst, alt und neu abwechselnd. Bei 30 Bildern je Sekunde: Stadt 18,2 → 16,6 ms, Markt 14,7 → 13,2, Tisch 15,6 → 13,7, Fahrt 17,5 → 15,5, bei 15 Bildern 6 bis 10 % weniger. Der Rest verteilt sich auf viele kleine Posten; der größte verbliebene Hebel sind die rund 110 Aufrufe der Kacheln.
  - Verworfen: Areale und Figuren öfter aussetzen lassen, solange sich kaum etwas rührt. Das sparte noch einmal 3 bis 8 %, aber auf langsamen Geräten kam die Antwort auf einen Tipp später, und aus acht Bildern Pause wurde für die Areale ein Zeitsprung.
- **Bildzeiten** misst `tools/measure.mjs`. Auf dem Rechner arbeitet oft ein zweites Projekt auf der Grafikkarte, einzelne Millisekunden sagen deshalb wenig. Es gilt:
  - Erster Beleg sind Dreiecke, Aufrufe und gezeichnete Bildpunkte. Sie sind genau.
  - Zeiten vergleicht nur `vergleich`: alter und neuer Stand im selben Lauf abwechselnd, mehrmals wiederholt. Genannt wird das Verhältnis neu zu alt, für das ruhigste Zehntel der Bilder und für die Mitte.
  - Derselbe Lauf zählt abweichende Bildpunkte. Wer beschleunigt, darf nichts Sichtbares ändern.
  - `--alone` hält alle anderen auf. Nur nehmen, wo es ohne nicht geht, etwa für die Startzeit.
  - Der Bodenshader ist der größte Posten: am Tisch und über der Stadt grob 45 % der GPU-Zeit (M5 Pro). Die Zahl stammt aus `EXT_disjoint_timer_query_webgl2` und ist unsicher, siehe unten. Vorbereitete Muster sind verworfen (`docs/offen.md`).
  - Die Zeitabfrage der Grafikkarte täuscht bei Dreiecken: Ohne Schattenbild meldete sie sogar mehr Zeit. Dafür zehn Bilder am Stück zeichnen, mit `readPixels` abwarten und das ruhigste Zehntel vieler verschränkter Proben vergleichen, immer mit einer unveränderten Kontrolle.
  - Ohne solche Messung wird keine Zeit behauptet. Telefone und Safari sind bisher nicht gemessen. Auf einem M5 Pro braucht die Tischansicht mit neun Gegenden, neben anderer Arbeit gemessen, in der Mitte rund 18 ms (mittel) und 20 ms (hoch, bei Tag), im ruhigsten Zehntel 14 und 16 ms. Schwächere Rechner liegen darüber.

## Verhalten prüfen

- `test/sim.test.ts` (drei Tage, nur die Stadt) und `test/sim-*.test.ts` (je ein Tag, ganze Welt) suchen Zusammenstöße und Stillstand. Jede neue Regel für Züge, Autos oder Leute muss sie bestehen.
- Zwei gleiche Läufe liefern dasselbe Ergebnis.
- Wer einen Fehler behebt, zeigt ihn zuerst in einem Test, wenn er sonst unbemerkt zurückkäme.

Wie Prüfungen gestartet werden und warum nur vier zugleich laufen, steht in der [README](../README.md).
