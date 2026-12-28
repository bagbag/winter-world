# Bedienung

**Leitsatz: Die Welt ist die Bedienung.** Wer nur zuschaut, verpasst nichts. Wer anfasst, bekommt immer eine sichtbare Antwort und richtet nie bleibenden Schaden an.

Die Oberfläche steht in `src/ui` und kennt nur den Vertrag `src/contract.ts` und `src/sprache`. Die Welt antwortet ihr über `src/sim/port.ts`, Kamera und Film über `src/session.ts`. `ui.html` zeigt sie in der Entwicklung über einem Standbild mit erfundenen Daten.

## Heute

**Start:** „Herantreten“ oder „Leise herantreten“ (ohne Ton). Beim allerersten Mal beginnt der Film in Kapiteln. Später führt die Filmkamera durch die eigene Welt, bis man eingreift. Sie beginnt nah bei jemandem und geht dann reihum durch alle Gegenden. Nach 75 Sekunden Ruhe übernimmt sie wieder, und zwar in der Gegend, die man gerade vor Augen hat, vom ganzen Tisch aus dort, wo sie zuletzt war. Von selbst übernimmt sie nicht, wenn jemand ausgewählt oder eine Fläche offen ist, beim Fotografieren, bei ruhiger Darstellung oder wenn man es am Pult abschaltet. Mehr unter „Der Rundgang“.

| Absicht | Maus | Finger | Tasten |
|---|---|---|---|
| schieben | ziehen | ein Finger | Pfeile, W A S D |
| drehen, kippen | rechte oder mittlere Taste ziehen, auch Umschalt oder Strg | zwei Finger drehen, zwei Finger gemeinsam auf und ab | Q, E, Bild auf, Bild ab |
| näher, weiter | Rad | zwei Finger spreizen | +, − |
| Geschichten und Rundgang wählen | Film | Film | |
| Rundgang an, aus | an: Film, „Zeig mir die Welt“; aus: Tisch berühren | ebenso | Leertaste |
| Karte, Heft, Uhr, Pult | Leiste | Leiste | K, N, U, P |
| Spielen: hinein, mitfahren, ausprobieren | Leiste | Leiste | J |
| jemanden suchen | Karte | Karte | / |
| Gegend besuchen, ganzer Tisch | Karte | Karte | 1 bis 9, 0 |
| voriger Blick | Karte | Karte | Rücktaste |
| Foto | Spielen | Spielen | F |
| Ton | Leiste | Leiste | M |
| Griffe zeigen | Pult | Pult | G |
| Bedienung aus, ein | Pult | Pult | H |
| eine Ebene zurück | schließen | schließen | Escape |

Die Tabulatortaste führt durch eine Liste „In Sicht“ mit allem, was sich im Bild antippen lässt. Buchstaben und Ziffern lassen sich am Pult abschalten.

### Antippen

- **Der erste Tipp stellt vor, der zweite begleitet.** Eine Figur oder ein Fahrzeug bekommt zuerst eine Fahrkarte, die Kamera bleibt stehen, auch wenn gerade der Film lief. Beim Begleiten dreht Ziehen um sie herum.
- **Orte und Häuser** zeigen ebenfalls erst die Fahrkarte, der zweite Tipp reist hin. An der Haustür klopft es, und wer daheim ist, antwortet.
- **Boden und Bäume:** Aus der Nähe fliegt ein Schneeball oder rieselt Schnee vom Baum. Landet der Ball dicht neben jemandem, der steht, trifft er und bringt ihn zum Lachen. Fällt er ins Harzmeer, zieht er Ringe, und ein Fisch schaut nach; jeder vierte bringt ihn fast zurück, und nachts antwortet der Wal. Aus der Ferne legt der Tipp die Fahrkarte weg. Das Begleiten löst er nie.
- **Verdecktes zählt nicht** bei Figuren, Fahrzeugen und Griffen. Orte sind auch zu treffen, wenn etwas davorsteht. Wer dicht danebensteht, findet sich unter „Mehr“ bei „Auch hier“.

