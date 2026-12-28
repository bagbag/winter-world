# Offene Punkte

Was bekannt ist und noch aussteht. Erledigtes wird hier gelöscht, nicht abgehakt.

## Bis zur Fertigstellung

**Ziel:** Kindern macht sie Spaß, und sie ist aus jeder Entfernung schön. Fertig ist sie, wenn alles hier erledigt, unabhängig geprüft und auf der [Webseite](https://bagbag.github.io/winter-world/) ist.

**Film** ([Drehbücher](film/uebersicht.md))
- Folge 1 „Die Nacht, in der der Zug wartete“: Kapitel 1, 2 und 5 sind gebaut (2 und 5 in der unabhängigen Prüfung), es fehlen 6, 7, 3, 4 in dieser Reihenfolge, jedes unabhängig prüfen (Augen eines vierjährigen Kindes). Dazu Bedienung, Ton und die vier Ergänzungen: Maus am Schalter, Maus und Katze zur Guten Nacht, zweimal Mitfahren, Vögel auf dem Bahnhofsdach.
- Ganze Folge einmal in Echtzeit ansehen, deutsch und englisch, am Rechner und am Handy hochkant.
- Regel aus der ersten Prüfung: Bei jedem Witz sieht das Kind mehr als die Figur. In Kapitel 1 fährt der Zug darum hinter Herrn Eiligs Rücken weg, während er noch bindet.
- Folgen 2 „Hatschi!“, 3 „Der Hügel macht Mäh“, 4 „Der Papierflieger“, 5 „Stopp!“: Drehbücher stehen und sind zweimal geprüft. Je Folge zuerst das schwerste Bild als Probe (Tuch an der Katzennase am Südrand; Auge und Maul des Riesenschafs; Flug auf Herrn Eiligs Hut; Teddy auf Mandels Schoß und Funzels Gesicht), dann bauen in der Reihenfolge 3, 4, 5, 2.
- Fundament für mehrere Folgen: eigener Ton und eigene Merker je Folge, Auswahl vor den Kapiteln, Blickwinkel je Einstellung.

**Mitmachen**
- Mitfahren in der Reißverschlussbahn und im Express (Roter Brummer geht schon), danach Gondel, Auto, Karussell, Ballon.
- Mittendrin: am Gleis im Schnee, als Päckchen durch die Fabrik, in der Kirchenbank, am Lagerfeuer.
- Dinge zum Anfassen in jeder Gegend (die Kirchenglocke läutet schon): Schaf, Schraubzwinge, Sternwarte, Riesenschalter, Feuerglocke, Nebelhorn, Blasebalg, Hauptschalter, „Das Große Ding“, Kapellenglocke, Frühling.
- Besondere Momente kommen von selbst, im Mittel alle dreieinhalb Minuten. Es fehlen neue für Nacht und Vormittag und weitere Auftritte der Katze.
- „Mittendrin“ in die Listen des Gleisbilds, sobald man Plätze von dort ansteuern kann.

**Welt**
- Mehlkahn, Arbeitsboote, Möwen, Wal (Wasser, Fähre und Kante zur Stadt sind da).
- Tunnel: Schmuck der Salzportale, dreieckiges Schattenmuster, zwei Straßenbuckel.
- Milchiger Schleier auf Ost- und Westseite des Tisches am Tag.
- Geschenkefabrik, fünf Bauten an den Landstraßen, Besuche und Tagespläne, Schneemann und Vogelschwarm.
- Klemmenau und Wollweiden: Leben und mittlere Entfernung.
- Hindernisse auf den Wegen zu Bänken und Arbeitsplätzen.

**Sprache**
- Neue Texte jeder Gegend auf Deutsch und Englisch, neue Schilder im Bild ansehen.

**Zum Schluss**
- Bildzeiten mit allen Regionen in Ruhe messen, auf allen Stufen.
- Safari, Firefox und ein echtes Handy.
- Alle Gegenden noch einmal aus drei Entfernungen bei Tag und Nacht ansehen.
- Stand der Dokumente.

## Regionen

Alle neun Gegenden sind eingeschaltet. Es gilt [qualitaet.md](qualitaet.md): lieber nur Landschaft als Halbfertiges.

Was noch fehlt:

- **Alle:** Empfänger für Päckchen (die Stadt beliefert nur sich selbst), Bewuchs und Zäune zwischen den Arealen, wo es noch kein `land` gibt.
- **Bücherkuppen:** Filmeinstellungen (`film.ts` der Region).
- **Harzmeer:** Der Brückenhalt hat keinen eigenen Wegpunkt. Sandbank und Leuchtturminsel verbindet ein Steg. Zur Stadt fährt nur die Fähre; auf ihr reisen vier feste Fahrgäste, das übrige Reisen (`sim/travel.ts`) kennt sie noch nicht.

## Reihenfolge der Geschichten

Jede Stufe hängt nur von der vorigen ab und ergibt schon für sich eine runde Welt.

1. **Muss:** Ring mit Kragenknopf, Fähre und Mehlkahn, je Region ein bis zwei Hauptfiguren mit einigen Statisten, die Kreisläufe K1 und K2, der Rest von G1 (Docht zu Ende, neuer Docht, braucht Boote) und G12. Rahmen, G2 und G6 laufen.
2. **Stark:** Strom je Region (K5), Gerüchte und G4, Wetterwartin (G8), Herr Eilig verreist (G3), Wunschpost, roter Faden, K3 und K4.
3. **Kür:** Rummel (G7), Gruß aller Regionen (G10, braucht K5), Wal (G11), Klopfen im Berg (G5), ziehende Wetterfronten.

## Welt und Simulation

- **Der Große Ring** fährt und merkt sich seinen Stand. Mit ihm reisen bisher nur wenige Leute, zwischen Klemmenau, Glutwinkel und den Wollweiden (`regions/reisen.ts`).
- **Fracht:** Der Lange Samstag lädt fünf Waren und setzt sie am Kragenknopf ab, der Päckchenzug nimmt sie mit (`sim/freight.ts`). Das ist nur zu sehen: Vorräte an den Orten ändern sich nicht, und in der Stadt kommt nichts davon an. Der Kran am Kragenknopf steht still, Band bringt kein Wagen. Auch die Päckchen und Wunschzettel des Kurzen Freitags sind nur zu sehen (`sim/gaben.ts`): Wer ein Päckchen bekommt, trägt es heim, und damit ist es fort.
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
