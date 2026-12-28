# Offene Punkte

Was bekannt ist und noch aussteht. Erledigtes wird hier gelöscht, nicht abgehakt.

## Bis zur Fertigstellung

**Ziel:** Kindern macht sie Spaß, und sie ist aus jeder Entfernung schön. Fertig ist sie, wenn alles hier erledigt, unabhängig geprüft und auf der [Webseite](https://bagbag.github.io/winter-world/) ist.

**Film** ([Drehbücher](film/uebersicht.md))
- Folge 1 „Die Nacht, in der der Zug wartete“: alle sieben Kapitel sind gebaut, die Nacharbeit aus beiden Prüfungen ist drin. Offen: dieselben zwei prüfen noch einmal nur die Änderungen (2.3a, 2.4, 3.1, 4.2 bis 4.5, 5.2a, Kapitel 6 und 7), und der Ton zieht die neuen Bilder nach (6.1a, 7.4a, 7.6a).
- Ganze Folge einmal in Echtzeit ansehen, deutsch und englisch, am Rechner und am Handy hochkant.
- Regel aus der ersten Prüfung: Bei jedem Witz sieht das Kind mehr als die Figur. In Kapitel 1 fährt der Zug darum hinter Herrn Eiligs Rücken weg, während er noch bindet.
- Folgen 2 „Hatschi!“, 3 „Der Hügel macht Mäh“, 4 „Der Papierflieger“, 5 „Stopp!“: Drehbücher stehen und sind zweimal geprüft. Je Folge zuerst das schwerste Bild als Probe (Tuch an der Katzennase am Südrand; Auge und Maul des Riesenschafs; Flug auf Herrn Eiligs Hut; Teddy auf Mandels Schoß und Funzels Gesicht), dann bauen in der Reihenfolge 3, 4, 5, 2.
- Fundament für mehrere Folgen: Auswahl, Merker, Ton und Blickwinkel je Einstellung stehen ([bauen.md](bauen.md)). Die Regie für Leute und Dinge steht auch, ist aber noch in keiner Folge im Bild erprobt. Wichtel der Fabrik führt sie noch nicht, das kommt mit Folge 5.

**Mitmachen**
- Die elf neuen Dinge zum Anfassen einmal mit echtem Finger und mit Ton ausprobieren.

**Welt**
- Harzmeer: Bäcker Krume wartet noch nicht auf den Mehlkahn. Die Sackrutsche am Mehlsteg reicht nicht bis zum Kahn, dort ist es zu flach. Daumenabdruck, Brunnen und See könnten weicheres Wasser bekommen.
- Wollweiden: An der Gabelung der Landstraße bei −224/98 laufen Wendeschleife und Spinnweg nebeneinander auf verschiedener Höhe, auf der Fahrbahn steht eine Stufe (bis 0,3 hoch, daneben bis 0,75 tief). Danach die Ausnahme in `test/landstrassen.test.ts` streichen.
- Landstraßen: An den Rampen vor den Bahnübergängen Kragenknopf (−129/−5) und Nordwest (−182/−33 und −50) liegt der Boden bis 0,3 unter der Fahrhöhe, Wagen schweben dort leicht.
- Vorläufig: Bei Sturm steigen die Kinder aus dem Klebebandrad, es dreht sich leer weiter. Bewegte Dreiecke der Bauplätze liegen knapp unter der Grenze (113.744 von 114.000). Den Weltwechsel dort bei ruhigem Rechner messen.
- Wollweiden: mittlere Entfernung. Vom Leben am Hohen Hügel fehlen noch das Gähnen am Abend, das alle ansteckt, und Krümel, der ausreißt und auf einen Tipp zurückläuft.
- Klemmenau: Bildzeit mit den neuen Funken messen, Katzenuhr bei ruhiger Bewegung ansehen.

**Sprache**
- Neue Texte jeder Gegend auf Deutsch und Englisch, neue Schilder im Bild ansehen.

**Zum Schluss**
- Bildzeiten mit allen Regionen in Ruhe messen, auf allen Stufen.
- Ein echtes Handy, echtes Safari. In der Safari-Engine (WebKit 26.6) und Firefox 155 startet die Webseite ohne Fehler, das erste Filmbild stimmt; freie Ansicht und Bildzeit dort noch messen.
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

## Auffindbarkeit (vom Nutzer gemeldet, in Arbeit)

- Rundgang: beginnt noch mit Herrn Eiligs Weg zum Zug und wirkt wie der Film ohne Text. Soll die ganze Welt zeigen, mit eigenem Platz neben den Geschichten.
- Rundgang: Blickwinkel oft zu steil, soll meist flach wie von der Tischkante sein.
- Tafel mit allem, wo man hinein oder mitfahren kann, samt Auskunft, wann es geht.
- Karte: bleibt nach „Hineinsetzen“ offen und verdeckt den Platz.

## Flimmern (vom Nutzer gemeldet, in Arbeit)

- Flächen in derselben Ebene streiten sich, etwa die goldene Fensterleiste im Kurzen Freitag. Prüfer für alle Modelle und Behebung an der Quelle.
- Dünne Kanten sind treppig und wandern.

## Tempo ohne Verlust

- Schatten: Stehendes nur bei Bedarf neu zeichnen, Bewegtes in jedem Bild (in Arbeit).
- Automatische Detailstufe steigt nie wieder (in Arbeit).
- Verdeckten Boden nicht berechnen (in Arbeit).
- Danach nach Messung entscheiden: Bodenmuster einmal vorbereiten, nicht einsehbare Innenräume auslassen, Programme beim Start zusammenlegen.
