# Bauen: ein Areal, eine Region

Voraussetzung ist der Vertrag in [aufbau.md](aufbau.md). Wann etwas gut genug ist, steht in [qualitaet.md](qualitaet.md), was an einem Ort geschieht, in [geschichten.md](geschichten.md).

## Ein Areal bauen

Vorbilder: `src/regions/stadt/bauhof` (überschaubar, vollständig), `src/regions/stadt/see` (eigene Netze, Feuerlampen), `src/regions/stadt/bahnhof/build.ts` (viele bewegte Teile).

**0. Erst zeichnen.** Fünf Sätze vor der ersten Zeile: Umriss aus der Ferne, der eine Blickfang, was man erst aus der Nähe entdeckt, was sich bewegt, was nachts leuchtet.

**1. Grundstück** in `plots.ts` der Region: Flächen, Anschlüsse, Stromviertel, Budgetklasse (`klein`, `mittel` aus `regions/plot.ts`). Eine abweichende Grenze steht dort mit ihrem Grund. Fährt der Ring hindurch, `withRing` verwenden.

**2. Modelle** als `Model` aus `regions/model.ts`:

- `base` trägt den Umriss und steht für sich. `detail` kommt aus der Nähe dazu und ersetzt nichts. Mindestens die Hälfte der Dreiecke gehört nach `detail`.
- Bewegtes in `parts`, seine Stellung liefert `pose` allein aus dem übergebenen Zustand.
- Kleines grob halten: Ein Körper unter 0,1 Einheiten braucht keine zwölf Seiten. Was oft vorkommt, bekommt mehrere Feinheiten (`Step`).
- Häuser, Figuren, Bäume und Fahrzeuge kommen aus `view/houses`, `view/folk`, `view/flora` und `view/rolling`. Gebaut wird nur, was diesen Ort besonders macht.
- Waren tragen ihre Farbe aus `WARE` in `regions/model.ts`.
- Oberfläche über `stuff` (`view/surface.ts`). Keine Bilddateien, keine fremden Marken oder Figuren.

**3. Plan** in `plan.ts`, nur Daten: `places` (der erste Ort ist der Eintrag auf der Karte), `blocks` für die Grundflächen, `decks` für Begehbares über Boden oder Wasser, `walk` für Wege, `houses` mit festem `key`. Alles liegt auf dem Grundstück, Stege dürfen 15 Einheiten hinausragen.

- Jeder Ort nennt die Ränder seiner Hauptsache: `ganz(place(…), [links, rechts], [Fuß, Spitze], [hinten, vorn])` in Tischkoordinaten (`regions/umriss.ts`). Daraus rechnet die Kamera den Blick, mit dem man dort ankommt (`ankunft` in `view/camera/rahmen.ts`): von vorn, ganz im freien Bild, notfalls etwas von der Seite. Hochkant ragt sehr Breites links und rechts hinaus, sonst wäre es winzig.
- Gemeint ist, was man sehen soll, nicht das ganze Grundstück. Wo sich etwas bewegt, zählt der ganze Raum, den es braucht.
- Ein eigener Wunschblick kommt als Letztes dazu, etwa `{ yaw: -0.5 }`. `height` ist die kleinste Bildhöhe, ein größerer Wert zeigt mehr Umgebung.

**4. Bild** in `build.ts`:

