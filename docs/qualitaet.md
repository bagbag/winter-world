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

## Aufwand prüfen

- **Budget je Areal** steht an seinem Grundstück in `plots.ts`. Was eine Region zwischen ihren Arealen baut, begrenzt `budget` in ihrem Plan, dort zählt der Test auch die Lampen. `test/budget.test.ts` zählt feste, nahe und bewegte Dreiecke nach (Bewegtes in feinster Stufe), auch in Regionen, die noch nicht eingeschaltet sind. Weihnachtsmarkt und Werkstatt bauen eigene Netze, dort greift nur die Grenze für Festes.
- **Eine höhere Grenze braucht einen Grund**, der neben ihr steht. Erst ausdünnen, was niemand sieht: runde Körper mit zu vielen Seiten, Kleinstes unter 0,05 Einheiten.
- **Aufrufe, Figuren und Rechenzeit** des Budgets prüft noch niemand automatisch, ebenso die Lampen der Areale.
- **Bildzeiten** misst `tools/measure.mjs`. Auf dem Rechner arbeitet oft ein zweites Projekt auf der Grafikkarte, einzelne Millisekunden sagen deshalb wenig. Es gilt:
  - Erster Beleg sind Dreiecke, Aufrufe und gezeichnete Bildpunkte. Sie sind genau.
  - Zeiten vergleicht nur `vergleich`: alter und neuer Stand im selben Lauf abwechselnd, mehrmals wiederholt. Genannt wird das Verhältnis neu zu alt, für das ruhigste Zehntel der Bilder und für die Mitte.
  - Derselbe Lauf zählt abweichende Bildpunkte. Wer beschleunigt, darf nichts Sichtbares ändern.
  - `--alone` hält alle anderen auf. Nur nehmen, wo es ohne nicht geht, etwa für die Startzeit.
  - Ohne solche Messung wird keine Zeit behauptet. Telefone und Safari sind bisher nicht gemessen. Auf einem M5 Pro braucht die Tischansicht je nach Last in der Mitte 11 bis 18 ms (mittel) und 13 bis 17 ms (hoch). Schwächere Rechner liegen darüber.

## Verhalten prüfen

- `test/sim.test.ts` (drei Tage, nur die Stadt) und `test/sim-*.test.ts` (je ein Tag, ganze Welt) suchen Zusammenstöße und Stillstand. Jede neue Regel für Züge, Autos oder Leute muss sie bestehen.
- Zwei gleiche Läufe liefern dasselbe Ergebnis.
- Wer einen Fehler behebt, zeigt ihn zuerst in einem Test, wenn er sonst unbemerkt zurückkäme.

Wie Prüfungen gestartet werden und warum nur vier zugleich laufen, steht in der [README](../README.md).
