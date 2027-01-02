# Aufbau und Zuständigkeiten

Wo was steht und welche Regeln zwischen den Teilen gelten. Maßgeblich ist der Quelltext. Zahlen stehen hier nur, wo sie das Verständnis tragen. Was vorgesehen, aber nicht gebaut ist, steht in [offen.md](offen.md).

## Begriffe

- **Tisch**: die ganze Anlage, 760 × 480 Einheiten. +x ist rechts, +z zum Betrachter, Norden also −z. Ein Mensch ist etwa 1,2 Einheiten hoch.
- **Region**: eine von neun Flächen des Tisches. Die Stadt liegt in der Mitte.
- **Areal**: ein Ort mit eigenem Grundstück und eigenem Ordner, zum Beispiel `stadt/see`.
- **Eingeschaltet**: Areale, Wege, Bewohner und Klang einer Region stehen. Von den übrigen zeigt der Tisch nur Landschaft und einfache Häuser. Welche es sind, sagt `regions/all-plans.ts`.
- **Rohe Platte**: eine Region ganz ohne Landschaft (`raw` in `regions/map.ts`). Derzeit gibt es keine.

## Ordner

| Ordner | Inhalt | darf nutzen |
|---|---|---|
| `src/core` | Mathematik, Wege, Zufall, kürzeste Wege | nichts, höchstens Typen |
| `src/sprache` | Deutsch und Englisch, siehe [sprache.md](sprache.md). Übersetzt nur, was angezeigt wird | nichts |
| `src/world` | Lage: Stadt, Tisch, Wegenetz, Orte. Fest, sobald geladen | `core`, Pläne der Regionen |
| `src/sim` | alles, was geschieht. Läuft ohne Browser und ohne three | `core`, `world`. Nur `sim/port.ts` auch `src/contract.ts`, `sprache` für die Suche und, was es für die Bedienung übersetzt |
| `src/regions` | Vertrag, Bausteine und je Region ein Ordner mit ihren Arealen | siehe unten |
| `src/view` | Bild: Kern, Kamera, Häuser, Figuren, Pflanzen, Fahrzeuge, Winter, Tisch | alles darunter |
| `src/audio.ts`, `src/audio` | Klang: Aufnahmen aus `public/audio`, im Browser gemischt; Areale melden ihren Klang in `sound.ts` an | `world`, `sim`, `regions` |
| `src/ui` | Bedienung, siehe [bedienung.md](bedienung.md) | nur `src/contract.ts` und `sprache` |
| `src/anfang.ts`, `src/wahl.ts`, `src/verlust.ts`, `src/spur.ts` | Einstieg: Startbild, Sprache, Bewegung und Stufe, Rückkehr nach verlorenem Bild, Spur des Ladens für `?diagnose`. Steht vor dem großen Programm da und bleibt deshalb klein | `ui/startbild.ts` (Wörter und Knöpfe), `ui/auspacken.ts` (Zeitplan, Tippen), `ui/bausatz.ts` (Zeichnungen), `audio/tor.ts`, `sprache` |
| `src/boden.ts` | bestellt den Boden bei einem Helfer auf einem zweiten Kern, schon während das große Programm lädt | nur der Helfer `view/table/boden-helfer.ts`. Der nutzt nur `world` und aus three zwei Umrechnungen |
| `src/main.ts` | baut alles zusammen, treibt Bild und Speichern an | alles |
| `src/session.ts`, `src/film.ts` | Betriebsart, Auswahl, Reisen und Filmkamera | alles außer `ui` |
| `src/folge` | der erzählte Film: Drehbuch je Folge, Schnittfolge und Erzähler, siehe [bauen.md](bauen.md) | `sim`, `regions`, `src/shown.ts` |
| `src/shown.ts`, `src/vorlauf.ts` | welche Welt zu sehen ist; Vorbereitung einer Filmwelt in kleinen Portionen | `sim` |
| `test`, `tools` | Prüfungen ohne Browser, Platzvergabe, Bildmessung, Aufbereitung der [Tonaufnahmen](audio.md) | |

`src/contract.ts` ist der Vertrag zwischen Welt, Ansicht und Bedienung: `sim/port.ts` erfüllt die Seite der Welt (`WorldPort`), `session.ts` die der Ansicht (`ViewPort`). `src/regions/contract.ts` ist der Vertrag zwischen Kern und Arealen. Beide enthalten nur Typen.

