# Offene Punkte

Was bekannt ist und noch aussteht. Erledigtes wird hier gelöscht, nicht abgehakt.

## Regionen

Alle neun Gegenden sind eingeschaltet. Es gilt [qualitaet.md](qualitaet.md): lieber nur Landschaft als Halbfertiges.

Was noch fehlt:

- **Alle:** Empfänger für Päckchen (die Stadt beliefert nur sich selbst), Bewuchs und Zäune zwischen den Arealen, wo es noch kein `land` gibt.
- **Harzmeer und Bücherkuppen:** Filmeinstellungen (`film.ts` der Region).
- **Harzmeer:** Der Brückenhalt hat keinen eigenen Wegpunkt. Sandbank und Leuchtturminsel verbindet ein Steg, zur Stadt kommt man von dort erst mit den Booten.

## Reihenfolge der Geschichten

Jede Stufe hängt nur von der vorigen ab und ergibt schon für sich eine runde Welt.

1. **Muss:** Ring mit Kragenknopf, Fähre und Mehlkahn, je Region ein bis zwei Hauptfiguren mit einigen Statisten, die Kreisläufe K1 und K2, der Rest von G1 (Docht zu Ende, neuer Docht, braucht Boote) und G12. Rahmen, G2 und G6 laufen.
2. **Stark:** Strom je Region (K5), Gerüchte und G4, Wetterwartin (G8), Herr Eilig verreist (G3), Wunschpost, roter Faden, K3 und K4.
3. **Kür:** Rummel (G7), Gruß aller Regionen (G10, braucht K5), Wal (G11), Klopfen im Berg (G5), ziehende Wetterfronten.

## Welt und Simulation

- **Der Große Ring** fährt und merkt sich seinen Stand. Mit ihm reisen bisher nur wenige Leute, zwischen Klemmenau, Glutwinkel und den Wollweiden (`regions/reisen.ts`).
- **Fracht:** Der Lange Samstag lädt fünf Waren und setzt sie am Kragenknopf ab, der Päckchenzug nimmt sie mit (`sim/freight.ts`). Das ist nur zu sehen: Vorräte an den Orten ändern sich nicht, und in der Stadt kommt nichts davon an. Der Kran am Kragenknopf steht still, Band bringt kein Wagen.
- **Meldungen seit der letzten Ausgabe** gehen beim Neuladen verloren. Gedruckte Zeitungen bleiben.
- **Wegenetz.** `sim/town.ts` hängt beim Laden noch Wege an. Wer nur `world` lädt, sieht ein anderes Netz als die Anwendung.
- **Startzeit.** Bis zum ersten Bild vergehen im Produktionsbau rund 3,5 s (M5 Pro, Stufe hoch, sechs Regionen, neben anderer Arbeit gemessen). Davon entfallen 1,0 s auf Laden, Lageplan und Welt, 1,6 s auf den Aufbau der Bühne, 0,4 s auf den Vorlauf und 0,3 s auf das erste Bild. Bis zu 2 s am Stück antwortet die Seite nicht. Abhilfe wären Pausen zwischen den Abschnitten in `main.ts` und im Konstruktor von `Stage`. Die Wegtabellen in `sim/people.ts` haben keine Obergrenze.
- **Ruckler beim Hineinfahren.** Beim ersten Heranfahren an den Weihnachtsmarkt entstehen zwei bis drei Shader erst, wenn sie ins Bild kommen; `Engine.warm` erfasst sie nicht. Das kostet einmalig rund 20 ms. Ein großer Ort wie die Schafweide wird in einem Stück gebaut, einmalig bis 14 ms.

## Areale und Bild

- **Grundflächen stehen mehrfach von Hand:** `blocks` in `plan.ts`, `view/nature.ts`, `view/flora/keep.ts`, `view/camera/solids.ts`. `Model.area` liest niemand. Die Kamera liest `blocks` nur in den Regionen, nicht in der Stadt. Ziel: Das Modell nennt seine Grundflächen, Schatten, Bewuchs und Kamera lesen nur sie.
- **Stromviertel.** Häuser und Laternen der Stadt folgen ihrer Lage, Lampen eines Areals seinem Grundstück. In der Altstadt kann eines dunkel sein und das andere nicht.
- **Handwerkszeug.** Viele `kit.ts` enthalten dieselben Helfer, zum Teil mit anderer Reihenfolge der Angaben. Zusammenführen, wenn die Modelle ruhen, mit Bildvergleich.
- **Doppelte Lagen.** `index.ts` mancher Region führt noch eigene Lagelisten neben `plan.ts`.
- **Vertrag ohne Nutzer:** `FleetPlan`, `Plot.offers`, `Block.solid`. Anschließen oder streichen.
- **Budget.** Aufrufe, Figuren und Rechenzeit zählt niemand, Lampen nur im Land zwischen den Arealen. Die nahen Dreiecke von Weihnachtsmarkt und Werkstatt erfasst `test/budget.test.ts` nicht. Zwischen den Arealen gilt eine Grenze erst, wo der Plan der Region ein `budget` nennt.
- **Handy.** Die Stufe „niedrig“ ist auf keinem echten Gerät gemessen.

## Bedienung

- **Fehlendes am Stellpult** (roter Faden, weitere Griffe) steht in [bedienung.md](bedienung.md) unter „Vorgesehen“.
- **Adventstüren** nennen feste Kamerapunkte statt Orte.

## Zu entscheiden

| Frage | Bis dahin gilt |
|---|---|
| Tageslänge verdoppeln, wenn die Welt größer wird? | bleibt, bis Ring und Boote fahren |
| Wie viele Bewohner insgesamt? | höchstens rund 400, nach einer Messung neu festlegen |
| Eigene Rubrik „Aus den Regionen“ in der Zeitung? | ein Aufmacher und fünf Meldungen |
| Messing nur an Griffen, auch bei Loks und Laternen? | ja, vorhandenes Messing wird dunkler |