- `place(site, modell, [x, y, z], ry, lit, sight)` stellt ein Modell samt Lampen, Fenstern, Schildern und Rauch auf und gibt `pose` zurück.
- Loses über `site.near` und `site.part`. Dieselbe `draw`-Funktion für gleiche Teile wiederverwenden, dann teilen sie sich die Form. Ein `near`-Aufruf bleibt unter 15 000 Dreiecken.
- Räume bekommen ihr Licht über `site.interior({ box, lights })`: Kasten und Lichtquellen nennen, die Zeichner damit umhüllen. Kein `glow` zum Aufhellen. Kerzen, Tannengrün und Polster liegen in `regions/einrichtung.ts`. Vorbild: `stadt/altstadt/innen.ts`.
- Räume nur mit `seen: before(at, ry)` zeigen. `until` nur setzen, wo es einen Grund gibt: Zu Kleines blendet der Kern von selbst aus.
- `group` eines aufgestellten Modells gehört nur dann in `View.group`, wenn eigene Netze daran hängen.
- `sign.write` nur bei neuem Text rufen, es malt den ganzen Bogen neu.
- Text schreibst du nur auf Deutsch, siehe [sprache.md](sprache.md). Buchstaben aus Körpern gehören in `schrift` des Modells oder Teils, nicht in `base`, `detail` oder `draw`.
- `update` liest die Welt und schreibt Stellungen. Figuren und Tiere anlegen und verändern, nicht je Bild neu erzeugen.
- Lampen aus `Model.lamps` hängen am Strom des Grundstücks. Eine Feuerlampe bekommt dort `q: -1`, eine eigene Schaltung `on`.
- Ein Haus mit `shell: 'eigen'` zeichnet das Areal selbst. Die Kamera kennt von ihm nur den Rumpf, Dach und Anbauten gehören in `blocks`.
- Nahdetails brauchen nach einem Kamerasprung gut eine Sekunde. Bilder zur Prüfung also erst danach machen.

**5. Leben.** Angebote und Tagespläne der Stadt stehen in `sim/town.ts`, ihre Figuren in `sim/people.ts`. Eine Bank ohne Angebot bleibt leer.

**Antippen** geht überall von selbst: Was in `blocks` oder `decks` steht oder nah an einem Ort liegt, trägt dessen Namen und bekommt einen Schneeball ab, ein Haus aus `houses` antwortet auf Klopfen (`src/sim/antworten.ts`, `src/view/houses/antwort.ts`). Welche Sache gemeint ist, entscheidet `src/view/picking.ts` am Tiefenbild: Leute zählen, wo das Bild sie zeigt, egal in welchem Klotz sie stehen. Eine neue Bude braucht dafür nichts. Die Bäume des Umlands und die Streichhölzer stehen in `src/world/wald.ts`; was mit einem angezündeten geschieht, steht in `src/sim/streichholz.ts`, wer es löscht, in `src/sim/loeschke.ts`.