## Simulation und Ansicht

1. **Die Simulation weiß nichts vom Bild.** Sie rechnet überall gleich genau, auch wo niemand hinsieht. Vereinfacht wird nur die Darstellung. Einzige Ausnahme ist `sim/viewer.ts`: Dort ist das Hinsehen selbst die Ursache.
2. **Die Ansicht hält keinen eigenen Stand der Dinge.** Ein `update` leitet das Bild aus der Welt ab und darf Bilder auslassen. Ferne Areale bekommen nur jedes vierte Bild einen Aufruf, und wovon weder etwas noch ein Schatten zu sehen ist, nur etwa zweimal je Sekunde (wer gerade Rauch macht, jedes vierte), immer mit der ganzen Zeit seit dem letzten. Kommt eines ins Bild, ist es in diesem Bild an der Reihe. Was ein Areal bewegt, stellt es nur in seinem `update`: Danach werden seine Lagen einmal nachgeführt (`view/scenery.ts`), nicht noch einmal beim Zeichnen. Reine Zierbewegung (Schwanken, Nachlaufen) darf in der Ansicht bleiben.
3. **Zufall kommt aus festen Startwerten.** Jedes Areal bekommt über `Site.rng` eine eigene Folge aus seinem Ordnernamen, damit eine Änderung hier nichts anderes verschiebt. `Math.random` ist in Simulation, Lage und Arealen tabu.
4. **Kleine Schritte.** `World.advance` teilt die Zeit seit dem letzten Bild in Schritte von höchstens 1/22 Sekunde (`LÄNGSTER`): Wer 30 Bilder je Sekunde knapp verfehlt, soll die Welt nicht doppelt rechnen. Prüfungen rechnen meist mit 1/30 Sekunde (`STEP`). Eine Filmwelt läuft, solange sie zu sehen ist, in festen Schritten von 1/120 Sekunde, damit sie auf jedem Gerät gleich abläuft und trotzdem weich aussieht. Die Reihenfolge der Teilsysteme steht in `sim/world.ts` und ist Absicht: Wetter, Strom, Ereignisse, Bahn, Werkstatt, Päckchen, Verkehr, Markt, Leute, Regie, Betrachter, Geschichten. Die Regie (`sim/regie.ts`) ist nur in Filmwelten besetzt und kommt nach den Leuten, weil Dinge an ihnen hängen können. Die Geschichten kommen zuletzt, weil sie nur erzählen, was im selben Schritt geschah.
5. **Schlüssel bleiben für immer.** An Kennungen von Häusern, Orten und Wegpunkten hängen Speicherstand (`sim/save.ts`), Heft und Simulation.
6. **Nur `shown.ts` weiß, welche Welt zu sehen ist.** Der Film zeigt eine andere als die eigene. Die eigene steht dann still, und nur sie wird gespeichert. In der Ansicht hält darum niemand Leute, Züge oder Autos aus dem Aufbau fest: `update` sucht sie in dem `w`, das es bekommt. Wer kein `w` bekommt, fragt `Shown`. `test/wechsel-areale.test.ts` vergleicht nach einem Wechsel jedes Areal mit einem frisch gebauten.

## Wie die Welt entsteht

1. `world/town.ts` baut die Stadt vollständig: Gelände, Straßen, Gleise, Häuser, Wege.
2. `world/compose.ts` setzt die Regionen aus `regions/all-plans.ts` an. Die Stadt ändert sich dabei nicht mehr. Unbekannte und doppelte Namen brechen mit einer Meldung ab.
3. `world/layout.ts` ist die Adresse, aus der alle anderen lesen. `world/places.ts` sammelt die Orte ein, die Regionen und Areale nennen. Von Hand wird es nicht gepflegt.
4. `view/table/boden.ts` rechnet, was die Ansicht vom Gelände des ganzen Tisches braucht: Höhen, Normalen und Bodenfarben, eineinhalb Millionen Punkte. Im Browser tut das ein Helfer; seine Felder wandern herüber, ohne kopiert zu werden, und danach wird er beendet. Lässt der Browser keinen zu oder antwortet der Helfer nicht binnen 15 s (`FRIST` in `boden.ts`), rechnet die Seite an derselben Stelle selbst, mit demselben Ergebnis. Mitgeliefert wäre es schlechter: Die Höhen allein sind gepackt 3 MB, und nur die Farben (360 KB) sparten weniger Zeit und Speicher als der Helfer.
5. `sim/world.ts` belebt sie. Beim Start läuft die Welt ein Stück vor, damit schon alles unterwegs ist.
6. `view/stage.ts` baut das Bild, `view/scenery.ts` darin die Areale. `Stage.build` hält zwischen den Teilen an, damit das Startbild weiterläuft; nur die Areale entstehen noch in einem Stück. Nahdetails folgen erst nach dem ersten Bild, die nächsten Orte zuerst. Auch ein Haus zeichnet seinen Kleinkram erst dann: noch einmal mit demselben Würfelwurf, und alles andere fällt in `Leer` (`geo.ts`). Wer die Reihenfolge des Aufbaus ändert, verschiebt einzelne Ecken um Millimeter bis Zentimeter: Gleiche Formen teilen sich ein Netz über gerundete Maße (`unit` in `geo.ts`, `once` in den Bausätzen), und das genaue bestimmt, wer zuerst kommt.