**Die Fahrkarte** sagt, wer das ist und was gerade geschieht. Unter „Mehr“ stehen Tagesplan, Bekannte oder Anwesende. Sie ist gelocht, solange man jemanden begleitet. In Zügen kann man mitfahren und sich dabei umsehen, mit Ziehen oder den Pfeiltasten: im Roten Brummer, im Winterexpress und im Tellerrand-Express am Fensterplatz, meist einem Bewohner gegenüber, im Postbus hinter dem Fahrer, in den übrigen Zügen vorn im Führerstand. Der Bus nimmt bis zur letzten Haltestelle mit, in der Pause ist Endstation. „Platz wechseln“ geht reihum: Fenster, Fenster gegenüber, Führerstand. Kurz vor dem Halt kommen ein Gong und die Ansage, im Wagen hängt sie als Schild. Wer am Halt aussteigt, steht auf dem Bahnsteig oder an der Haltestelle. Während der Fahrt und am Brückenhalt mitten im Meer sieht man den Zug danach von außen. Verdeckt eine Schneewehe das Fenster, schaut man nach einer Weile von selbst über den Gang, bei „Weniger Bewegung“ nicht. Wer einsteigt oder heimgeht, ist nicht fort: Die Kamera bleibt am Wagen oder vor der Haustür, die Fahrkarte sagt es.

**Auf dem Platz** gehört das Bild der Welt: Solange man mitfährt oder irgendwo sitzt, schrumpft die Fahrkarte zu einem Streifen mit Name und „Zurück“, in Zügen dazu ein Bildknopf für „Platz wechseln“. Die Leiste ist so lange fort.

**Mittendrin:** Alle Plätze stehen als Bilder auf der Tafel „Spielen“. Auch auf manchen Fahrkarten steht dafür ein weiterer Knopf. Geht es gerade nicht, sagt er, ab wann („Hineinsetzen: ab 9 Uhr“), und stellt beim Tippen die Uhr dorthin. Beim Zug heißt er „Auf den Zug warten“: Man steht hinter einem Zaun neben einem Kind mit Großvater, bis der Zug vorbeirauscht und der Lokführer winkt. In der Geschenkefabrik fährt man „Als Päckchen“ über Bänder und Rutschen; wer am Wunschrad ein Geschenk bestellt hat, begleitet genau dieses, mal im Karton, mal davor, in der Kirche setzt man sich in die Bank, abends ans Lagerfeuer in der Burgruine, zwischen zwei Kinder. In der Reißverschlussbahn steht man bergauf neben Haken über dem Schieber, der die Zähne auseinanderdrückt, oben wandert der Blick zur Stadt. Bergab steht man hinten und sieht ins Tal; der Platzwechsel liegt im Dunkeln. In der Gondel sitzt man mit dem Rücken zum Berg am Fenster, manchmal fährt jemand mit; auf dem Gipfel ist Endstation, dort sieht man über die Stadt. Wer den Heißluftballon antippt, kann „Mitfliegen“, von etwa 8 bis 17 Uhr und bis zur Landung. Sein Korb schaukelt dann nicht. Ziehen dreht den Kopf. „Zurück“ oder Escape führt hinaus, Zug und Päckchen enden auch von selbst. Der Knopf erscheint nur, wenn es gerade geht. Der Horizont bleibt gerade, schnelle Drehungen gibt es nicht. Bei ruhiger Bewegung steht der Blick am Zaun still und bleibt in der Reißverschlussbahn auf den Zähnen, und in der Fabrik wechselt er mit Blenden von Station zu Station. Nichts davon darf zum Nachmachen von Gefährlichem einladen: nie direkt am Gleis, nie mit der Hand am Feuer.