**Löschen** (`src/sim/loeschke.ts`): Womit gelöscht wird, steht je Mittel in einer Datei unter `src/sim/loeschen/`, gezeichnet unter `src/view/loeschen/`. Ein neues Mittel erfüllt den Typ `Mittel` (`mittel.ts`) und kommt in die Liste `MITTEL`; sie sind reihum dran. Was dran war, stellt sich hinten an (`reihe`), was gerade nicht geht, bleibt vorn, und geht gar nichts, hilft der Schlauch. Kleiner wird eine Flamme nur durch `trifft`. Den Platz sucht jedes Mittel so, dass man es sieht (`sicht.ts`: Stämme, Häuser, Gerüste) und nichts durch Hölzer fliegt (`luftraum.ts`). Wege rechnet `wege.ts`: Was neu im Wald steht und kein `block` ist, muss dort als Hindernis hinein. Was jemand mitbringt, stellt er über `zurück` wieder ab. Zieht er es am Seil, wie den Schlitten am Kran und den Spritzenwagen an der Wache, erledigt `gespann.ts` Holen, Ziehen und Abstellen; der `Stellplatz` sagt, wo. Mittel mit `weit` holen Leute auch durchs Tor und fallen nachts aus. Was es nur einmal gibt (`einzig`), bekommt der nächste Trupp erst, wenn es wieder an seinem Platz steht. Wer einen Griff hält, bekommt ihn mit `greife` (`view/folk/folk.ts`) vor den Figuren in beide Hände. `hebt` in `streichholz.ts` hält eine Flamme über ihrem Holz, solange man es jeden Schritt ruft. Es gibt nur diesen einen Ablauf, für ein Holz wie für alle: `zündeAlle` zündet nur an, und `holtTrupp` ruft je vier Flammen einen Trupp, zusammen höchstens zwanzig Leute (`FEUER`, `LEUTE`). Wen ein Trupp noch braucht, dessen Platz ist schon vergeben (`plätze`): Ein Mittel, für das die Leute nicht mehr reichen, kommt nicht dran. Reicht der Platz nicht für das Mittel, das vorn steht (`reicht`), kommt kein neuer Trupp, und wer fertig ist, geht heim: Sonst nähmen kleine Trupps den großen Mitteln immer den Platz weg. Wohin müde Funken allein gehen, steht in `lichterketten.ts`. Was jeder gerade tut und wie spannend das ist, sagt `szenen` für die Kamera, beim Löschen und beim Aufstellen. **Die Kamera dazu** (`view/mittendrin/waldblick.ts`) zeigt immer einen Einsatz an einem Holz, von der Ankunft bis die Flamme aus ist, meist bis zum geholten Funken, bei einem Feuer wie bei allen. Während gelöscht wird, steht das Bild still. Mit ins Bild kommt, was `aufbau` des Mittels nennt: das Gerät und die Plätze der Leute daran, schon bevor sie da sind. Bevor sie irgendwo hinfliegt, prüft sie, wie gut man es dort sähe (`aussicht` in `rahmen.ts`): Was im Dickicht liegt, lässt sie aus, solange es Besseres gibt. Erst danach zählen ein anderes Mittel und andere Leute (`nächster`, `anderer`). Deshalb muss `aufbau` schon beim Ruf stimmen, auch beim Schlauch. Sieht man den nicht gut, der den Funken holt, geht es nach dem schwarzen Kopf gleich weiter. Springt die Richtung, fliegt sie hinüber, statt sich mit einem Ruck zu drehen. Gewürfelt wird dort, nie in `src/sim`. Gibt der Blick einer Überraschung ein `motiv` an, also was ins Bild soll, was frei sein muss und was davorstehen kann, findet `view/camera/rahmen.ts` Richtung und Abstand, quer möglichst von unten. Quer liegt, was am Boden ist, ganz über der Leiste oder größer links neben ihr (`neben`). Dabei zählt nur, was die Bedienung vom Bild frei lässt (`linse` in `rig.ts`). Häusern weicht sie dabei und im Flug aus (`amBau`), aber nur denen, die als `block` im Plan stehen. Zu einem anderen `motiv` fliegt sie so, dass ihr auch kein Baum das Bild verstellt, wenn nötig hinauf, über die Wipfel und wieder hinunter (`hub` in `arc.ts`). Den Wechsel auf Klick macht `weiter`; daran hängt auch der Knopf im Bild.

**Feuerschein** (`src/view/loeschen/feuerschein.ts`): Licht, Rauch, Funkenflug und der Glutschein von fern. Nachbarn teilen sich eine Lampe, höchstens 90 für den ganzen Wald, und jede Helligkeit läuft weich, damit nichts springt. Eine `Lamp` mit `hoch` ist ein Feuer in dieser Höhe: Sie kommt in die zweite Ebene der Lichtkarte (`maps.ts`), und `feuerAuf` (`material.ts`) rechnet daraus, dass Wipfel mehr abbekommen als der Boden. Grün behält dabei seine Farbe, sonst würden Tannen beige. Wer durch `paint` geht, wird von selbst beleuchtet, eigene Shader rufen `feuerAuf`. Bitte keine weitere Textur in `material.ts`: Das Gelände nutzt 15 von 16, mehr kann WebGL auf vielen Geräten nicht.

**Neue Streichhölzer** (`src/sim/holztausch.ts`, gezeichnet in `src/view/holztausch.ts`): Trupps ersetzen, was abgebrannt ist, Schritt für Schritt nach `phase`. Wo Schlitten und Kran neben einem Holz halten, rechnet `src/sim/holzplatz.ts`, und welche Hölzer ringsum sie von dort auch noch erreichen (`vonHier`). Ob statt des Krans die Wippe Platz hat und wie sie sich bewegt, steht in `src/sim/holzwippe.ts` (gezeichnet in `src/view/holzwippe.ts`). Was dort einzeln steht und kein Stamm ist, muss in `hürden`, sonst fahren sie hindurch. Wer gerade ein Holz hält, ist `gebunden`; niemand darf ihn wegrufen. Solange ein Trupp ein Holz vorhat, meldet er es mit `naht`, damit es sich nicht wieder anzünden lässt. Erna geht nie mit, weder in den Wald noch löschen (`amWerk`): Sie steht am Hebel, sonst stünde die Säge nach einem großen Brand tagelang still (`test/saegewerk-betrieb.test.ts`). Alte Stummel gehen im Hof an `src/sim/altholz.ts`: Dort läuft alles nach der Zeit, kein Trupp wartet darauf. Ist der Haufen voll, hüpft der Rest gleich in den Spitzer, auch nachts.

