# Offene Punkte

Was bekannt ist und noch aussteht. Erledigtes wird hier gelöscht, nicht abgehakt.

## Regionen einschalten

Eingeschaltet sind Stadt, Glutwinkel, Klemmenau und Vorläufig. Es folgen Streichholzwald, Wollweiden und Gipsgebirge, zuletzt Harzmeer und Bücherkuppen. Wie es geht, steht in [bauen.md](bauen.md). Es gilt [qualitaet.md](qualitaet.md): lieber nur Landschaft als Halbfertiges.

Was noch fehlt:

- **Alle:** Empfänger für Päckchen (die Stadt beliefert nur sich selbst), Filmeinstellungen, Bewuchs und Zäune zwischen den Arealen.
- **Klemmenau:** Die neue Katze und das neue Schaltpult ersetzen die in `view/room.ts`.
- **Vorläufig:** Bahnsteig und Brückenhalt haben keinen eigenen Wegpunkt.
- **Wege ohne Anschluss:** Treppenfuß, Bergweg und Drahtfenster im Gipsgebirge, Winde und Leuchtturm im Harzmeer. Im Streichholzwald hängen Span und Kragenknopf nicht zusammen.
- **Bücherkuppen:** der Fußweg durch den Buchtunnel.

## Reihenfolge der Geschichten

Jede Stufe hängt nur von der vorigen ab und ergibt schon für sich eine runde Welt.

1. **Muss:** Ring mit Kragenknopf, Fähre und Mehlkahn, je Region ein bis zwei Hauptfiguren mit einigen Statisten, die Kreisläufe K1 und K2, der Geschichtenrahmen mit Speicherung und die drei leisen Geschichten G1, G2 und G12.
2. **Stark:** Strom je Region (K5), Gerüchte und G4, Vorläufig wächst (G6), Wetterwartin (G8), Herr Eilig verreist (G3), Wunschpost, roter Faden, K3 und K4.
3. **Kür:** Katze (G9), Rummel (G7), Gruß aller Regionen (G10, braucht K5), Wal (G11), Klopfen im Berg (G5), ziehende Wetterfronten.

## Welt und Simulation

- **Der Große Ring fährt nicht.** Alles dafür liegt bereit und läuft in Prüfungen; eingeschaltet wird er in `main.ts`, wo `new World` die Züge aus `regions/network.ts` bekommt.
- **Kragenknopf:** Personenzüge der Stadt halten dort, sobald der Streichholzwald eingeschaltet ist. Umgeladen wird noch nichts, der Päckchenzug fährt durch.
- **Meldungen seit der letzten Ausgabe** gehen beim Neuladen verloren. Gedruckte Zeitungen bleiben.
- **Wegenetz.** `sim/town.ts` hängt beim Laden noch Wege an. Wer nur `world` lädt, sieht ein anderes Netz als die Anwendung.
- **Startzeit.** Der Vorlauf rechnet am Stück und hält die Seite so lange an. Mit der Welt wächst er. Die Wegtabellen in `sim/people.ts` haben keine Obergrenze.
- **Gipfel.** Fahrten mit der Bergbahn enden alle im Bergdorf, Aussichtskanzel und Sternwarte bekommen keinen Besuch.

## Areale und Bild

- **Grundflächen stehen mehrfach von Hand:** `blocks` in `plan.ts`, `view/nature.ts`, `view/flora/keep.ts`, `view/camera/solids.ts`. `Model.area` liest niemand. Die Kamera liest `blocks` nur in den Regionen, nicht in der Stadt. Ziel: Das Modell nennt seine Grundflächen, Schatten, Bewuchs und Kamera lesen nur sie.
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