**Frei gehört der Blick dem Nutzer:** Nach dem Loslassen bleibt die Kamera stehen, auch wenn ein Zug durchs Bild fährt. Nur wer sie mitten in ein Haus fährt, wird einmal herausgestellt. Ausgewichen wird allein beim Begleiten.

**Reisen** ist ein Bogen: heraus, hinüber, heran, meist in höchstens gut drei Sekunden. Jede Eingabe bricht ihn ab. Züge, Autos und wer darin sitzt, werden dabei gleich begleitet, sonst wären sie bei der Ankunft weg. Die letzten zehn Blicke sind gemerkt. Eine Gegend, die noch rohe Platte ist, antwortet mit einem Satz.

### Flächen

Die Leiste zeigt Uhr und Wetter, Karte, Spielen, Film, Heft, Ton, Pult und den roten Überraschungsknopf. Das Foto liegt auf der Tafel „Spielen“ und im Pult. Wer am Wunschrad ein Geschenk bestellt hat, findet dort außerdem „Meins“: Ein Tipp führt jederzeit hin, erst zum Päckchen unterwegs, dann vor die Haustür. Kommt es an, klingt ein leiser Gong und ein Zettel mit Päckchenbild bietet „Hinreisen“ an. Im Film tritt sie nach vier ruhigen Sekunden zurück.

- **Uhr:** Stunde, Gang der Uhr (läuft, eilt sechsfach, steht) und Wetter. Der Gang betrifft nur die Uhr. Gewähltes Wetter ist in etwa fünf Sekunden da, bei Schnee und Sturm samt weißer Straßen. Es bleibt, bis man „Wechselhaft“ oder ein anderes wählt.
- **Karte:** Gleisbild mit fahrenden Zügen und eine Suche nach Figuren, Fahrzeugen und Orten. Farben, Straßen, Halte, Seil- und Reißverschlussbahn machen die Gegenden kenntlich, ein weißer Punkt mit Lichtkegel zeigt, wohin man gerade schaut. Ohne Eingabe stehen in der Liste, was gerade geschieht, die Züge, Bekannte, zuletzt Besuchte und die Gegenden, jede mit einem Satz dazu, wen man dort antrifft. Ist niemand draußen, sagt der Satz, wie es dort sonst steht. Brennt am Schild einer Gegend eine Lampe, lohnt sich die Reise jetzt. In Züge kann man gleich aus der Liste einsteigen, und wo es einen Platz mittendrin gibt, führt dieselbe Taste mit Wort dorthin. Nach jeder Wahl schließt sich die Karte, damit das Ziel frei liegt. Auf dem Handy weicht die Tafel, solange man sucht; quer steht die Liste neben ihr. In der vergrößerten Gegend trägt jede Taste Bild und Namen. Wird es eng, behalten die hinteren nur ihr Bild, denn wer nicht liest, findet daran hin. Ihre Namen stehen in der Liste. Auch Weichen lassen sich hier stellen. „Film von hier“ beginnt mit einem Fernbild der Gegend und bleibt erst einmal dort. Es fehlt nur, wo es keine Einstellungen gibt.
- **Spielen:** Bilder statt Wörter, damit auch ein Kind, das nicht liest, alles in zwei Tipps findet. Oben neun Plätze: Zug, Ballon, Kirche, Lagerfeuer, Reißverschlussbahn, Gondel, Päckchen, Postbus, Zug schauen. Darunter, was man ausprobieren kann: Geschenk, Schneeball, Baum, Weiche, jemanden begleiten, Katze, Foto. Ein Tipp setzt gleich hinein oder bringt hin, ein Zettel sagt dann, was man antippt. Nichts verschwindet: Ein blasses Bild mit Zifferblatt zeigt, ab wann es geht, und der Tipp stellt die Uhr dorthin. Eine Sanduhr heißt „gleich wieder“, der Tipp führt so lange dorthin, wo man den Grund sieht, etwa zur Elektrikerin. Ist ein Geschenk bestellt, führt sein Bild dorthin.
- **Heft:** Zeitung mit bis zu sieben Ausgaben, Geschichten, Bekannte, Funde und Adventskalender. Eine Geschichte erscheint, sobald man jemanden daraus angetippt oder in der Zeitung von ihr gelesen hat. Sie zeigt nur, was schon geschah, und führt mit einem Tipp dorthin. Bekannt wird, wem man das Herz gibt oder eine Weile folgt.
- **Pult:** fünf Stromhebel, Klang in drei Reglern, Gruß am Bahnhof mit Link zum Verschicken, Bewegung, Detailstufe, einzelne Hilfen, Heft leeren, Hilfe mit Kurztasten und Mitwirkende: wessen Aufnahmen, Schriften und Programme mitlaufen, mit Lizenz und Quelle.
- **Foto:** Unschärfe regeln, die Welt stillhalten, auf das tippen, was scharf sein soll (oder Pfeiltasten), auslösen mit Knopf, Leertaste oder Eingabe. Das Bild wird als Datei gespeichert.