**Tunnel:** Das Gelände ist ein Höhenraster und kann keine Höhle bilden. `view/table/roehren.ts` kennt deshalb Verlauf und Münder aller Tunnel, schneidet am Portal das Gelände auf (`tunnelCut`, wie `edgeCut` an den Kanten) und liefert das Licht im Berg. `view/table/tunnel.ts` baut Röhren und Portale. Den Tunnel am Salzstollen baut dessen Areal. `test/tunnel.test.ts` meldet jeden Fels im Lichtraum der Züge. Die Lichtkarte kennt nur Draufsicht: `imFreien` schneidet deshalb das Zuglicht am Portal ab, sonst läge es auf dem Berg. Beim Begleiten führt `view/camera/tunnelfahrt.ts` die Kamera hindurch.

### Grundriss des Tisches

`world/table/regions.ts` hält die neun Flächen **und ihre Reihenfolge**: Stadt, Streichholzwald, Klemmenau, Gipsgebirge, Bücherkuppen, Glutwinkel, Wollweiden, Vorläufig, Harzmeer. *Wer später kommt, passt sich an* und übernimmt die Randhöhe jeder früheren Region. Das Harzmeer kommt zuletzt, damit kein Nachbar unter den Wasserspiegel sinkt. Zwischen ihm und der Reihe darüber liegt eine Kante mit sichtbarer Wand. An den übrigen Grenzen liegt ein Werkstoff auf dem anderen, siehe *Nähte*.

`world/table/network.ts` hält Ring, Halte, Landstraßen und ihre Kreuzungen, `world/lanes.ts` die Fahrspuren in der Stadt und über Land, `world/table/ways.ts` die ebenen Bauflächen, `regions/network.ts` die Züge des Rings und die Fußwege zwischen Regionen und über den Ring. Regionen behandeln das als fertig und bauen nie hinein.

**Stadt und Ring** verbinden zwei Bögen (`LINK_IN`, `LINK_OUT` in `world/town.ts`), beide Netze sind Einbahnstrecken. Nur der Kurze Freitag fährt darauf. Er hat einen eigenen geschlossenen Weg über beide Netze (`world/freitag.ts`) und wird nie von einer Fahrlogik an die andere übergeben. Ob ein Stück frei ist, sagt der, dem es gehört: in der Stadt `sim/rail.ts`, wo er als `guest` auftritt, auf dem Ring `sim/blocks.ts`. Er wartet nur auf den Bögen, dort steht er niemandem im Weg.

## Vertrag der Areale

Ein Areal ist ein Ordner. Der Kern kennt es nur über diese Teile:

| Teil | Datei | Inhalt |
|---|---|---|
| Grundstück (`Plot`) | `plots.ts` der Region | Fläche, Anschlüsse (`gates`), Stromviertel, Budget. Steht fest, bevor gebaut wird |
| Plan (`Content`) | `plan.ts` | reine Daten ohne three: Häuser, Grundflächen, Stege, Wege, Orte. Darf `world/layout.ts` nicht laden, weil es erst aus den Plänen entsteht |
| Bild (`Scene`) | `build.ts` | bekommt ein `Site`, stellt Modelle auf, gibt bei Bedarf ein `View` zurück |
| Modelle (`Model`) | `index.ts` und Nachbardateien | Bauwerke mit Fuß bei y = 0 und Schauseite nach +z |
| Griffe (`Griffe`) | `griffe.ts`, wenn nötig | was geschieht, wenn jemand ein `Thing` aus dem Plan antippt |
| Film (`Shot`) | `film.ts`, wenn nötig | Einstellungen für die Filmkamera |
| Geschehen (`Jetzt`) | `jetzt.ts` der Region | was gerade geschieht, für Karte und Lampen. Nur aus der Welt abgelesen, ohne three; `regions/all-jetzt.ts` sammelt |