**Sägewerk Span** (`src/regions/streichholzwald/saegewerk`): Links ist alles braun, rechts rot. `matchstick` hat ohne `head: null` einen roten Kopf, darum gehört vor den Topf nur `rundholz` aus `kleinteile.ts` oder ein Zweig aus `zulauf.ts`. Der Zulauf ist eine Schleife, deren Naht man nie sehen darf: Der neue Zweig beginnt tief im Stammlager, der letzte auf der Kette liegt im Zweigkasten. Die Kette steigt nach hinten, damit man von Süden jeden Zweig sieht; davor darf nichts Hohes stehen. Die Rinde besteht aus sechs Stücken, jedes verschwindet in der Trommel des Schälers und ist kürzer als sie. Das Bild der Säge hängt an einer Zahl (`run`): Bei `LEER` steckt nichts in der Säge, dort hält sie zum Feierabend, und jedes Antippen legt genau einen ganzen Durchgang drauf. Jedes Holz, das ein Trupp aus der großen Schachtel nimmt, meldet `gibtHer`; dann taucht das Werk am selben Tag noch eines.

**Griffe** (was eine eigene Antwort hat), Vorbild `src/regions/stadt/altstadt`:

- `things` in `plan.ts` sagt, wo er sitzt. `at` liegt an der sichtbaren Oberfläche. Ob man sie sieht, entscheidet beim Tippen das Bild: Bau davor verdeckt sie, in einem Klotz (`blocks`) ab gut einer Einheit, hinter einem fremden Klotz ab einer halben. Das Leuchten des Messings und der zeigende Finger kennen nur die groben Klötze: Der eigene verdeckt die Stelle nicht, jeder andere schon. `test/antippbar.test.ts` prüft nur, ob fremde Klötze eine Stelle von allen Seiten versperren. Ob sie wirklich an der Oberfläche liegt, zeigt erst ein Tipp im Bild. `also` nennt weitere Stellen, `reach` die Größe. Messing gehört auf dunkles Eisen, Lebendiges und Großes bekommt `brass: false`.
- `griffe.ts` sagt unter derselben Kennung, was geschieht (`Griff` in `regions/contract.ts`), und steht in `regions/all-griffe.ts`. Ohne Tipp muss die Welt genau dieselbe bleiben: kein Zufall, kein Eingriff in Abläufe. Wirkt er in der Welt, dann mit `tut` einmal, bis er ruht, oder mit `stets` bei jedem Tipp. Lebt das Ding, sagt `da`, was es gerade tut: Der Satz steht auf der Karte seines Ortes, wenn kein Mensch dort ist. `null` heißt unterwegs, dann zeigt auch kein Finger darauf. Führt die Tafel „Spielen“ hin, nennt `blick` am Ding den Ausschnitt, in den die ganze Antwort passt.
- `build.ts` liest `griff(w, id)` aus `sim/griffe.ts` und leitet die Stellung daraus ab. `tipps` sagt, wann und wo getippt wurde, etwa für das angetippte Tier oder die Überraschung beim dritten Mal. Die Antwort beginnt sofort, nicht erst nach einer Sekunde. `eye.calm` heißt: kleiner ausschlagen, nichts fliegen lassen.
- `cues` in `sound.ts` gibt ihm unter derselben Kennung seinen Klang. `test/griffe.test.ts` prüft, dass keiner wirkungslos oder stumm ist.

**6. Eintragen** in `plan.ts` und `build.ts` der Region, Filmeinstellungen in deren `film.ts`. Bis die Handlisten entfallen (siehe [offen.md](offen.md)), Neues auch in `view/flora/keep.ts` nachtragen, in der Stadt zusätzlich in `view/camera/solids.ts`. Schräges oder Bewegtes, das ins Bild ragt, bekommt eine eigene `koerper.ts` für die Kamera (Vorbild: der Lampenarm in `buecherkuppen/aufklappbuch`). Sonst fährt die Kamera hinein oder es wächst ein Baum hindurch.