### Der Rundgang

- **Auftakt:** Wer ihn startet, sieht zuerst den ganzen Tisch im Bastelzimmer. Danach geht es in die Gegend, die man vor Augen hatte, sonst in die nächste der Runde.
- **Runde:** Die Stadt, dann die acht Gegenden rundherum, mal links, mal rechts. Jede bekommt ein Fernbild und ein nahes Bild, die Stadt zwei nahe. Alle neun kommen in knapp vier Minuten dran. Das nahe Bild richtet sich danach, was gerade geschieht.
- **Seltenes** (Katze, Polarlicht, Feuerwerk, Schlitten, Fuchs auf der Straße) unterbricht, danach geht die Runde weiter. Was dabei ausfiel, wird nachgeholt.
- **Herr Eilig** kommt höchstens alle zehn Minuten vor. Sein ganzer Weg zum Zug gehört in den Film.
- **Ortsschild:** Es nennt beim Fernbild die Gegend, im Flug schon vor der Landung, danach Ort oder Person.
- **Blick:** wie ein Kind an der Tischkante, meist unter 20 Grad geneigt. Steht etwas im Weg, weicht die Kamera zur Seite aus oder geht näher heran und schaut höchstens 8 Grad steiler. Reicht das nicht, entfällt die Einstellung oder endet früher. Bewusst steil sind Modellbauklub, leuchtender Wal unter dem Eis und Zeichenstift. `test/rundgang.test.ts` prüft es.

### Der Film in Kapiteln

Er spielt in einer eigenen Filmwelt, die eigene steht so lange still ([aufbau.md](aufbau.md), Regel 6). Das Heft nimmt dabei nichts auf.

- **Kapitelwand:** Die Film-Taste der Leiste öffnet sie, sobald es Kapitel gibt. Ein Loch heißt gesehen, das laufende Kapitel ist gelb.
- **Zeig mir die Welt:** Der Rundgang der Filmkamera durch die eigene Welt hängt als grüne Karte neben den Geschichten und neben den Kapiteln, auch mitten in einer Folge. Die Leertaste startet ihn ebenso, und nach 75 Sekunden Ruhe beginnt er von selbst, dann ohne den Blick über die Welt.
- **Mehrere Geschichten:** Die Film-Taste zeigt zuerst die Bilder der Folgen und den Rundgang, nach einem Tipp auf eine Folge deren Kapitel. Das gilt auch, solange es nur eine Folge gibt. Mitten im Film kommen gleich die Kapitel der laufenden Geschichte. „Alle Filme“ und Zurück führen von dort zur Auswahl. Ein Loch heißt hier: alle Kapitel gesehen. `ui.html?folgen=5` zeigt es mit erfundenen Folgen.
- **Anhalten:** Tipp auf den Papierstreifen, Leertaste, Escape oder die Zurück-Taste des Handys. Tipp und Leertaste setzen fort. Im Halt führen Escape und Zurück hinaus, an denselben Ort in der eigenen Welt.
- **Tipp auf jemanden:** Er winkt nebenbei zurück, mehr geschieht nicht. Die Geschichte läuft unverändert weiter. Im Halt steht das Bild, dann winkt auch niemand.
- **Im Halt** liegen im Streifen: Noch einmal (dieses Kapitel von vorn), Kapitel, Text aus und Hierbleiben. Am kleinen Handy quer weicht ihnen so lange der Satz.
- **Der Streifen ist immer gleich hoch**, damit das Bild beim Lesen nicht springt. Die Kamera erfährt seine Höhe über `view.insets`, bei „Text aus“ ist sie null.
- **Am Schluss** startet nichts von selbst. „Noch einmal“ beginnt hier die ganze Geschichte von vorn, die nächste Folge wählt man selbst. Die Karten lassen die Figur in der Bildmitte frei: quer hängen sie rechts, hochkant liegen sie auf dem Papierstreifen.