Eine Region hat dieselben Teile für das, was zwischen ihren Arealen steht.

**Nähte** sind Szenen auf einer Grenze: Deckensaum, Leinenrand, Platinenkante, Papierbogen, abgetauter Schnee. `regions/naehte/alle.ts` zählt sie mit eigenem Budget auf, `view/scenery.ts` baut sie, sobald beide Nachbarn stehen. Die Linien gehören `world/table/naehte.ts`, damit Bodenmuster und Körper dieselbe Kante haben. Den Querschnitt zieht `kante.ts` und lässt Straße und Gleis frei. `wald.ts` hält Bäume fern. Was fest steht, trägt die Region, auf deren Boden es steht, in ihren Plan ein.

- **Areale sprechen nie direkt miteinander.** Leute kommen über Angebote (`sim/visit.ts`), alles Übrige über Ereignisse der Welt oder ihren Zustand.
- **Der Tagesplan gehört dahin, wo jemand wohnt oder arbeitet. Was am Ziel geschieht, gehört dem Ziel:** wo Platz ist, wie man dort sitzt und wie lange.
- **Eigenes liegt im eigenen Ordner.** Gemeinsame Bausteine (`regions/model.ts`, `regions/place.ts`, `view/geo.ts`, `view/props.ts`) werden benutzt, nicht für einen einzelnen Ort umgebaut.
- **Namen von Wegpunkten** sind im Areal schlicht. Bekannt sind die eigenen, die `gates` der Region und Haustüren als `tür:<Schlüssel>`.

### Besuche

Ein Angebot sagt, was es gibt, wann, für wie viele und wie lange. Ein Plan nennt ein bestimmtes Angebot oder nur eine Art („essen“, „schauen“). Dann zählt, was offen und erreichbar ist, und Nahes wiegt mehr als Fernes. Der Platz wird erst bei der Ankunft belegt. Sonst stünden Bänke leer, während jemand noch stundenlang unterwegs ist. Ist alles voll, wartet die Figur kurz, versucht etwas anderes und geht zuletzt heim. Freigegeben wird immer, auch wenn ein Ablauf abbricht.

## Bild