**7. Prüfen:** Typen, `test/regions.test.ts` (Lage), `test/abstand.test.ts` (nichts steht auf Wegen, Plätzen, Straßen und Gleisen; was dort stehen soll, kommt mit Grund in die Liste der Ausnahmen), `test/freiraum.test.ts` (dasselbe an den gebauten Körpern: Pfosten, Schilder, Bäume; ein Test je Region, also mit `--test-name-pattern=<region>`), `test/budget.test.ts` (Aufwand), `test/ankunft.test.ts` (wer hinreist, sieht die Hauptsache ganz und unverdeckt, und der Umriss stimmt mit dem Gebauten überein), dann Bilder nach [qualitaet.md](qualitaet.md).

**Warnt die Konsole mit „Engine.warm:“,** ist ein Shader erst im Bild entstanden und hält es dort an, am iPhone bis zu Sekunden. Drei Ursachen kommen vor: Eine Detailstufe tauscht das Material (dann das andere unsichtbar mittragen, wie das Fell in `katze.ts`), das Netz entsteht erst später statt beim Laden (dann gleich bauen und verbergen), oder ein `InstancedMesh` bekommt seine Farben erst im ersten Bild (dann `setColorAt` schon beim Bauen rufen). Eine Zahl, die sich von Material zu Material unterscheidet, gehört als Uniform in den Shader und nicht in seinen Text, sonst ist jeder Wert ein eigener Shader.

**Speicher.** Am iPhone beendet Safari Seiten, die zu viel belegen. Netze entstehen deshalb mit `Geo.mesh` oder `Geo.form`: schmale Zahlen, und nach dem Hochladen verschwindet die Kopie im Hauptspeicher. Wer Ecken später noch liest oder ändert, nimmt `Geo.build`, denn sonst steht dort nichts mehr. Bemalte Leinwände legt `bogen` an (`view/kopie.ts`), für Bilder ohne Text `abzug`. Beide leeren die Leinwand nach dem Hochladen, neu gemalt wird deshalb immer der ganze Bogen.

## Ein Kapitel für den Film

Zwei Filme gibt es: Das **Ruhebild** (`film.ts`) läuft durch die eigene Welt, die Einstellungen stehen in den `film.ts` der Areale. Die **Folge** (`src/folge`) erzählt eine Geschichte in Kapiteln, jedes in einer frischen Welt. Vorbild ist `folge/eilig.ts`, die Drehbücher stehen in [film/uebersicht.md](film/uebersicht.md).

1. **Aufstellung:** `lage` setzt vor dem Vorlauf Uhr und Wetter und hält Herrn Eilig und die seltenen Ereignisse zurück. Der `vorlauf` (60 s) sorgt nur für Leben ringsum. `aufstellung` stellt danach bereit, wer die Geschichte trägt, mit den Bausteinen aus `folge/aufstellung.ts`: der Zug kurz vor dem Bahnhof, der Zebrastreifen frei. Von da an geschieht alles wirklich, `ablauf` löst höchstens zu festen Sekunden etwas aus. So bringt keine Änderung an der übrigen Welt ein Kapitel aus dem Takt.
2. **Auslöser** (`wenn`) beschreiben einen Zustand, der eine Weile gilt, nie einen Augenblick und nie den Wortlaut einer Notiz. Jeder braucht `frist` und `ersatz`, denn die Welt läuft, wie sie will.
3. **Blick:** auf Kinderhöhe, nah, das Gesicht zu sehen. `figur` sagt der Prüfung, wer mindestens ein Viertel der Bildhöhe füllen und mit Gesicht und Brust über dem Textstreifen liegen soll (die Beine dürfen dahinter). Ohne `figur` prüft das niemand. Hochkant rückt sie von selbst in die Mitte, was am Rand geschieht, fällt dort weg. Die Prüfung peilt auch, ob etwas aus den Arealen Gesicht und Brust verdeckt, samt bewegten Dingen wie der Wachmöwe (`test/folge-sicht.ts`). Leute, Fahrzeuge und einfache Häuser sieht sie nicht, auch keinen Mast, der nur kurz vorbeizieht. Darum wird jeder Blick im Bild geprüft.
   **Weniger Bewegung:** Die Kamera steht dann fest in der Mitte ihrer Fahrt. Sieht man von dort nicht, wovon der Satz spricht, nennt `ruhig` einen besseren Punkt (0 Anfang, 1 Ende).