**In der Welt beschriftet** Prägeband vom ganzen Tisch aus alle neun Gegenden, aus Regionshöhe die wichtigsten Orte. Eine Gegend außerhalb des Bildes steht mit Pfeil am Rand, damit vom ganzen Tisch aus keine fehlt. Näher dran steht nichts im Bild. Die Zoomstufen richten sich nach der sichtbaren Bildhöhe, weil derselbe Abstand im Hochformat etwas anderes zeigt. Geschieht etwas Besonderes außerhalb des Bildes, leuchtet höchstens eine Signallampe am Rand.

**Sprache:** Deutsch oder Englisch, auf der Startkarte und am Pult unter „Darstellung“. Beim Wechsel läuft die Welt weiter, Kamera, Fahrkarte und offene Fläche bleiben. Der Gruß bleibt, wie er getippt wurde. *Der Umschalter ist noch nicht freigeschaltet, siehe [sprache.md](sprache.md).* In der Entwicklung zeigt ihn `?sprache=en` oder `?sprache=de` in der Adresse.

**Gespeichert** wird im Browser: Einstellungen unter `tischrand.wahl`, das Heft unter `tischrand.heft`, die Welt samt Gruß, Weiche und Zeitungen unter `tischrand.welt`. Vom Film steht unter `tischrand.film` nur, welche Kapitel gesehen sind, ob der Text an ist und ob er schon einmal begann. Wer nach mehr als anderthalb Minuten wiederkommt, liest schon auf der Startkarte, wie lange er fort war und was derweil geschah, und mehr davon in der Zeitung. Beim allerersten Besuch leuchtet am Heft noch keine Lampe. Einmalige Hinweise erscheinen acht Sekunden nach dem letzten Tippen, Ziehen oder Drücken; bloßes Bewegen der Maus hält sie nicht auf.

## Regeln

- **Vier Gegenstände, vier Aufgaben.** Das Stellpult aus Blechkacheln trägt alles Schaltbare. Die Kartonfahrkarte beschreibt eine Figur, ein Fahrzeug oder einen Ort. Prägeband beschriftet die Welt. Die Bausatz-Anleitung ist das Heft. Alles ist deckend: kein Glas, kein Weichzeichner, keine Verläufe. Nur der Überraschungsknopf ist rot.
- Höchstens **eine Fläche** ist offen, dazu darf eine Fahrkarte liegen.
- Kein Zähler „12 von 40“, keine Prozente, keine leeren Felder, keine Aufgabenliste, keine Einblendung, die eine Reaktion verlangt. Einzige Ausnahme ist der Satz mit Lücken beim roten Faden.
- Nichts geht nur durch Überfahren, langes Drücken oder Ziehen. Maus, Finger und Tastatur lösen dieselbe Funktion aus.
- Jede Wirkung ist auch ohne Ton zu sehen.
- Eingriffe sind **Bitten**. Die Simulation führt sie aus, verschiebt oder verweigert sie, und das ist sichtbar. Keine Bitte darf Zusammenstöße oder Stillstand erzeugen.
- Eine Wirkung hat drei Takte: sofort eine Bewegung, bald eine Antwort, später ein Satz in der Zeitung. Danach stellt sich die Welt selbst zurück.
- Ruhige Darstellung gilt überall gleich: kein Flug, kein Schwanken. Statt zu fliegen, blendet die Kamera kurz ab.
- Langes Hinsehen darf etwas auslösen. Die Bedienung erklärt das nicht und zeigt keinen Fortschritt.
- Texte: kurze Sätze, Du, trocken und freundlich. Knöpfe sagen, was passiert. Eine Verweigerung erklärt sich: „Die Weiche ist besetzt. Sie stellt sich gleich.“
- Tasten mindestens 44 Pixel groß, Schrift mindestens 14 Pixel, sichtbarer Fokus (um die Anlage selbst ein Rahmen, wenn man mit Tab wandert), Zustände nie nur durch Farbe.