- **Festes** (`Site.g`) landet in Kacheln, nach Größe der Bauteile sortiert. Was im Bild zu klein wird, entfällt Teil für Teil (`view/tiles.ts`), und was verdeckt ist, sobald das Paket der Kachel geladen ist (`view/masken.ts`, gerechnet von `tools/masken.mjs`). Braucht ein Areal dafür einen anderen Werkstoff, setzt es `eigen` (`Festes` in `view/geo.ts`) und wird eine Kachel für sich: der Markt ohne Schnee am Wandfuß, die Fabrik mit ihrem Raumlicht.
- **Nahes** (`Site.near`) folgt derselben Regel, wird aber später aufgebaut und wirft keinen Schatten.
- **Gebaute Schrift** (`Site.schrift`, im Modell `schrift`) ist ein eigenes kleines Netz, das nach einem Sprachwechsel neu entsteht (`view/lettering.ts`). In `base` oder `detail` bliebe sie deutsch.
- **Bewegtes** (`Site.part`) kostet zusammen einen einzigen Zeichenaufruf (`view/movers.ts`). Eigene Netze sind nur für Glas, Eis, Schnüre und Ähnliches da.
- **Innenräume** gehören nie nach `Site.g`: Der Kern kennt Größe, aber keine Verdeckung. Sie bekommen eine Regel, von wo man sie sieht (`before` in `regions/place.ts`).
- **Raumlicht** (`Site.interior`, `view/interior.ts`): Jede Fläche rechnet mit den Lichtquellen ihres Raums. Ein grobes 3D-Feld je nahem Raum liefert Ecken und Schlagschatten, ohne echte Lichter und ohne Schattendurchgang. Die Raumnummer steht im Bauteil an der Stelle des Stromviertels. Die Geschenkefabrik behält ihr eigenes Licht (`view/workshop-kit.ts`) und ein Schattenfeld über alle 16 Räume zugleich (`regions/stadt/werkstatt/schatten.ts`), weil man sie alle auf einmal sieht und sie am eigenen Aggregat hängt. Bei Nebel bleibt ein Raum aus der Nähe und von innen klar, von draußen verschwindet er am Tag wie sein Haus, nachts scheint sein Licht durch (`roomClear`).
- **Mitfahren** (`view/cabin/`): `Mode` und `Order` `mitfahren` nennen mit `on` ein Fahrzeug oder einen Ort. Ein Fahrzeug bekommt Fensterplätze, sobald sein `Look` `seats` und `cabin` hat (`coachCabin` in `cabin/coach.ts`, die Ausstattung je Zug ist ein `Stil`; der Postbus hat `cabin/bus.ts`): Raumplan, Zeichnung, Scheiben, Türen, beste Plätze. Wo er als Nächstes hält und wo man dort aussteigt, sagt sein `Carrier` in `rolling/fleet.ts`; daraus entstehen Schild, Gong und Ansage. Einen Ort trägt man in `cabin/places.ts` als `Source` ein. Sie liefert je Bild den Blick (`Eye`) und mit `null` das Ende; ausgestiegen wird für alle in `Session.leave`, die Kamera steht dann bei `after`. Der eigene Wagen hält unter 40 000 Dreiecke und kostet zwei Zeichenaufrufe, nur solange man mitfährt. Nach dem Aussteigen zieht die freie Kamera ihren Zielpunkt auf den Boden, `after` muss also von dort aus gedacht sein. Der Ballon ist der Ort `ort:ballon` und wird über `fahrzeug:ballon` angetippt; sein Korb von innen steckt in `view/sky.ts`. Die Plätze an Orten liefert `view/mittendrin/`: `plätze` für `places`, `angebot` für den Knopf auf Fahrkarte und Karte (`ViewPort.seat`), `tafel` und `zumTun` für die Tafel „Spielen“ (`ViewPort.board`). Ob ein Platz gerade geht und ab wann (`Seat.later`), steht nur dort, bei jedem Platz als `zeit` und `braucht`. Hinsetzen geht in der Oberfläche immer über `takeSeat` (`ui/shell.ts`), es stellt nötigenfalls die Uhr. Ein neuer Platz braucht einen Eintrag in `tafel` und ein Bild in `ui/spiel-bilder.ts`. Ein neuer Platz ist eine Quelle und eine Zeile in `ORTE`. Kann man dort etwas tun, setzt die Quelle `tipp` (bekommt den Sehstrahl und gibt eine `Answer`, deren Text das Ergebnis nennt), `rat` (kurze Aufforderung) und `ziel` (worauf der Finger zeigt). `Session` macht daraus `ViewPort.hint` und `touch`, die Oberfläche zeigt es in `ui/rat.ts`. Soll ein Platz ohne Schleier in die freie Kamera übergehen, setzt er `frei` (Beispiel: `regions/stadt/modellbauklub/platz.ts`; beim Wechsel in die Stadt hält `blende.ts` ein einziges Standbild der Miniatur fest, und eine Welle gibt von der getippten Stelle aus die echte Stadt frei). `Place.scharf` nimmt an winzigen Orten die Unschärfe weg. Regeln und Folgen eines Spiels stehen in `sim/` (`weiche`, `schuettelbaum`, `schneemann`, `schneebau`, `versteck`, `kirchenstille`, `wunsch`). Langeweile überbrückt `Bühne.eile`: Der Schleier ist zu, die Welt läuft vor, die Uhr steht so lange, Ereignisklänge schweigen. Wer nur neben dem Betrachter steht, gehört nicht zur Simulation und meldet sich in jedem Bild neu (`Stage.guests`). Niemand kommt den Augen näher als `ARMLÄNGE` (`company.ts`, geprüft in `test/fahrgast-naehe.test.ts`): Wer im Wagen am Betrachter vorbeimüsste, nimmt die andere Tür oder blendet an seinem Platz ein und aus. Ein offener Platz ohne `Cabin` bekommt sein Licht über `Bühne.schein`, etwa die Gondel.
- **Oberflächen** (Holz, Putz, Ziegel, Stein) rechnet der Shader aus Lage und Normale, ohne Bilddateien (`view/surface.ts`).
- **Böden** der Regionen (Maschen, Platine, Leinen, Schlacke, Bauplan, Gips, Waldboden) zeichnet der Shader nah wie fern scharf (`view/floors.ts`, eingesetzt in `view/ground.ts`). `world/table/ground.ts` liefert dazu nur mittleren Ton und Deckung. Bei Belägen mit fester Kante ist die Deckung ein Abstand: 0,5 heißt genau auf der Kante. Die Kanten selbst stehen in `world/table/naehte.ts`, die Platine hat ihre in `boardInset`. Fußwege, Kupfer und Aufdruck liegen als Kantenabstand in den Karten (`view/maps.ts`). Jedes Muster blendet mit `seen` aus, bevor es flimmern kann.
- **Figuren** haben feste Haltungen, dazu freie aus Winkeln (`strikeCustom` in `view/folk/acts.ts`). Areale können freie noch nicht anmelden.
- **Der Weihnachtsmann** (`sim/weihnachtsmann.ts`, gezeichnet in `view/weihnachtsmann/`): Beim Start steht die ganze Fahrt fest, danach folgt alles aus `events.t.schlitten`. Die Schornsteine stehen als Tabelle `KAMINE` in der Simulation, der Test vergleicht sie mit den gebauten Häusern. Wer ein Haus umbaut, passt sie an. Seine Päckchen liegen neben der Rampe zurück (`beiseite` in `sim/parcels.ts`), damit auch der rote Knopf nachts etwas findet. Mitfliegen ist ein Platz (`view/mittendrin/schlitten.ts`), der nur aus `lage` liest. Für das Kind hält `hält` die Laufzeit an: beim Winken in der Halle, am Schornstein bis zum Tipp und beim Abschied. Startet das Kind die Fahrt, füllt `bereitlegen` den Stapel auf zwei Päckchen auf.
- **Das Feuerwerk** (`sim/feuerwerk.ts`, gezeichnet in `view/feuerwerk/`): `PROGRAMM` ist der ganze Ablauf, `RUHIG` die Fassung für „Weniger Bewegung“. Eine Rakete mehr ist eine Zeile dort; `test/feuerwerk.test.ts` achtet darauf, dass nie mehr als drei in einer Sekunde aufleuchten und alle Funken in den Vorrat passen. Eine neue Art steht in `arten.ts`, ein neues Bild aus Funken in `formen.ts`. Die Bahn jedes Funkens rechnet die Grafikkarte, das Hauptprogramm schreibt nur beim Abheben. Den Ton ruft das Bild (`onRakete`), damit er auch zu eigenen Raketen und zum Hochformat passt.
- **Strom:** Alles Leuchtende gehört zu einem Viertel aus `world/quarters.ts` und geht mit ihm aus. Feuer und Petroleum tragen `q: -1`.
- **Detailstufen:** Die Werte stehen in `view/engine.ts`, Reihenfolge, Wahl und Sparen nach Bildverlust in `src/stufen.ts`, die Automatik in `view/stufe.ts`.

## Verworfen, mit Grund

| Möglichkeit | Grund |
|---|---|
| Ferne einfacher simulieren | spart kaum Zeit und schafft zwei Wahrheiten: Der Zug, der drüben lädt, soll derselbe sein, der ankommt |
| Regionen nachladen oder getrennte Szenen | Bahn, Licht, Schatten und Schnee gehen über Grenzen, der Film springt überallhin |
| Weichennetz für alle Bahnen | Umladen ist sichtbar und schöner. Die Züge beider Netze bleiben auf ihrem, nur der Kurze Freitag wechselt |
| Gleise und Straßen je Region bis zur Grenze | Alle müssten sich an jeder Grenze genau treffen |
| Gemeinsame Zufallsfolge | Jede Änderung an einem Ort veränderte alle anderen |
| Platz schon beim Losgehen belegen | Bänke stünden leer |
| Spiegelglanz auf Figuren und Lack | bleicht die Farben aus, abgeschwächt ist er kaum zu sehen |
| Eckenschatten bei Nacht, stärkere am Tag | nachts 0,2 bis 0,3 ms auf „hoch“ und kaum zu sehen, am Tag ohne Wirkung |
