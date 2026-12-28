# Offene Punkte

Was bekannt ist und noch aussteht. Erledigtes wird hier gelöscht, nicht abgehakt.

## Bevor eine Region eingeschaltet wird

Diese Punkte treffen jede Region. Keiner fällt heute auf, weil nur die Stadt eingeschaltet ist.

1. **Höhen außerhalb der Stadt.** `world/compose.ts` fragt das Gelände der Stadt, das am Stadtrand endet. Häuser, Orte und Leute einer Region stünden auf Stadtrandhöhe. Das Gelände des Tisches liegt in `world/table/height.ts` bereit.
2. **Eigen gezeichnete Häuser.** `shell: 'eigen'` liest niemand, solche Häuser erschienen doppelt. Alle übrigen Häuser bekämen den Stil der Stadt.
3. **Übergänge.** `Walk` kann keinen Übergang nennen. Leute liefen über Ring und Landstraße, ohne auf Züge zu achten. Wege, die den Ring schon kreuzen, brauchen ihn zuerst.
4. **Leben.** Figuren und Angebote lassen sich nur zentral in `sim/people.ts` und `sim/town.ts` anlegen. Vorgesehen ist je Region eine eigene Datei mit eigenem Zufall, die Figuren, Angebote und Pläne anmeldet.
5. **Klang.** `announce()` in `regions/all-sounds.ts` ruft niemand auf, Klänge von Arealen blieben stumm.
6. **Prüfung in der echten Welt.** Kein Test schaltet eine Region wirklich ein und lässt sie einen Tag laufen. Er fände das meiste hiervon.

## Reihenfolge der Regionen

Zuerst Harzmeer und Streichholzwald, zusammen mit der Stadt die Erstausgabe (`FIRST_RELEASE_RAW` in `world/table/regions.ts`). Danach Region für Region. Es gilt [qualitaet.md](qualitaet.md): lieber rohe Platte als Halbfertiges.

Was je Region noch fehlt, neben den Punkten oben:

- **Alle:** Bahnsteig am Halt, Bewohner, eigene Empfänger für Päckchen (die Stadt beliefert nur sich selbst), Klang, Bewuchs und Zäune zwischen den Arealen.
- **Bücherkuppen:** ebene Baufläche für die Bibliothek in `world/table/ways.ts`, Übergang über den Ring am Eselsohr, das Dorf an der Landstraße, ein Zugang zur Aussichtsbank am Fall.
- **Gipsgebirge:** Gelände an Salzstollen und Bahn anpassen, Übergang südlich der Talstation, Wege zu Drahtfenster und Schutzhütte, Gipshäuser.
- **Glutwinkel:** größere Bauflächen, Übergang am Halt (er trennt Ofen und Eierkarton), Wohnhäuser, getauter Boden um den Ofen.
- **Klemmenau:** Übergang am Halt zur Katzenwarte. Die neue Katze und das neue Schaltpult ersetzen die in `view/room.ts`.
- **Wollweiden:** Übergang zwischen Spinnerei und Schafweide.
- **Streichholzwald:** Die Bäume der Stadt dürfen Hallengrundstück und Ringstreifen in Kragenknopf nicht bedecken.

## Reihenfolge der Geschichten

Jede Stufe hängt nur von der vorigen ab und ergibt schon für sich eine runde Welt.

1. **Muss:** Ring mit Kragenknopf, Fähre und Mehlkahn, je Region ein bis zwei Hauptfiguren mit einigen Statisten, die Kreisläufe K1 und K2, der Geschichtenrahmen mit Speicherung und die drei leisen Geschichten G1, G2 und G12.
2. **Stark:** Strom je Region (K5), Gerüchte und G4, Vorläufig wächst (G6), Wetterwartin (G8), Herr Eilig verreist (G3), Wunschpost, roter Faden, K3 und K4.
3. **Kür:** Katze (G9), Rummel (G7), Gruß aller Regionen (G10, braucht K5), Wal (G11), Klopfen im Berg (G5), ziehende Wetterfronten.

## Welt und Simulation

- **Der Große Ring fährt nicht.** `sim/line.ts`, `sim/crossing.ts` und der Fahrplan in `regions/network.ts` laufen nur in Prüfungen. Vorher klären: Der Zug hinter der Stollenwand (G5) und der Ring überschneiden sich im Tunnel des Gipsgebirges.
- **Kragenknopf** braucht einen Halt am Stadtgleis, sonst wird nichts umgeladen.
- **Meldungen seit der letzten Ausgabe** gehen beim Neuladen verloren. Gedruckte Zeitungen bleiben.
- **Wegenetz.** `sim/town.ts` hängt beim Laden noch Wege an. Wer nur `world` lädt, sieht ein anderes Netz als die Anwendung.
- **Startzeit.** Der Vorlauf rechnet am Stück und hält die Seite so lange an. Mit der Welt wächst er. Die Wegtabellen in `sim/people.ts` haben keine Obergrenze.
- **Gipfel.** Fahrten mit der Bergbahn enden alle im Bergdorf, Aussichtskanzel und Sternwarte bekommen keinen Besuch.

## Areale und Bild

- **Grundflächen stehen mehrfach von Hand:** `blocks` in `plan.ts`, `view/nature.ts`, `view/flora/keep.ts`, `view/camera/solids.ts`. `Model.area` liest niemand. Die Kamera liest `blocks` nur in den Regionen, nicht in der Stadt. Ziel: Das Modell nennt seine Grundflächen, Schatten, Bewuchs und Kamera lesen nur sie.
- **Feuerlampen.** `LampSpot` in `regions/model.ts` kennt kein `q`. Mehrere Areale setzen ihre Feuerlampen deshalb von Hand.
- **Stromviertel.** Häuser und Laternen der Stadt folgen ihrer Lage, Lampen eines Areals seinem Grundstück. In der Altstadt kann eines dunkel sein und das andere nicht.
- **Handwerkszeug.** Viele `kit.ts` enthalten dieselben Helfer, zum Teil mit anderer Reihenfolge der Angaben. Zusammenführen, wenn die Modelle ruhen, mit Bildvergleich.
- **Doppelte Lagen.** `index.ts` mancher Region führt noch eigene Lagelisten neben `plan.ts`.
- **Vertrag ohne Nutzer:** `FleetPlan`, `Plot.offers`, `Block.solid`. Anschließen oder streichen.
- **Budget.** Aufrufe, Lampen, Figuren und Rechenzeit zählt niemand. Die nahen Dreiecke von Weihnachtsmarkt und Werkstatt erfasst `test/budget.test.ts` nicht, und was eine Region zwischen ihren Arealen baut, hat kein Budget.
- **Handy.** Die Stufe „niedrig“ ist auf keinem echten Gerät gemessen.

## Bedienung

- **Fehlendes am Stellpult** (Geschichten, Film je Gegend, weitere Griffe) steht in [bedienung.md](bedienung.md) unter „Vorgesehen“.
- **Adventstüren** nennen feste Kamerapunkte statt Orte.

## Zu entscheiden

| Frage | Bis dahin gilt |
|---|---|
| Tageslänge verdoppeln, wenn die Welt größer wird? | bleibt, bis Ring und Boote fahren |
| Wie viele Bewohner insgesamt? | höchstens rund 400, nach einer Messung neu festlegen |
| Eigene Rubrik „Aus den Regionen“ in der Zeitung? | ein Aufmacher und fünf Meldungen |
| Messing nur an Griffen, auch bei Loks und Laternen? | ja, vorhandenes Messing wird dunkler |