## Vorgesehen

- **Roter Faden.** Die Seite im Heft ist da, die Welt liefert noch keinen Inhalt. Auch sagt noch niemand etwas auf seiner Fahrkarte.

### Griffe

**Messing heißt: Fass mich an.** Jeder Griff trägt ein Teil aus Messing, nur die Hebel am Schaltpult haben rote Kugeln. Nichts anderes trägt Messing, und es sitzt immer auf dunklem Eisen. Auf Tagesschnee allein wäre es unsichtbar. Boden, Bäume und Häuser brauchen keines: Sie sind groß genug, dass man sie von selbst antippt.

| Rang | Eingriff | Was man sieht |
|---|---|---|
| Muss | Hebel am Schaltpult | Ein Viertel wird dunkel, Volta rückt aus. Der blaue Hebel lässt nur das Band der Werkstatt rückwärts laufen: Dort gibt es kein Trafohäuschen, Volta fände nichts zu reparieren |
| Muss | Weiche | Laterne dreht, der nächste Zug nimmt den anderen Weg. Ist sie belegt, blinkt sie |
| Muss | Schneeball | Boden antippen, Schnee stiebt, Hüte fliegen |
| Muss | Tanne schütteln | Schnee rutscht ab, wer darunter steht, ist weiß |
| Muss | Haustür | Licht geht an, wer daheim ist, schaut heraus |
| Muss | Kirchenglocke | Tauben fliegen auf, Leute drehen sich um |
| Stark | Schranke | lässt sich nur schließen, nie öffnen |
| Stark | Zug aufhalten | Signal bleibt kurz auf Halt, Herr Eilig schafft es vielleicht |
| Stark | Straßenlaterne | geht aus, bald kommt jemand mit der Stange |
| Stark | Wunschbriefkasten | eine Botin trägt den Gruß zum Bahnhof |
| Kür | Karussell, Angelschnur, Keks am Tischrand | schneller, ein Stiefel, ein Meteorit |

**Was davon läuft:**