4. **Text:** ein kurzer Satz, Englisch gleich daneben in `<folge>.en.ts`. Soll er auf sein Bild warten, nennt `textWenn` die Bedingung. Sie wird erst nach `beginn` gefragt, darf also an dem hängen, was `beginn` stellt.
5. **Prüfen:** `test/folge-<n>.test.ts` (Momente, Größe, jeder Ersatz) und `test/folge-schritt-<n>.test.ts` (gezeigt wie vorgerechnet) und `test/folge-stoerung-{mehr,weniger}-<n>.test.ts` (die Welt ringsum ist anders, die Geschichte bleibt gleich), alle aus `test/folge-welt.ts`. Danach Bilder in Bewegung, breit, hochkant und Handy quer (844×390), **immer mit `--bedienung`**: Der Textstreifen liegt auch ohne Satz da und verdeckt unten 13 bis 25 % des Bildes. Vorher muss die Begrüßung weg, sonst liegt sie statt des Streifens im Bild:

   ```sh
   npm run -s bild -- <ordner> 10 mittel film:0,0,40,40,0 --gross 844x390 --bedienung --vorher "(async () => {
     [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Leise')).click(); await __bilder(30, 33);
     ww.view.order({ kind: 'folge', chapter: 'eilig/1' });
     while (ww.view['erzähler'].ablauf?.bild?.e.id !== '1.2') await __bilder(5, 33);
     await __bilder(40, 33); })()"
   ```

**Wer im Film etwas anderes tun soll als im Alltag**, wird von der Regie geführt (`w.regie`, `sim/regie.ts`), nie von außen verstellt. `aufstellung` übergibt sie mit einer Liste benannter Stationen und sagt, an welcher es losgeht:

- `führe` ist für Leute: Platz, Blick, Haltung und was sie in der Hand halten. `bewege` ist für Dinge und Tiere ohne Tagesplan: Ihr Ort ist eine Funktion der Welt, darf sich also bewegen. `am(p, 1.1)` ist so ein Ort am Körper, etwa der Hut.
- Katze und Maus kennen ihre Filmhaltungen schon: Ding `katze` mit einem `TUN` aus `katzenwarte/schnupfen.ts`, Ding `nachbarin` mit einem `MAUSTUN` aus `kante/mausfilm.ts`. Dazu gehören `tuch` (`view/taschentuch.ts`) und `socke`. Unbekannte Haltungen brechen ab. Ohne Regie läuft der Alltag.
- Weiter geht es von selbst nach `bleibt`, oder wenn das Drehbuch ruft: `los` macht sich von hier auf den Weg, `stelle` ist sofort dort. `stelle` gehört ins Dunkle oder in einen Ersatz (`tu`).
- Einstellungen fragen `w.regie.ist('zwirn', 'fängt')`. Zeichnen muss ein Ding, wer `w.regie.lage('krümel')` liest.
- **Frist:** Jeder Weg und jedes Warten endet nach 10 Sekunden oder der eigenen `frist`. Wer nicht ankommt, wird am Ziel eingeblendet. So steht der Film nie.
- **Aufräumen:** Belegt ein eigener `weg` einen Platz, gibt er ihn in `finally` frei. Was an einem Menschen hängt, nennt ihn in `an` und verschwindet, wenn er versetzt wird.
- Wer an einem Fahrzeug hängt wie Elektrikerin Volta, wird von dort gerufen und lässt sich nicht führen. Herr Eilig hat `aufbruch`.
- Die Wichtel der Geschenkefabrik sind keine Leute und kennen die Regie nicht. Nachtwache Funzel führt `workshop.führeWache` mit benannten Posten, die Spielzeuge spielen von selbst ab der Station, an der `workshop.spiel.start` sie beginnen lässt, solange `spiel.frei` aus ist. Vorbild: `folge/stopp.ts`.

