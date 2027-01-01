# Offene Punkte

Was bekannt ist und noch aussteht. Erledigtes wird hier gelöscht, nicht abgehakt.

## Bis zur Fertigstellung

**Ziel:** Kindern macht sie Spaß, und sie ist aus jeder Entfernung schön. Fertig ist sie, wenn alles hier erledigt, unabhängig geprüft und auf der [Webseite](https://bagbag.github.io/winter-world/) ist.

**Film** ([Drehbücher](film/uebersicht.md))
- Folge 1 „Die Nacht, in der der Zug wartete“: gebaut und geprüft. Offen: Den Ton hat noch niemand gehört.
- Ganze Folge einmal in Echtzeit ansehen, deutsch und englisch, am Rechner und am Handy hochkant.
- Regel aus der ersten Prüfung: Bei jedem Witz sieht das Kind mehr als die Figur. In Kapitel 1 fährt der Zug darum hinter Herrn Eiligs Rücken weg, während er noch bindet.
- Folge 5 „Stopp!“: gebaut, geprüft und in der Auswahl. Den Ton hat noch niemand gehört.
- Folge 2 „Hatschi!“: gebaut, geprüft und in der Auswahl. Den Ton hat noch niemand gehört.
- Folge 4 „Der Papierflieger“: gebaut, geprüft und in der Auswahl. Den Ton hat noch niemand gehört.
- Folge 3 „Der Hügel macht Mäh“: gebaut, geprüft und in der Auswahl. Den Ton hat noch niemand gehört.
- Alle fünf Folgen einmal ganz in Echtzeit mit Ton ansehen, deutsch und englisch.

**Rückmeldungen vom 30.12.: umgesetzt, noch offen**
- Ton schon beim ersten Tipp: steht, unabhängig geprüft. Offen: Pinguine und Hohen Hügel einmal anhören, am echten iPhone den ersten Tipp nach dem Neuladen.
- Neue Streichhölzer: Die ersten stehen gut eine Minute nach dem ersten Stummel, alle nach rund 47 Minuten. Bekannt: Wer eine halbe Stunde lang alle paar Sekunden verstreute Stummel antippt, halbiert das Tempo, weil die Trupps kreuz und quer fahren. Ein Löschhelfer kann stehen bleiben, wenn sein Holz sich inzwischen erledigt hat (`sim/loeschke.ts`, Phasen `zielt` und `mittel`); mit erlaubten Eingaben in 69 Läufen nie aufgetreten.
- Fahrt durch den Tunnel: am echten iPhone ansehen, ob der Schwenk vor dem Berg ruhig wirkt.
- Wartender Rundgang: Nach einem Tipp fliegt er rund 20 Sekunden nach der Antwort weiter. Ob das für still zuschauende Kinder lang genug ist, zeigt nur ein echtes Kind (`RAST` in `src/session.ts`). Am Handy ist die kleine Fahrkarte neben dem Pfeil rund 50 Punkte höher als vorher.

**Mitmachen**
- Spieltest ohne Vorwissen, zu beheben, in dieser Reihenfolge:
  1. Foto: Am echten iPhone ansehen, wie das Speichern erscheint.
  2. Kirche: alle Plätze einmal mit Ton.
- Sternwarte: „Durchs Fernrohr schauen“ steht (siehe [bedienung.md](bedienung.md)). Offen: am echten Handy spielen und einmal mit Ton anhören. Idee für den Tag, noch nicht entschieden: Dann zeigt das Rohr ins Bastelzimmer, und man sucht darin etwas Großes, empfohlen „Finde die Uhr“. Dafür den Blick selbst durch eine runde Maske schicken, nicht das Zimmer ein zweites Mal zeichnen, und nach Süden schauen, dort gibt es am meisten zu sehen.
- Schilder am Handy: Die Namen schrumpfen nach drei Sekunden auf ihr Zeichen, dazu im Pult „Namen zeigen“ und „Alles ausblenden“. Gebaut. Offen: am echten Handy mit dem Finger ausprobieren und einmal mit dem Vorleser hören.
- Schafweide, klein: Mittags liegt Fussels Hütte im Schatten, dadurch ist das Kraulen etwas dunkel. Beim Arbeiten bleibt eine Hand von Masche unter dem Poncho.
- `wegZu` (`sim/loeschke.ts`) und `weg` (`sim/katzenpublikum.ts`) suchen beide Wege auf einem Raster, jede in ihrer Gegend. Braucht noch jemand eine, gehören sie zusammen.
- Überraschungen: Mehrere laufen zugleich, ein Tipp auf eine laufende fliegt hin (siehe [bedienung.md](bedienung.md)). Offen: am echten Handy ausprobieren und mit Ton anhören, wenn vieles zugleich klingt, auch den Chor: Seine Aufnahme dauert zwei Minuten, das Ständchen nur eine. Der Stromausfall hat keine Kachel, denn er dauert rund zweieinhalb Minuten und sperrt so lange beide Katzen, die Strom brauchen.
- Tour (Kamerafahrt, mit der jeder Besuch beginnt): steht (siehe [bedienung.md](bedienung.md)). Offen: am echten Handy prüfen, ob es kurz vor einem Abflug stockt (die Wegsuche ist auf mehrere Bilder verteilt), und ob ein Kind sie versteht. Ruhige, schöne Plätze ohne viel Bewegung bleiben, das ist so gewollt (Nutzer, 30.12.). Klein: Hochkant stehen Stapel (`wald-kragenknopf`) und Dübel (`vorlaeufig-bau`) manchmal neben dem Bild, die Schlittschuhläufer (`see`) sind dort winzig, und in `gips-huette` verdeckt die Theke die Wirtin halb. Direkt nach dem Päckchenwagen (`paket`) verpasst sie den Weihnachtsmann manchmal.
- Päckchenreise: Drei ruhige Einstellungen stehen. Offen: am echten Handy ansehen und mit Ton anhören. Klein: Selten wartet das Geschenk rund 15 Sekunden; hinter der Rutsche ist es gut eine Sekunde verdeckt. Sehr selten, bisher nur in Läufen mit lauter Eisenbahnen, steht ein Stück bis zu 100 Sekunden: Der abgelöste Wichtel bleibt am Platz stehen, und die Ablösung wartet daneben (`sim/workshop.ts`, Schichtwechsel, vermutlich ein besetzter Freizeitplatz in `go`).
- Schneeball, Papierflieger, Mütze und Chor als Kacheln: einmal anhören. Klein: Wer den Chor ruft, sieht die Sänger nahe der Bühne hinrennen; wer weiter als 6,5 weg ist, steht gleich dort.
- Feuerwerk: Die Vorführung vom Floß auf dem Meer steht. Offen: am echten Handy ansehen und anhören.
- Streichhölzer: Feuer, Mütze, alle Löschmittel, Kran, Wippe, Nachthemden und der Kerzenlöscher vom Turm stehen (siehe [bedienung.md](bedienung.md)).
- **Ladebildschirm.** Neu seit 29.12. (Karton packt das Dorf aus, Knöpfe erst am Ende). Offen: auf einem echten iPhone ansehen.
- **„Alle Streichhölzer an!“ ist überarbeitet (vom Nutzer gewünscht).** Der eigene Ablauf für viele Flammen ist weg. Gemessen am 29.12.: letzte Flamme nach rund 12 Minuten, 245 bis 260 von 354 brennen ab, höchstens zwanzig löschen zugleich, nach rund 47 Minuten steht alles wieder. Der Schlauch stellt 52 bis 59 % der Einsätze (nachts rund zwei Drittel), tags und abends kommen alle fünf Mittel vor. Stand:
  1. Kein Sonderfall: Das Ereignis zündet nur alle an, Tag und Nacht, ohne die Uhr zu stellen. Steht. Offen: Nördlich vom Gleis reicht der Schlauch nicht hin; fehlen Leute für ein anderes Mittel, bleiben dort nur Schneebälle (rund 29 s je Flamme).
  2. Aus ist aus: Nach anderthalb Sekunden leuchtet auf dem Holz nichts mehr. Steht.
  3. Jede Flamme beleuchtet Schnee, Bäume, Leute und Häuser flackernd, dazu Rauch, nach einer Regel für 1 wie für 354. Steht (`src/view/loeschen/feuerschein.ts`). Offen: Löschwasser und Spiegelungen nehmen das Feuerlicht nicht auf; Bildzeit messen, wenn der Stromsparmodus aus ist.
  4. Die Kamera folgt den Löschleuten, jeder Klick auf das laufende Ereignis geht gleitend zu einem zufälligen anderen. Kein Text. Steht: ein Holz von der Ankunft bis zum Ende, im Mittel 40 s, dann das nächste. Quer steht sie tief und nah, und Häusern weicht sie aus. Die Flamme ist ganz im Bild, Flüge zwischen Einsätzen steigen über die Wipfel, und die Kamera wechselt nach Möglichkeit Mittel und Leute. Offen: Im dichten Wald sind die Leute manchmal bis zu 16 s nicht frei zu sehen, hochkant um 20 Uhr einmal 20 s halb hinter einer Tanne (an Richtung und Auswahl ist genug gedreht; helfen würde nur, Tannen dort zu versetzen); weite Flüge sind recht schnell (bis 203 Einheiten je Sekunde); nach der letzten Flamme fehlt das Aufstellen neuer Hölzer (das erste steht erst rund 95 s später, nötig wären ein späteres Ende und eigene Bildausschnitte). Am 29.12. unabhängig abgenommen, das Sägewerk ebenso. Wäre schön: Abends zeigt der Film ohne Klick noch oft den Schlauch (10 von 14 Feuern); von der Eimerkette ist nur ein Teil im Bild; in der Filmeinstellung `wald-saegewerk` verdeckt das Eichenblatt lange den unteren Teil der Säge. Wäre schön: nachts verschmelzen dichte Flammen zu einem gelben Fleck; bei „Weniger Bewegung“ hochkant läuft der Trupp manchmal aus dem Bild; der Knopf fehlt kurz, wenn gerade nirgends sonst gelöscht wird.
- Streichhölzer, noch zu prüfen: Bildzeit mit allen Flammen am echten iPhone, alle Klänge anhören, „Weniger Bewegung“ beim Aufstellen. Bekannt: Beim Aufstellen vieler Hölzer streift ab und zu ein Kopf das Holz; im dichten Wald verdecken Tannen manchmal die Löschleute; Haspel rennt zu ihrem Schlitten sehr schnell, wenn sie weit weg ist.
- Antippen, Runde A steht (siehe [bedienung.md](bedienung.md)). Offen: am echten iPhone prüfen, ob der Tipp stockt (er liest das Tiefenbild einmal, selten zweimal, und wartet dabei auf die Grafik; ruckt es, das Ergebnis erst ein Bild später abholen, wie `probe` es tut); Türen der 42 Häuser mit eigener Hülle; manche Sachen am Rand eines Areals haben noch keinen Namen und bekommen nur den Schneeball.
- Antippen: Die Runden A bis C stehen (siehe [bedienung.md](bedienung.md)). Nur eine Idee, für die Fertigstellung nicht nötig: die Schublade.
- Antippen, sofort: Zeichenstift, Mühlen, Spinnrad, Druckpresse, Zirkel, Schmiedehammer, Thermometer, Schul- und Katzenglocke, gezeichneter Brunnen und Klebebandrad beginnen beim Tipp gleich (siehe [bedienung.md](bedienung.md)). Offen: am echten Handy antippen und einmal anhören. Klein: Hochkant ist vom Bild des Zeichenstifts nur das linke Drittel zu sehen, und er fährt beim Malen zeitweise hinaus. Idee: die Glocke im Spachtelturm von Oberputz.
- Das große Schaf wirkte ruckelig: Der Film ging auf Bildschirmen mit 120 Hz ungleichmäßig weiter, das ist behoben (`src/shown.ts`). Offen: am echten Bildschirm bestätigen, auch außerhalb des Films.
- Weihnachtsmann: Er fliegt jeden Abend ab 18 Uhr. Das eigene Geschenk vom Wunschrad bringt weiter die Post: Zurückgelegt läge es stundenlang neben der Rampe, während das Kind ihm folgt, und auf der Päckchenreise dürfte es nicht umgeladen werden. Den Ton zur Bahn und beim Mitfliegen hat noch niemand gehört. Wer beim Mitfliegen aussteigt, lässt ihn an den übrigen Schornsteinen noch je sieben Sekunden warten.
- Ansgars Angel und Ziegen: Rolle, Platsch und hüpfende Stiefel einmal anhören, dazu das Meckern der Reihe nach (eine Aufnahme in fünf Tonhöhen) und die Landung auf dem Schirm.
- Burgbrunnen und Turmladen: Das Quaken ist ein hochgedrehtes Knarren, eine Froschaufnahme gibt es nicht. Einmal anhören, dazu den langen Fall mit Platsch und Echo und das Rumsen des Ladens.
- „Kleine Welt“, der Zoom in die Miniatur im Modellbauklub mit der neuen Welle: am echten Handy ansehen und einmal anhören.
- Buchstabenweide und Quirlbrunnen: die Klänge beim ersten, zweiten und dritten Tipp einmal anhören, und beide am echten Handy antippen.
- Würfel am Kran und Keks: die Klänge einmal anhören (der Würfel klackt dreimal, je Möwe ein Ruf, bei der Sechs tutet ein Boot; am Keks ein Knacks, dann piept die Maus), und beide am echten Handy antippen.
- Karussell, Großer Baum und Wunschkasten: Wiehern, Hufe, „O Tannenbaum“, die Rutschpartie des Sterns, Schluckauf und Rohrfahrt einmal anhören, und alle drei am echten Handy antippen.
- Glaskugel und Mützenhäuser: Pusten, Plopp und den Flötengruß der drei Häuser einmal anhören, und beide am echten Handy antippen.
- Sägewerk Span: Der Weg vom Zweig zum Streichholz steht (links braun, rechts rot, Rot erst nach dem Topf). Erna bleibt am Werk, deshalb läuft die Säge auch nach einem großen Brand jeden Tag. Offen: Säge, Bleistiftspitzer, Sprung in den Topf und Einwurf einmal anhören und am echten Handy antippen; Schlitten, Rollen und Kräne füllen am Handy die untere Bildhälfte (beiseite stehen Bäume im Rückweg). Idee: Morgens bringt ein Schlitten die Zweige vom Tischrand, dann sieht man, woher sie kommen.
- Tauchtopf am Sägewerk: Plopp, Knarren und Klecks einmal anhören, dazu die Klänge der morgendlichen Herstellung, und den Topf am echten Handy antippen.
- Kronkorken und Schneekugelbahn: die vier Töne, den Schluckauf und das kleine Lied einmal anhören, dazu Rollen, Aufprall und Platzen der Kugeln, und beide am echten Handy antippen.
- Film, nur am echten Gerät zu prüfen: Zweimal Zurück am Handy (anhalten, dann in die eigene Welt), und einmal alles mit Ton anhören. Klein: Der Schäfer in Folge 1 (4.2, 4.5) sitzt im Schatten.
- Die Einträge der Tafel „Spielen“ erklären sich jetzt selbst. Offen: Jemand spielt sie durch, der nichts darüber weiß, mit echtem Finger, mit Ton und mit einem Vorleseprogramm.
- iPhone: Läuft nach der Speicherrunde am echten Gerät viel besser und bleibt so (Nutzer, 29.12.). Kommt das Verschwinden wieder, zeigt `?diagnose` hinter der Adresse die Ursache (siehe [bedienung.md](bedienung.md)). Eine kleine Fassung fürs Handy wird nicht gebaut.
- Endprüfung der Welt (29.12.), behoben bis auf:
  1. Harzmeer: Aus der Nähe zeigt die Mulde des Löffels am Leuchtturm kleine helle Lichtsplitter, Ursache unbekannt (die Dicke der Schale ist es nicht). Die Eiskante ist mit 15.948 von 16.000 bewegten Dreiecken voll.
  2. Kamera: Salzlampe, Wetteramt, Glasbläserei, Knäuel, Kalter Ofen, Papiermühle und Schutzhütte ragen etwas über ihre Klötze hinaus.
  3. Kleine Reste der zweiten Prüfung: Von steil oben verdeckt das Vordach die Marktverkäufer, die Hutkrempe von Kerzen-Jörg einen Teil seines Gesichts. Zwischen den Lampen am Umspannwerk ist es nachts nah recht dunkel.
  4. Film: In Folge 1, 4.5 läuft die Stange des Rechenrahmens über den Hut des Schäfers. Die Sichtprüfung (`test/folge-sicht.ts`) sieht Leute, Fahrzeuge und einfache Häuser nicht, deshalb nach großen Änderungen an der Welt alle Einstellungen einmal ansehen.
- Gartenzwerge, Elefant im Eis, Gartenbahn, Schneefiguren, Pinguine auf dem Eis am Stiel und Leuchtturm: die Klänge einmal anhören und alle am echten Handy antippen.

**Welt**
- Harzmeer: Bäcker Krume wartet noch nicht auf den Mehlkahn. Die Sackrutsche am Mehlsteg reicht nicht bis zum Kahn, dort ist es zu flach. Daumenabdruck, Brunnen und See könnten weicheres Wasser bekommen.
- Vorläufig: Bewegte Dreiecke der Bauplätze liegen knapp unter der Grenze (113.744 von 114.000). Den Weltwechsel dort bei ruhigem Rechner messen.
- Wollweiden: mittlere Entfernung. Fussel gähnt abends nur zu hören, ein Maul zum Öffnen haben die Hunde noch nicht.
- Klemmenau: Bildzeit mit den neuen Funken messen, Katzenuhr bei ruhiger Bewegung ansehen.

**Sprache**
- Neue Texte jeder Gegend auf Deutsch und Englisch, neue Schilder im Bild ansehen.

**Zum Schluss**
- Bildzeiten mit allen Regionen in Ruhe messen, auf allen Stufen.
- **Grafik einzeln wählbar (vom Nutzer gewünscht):** „Genauer einstellen“ im Schaltpult. Offen: „Voll“ auf dem Tab S8 und in Safari ansehen; das erste Umschalten der Kleinteile hält das Bild hier einmal rund 0,15 s an, auf einem Tablet länger.
- **Galaxy Tab S8 (vom Nutzer gewünscht):** Auf dem Gerät `?diagnose` öffnen und die Tafel ansehen, erst sie zeigt, ob Rechnen oder Grafik bremst. Mit vierfach gebremstem Prozessor rechnet hier ein Bild rund 28 bis 35 ms, gemessen vor dem 31.12. Seitdem kommen Areale, die weder zu sehen sind noch ins Bild schatten, nur jedes vierte Bild an die Reihe, und Ruhendes wird nicht neu gerechnet: 21,5 → 16,4 ms (31.12., fertige Seite, vierfach gebremst), am 1.1. noch einmal rund ein Zehntel weniger (`docs/qualitaet.md`). Bekannt: Kommt der Hafenkran neu ins Bild, kann er kurz ein wenig anders stehen, und Dampf aus verdeckten Arealen ist etwas dünner.
  - **Gemessen am 1.1.2027 mit 8add5ed** (Stadt, „Niedrig“, `?diagnose`): Tab S8 23 bis 28 statt 11 Bilder/s, die Aussetzer von 234 ms sind weg; Rechnen rund 20 ms je Bild, mit weniger Dreiecken 38 Bilder/s, mit halber Auflösung 34. iPhone: 60, später 39, mit weniger Dreiecken wieder 60, Auflösung ohne Einfluss; volle Auflösung läuft nach Ausprobieren gut, mehr Effekte ruckeln. Steam Deck: 60, Grafik 6 ms, Rechnen 14.
  - **In Arbeit:** Kacheln nur so weit und so fein zeichnen, wie man sie sieht; Bewegtes nach sichtbarer Größe rechnen; Effekte billiger und Stufen neu gewichtet (Schärfe vor Effekten); neue Messtafel ohne Bildschirmtakt; kürzeres Laden (vierfach gebremst 24 s bis zum Startknopf, fast alles eigenes Rechnen).
  - **iPhone, am wichtigsten:** iOS 27.3.1 schließt die Seite beim Laden (1.1., zweimal nach 5 bis 6 s, noch ohne Bild) und früher im Spiel (nach rund 4 min, einmal 25 min). Beim Aufbau legt die Seite 6,5 GB an, davon leben am Ende rund 0,6 GB; Spitze im Seitenprozess 1,9 bis 2,1 GB nach knapp 5 s (WebKit am Mac, „mittel“, am iPhone nicht gemessen). Es ist vor allem Müll: Areale 1,64, Bodenkarte 1,15 GB. Der WebKit-Fehler mit `flat` ist dort wohl behoben und nicht die Ursache. Abfall von 60 auf 41 Bilder/s mit 5a33510 wiederholt, nur weniger Dreiecke helfen; vermutlich begrenzt das Gerät seine Leistung, nicht bewiesen.
  - **Reihenfolge:** neue Messtafel, Speicher beim Laden, Dreiecke, Rechnen (Bewegtes, Welt), Ladezeit, Effekte und Stufen. Jedes einzeln geprüft und veröffentlicht; was zuerst fertig ist, geht zuerst hinaus. **Fertig, wenn:** iPhone lädt zehnmal hintereinander und läuft 15 min ohne Neustart; Tab S8 und ein Mittelklasse-Telefon (Adreno 810) halten 30 Bilder/s in der Stadt, auch nach 10 min; ein einfaches Telefon ist gemessen und läuft auf „Niedrig“ ohne Hänger (Gerät gesucht, Maßstab sind Geräte wie diese, nicht das neueste iPhone); Startknopf auf dem Tab S8 unter 12 s. Verworfen: fertige Geometrie ausliefern (gepackt 26 MB).
  - **Grundsätzliche Alternative, erst als Versuch:** Jede Form nur einmal speichern und viele Male hinstellen statt jedes Teil auszubacken. Gezählt beim Start: 154.000 gebackene Teile (fest 42.000, nah 102.000, Rest Bewegtes; nichts deutet auf doppeltes Backen) mit 10,3 Mio. Ecken, aber nur 13.000 verschiedene Formen; 479 davon (77.000 Ecken) decken 89 % der Teile und 73 % der Ecken. Spart Speicher und Aufbau, macht gröbere Fassungen einfach. Offen ist das Tempo beim Zeichnen: mehr Rechnen je Ecke oder mehr Aufrufe, und Ecken sind auf iPhone und Tablet schon der Engpass. Entscheiden nach einem kleinen Versuch auf echten Geräten, nach der laufenden Arbeit.
  - **Unabhängige Prüfung (1.1.), am Code bestätigt und verteilt:** Die alte Messtafel trägt keine Ursache fürs iPhone (ihre zwei Normalspalten liegen 50 % auseinander); `World.advance` rechnet ab 33,4 ms je Bild zwei Schritte statt einem; das Bodenraster passt fertig in 376 KB; der neue Vereinfacher hat drei Fehler und braucht mehr Speicher, darum gehen die sichtbaren Zellen zuerst allein hinaus.
  - **Warum die Seite schließt, ist offen:** Das iPhone hat für 15:09 und 15:29 (1.1.) keinen Speicherbericht geschrieben; der einzige des Tages (11:31) betrifft ein fremdes Hintergrundprogramm. Speicher bleibt möglich, ist aber nicht belegt. Kein Fehlalarm durch Weggehen oder Neuladen während des Ladens (WebKit am Mac, acht Versuche). Nächster Beleg: `verlust.ts` hält künftig den Ladeschritt fest.
  - **Klein, aus der Gesamtprüfung von 142:** In einem hohen, schmalen Fenster (720 x 1280) verdeckt das offene „Spielen“-Feld den linken Teil der Knopfleiste.
  - **Neue Messtafel (`?diagnose`, steht):** Offen: je einmal „Kurz“ auf Pixel 7 Pro, iPhone, Tab S8, Steam Deck, bevor die übrigen Verbesserungen hinausgehen, und danach noch einmal. Klein: Bei 1280 x 720 liegen die letzten Zeilen unter dem Rand; nach dem vierten Abbruch in fünf Minuten fehlt die Resttafel; auf sehr schnellen Geräten wird eine Zusatzlast zu klein angezeigt.
  - **Speicher, Stand der Suche:** Kein stetiges Wachstum beim Spielen (ein Lauf, 5 min). Ecken früher hochladen half nicht (Seitenprozess gleich, Grafik 95 MB mehr), verworfen. Auf „Mittel“ meldet WebGL 431 MB, davon nur 150 Ecken; der Grafikprozess von WebKit braucht 888, der Unterschied ist ungeklärt.
  - **Texturen auf dem Telefon** (440 × 752, Dichte 3, gezählt): „Mittel“ 289 MB, „Niedrig“ 186. Der Unterschied ist fast ganz der Boden: `MAP_SIZES.table` 4096 statt 2048 in `maps.ts` (Farbe 57 statt 14 MB, Schnee 21 statt 5). Zu prüfen: Sieht man auf einem Telefonschirm den Unterschied, und braucht die Schneekarte die volle Breite? Beides zusammen wären auf „Mittel“ rund 60 MB. Danach die Bilder mit 2048 Punkten Breite, zusammen rund 100 MB auf jeder Stufe.
  - **Geprüft und bereit, erst nach den Messungen mit b21b38d zu veröffentlichen:** Löschkes alter Trupp, billigere Welt, billigere Effekte samt schärferem „Hoch“, Laden samt Speicher, vergebliche Arbeit je Bild, eigenes Schattenmaterial. Zusammen 1199 Tests grün, gemeinsam im Browser geprüft, Urteil: veröffentlichen. Danach einzeln: sichtbare Zellen samt Ruhe (geprüft; das Gerät entscheidet, in Fahrt rund 7 % mehr Prozessorzeit an der Stadt; vorher die Dreieckszahlen in `qualitaet.md` auf 1,69 / 0,88 / 1,35 Millionen nachziehen und die Zimmergrenze in `aufwand.test.ts` enger fassen), dann die gröberen Formen. Die Mac-Zeiten der Effekte am Markt und von nahem (0,74 und 0,55) entstanden unter fremder Last und sind zu wiederholen.
  - **Gröbere Formen, fertig gebaut** (`grob.patch`, auf Zellen und Ruhe): 440 × 752 niedrig, in Tausend Dreiecken heute / mit Zellen / nur grob / beides: Stadt 1798 / 1692 / 1594 / 1517, Markt 1226 / 879 / 1173 / 873, Tisch 1378 / 1348 / 1135 / 1114. Dafür rund 700 Zeilen mehr und ein Bauschritt. Kommt hinein, sobald es geprüft ist (Prüfung läuft), als eigener Schritt nach dem großen Paket: Tab S8 und iPhone liefen in den alten Messungen mit weniger Dreiecken deutlich flüssiger. „Mittel“ am Mac: Tisch 4583 auf 4000, Stadt 3189 auf 2902; „Hoch“ wird noch gezählt. Unter 1 Million an der Stadt führt dieser Weg nicht. Nächster Hebel dafür: das Schattenbild, rund 500 der 1700 Tausend, fast alles darin kleiner als ein Schattenpunkt.
  - **Pixel 7 stürzt beim Laden ab (Nutzer, 1.1. abends, b21b38d, mit `?diagnose`), am dringendsten.** Offen: Seite, Chrome oder die ganze Oberfläche des Telefons? Auch ohne `?diagnose`? Welcher Ladeschritt steht danach oben links? Das Laden ist mit und ohne Messtafel dasselbe. Seit 0c11024 hält `?diagnose` den Schritt auch über einen Absturz von Chrome fest. Verdacht nach Größe: alles auf einmal in `karten` (111 MB Bilder, 27 MB Ecken, Fernschatten mit 774.000 Dreiecken ohne Pause), Treiberfehler in `probe`, erstes volles Bild. Zeigt das Gerät `karten`, dort in Schritte teilen. Online mit dem nächsten Stand: Ein Verlust beim Laden macht den nächsten Versuch gleich sparsamer, und `?diagnose=niedrig` lädt von Anfang an auf „Niedrig“. Der Reddit-Beitrag wartet darauf.
  - **Vollbild (vom Nutzer gewünscht), gebaut, in Prüfung:** Knopf neben „Ton“ und auf dem Startbild, Taste V. iPhone und iPad bekommen stattdessen den Hinweis „Zum Home-Bildschirm“ mit eigenem Symbol. Am echten Android, iPhone und iPad noch zu prüfen. Flicken: Scratch `tempo/vollbild`, dazu drei Symbolbilder.
  - **Zielbild (1.1. spätabends, nach den zwei Versuchen), geht allem darunter vor:** Das Gerät baut die Welt wie heute. Beim Veröffentlichen entstehen dazu nur Listen für die Ferne: je Kachel, welche Dreiecke man ab einem Abstand überhaupt sehen kann. Sie laden nach dem ersten Bild, `fein.ts` allein wählt sie, und fehlt oder veraltet eine, zeichnet das Gerät fein. Danach entfallen `grob.ts` und seine Tabelle. Der Bauplan (alles Feste vorab) ist verworfen: 0,3 s schneller, aber 4,5 MB mehr Download.
    - Die gröberen Formen (`grob.ts`) gehen mit den Korrekturen der Prüfung in Schritt 1 hinaus und entfallen, sobald Fernlisten und Schattenmaske stehen.
    - Prüfung der gröberen Formen (1.1.): Bild in Ordnung, aber Gewinn fast nur am Tisch und auf „Niedrig“/„Mittel“. Bei 440 × 752 Stadt / Tisch: „Niedrig“ −10 / −17 %, „Mittel“ −5 / −15 %, „Hoch“ und „Voll“ 0 / −14 %. Vorher zu beheben: Endlosrekursion beim Teilen in `tiles.ts:112`, wenn der Median gleich dem Minimum ist (heutige Welt nicht betroffen), Abweichung bis 0,31 statt 0,1 in der Doku, Größe im Merkmal symmetrischer Formen, Meldung bei fehlender Datei. Idee daraus: three bringt `meshopt_simplifier` mit, das beim Veröffentlichen die eigenen 274 Zeilen ersetzen könnte (gleich viel gespart, dreimal schneller, weicht an einzelnen Ecken mehr ab).
    - Schritt 1, unabhängig davon: das geprüfte Paket, Zellen und Ruhe, Schatten, Bildspeicher, Prozessorzeit, was beim Laden ohnehin bleibt. Messen vorher und nachher. Schritt 2: Fernlisten samt Schattenmaske, am Ende ohne `grob.ts`.
    - **Bauplan-Versuch an der Stadt, verworfen (1.1.):** ausfalten sparte vierfach gebremst 0,3 s vor dem ersten Bild und 0,8 s insgesamt (von 2,9), kostete aber netto 4,5 MB Download (heute 3,1). Hinstellen durch die Grafikkarte: 5.400 statt 160 Zeichnungen.
    - Rechenzeit je Bild, gebaut, in Prüfung: Ziel verfehlt, Stadt −4 % statt −25 %, Tisch −7 %. Keine große Einzelursache: Haltungen der rund 50 Areale 5,8 ms, Zeichnen 6,7, Welt 3,2, Figuren 2,9 (vierfach gebremst). Untersucht wird, wie viel davon auf Unsichtbares entfällt. Größer, nur geschätzt: Welt auf einen zweiten Kern höchstens 3 ms.
    - Bildspeicher, gebaut, in Prüfung: Telefon 440 × 752 „Mittel“ 296 auf 211 MB, „Niedrig“ 182 auf 143, „Hoch“ 434 auf 392. Dazu das „Spielen“-Feld im schmalen Fenster. Nebenbei gefunden: „Insufficient buffer size“ nach einem Stufenwechsel, schon vorher da, Ursache wird gesucht.
    - Zweite Runde Laden, gebaut, in Prüfung: Startknopf vierfach gebremst 13,3 auf 10,7 s. Zu klären: am Knopf mehr Speicher als vorher.
    - Schattenbild, korrigiert und angenommen (Scratch `tempo/schatten2/gesamt.patch`): Werfer unter einem halben Schattenpunkt Dicke entfallen, Nadelbäume werfen schlichter, auf „Niedrig“ zeichnet der abgeschaltete Fernschatten nichts mehr. Tausend Dreiecke Stadt / Markt / Tisch: „Niedrig“ 440 × 752 552 auf 456 / 418 auf 395 / 447 auf 386, „Mittel“ 910 auf 683, „Hoch“ 1162 auf 1077 (Stadt). Bewusst in Kauf genommen, nur auf „Niedrig“ und weit weg: Pinzette ab 330, Ausleger des Hafenkrans und Zaunlatten ohne Schatten; dort kam und ging er schon vorher mit dem Abstand. Mehr bringt erst die Schattenmaske der Fernlisten.
    - Beim Veröffentlichen jede Datei aus dem gemeinsamen, geprüften Stand nehmen: Im Arbeitsbaum liegen ältere, uneingecheckte Fassungen der Zellen. Danach `qualitaet.md` auf die Regel und einen Satz heutiger Zahlen kürzen.
  - **Neue Reihenfolge (Wunsch des Nutzers, 1.1. abends): erst alles fertig machen, dann messen.** Online bleibt so lange b21b38d, damit jedes Gerät am selben Tag vorher und nachher misst. Alles Fertige liegt auf einem gemeinsamen Stand. In Arbeit: billigeres Schattenbild, zweite Runde Laden (Aufbau der Areale), Bildspeicher auf Telefonen samt „Spielen“-Feld im schmalen Fenster, Versuch Bauplan gegen Bausteine an der Stadt, Prozessorzeit je Bild (Ziel: ein Viertel weniger; auf dem Tab S8 kosten Dreiecke, Bildpunkte und Rechnen ähnlich viel, für mehr als 40 Bilder/s müssen alle drei sinken). In Prüfung: gröbere Formen. Danach zusammen prüfen, vorher messen, veröffentlichen, nachher messen.
  - **Fernfassung, Versuch gelungen, wird gebaut (Meilenstein 2):** Dreiecke im Bild ohne Schatten, vier Stufen: Stadt „Niedrig“ 965.000 auf 488.000, „Mittel“ 1.329.000 auf 660.000, „Hoch“ 1.395.000 auf 720.000, Tablet 1.666.000 auf 858.000; Tisch 663.000 auf 468.000; rund 1,5 MB nachgeladen. Vor der Freigabe zu lösen: Fachwerk (heute bleiben fern einzelne Balken stehen, neu sind manche gestrichelt), helle Streifen auf beschatteten Dächern, am Tisch mehr Zeichnungen (Tablet 1107 auf 1420), Springen beim Zoomen, Markt ungemessen, Schattenmaske (sonst bleibt die Stadt bei 1,0 statt 0,7 Mio.), Erzeugung dauert 5 bis 10 Minuten.
  - **Nächster Engpass, vorhergesagt:** Zeichenaufrufe. `eng.render` braucht in der Stadt vierfach gebremst 7,8 ms für 260 Aufrufe, davon 5,8 reine Kosten je Aufruf. Hebel: alle Kacheln eines Materials in einen Puffer und einen Mehrfachaufruf je Durchgang. Danach auf dem iPhone der Speicher, er begrenzt Schärfe und Effekte.
  - **Danach zu prüfen:** gleichmäßiger Takt von 30 Bildern/s, wo 60 nicht zu halten sind; Schatten von Stehendem nicht in jedem Bild neu zeichnen.
  - Einzelne große Bodenstücke bauen noch am Stück (Schafweide rund 40 ms bei vierfach gebremstem Prozessor). Auf „Niedrig“ springen die Leiterbahnen in Klemmenau beim Zoomen um 1 bis 2 Punkte.
  - Solange eine am Pult gewählte Sache auf ihren Tipp wartet, liest der Hinweis weiter bis zu dreimal je Sekunde das Tiefenbild und wartet darauf.
  - Am 29.12. ohne gültige Messung geändert, weil der Rechner im Stromsparmodus lief: Schneeflecken und Stein (`view/ground.ts`, `view/floors.ts`), Nebel nahe am Blickpunkt (`view/material.ts`), Eisschollen und Wassersaum (`view/wasser.ts`, `view/table/sea.ts`), unten geschlossene Tannen (`view/flora/conifers.ts`, `view/forest.ts`). Mit f6b5ccf vergleichen, auch die Startzeit und „Alle an“, und einmal am echten iPhone.
- Ein echtes Handy, echtes Safari. In der Safari-Engine (WebKit 26.6) und Firefox 155 startet die Webseite ohne Fehler, Film und „Alle Streichhölzer an!“ sehen dort aus wie in Chrome (29.12.); Bildzeit dort noch messen.
- Rundgang durch alle neun Gegenden aus drei Entfernungen, Tag und Nacht: am 29.12. unabhängig gemacht, die Welt ist schön, das neue Lampenlicht stört nirgends. Beim Reisen steht die Hauptsache jedes Orts jetzt ganz und frei im Bild (`ganz(...)` in der `plan.ts`, gerechnet in `rahmen.ts`). Bekannt: Hochkant ragt sehr Breites seitlich hinaus (Mühlen, Hafen, Knäuel, Aufklappbuch, Buchtunnel, Zeichenstift), und in der Bleistiftallee steht der Stiefel groß im Bild; „Rutsch, oben“ ist oben angeschnitten; die Bude unterm Kragenknopf ist teils verdeckt; nach der Mitfahrt im Modellbauklub zielt die Kamera noch auf den Boden. Wäre schön: Nachts stehen an den Steilhängen im Gipsgebirge hohe Lichtsäulen über den Lampen (zwei Versuche sahen schlechter aus; nötig wäre die Lampenhöhe in der Lichtkarte, das kostet Speicher und einen Lesezugriff mehr), und die rosa Wege ziehen sich dort in die Länge.

## Regionen

Alle neun Gegenden sind eingeschaltet. Es gilt [qualitaet.md](qualitaet.md): lieber nur Landschaft als Halbfertiges.

Was noch fehlt:

- **Alle:** Empfänger für Päckchen (die Stadt beliefert nur sich selbst), Bewuchs und Zäune zwischen den Arealen, wo es noch kein `land` gibt.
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
- **Startzeit am iPhone.** Die Startkarte steht sofort, der Aufbau dahinter dauert beim allerersten Besuch auf einem simulierten iPhone 17e gut 20 s, weil Safari 78 Shader übersetzt. Danach liegen sie im Zwischenspeicher, dann sind es etwa 8 s. Kürzer wird es nur mit weniger Shadern. Die Wegtabellen in `sim/people.ts` haben keine Obergrenze.
- **Ruckler beim Hineinfahren.** Ein großer Ort wie die Schafweide wird in einem Stück gebaut, einmalig bis 14 ms.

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

## Flimmern (vom Nutzer gemeldet; die gemeldeten Stellen sind behoben, das hier bleibt)

- Der Flächenprüfer (`test/flaechen-*.test.ts`) erfasst Bewegtes nur in der Ruhestellung, den Kater gar nicht.
- Dünne Kanten sind treppig und wandern. FXAA verwischt Schrift und Leitungen, SMAA flimmert mehr, mehr Abtastungen halfen nicht durchgehend. Übrig ist zeitliche Glättung mit Bewegungsvektoren, ein größerer Umbau.
- Browser ohne `EXT_clip_control` nehmen die gewöhnliche Tiefe, dort zerfällt Fernes beim Mitfahren weiter. Firefox 155 gehört dazu (Meldung beim Start), angesehen ist die Fahrt dort nicht. WebKit 26.6 hat die umgekehrte Tiefe, je ein Standbild aus Ballon und Gondel zeigt die Ferne heil, die Bewegung ist nicht geprüft.

## Tempo ohne Verlust

- Bodenmuster einmal vorbereiten ist als Probe gemessen und verworfen: Eine Karte des ganzen Tisches mit 0,11 je Punkt spart auf „mittel“ vielleicht 2 bis 4 ms (unsicher, mit der Zeitabfrage der Grafikkarte gemessen), aber Fels wird sichtbar matschig, Schneekanten auf Strick streifig, sie braucht gerechnet rund 640 MB (mit 8 Bit je Kanal 320 MB) und muss bei jeder Änderung der Schneedecke neu entstehen (70 bis 430 ms). Nur glatten Schnee vorzubereiten spart nichts Messbares. Rauschen aus einer Tabelle lesen nur die einfachen Shader (`docs/qualitaet.md`).
- Dreiecke sparen: „Niedrig“ zeichnet an den acht Prüfansichten nur noch 44 bis 78 % (`docs/qualitaet.md`, „Aufwand prüfen“). Auf dem M5 Pro wartet ein Bild dadurch 14 bis 26 % kürzer auf die Grafik (31.12., Stadt, Tisch, Markt, abwechselnd gemessen), das Rechnen dauert 0,1 bis 0,2 ms länger. Anlass war ein Galaxy Tab S8, auf dem „niedrig“ zäh lief.
- Die Schleifen über die Lampen in `interior.ts` haben auf „mittel“ und „hoch“ eine Grenze, die erst im Bild feststeht. Fest wäre dort das Bild 10 bis 24 % schneller (M5 Pro), einzelne Bildpunkte (0,01 bis 0,1 %) würden aber anders gerundet. Die einfachen Shader haben sie fest.
- Lichtkarten und Raumtabelle auslassen, wenn sich nichts ändert: Feuer und Signale flackern in jedem Bild, auch am Tag, es gäbe nie etwas auszulassen.
- Kein messbarer Gewinn auf dem M5 Pro: Boden zuletzt zeichnen (dort verwirft die Grafikkarte Verdecktes ohnehin; es geschieht trotzdem, weil es anderen helfen könnte, belegt ist das nicht), Innenräume der Häuser auslassen. Stehendes und Bewegtes im Schatten zu trennen brächte höchstens 2 bis 4 ms auf „mittel“ und war nicht sicher messbar.
- Die Übersetzung aller 163 Programme dauert ohne Zwischenspeicher rund 0,3 bis 0,4 s und läuft neben dem Aufbau.