- **Hebel:** fertig für die fünf Viertel der Stadt. Den blauen gibt es nur als Modell. Sie sind aus Stahl mit roten Kugeln, „Griffe zeigen“ findet sie trotzdem.
- **Weiche:** Sie stellt den Weg der nächsten Züge und antwortet mit einem Satz. Die Laterne dreht sich erst mit dem Zug, eine besetzte Weiche blinkt nicht.
- **Schneeball:** Er trifft, wer steht, und der lacht. Wer geht, wird nicht getroffen, Hüte fliegen noch nicht.
- **Tanne:** Es rieselt, aber niemand darunter wird weiß.
- **Haustür:** Klopfen und ein Satz, ohne Licht und ohne Gesicht.
- **Kirchenglocke:** fertig. Man zieht unten am Seil oder tippt oben die Glocke an.
- **Zwirns Schafe** in den Wollweiden: Ein angestupstes Schaf hüpft. Beim dritten Mal hüpft die ganze Weide, eines nach dem anderen.
- **Krümels Ausguck** in den Wollweiden: Dreimal am Tag schlüpft Krümel unter dem Gatter durch und hopst auf dem Zählrahmen, sein gelbes Garn zeigt den Weg. Ein Tipp ruft ihn heim, sonst kommt er nach einer Weile von selbst.
- **Hoher Hügel** in den Wollweiden: Er macht ein Auge auf und mäht, die Schlafmütze rutscht. Die Herde antwortet reihum, und die drei Mühlen drehen kurz schneller. Dann schläft er wieder ein.
- **Schraubzwinge** in Vorläufig: Die Spindel dreht sich, der Leim quillt. Beim dritten Mal platzt die Blase, und der Fingerhut-Aufzug hüpft.
- **Fernrohr** der Sternwarte: Es zwinkert zurück. Beim dritten Mal dreht sich die Kuppel.
- **Schalter für den Berg** im Gipsgebirge: Ein Licht läuft das Kabel hinauf, und die Salzlampe geht an oder aus, auch bei Tag. Beim dritten Mal hat sie einen Wackelkontakt. Danach stellt sich der Schalter zurück.
- **Feuerglocke** im Streichholzwald: Man zieht an der Quaste oder stupst den Eimer. Beim dritten Mal schlägt der Eimer Purzelbäume.
- **Nebelhorn** am Leuchtturm: Die Möwen fliegen auf und kreisen vor dem Turm, beim dritten Mal mit Purzelbaum.
- **Blasebalg** am Großen Ofen: Der Ofen glüht auf, beim dritten Mal fliegen Funken.
- **Hauptschalter** an der Leitwarte in der Klemmenau: Das Viertel wird dunkel, bis Ohmke kommt und einschaltet. Solange die Katze da ist, bleibt er liegen.
- **Das Große Ding:** Es brummt, beim zweiten Mal schnappt es, beim dritten hüpft es.
- **Kapellenglocke** im Bergdorf: Der Berg schnarcht. Beim dritten Mal ist er wach, und die Ziegen hüpfen.
- **Frühlingsglocke** im Glutwinkel: Wer ans Glas klopft, hört ihn gähnen. Je Klopfen blüht draußen ein Ring Blumen auf und zieht sich wieder zurück, beim dritten Mal wirbeln Kirschblüten.
- **Taktgeber** in der Klemmenau: fertig. Wer ihm an den Schwanz tippt, bekommt ein Miau, und er hüpft.
- Alles Übrige fehlt.

**Gemeinsam für alle Griffe** (`griff` im Vertrag, gebaut nach [bauen.md](bauen.md)):

- Antippen geht nur aus der Nähe, damit niemand vom ganzen Tisch aus versehentlich läutet. Wer den Griff trifft, meint nicht den Ort dahinter.
- Messing in Sicht blitzt etwa alle sechs Sekunden kurz auf, bei ruhiger Bewegung bleibt es ein blasser Punkt. Im Film und beim Fotografieren bleibt es aus. „Griffe zeigen“ findet auch Griffe ohne Messing.
- Schnelles Tippen hält einen Griff in Bewegung. Danach stellt er sich zurück, sein Stand wird nicht gespeichert. In die Zeitung kommt er höchstens einmal am Tag.
- Wer in der Nähe steht, dreht sich um. Sein Tag ändert sich dadurch nicht.
- Läuft eine Filmwelt, lehnt sie Griffe, Hebel, Weiche, Schneebälle, Bäume und Haustüren mit demselben Satz ab.

**Verworfen:** dauernd sichtbare Minikarte, Leute hochheben, Züge selbst fahren, freies Bauen, Erfolge und Benachrichtigungen, Anzeige der Vorräte. Vorräte sieht man als Stapel in der Welt, eine Anzeige machte daraus eine Wirtschaftssimulation.