**Eine neue Folge** ist eine Datei in `src/folge` mit eigener `id`, `titel` und `bild` (`FolgeBild` in `contract.ts`, gezeichnet in `ui/folge-bilder.ts`). Ihre Kapitel zählen wieder ab 1, nach außen steht die Folge davor: `eilig/1.1`. Daran hängen „gesehen“ und der Ton ([audio.md](audio.md)). Die Prüfungen bekommen die Folge als letzte Angabe. **Erst wenn sie fertig ist, kommt sie in `folge/alle.ts`**, ab da steht sie in der Auswahl.

Angaben für besondere Bilder: `fov: [quer, hochkant]` am Blick ist sein Öffnungswinkel in Grad, etwa `[5, 7]` durch ein Fernrohr. `hochkant` gibt ihm im Hochformat einen eigenen Standort, wenn nebeneinander nicht alles hineinpasst. `innen: true` heißt: Die Kamera fährt in Herrn Eiligs Wagen mit, er ist dann von innen eingerichtet. `blendet: true` am Kapitel macht aus jedem Schnitt eine kurze Blende. Bei „weniger Bewegung“ wird jeder Schnitt eine kurze Blende. Soll ein Augenblick ohne sie auskommen, gib beiden Einstellungen denselben Blick (dieselbe Konstante) und dieselbe `figur`.

Im Ruhebild läuft von einem nahen Bild nur das Ende (10 s), vom Fernbild der Anfang (7 s). `pause` hält Abstand bis zur Wiederholung, mit `erste` markierte Einstellungen eröffnen es. Jede Gegend braucht mindestens ein nahes Bild, das zu jeder Stunde geht. Die Kamera schaut flach, höchstens 28 Grad geneigt; Ausnahmen stehen mit Namen in `test/rundgang.test.ts`.

## Eine Region einschalten

Was den Regionen noch fehlt, steht in [offen.md](offen.md).

Vorbild ist `src/regions/wollweiden`: Region mit eigenen Bauten, Wegen und drei Arealen.

1. **Areale vollständig**, jedes nach der Anleitung oben. Hilfslichter und Probeböden sind entfernt.
2. **`plan.ts` der Region**: `key`, `plots`, `districts`, dazu Orte, Grundflächen und Wege zwischen den Arealen. `budget` begrenzt, was dort gebaut wird, `trail` gibt den Fußwegen Farbe und Breite.
3. **`build.ts` der Region**: dieselben Schlüssel in `districts`, dazu die Bauten der Region.
4. **Boden**: Ebene Bauflächen stehen in `world/table/ways.ts`, das Relief in `world/table/height.ts`. Sockel und Boden müssen zusammenpassen. Ton und Deckung stehen in `world/table/ground.ts`, das Muster des Belags in `view/floors.ts`.
5. **Anschlüsse**: Wege enden an den `gates` und an den Fußwegen in `regions/network.ts`. Einen Fußweg über den Ring trägt zusätzlich `ringGates` in `world/table/network.ts` ein, sonst fehlt die Schranke.
6. **Einschalten**: je eine Zeile in `all-plans.ts`, `all-views.ts`, `all-lives.ts` und `all-sounds.ts` unter `regions/`, Filmeinstellungen in `all-shots.ts`. Dort braucht die Region mindestens einen Auftakt (`Shot.auftakt`): ein Fernbild, das zu jeder Zeit geht und in freier Luft liegt, denn dorthin fliegt die Kamera. Der Schlüssel ist der Ordnername. `regions/map.ts` und das Stromviertel folgen von selbst.
7. **Prüfen**: `test/region-<name>.test.ts` lässt die Region mit Bewohnern und Ringzügen einen Tag laufen. Dazu `test/regions.test.ts`, `test/table.test.ts`, `test/abstand.test.ts`, `test/freiraum.test.ts`, `test/budget.test.ts` und alle `test/sim*.test.ts`. Dazu Bilder vom ganzen Tisch, von der Grenze zu jedem Nachbarn und von jedem Areal, bei Tag und bei Nacht.

Eine Region erscheint erst, wenn sie Landschaft, Fernbild, Ortskern, Bewohner, Ablauf, Klang und Nachtlicht hat. Bis dahin ist die rohe Platte das bessere Bild: Der Erbauer ist eben noch nicht so weit.
