# Geschichten und Figuren

Was in dieser Welt geschieht und warum. Regionen, Kreisläufe, die zwölf Geschichten und der rote Faden sind vorgesehen und verbindlicher Rahmen für alles Neue. Was davon läuft, steht jeweils dabei. Lagen und Maße stehen nur im Quelltext (`plots.ts`, `world/table`).

## Grundidee

Eines Nachts hat der Erbauer den Tisch verlängert. Früher endete die Welt am Bahnhof, heute liegt dort ein Hafen. Alle tun so, als sei das normal. Die Bewohner deuten Dinge aus dem Bastelzimmer ernsthaft falsch, der Erzähler bleibt trocken. Jede Region ist aus *einem* Material gebaut und stellt *eine* Sache her, die man in der Stadt wiederfindet.

Den Betrachter nennen sie das Große Auge. Der *Tischrand-Bote* erscheint um 6 Uhr und meldet nur, was wirklich geschah: ein Aufmacher und fünf Meldungen, je Thema eine.

## Für Kinder

Fünf Regeln, die überall gelten:

1. **Erst zeigen, dann schreiben.** Jede Geschichte ist am Geschehen erkennbar, der Text ist die zweite Pointe. Wünsche, Vorhersage und Vorräte erscheinen als Bild.
2. **Farben bleiben.** Eine Ware behält ihre Farbe vom Ursprung bis zum Ziel: Holz gelb, Band rot, Papier blau, Mehl weiß, Glas grün, Salz rosa. So kann ein Kind sie über den ganzen Tisch verfolgen.
3. **Antippen tut etwas.** Alles Auffällige reagiert sofort mit Bewegung: Schaf hüpft, Tür geht auf, Mühle dreht schneller, Zwerg erstarrt.
4. **Suchen macht Freude.** Es gibt den wandernden Gartenzwerg (jeden Tag woanders), 14 Bommelschafe mit verschiedenen Farben, das Bild des roten Fadens und die Frage „Wo ist Herr Eilig?“.
5. **Nichts Gruseliges, nichts geht verloren.** Beim Stromausfall werden Kerzen angezündet und die Decke zeigt ihre Sterne. Der Drache ist von Anfang an sichtbar der Fuchs. Wal und Katze sind freundlich. Niemand verirrt sich, kein Tier leidet, jeder Hingefallene steht lachend auf.

## Zeit und Entfernung

Ein Welttag dauert elf Minuten, eine Weltstunde also 27,5 Sekunden (`DAY_SECONDS` in `sim/world.ts`). Zu Fuß schafft man darin gut 40 Einheiten, vom Tischmittelpunkt zum Rand bräuchte man neun Stunden. Boote sollen 4, Papierflieger 12 Einheiten je Sekunde schaffen. Daraus folgt:

1. **Eine Figur lebt in einer Region.** Arbeitswege bleiben unter etwa 60 Einheiten.
2. **Nur wenige reisen:** Tender, Swantje, Volta, Kringel, Herr Eilig, der Fuchs. Wer mitfährt, ist unsichtbar und steigt anderswo aus.
3. **Auf Zug und Boot wartet man als Ereignis**, nie nach Uhrzeit. Der Ring ist lang, ein Zug kommt selten.
4. **Der Betrachter darf die Uhr verstellen.** Geschichten schalten über Ereignisse mit Zeitlimit weiter, nicht über Uhrzeiten allein.

## Die acht Regionen

Hohes steht im Norden und in den Ecken, der Süden bleibt flach, damit man die Stadt sieht.

| Region | Lage | Umriss | stellt her |
|---|---|---|---|
| Stadt | Mitte | Tanne, Kirche, Gipfel | Päckchen, Brot, Neuigkeiten |
| Harzmeer | Süd | flach, ein Leuchtturm | Sand, Überfahrten |
| Wollweiden | Südwest | drei Knäuelberge, Windmühlen | Mehl, Garn, Docht |
| Streichholzwald | West | dichte rote Spitzen | Holz |
| Bücherkuppen | Nordwest | treppige Buchstapel | Papier, Zeitung |
| Gipsgebirge | Nord | hoher weißer Kamm | Salz, Wettervorhersagen |
| Glutwinkel | Nordost | roter Schein, Thermometerturm | Glas |
| Klemmenau | Ost | Türme, Drähte, Lämpchen | Strom |
| Vorläufig | Südost | leere Platte, Schraubzwinge | Zukunft |

**Rückgrat ist der Große Ring**, ein eigener Kreis, den zwei Bögen mit der Stadt verbinden. Seine Halte: Kragenknopf, Masche, Brückenhalt, Vorläufig, Klemmenau, Glutwinkel, Oberputz, Eselsohr, Span. Es fahren der **Tellerrand-Express** (Personen) und der **Lange Samstag** (Güter). Der **Kurze Freitag** pendelt einmal am Tag zwischen Fabrik und Ring: Päckchen raus, Wunschzettel rein. In Kragenknopf liegen Ring und Stadtgleis nebeneinander, Waren werden dort sichtbar umgeladen und Reisende steigen um. Boote gibt es nur auf dem Harzmeer, Papierflieger starten nur in Eselsohr.

### Harzmeer (Süd)

Die Alte Kante, an der früher die Welt aufhörte, ist jetzt Kaimauer. Man sieht ihre Schichten wie an einer Schnittkante. So bleibt die aufgeschnittene Werkstatt offen und schaut aufs Hafenbecken, Pinzette, Gärten und Schneemann stehen oben an der Kante. 

- **Die Alte Kante** (`harzmeer/kante`): der Schnitt durch den Tisch am ganzen Nordufer, Fächer aus Rahmenholz unter Schnee, Gips und Zeitung. Jemand hat sie einmal ausgemessen und das **Maßband** nie eingerollt, seither ist es der Uferweg, eine Einheit ist ein Zentimeter. In einem Fach schläft die **Nachbarin**, eine echte Maus unter einem Taschentuch, wach von 22:30 bis 4:30. Der Stadtsee läuft durch einen Hahn auf ein **Wasserrad**, sein Strom hält die Lichter der Kante auch bei Stromausfall hell. Westlich des Kais liegen der **Stecker**, an dem der Winter hängt, und das **Ersatzlager der Welt** mit Ersatzmond. Ganz im Osten hat die Maus einen Hintereingang, sonst ist dort Ruhe.
- **Hafen Unterkante**: Kai, Kran, Treppe zur Stadt.
- **Zollstockbrücke**: Der Ring überquert das Meer auf einem ausgeklappten Zollstock. Boote passen darunter hindurch.
- **Leuchtturm Docht**, rund 20 hoch: drei gestapelte Garnrollen, oben eine Kerze.
- **Eiskante** (`harzmeer/eiskante`), das Südmeer: Eisschollen, dazwischen ein riesiges **Eis am Stiel**, schräg im Wasser. Der Stiel ist ein Sprungbrett. Sechs Pinguine mit Hemdknöpfen als Bauch stehen Schlange, springen und schwimmen außen herum zurück ans Ende. Nur einer mit Schwimmring traut sich nicht.
- **Sandbank mit Sandwinde**: Hier wird Glassand gehoben.
- **Imbiss Zur Luftblase**.
- **Pointe:** Das Meer ist Gießharz. Es hat eine eingeschlossene Luftblase, in der nachts Licht steht, und einen Daumenabdruck, den die Seekarten als „Wirbel, harmlos“ führen.

### Wollweiden (Südwest)

Hügel unter einer gestrickten Decke, das Maschenmuster ist aus der Nähe sichtbar. Ort: **Masche**.

- **Die drei Mühlen** Ritsch, Ratsch und Rutsch: Flügel aus Papier-Windrädern, Tempo folgt dem Wind.
- **Knäuelberge**: drei Garnknäuel, bis 22 hoch.
- **Spinnerei** mit großem Spinnrad an der Fassade.
- **Mehlsteg**: Anleger für den Lastkahn.
- **Nadelbrücke**: zwei Stricknadeln über einen Bach.
- **Der hohe Hügel**: ein riesiges Schaf mit Schlafmütze, das ganz langsam atmet. Zwirn zählt jeden Abend vierzehn und hält das fünfzehnte für einen Hügel. Was es an Wolle verliert, wartet in Ballen am Weg zur Spinnerei. Bevor die Herde sich abends hinlegt, gähnt er, und das steckt an: die Schafe, dann die Leute bis ins Dorf.
- **Halt Masche**: Bahnsteig als Strickdecke auf Knöpfen. Hält der Lange Samstag, senkt sich ein Strumpf auf den Mehlwagen und füllt ihn.
- **Pointe:** Die Schafe sind Bommeln. Fehlt einer Mütze der Bommel, weiß man, wo er weidet.

### Streichholzwald (West)

Tannen aus Flaschenbürsten, dazwischen hohe Stämme mit roten Köpfen. Offenes Feuer ist verboten. Ort: **Span**. Der vorhandene Westwald ist sein Ostrand.

- **Sägewerk Span**: Hier werden aus Zweigen Streichhölzer. Die Zweige kommen aus der großen Welt jenseits des Tischrands und sind dicker als die Leute; an einem hängt noch ein Blatt. Sie rutschen aus dem Stapel in einen Kasten, eine Kette zieht sie hinauf. In der Halle dreht ihnen ein grüner Schäler die Rinde ab: links braun, rechts hell, und die Locken fliegen in den Korb. Die Säge macht vier helle Hölzchen daraus, und bei jedem Zweig springt eines kopfüber in den roten Farbtopf und von dort auf den Stapel. Links ist alles braun, rechts rot: Rot gibt es erst nach dem Topf. Jeden Morgen taucht Spreißel ein großes, alle pusten es trocken, Splint hat danach immer eine rote Nase und zieht das viel zu lange Holz auf dem Schlitten ums Werk. Dann schieben es beide oben in die große Schachtel, aus der die Trupps die Hölzer für den Wald holen. Die alten Stummel dreht ein Bleistiftspitzer zu Spänen.
- **Feuerwache Schwefelhöhe**: Wachturm, Glocke, ein Eimer.
- **Holzlager Schublade**: eine riesige Streichholzschachtel, deren Lade sich mit dem Vorrat füllt.
- **Gasthof Zum Kalten Ofen**: Eistee, kalte Suppe, warme Decken.
- **Umladehalle Kragenknopf**: Dach aus einem Hemdknopf.
- **Baumschule**: Klassenzimmer unter einem aufgeschlagenen Heft an der Waldstraße. Lehrer Setzling bringt kleinen Tannen das Stillstehen bei, sein Sohn Finn macht mit und ist der Schlechteste. Läutet die Schulglocke, stehen alle stramm.
- **Pointe:** Jeder Baum wäre ein Streichholz. Das erklärt die Nervosität.

### Bücherkuppen (Nordwest)

Terrassen aus liegenden Büchern, bis 30 hoch, die Buchrücken sind die Felswände. Ort: **Eselsohr**.

- **Lesebändchen-Fall**: ein blaues Lesebändchen als Wasserfall.
- **Papiermühle** am Fuß des Falls.
- **Druckerei des Tischrand-Boten**: Licht ab 3 Uhr.
- **Fliegerrampe**: Startplatz der Papierflieger auf dem höchsten Stapel. Den Messinghebel darf jeder ziehen.
- **Bibliothek Stille Auflage**: aufgeschlagenes Buch als Dach.
- **Aufgeschlagenes Buch**: Kinder hüpfen nachmittags die Zeilen entlang, am Ende klappt ein Schiff, eine Burg oder ein Drache auf. Abends wird unter der Leselampe vorgelesen.
- **Buchstabenweide**: Setzer Blocksatz hütet eine Herde Holzbuchstaben, der Setzkasten ist ihr Stall. Nachts liegt das Z und ist ein N.
- **Stempelstelle**: Amt in einem großen Datumstempel an der Landstraße. Beamter Frist stempelt alles, was nicht rechtzeitig weggeht, Frau Antrag wartet mit Nummer drei. Der große Handstempel hängt an einer Kugelschreiberfeder und druckt jedes Mal etwas anderes.
- **Buchtunnel**: Der Zug fährt durch ein ausgehöhltes Buch.
- **Pointe:** Auf den Buchrücken stehen Titel wie „Bäume leicht gemacht“ und „Geduld, Band 2 von 1“.

### Gipsgebirge (Nord)

Gips über Drahtgitter, höher und breiter als der alte Gipfel, der als südlicher Ausläufer bleibt. Ort: **Oberputz**.

- **Salzstollen**: Der Förderturm ist ein Salzstreuer.
- **Reißverschlussbahn**: Zahnradbahn, deren Trasse ein Reißverschluss ist.
- **Wetteramt**: Messstation auf einem umgedrehten Mehlsieb.
- **Räumhof**: Rasthaus „Zum zweiten Aufguss“ in einer Thermoskanne an der Landstraße, im Becher daneben das rosa Streusalz. Wirtin Nachschlag verlängert seit Jahren dieselbe Suppe mit Wasser, Pflugfahrer Schipper wartet auf Schnee.
- **Schutzhütte Zur Dicken Schicht**.
- **Drahtfenster**: Hier ist der Gips abgeplatzt, man sieht das Gitter.
- **Pointe:** Der Berg ist hohl. Die Bewohner halten das für eine Theorie.

### Glutwinkel (Nordost)

Werkssiedlung, die nachts von innen rot leuchtet.

- **Der Große Ofen**: umgedrehter Blumentopf, darin ein Teelicht so groß wie ein Haus.
- **Thermometerturm**, rund 30 hoch: Die rote Säule zeigt das Wetter.
- **Glasbläserei** mit offener Front.
- **Kugelallee**: Christbaumkugeln als Laternen, in denen sich alles spiegelt.
- **Eierkarton**: Lager für Zerbrechliches, eine Kugel pro Mulde.
- **Mantelkoffer**: Garderobe in einem aufgeklappten Schrankkoffer an der Landstraße. Garderobiere Knopfloch gibt grundsätzlich den falschen Mantel heraus, die Glocke lässt alle im Kreis fahren. Herr Ärmel sucht seit dem vorletzten Winter den Mantel, den er anhat.
- **Pointe:** Das Teelicht brennt seit der Verlängerung. Niemand fragt laut, wie lange so etwas hält.

### Klemmenau (Ost)

Kraftwerksstadt aus Elektronikteilen. Kupferdrähte laufen von hier in alle Regionen.

- **Umspannwerk**: Kondensatoren als Türme, bis 24 hoch.
- **Spulenhaus**: summt und dreht sich nachts langsam.
- **Ringelsiedlung**: Häuser aus Widerständen, die Farbringe sind Hausnummern. Abends leuchten sie, solange jemand daheim ist.
- **Strom zum Zusehen**: Funken rennen über die Kupferbahnen und tauchen unter Straßen und Bauten durch, Perlen laufen auf den Drähten zur Stadt. Bei Stromausfall sind sie weg.
- **Taktgeber**: ein Schwingquarz als Katzenuhr, im leeren Westen der Platine. Er wedelt den Takt, schläft ohne Strom ein und hält still, wenn die echte Katze kommt.
- **Ladestation**: Blockbatterie an der Landstraße für müde Autos und müde Leute, die im Liegestuhl am Kabel hängen. Tankwartin Ampere kocht Kakao und bringt kleine Batterien ins Bett. Fernfahrer Gähn steht seit gestern auf zwölf Prozent.
- **Riesen-Leuchtdiode**: Sie leuchtet, wenn die Kinder im Stromkreis rennen, jede Viertelrunde in einer anderen Farbe.
- **Schaltpult** auf dem Rahmen: Es steht dann am rechten Tischrand.
- **Katzenwarte**: Ausguck mit Fernrohr und einer Dose Fisch.
- **Pointe:** Das Städtchen liegt genau dort, wo die Katze ihre Pfote hinlegt. Man hat sich arrangiert.

### Vorläufig (Südost)

Die unfertige Ecke: rohe Platte, Bleistiftlinien, Drahtgeflecht. Sie wächst im Lauf der Welttage.

- **Rathaus-Fassade**: vorn Prunk, hinten Pappe und eine Leiste.
- **Bleistiftallee**: Straße, die nur aufgezeichnet ist. Alle halten sich an die Linien. Entlang der Allee liegen acht Bauplätze.
- **Klebebandrad**: Riesenrad aus einer Rolle Klebeband, die Kabinen sind Joghurtbecher. Es dreht sich Tag und Nacht, den Schalter hat noch keiner gefunden. Bewohner fahren mit, und unter „Spielen“ sitzt man selbst neben einem Kind im Becher: eine Runde, ein Tipp, und alle jubeln. Der eigene Becher hat dabei kein Dach, und sein Rand bleibt unter einem Fünftel des Bilds (`land/platz.ts`). Wer hinreist oder aussteigt, sieht das ganze Rad schräg von vorn, über Kran und Mond hinweg (`RADBLICK`). Bei Sturm steigt unten einer nach dem anderen aus, jeder Becher bekommt einen Aludeckel, und das Rad dreht sich leer weiter. Wer beim Warten müde wird, geht hinter der Ehrentribüne heim. Es bleibt hier stehen, der Rummel (G7) bringt sein eigenes.
- **Die Bank, die nicht passt** (`vorlaeufig/land/bank.ts`): Am Tag malt eine Zeichnerin neben der Allee eine Bank auf den Boden, und sie klappt aus dem Papier. Erst ist sie winzig, dann steht sie auf dem Kopf, dann ist sie riesig, und drei Kinder springen hinauf. Bei Sturm passt sie doch: als Dach für alle. Nachts bleibt die große stehen.
- **Zeichenstift**: fahrender Rotstift am Südrand. Er malt zweimal am Tag ein großes Bild (Katze, Lok, Wal, Rakete, Drache, Schneemann) und radiert es wieder aus. Das zweite leuchtet die ganze Nacht.
- **Vorläufiger Mond**: Lampion auf der Spitze des Bleistiftkrans, tags zusammengefaltet, geflickt mit Klebeband.
- **Schraubzwinge**, rund 18 hoch: gilt als Wahrzeichen.
- **Leimsee**: glänzt, betreten verboten, ein Stiefel steckt darin. Tags ziehen fünf am Seil (`rathaus/zug.ts`): Er kippt mit jedem Ruck weiter, am Ende steht er auf der Zehenspitze. Dann reißt das Seil, alle plumpsen in den Schnee, und er lässt sich zurückfallen. Er kommt nie heraus.
- **Gezeichneter Brunnen** am Rathaus (`rathaus/brunnen.ts`): Wer vorsichtig darauf tritt, steht auf Papier. Wer mit Anlauf springt, landet im Wasser. Das Wasser bleibt gezeichnet: Strahlen wie aus Papier geschnitten, mit Tuscherand und weißen Strichen. Drei Kinder baden in Schwimmreifen, ein Herr weiß es besser und geht darüber, und es bleibt sein Hut.
- **Wer sonst zu tun hat** (`land/leute.ts`): Am Halt fegt ein Bahnwärter, winkt jeden Zug ein, grüßt und winkt ihm nach. An der Bleistiftallee trägt einer Post aus; wo erst ein Strich steht, liest er die Anschrift noch einmal und zuckt mit den Schultern. Auf dem gezeichneten Teich laufen zwei Schlittschuh, eine kann es, einer plumpst hin.
- **Fähranleger**.
- **Pointe:** Der Ort ist billig zu bauen, weil er aussehen *soll*, als wäre er nicht fertig.

## Figuren

Mit * markierte Figuren leben schon in der Stadt. „Neu“ und alles, was sie mit den Regionen verbindet, ist vorgesehen. Uhrzeiten sind Sollzeiten.

### Stadt

1. **Herr Eilig** *. Zwischen 6 und 22 Uhr zu jedem Zug, danach zurück. Verpasst alles, abwechselnd aus drei Gründen: Der Schuh ist offen (er bindet noch, während der Zug hinter ihm losfährt), ein Brief muss noch zum Wunschkasten, oder er ist zu früh und schläft auf der Bank ein (`people.aufbruch`). Entdeckt den Fernzug, der ebenfalls unpünktlich ist, und schöpft Hoffnung. Pfeiffer führt über ihn Buch. Er wohnt über dem Uhrenladen. Ist sein Päckchen zugestellt und er daheim, fährt dort ein kleiner roter Zug durch beide Schaufenster und bleibt (`src/sim/stories/zug.ts`).
2. **Bäcker Krume** *. 3:24 Licht, ab 6:24 Ofen und Besen, 19 Uhr Bett. Neu: Um 15 Uhr geht er zur Kaimauer und wartet auf den Mehlkahn. Legt Zettel in die leeren Säcke, für Müllerin Wanda.
3. **Elektrikerin Volta** *. Tee am Bauhof, bis etwas ausfällt. Dann fährt sie zum Trafohäuschen, zieht den großen roten Hebel herunter und dreht sich stolz zur Stadt um. Telefoniert täglich mit Ohmke. Beide halten die andere für leichtsinnig.
4. **Bahnhofsvorsteher Pfeiffer** *. Ganztags am Bahnsteig, vergleicht zwei Uhren. Seit der Verlängerung drei. Misstraut dem Fernzug, der ihn nicht grüßt.
5. **Fremdenführerin Oda** *. 9:30–15:30 an der Pinzette. Neu: um 16 Uhr zweite Führung zur Alten Kante („Hier endete die Welt. Bitte nicht anlehnen.“).
6. **Paketbotin Ilse** *. Ab 5:30 auf Tour. Erkennt am Papier, was in den Bücherkuppen los ist. Holt sich abends bei Krume das letzte Brötchen.
7. **Eisangler Ansgar** *. Sitzt Tag und Nacht am See. Der Einzige, der den Wal bemerkt hat. Hat es nicht erwähnt, es fragte ja keiner.
    - **Kufenwirtin Kandis** *: 9–20.6 Uhr hinter der Theke von „Kufen & Kakao“. Trägt auch drinnen Kufen und gleitet zwischen Kakao und Verleih hin und her. Wohnt nahe am See und übt abends Pirouetten auf dem Teppich.
8. **Der Fuchs** *. 22:36 Bau, gegen Mitternacht Bratwurststand, bis 3:24 zurück. Neu: Der Bau grenzt an den Streichholzwald, seine Spuren führen in Löschkes Revier.
9. **Astronomin Lupe** *. Sternwarte. Schläft vormittags, sonst am Rohr. Schickt ihre Beobachtungen an Agathe Letter und streitet mit Siebeck, ob das Große Auge Wetter ist.
10. **Förster Tann** *. Morgens Futterkrippe, dann Bäume zählen (jeden Tag eine andere Zahl), nachmittags eine Fahrt mit dem Wagen, abends sieht er nach dem Feuer in der Ruine. Neu: Die Fahrt geht zum Kalten Ofen, dort trinkt er Eistee mit Löschke.

### Harzmeer

11. **Leuchtturmwärter Quast**. 15 Uhr wach, 16 Uhr steigt er hinauf und zündet an, bis 7 Uhr Wache auf der Galerie, dann Schlaf. Grüßt jedes Schiff einzeln, es gibt zwei. Liest die Zeitung mit einem Tag Verspätung und antwortet darauf.
12. **Fährfrau Swantje**. Zweimal am Tag, um 6.12 und 15 Uhr, fährt sie vom Hafen über Leuchtturm und Vorläufig und durch den leeren Westen zurück (`harzmeer/fahrplan.ts`). 21 Uhr Feierabend. Fährt eine Nussschale und singt nur bei Nebel, dann aber laut. Bringt Quast Essen und Klatsch.
    - **Kahnfahrer Staub**: 9.6 Uhr leer zum Mehlsteg, gegen 15.6 Uhr voll zurück. Danach wird das Mehl langsam weniger.
    - **Fischerin Grete**: 5 Uhr mit Nummer 3 in den Westen, gegen 12.7 Uhr zurück. Fängt Knöpfe.
    - **Eisschieber Knut**: 9.2 Uhr mit Nummer 4 an die Schollenkante, gegen 15.6 Uhr zurück. Das Eis liegt danach wie vorher.
    - Alle drei wohnen im Kaischuppen, ihre Wege stehen in `harzmeer/flotte.ts`.
13. **Hafenmeister Poller**. 6–20 Uhr am Kai, Mittag im Imbiss. Weist jedes Boot ein, auch wenn es das einzige ist. Grüßt die Pinzette, er hält sie für einen Kran, der Urlaub hat.

An der Alten Kante wohnen ohne eigene Nummer: **Frau Elle** (in der Maßbandkapsel, misst zweimal täglich nach), **Kantenwart Dübel** mit Tochter **Dorle** (Haus zwischen zwei Pfosten; er pflegt die Kante, sie angelt mit einem Faden) und **Lagerist Übrig** (Ersatzlager, stellt jeden Morgen eine zweite Tasse hin). Mit Zimmerin Dübel in Vorläufig sind die Dübels verwandt.

### Wollweiden

14. **Müllerin Wanda**. 5–11 Uhr Mühlen, 12 Uhr Säcke zum Mehlsteg, 15–19 Uhr Mühlen. Redet mit dem Wind, meist vorwurfsvoll. Findet Krumes Zettel und antwortet mit dem Finger im Mehlstaub.
15. **Schäfer Zwirn**. 7–17 Uhr mit 14 Bommeln auf der Decke, abends in der Spinnerei. Zählt sie zum Einschlafen und verschläft dadurch jeden Abend sein Essen. Schläft im Schäferwagen, bewacht von Hund Fussel. Neffe von Mutter Masche.
16. **Mutter Masche**. 8–12 Uhr Spinnerei, 13–20 Uhr auf der Bank am Deich, strickt. Misst Zeit in Reihen. Der Schal ist für jemanden, sie sagt nicht für wen.

### Streichholzwald

17. **Sägemeisterin Erna Span**. 6–16 Uhr Sägewerk, 17 Uhr Kalter Ofen. Riecht Holzsorten am Schritt. Geht weder löschen noch mit den Trupps in den Wald, denn ohne sie steht die Säge. Liefert Skizze jedes Brett mit dem Hinweis, dass es zu kurz sei.
18. **Brandwart Löschke**. 6–22 Uhr Schwefelhöhe, stündlich Runde mit Eimer. In Drachennächten (G4) nimmt Tann ihn im Wagen mit, dann schläft er im Forsthaus. Hat noch nie gelöscht und ist sehr gut darin. Hält den Glutwinkel für eine Provokation, schreibt Rußmann aber jede Woche.
19. **Wirtin Kühl**. 10–23 Uhr Kalter Ofen. Serviert alles kalt und mit Wolldecke. Weiß jedes Gerücht eine Stufe schlimmer.
20. **Umlademeister Stapel**. 5–21 Uhr Kragenknopf. Stapelt nach Farben, nicht nach Zielen. Kennt Herrn Eilig nur im Vorbeilaufen.

### Bücherkuppen

21. **Redakteurin Agathe Letter**. 3–6 Uhr Druckerei, Schlaf bis 11, dann Interviews an der Rampe. Druckt nur, was stimmt, oder was gut klingt. Ist auf Lupe angewiesen und bestreitet es.
22. **Papiermüller Bütten**. 7–17 Uhr Papiermühle. Schöpft jedes Blatt einzeln und verabschiedet sich davon. Leidet, wenn aus gutem Papier ein Flieger wird.
23. **Bruder Fußnote**. 8–17 Uhr Bibliothek, abends liest er am Aufgeschlagenen Buch vor. Den Drachen hinter sich bemerkt er als Letzter. Berichtigt jeden Satz, auch eigene. Schickt Agathe täglich eine Korrektur, sie druckt die schönsten.
24. **Fliegerkind Falz** (Kind). 8–13 Uhr Schule in der Bibliothek, 14–18 Uhr Fliegerrampe. Faltet Nachrichten und Wunschzettel zu Fliegern. Trifft fast immer das falsche Dach, so entstehen Bekanntschaften. Faltet bis kurz vor halb zwölf heimlich unter der Decke, alle anderen Kinder schlafen ab 22 Uhr.

### Gipsgebirge

25. **Wetterwartin Siebeck**. 5–13 Uhr Messung, 17–20 Uhr Vorhersage. Sehr genau und fast immer daneben, weil oben jemand am Wetter dreht. Verdächtigt Lupes Großes Auge.
26. **Steigerin Salome**. 6–14 Uhr im Stollen, 15 Uhr an der Bahn. Legt das Ohr an jede Wand. Hört seit Wochen Klopfen.
27. **Bergbahner Haken**. 7–19 Uhr Reißverschlussbahn. Er fährt nie zweimal dieselbe Strecke, sagt er, sie gehe ja hinter ihm auf. Bringt Siebeck Suppe nach oben und schlechte Vorhersagen nach unten.

### Glutwinkel

28. **Glasbläserin Perle**. 14–23 Uhr Bläserei. Bläst in jede hundertste Kugel eine kleine Schneeflocke. Schickt Quast Linsen und sieht dafür nachts zum Turm.
29. **Heizer Rußmann**. 22–6 Uhr am Ofen, 7 Uhr heißer Kakao, dann Schlaf. Spricht leise, um die Flamme nicht zu erschrecken. Beantwortet Löschkes Briefe gewissenhaft und mit Rußflecken.

### Klemmenau

30. **Ingenieurin Ohmke**. 7–19 Uhr Umspannwerk. Leistet Widerstand gegen Veränderungen, wohnt entsprechend. Trinkt Tee am Telefon mit Volta.
31. **Katzenwart Schnurr**. 16–23 Uhr Katzenwarte, vormittags Fischeinkauf. Offiziell zuständig für Abwehr. Hat ihr heimlich einen Namen gegeben: Prinzessin.

### Vorläufig

32. **Bürgermeisterin Skizze**. 8–18 Uhr Rathaus-Fassade, danach dahinter. Weiht alles ein, auch Striche. Bestellt bei Erna Holz für Häuser, die es noch nicht gibt.
33. **Landvermesser Zirkel**. 7–16 Uhr auf der Allee, 17 Uhr Schraubzwinge. Kommt immer auf dieselbe Länge, das beunruhigt ihn. Sucht den, der die Linien gezogen hat.

### Unterwegs

34. **Lokführerin Tender**. Fährt den Tellerrand-Express, steigt bei jedem Halt kurz aus. Kennt alle, aber nur zwölf Sekunden lang. Überbringt mündliche Grüße, meist richtig.
35. **Rummeldirektor Kringel**. 15–23 Uhr am Riesenrad, wo immer es gerade steht. Verspricht jedem Ort, er sei sein liebster. Lieblingsort ist wirklich Vorläufig, dort passt alles hin.

**Dazu in der Stadt, schon da:** 26 Bewohner mit fünf Lebensarten, die Kinder Mats, Leni und Pim am Schneemann, Laternenliese mit ihrem Umzug, sechs Eisläufer um Wackel-Willi, sechs Skifahrer um Skilehrer Toni, die Bergleute Alois, Vroni, Xaver (Mesner und Bergpost), Zenzi, Hias und Burgl, der Pfarrer (bewusst ohne Namen), Paketbote Kuno, die Verlader Sepp und Bruno, das Marktvolk und die Belegschaft der Geschenkefabrik. Neue Namen braucht die Stadt keine.

**Der geliehene Hut, schon da:** Am frühen Nachmittag bringt der Rote Brummer Ausflügler zurück. Gegen 16 Uhr wirft einer von ihnen dem Schneemann seinen eigenen Hut auf den Zylinder und geht bis zum nächsten Nachmittag ohne. Dann holt er ihn ab, und ein anderer ist dran. Oben sitzt genau der Hut, den die Figur sonst trägt (`People.hat`, `hatOf` in `view/folk/wardrobe.ts`). Bei Sturm wartet der Besitzer. Herr Eilig leiht nichts her, weil der Film seine Termine braucht.

**Der Vogelschwarm, schon da:** Zwanzig Vögel sitzen auf dem Bahnhof und fliegen in Wellen auf, wenn ein Zug abfährt: zur Futterzeit zu Oma Trude, sonst eine Runde über das Meer. Nachts schlafen sie auf dem Draht vor Klemmenau. Bei Sturm und Stromausfall bleiben sie sitzen und schauen dem Zug nach. Einer hängt immer verkehrt herum, stets am selben Platz (`src/sim/flock.ts`).

## Warenkreisläufe

*Vorgesehen. Heute läuft nur die Päckchenkette von der Werkstatt bis zur Haustür, samt Seilbahn ins Bergdorf.*

**Gemeinsame Regel.** Jeder Vorrat ist eine Zahl von 0 bis 1 und zugleich ein sichtbarer Stapel. Unter 0,2 tritt die Folge ein, über 0,4 endet sie. **Nichts bleibt je ganz stehen:** Mangel verändert Bild und Tempo, er blockiert keine Kette. Nach spätestens zwei Welttagen gleicht eine Notlieferung aus.

### K1 Das Päckchen

Holz (Span), Papier (Eselsohr), Band (Masche) → Langer Samstag → Kragenknopf → Päckchenzug → Werkstatt → Haustür. Bisher hat die Päckchenkette keinen Rohstoff-Eingang.

| Es fehlt | Man sieht es am Päckchen | Reaktion in der Region |
|---|---|---|
| Papier | in alte Zeitungen gewickelt (grau bedruckt) | Der Bote erscheint als Einzelblatt |
| Band | Paketschnur statt Schleife | Mutter Masche spinnt bis in die Nacht |
| Holz | es kommen weniger nach (halbes Tempo) | Erna lässt nachts sägen, Licht im Wald |

### K2 Das Brot

Wind → Mühlen → Mehlsteg → Lastkahn → Hafen → Bäckerei Krume → ganze Stadt.

- **Mühlentempo:** Sie drehen ab Wind 0,12, also auch bei klarem Wetter (0,15), nur gemächlich. *Flaute* heißt hier: Nebel (0,05) oder ein kurzer Zustand, den G12 mit Zeitlimit setzt.
- **Stockt bei** Nebel (Mühlen stehen, der Kahn bleibt liegen), Sturm (Swantje bleibt an Land) oder der Flaute aus G12.
- **Folge:** Der Schornstein der Bäckerei raucht nicht mehr, davor steht eine Schlange, Krume fegt zum dritten Mal dieselbe Stufe.
- **Reaktion:** Wanda dreht die Flügel von Hand, sehr langsam.
- **Löst sich**, sobald es aufklart.

### K3 Das Salz

Salzstollen → Langer Samstag → Kragenknopf → Bauhof → Winterdienst Flocke.

- **Stockt bei** langem Schneefall (hoher Verbrauch) oder verschüttetem Gleis.
- **Folge:** Die Straßen bleiben weiß, Lieferwagen fahren langsamer (das tun sie schon), Päckchen kommen später.
- **Reaktion:** Rußmann schickt Asche. Die Straßen werden grau statt schwarz, die Stadt ist beleidigt, aber fährt.
- **Löst sich** mit Asche, Sonne oder der nächsten Lieferung.

### K4 Sand und Licht

Garn → Docht → Leuchtturm → Schiffe fahren auch nachts → Sand → Vorläufig → Ring → Glutwinkel → Lampen und Kugeln → Stadt.

- **Stockt, wenn** der Docht abgebrannt ist.
- **Folge:** Nachts bleibt das Meer dunkel und leer, der Sandhaufen in Vorläufig schrumpft. Einzelne Straßenlaternen und Kugeln am großen Baum fallen aus und werden nicht ersetzt.
- **Reaktion:** Quast hält eine Taschenlampe hoch. Es hilft moralisch.
- **Löst sich**, sobald ein neuer Docht übersetzt.

### K5 Der Strom

Klemmenau → Kupferdraht → alle Regionen.

- **Stockt bei** Katze (alles aus) oder Sturm (*ein* Abschnitt aus).
- **Folge:** Die Regionen verlöschen nacheinander nach Entfernung, aus der Ferne läuft die Dunkelheit über den Tisch. Der Glutwinkel leuchtet weiter, weil er Feuer hat.
- **Reaktion:** Ohmke schaltet Klemmenau frei, Volta fährt die Stadt ab.
- **Löst sich** abschnittsweise.

### Drei Dinge, die ebenfalls wandern

- **Wunschpost.** Kinder in allen Regionen malen Wünsche. Der Zettel fliegt oder fährt zur Post und weiter zur Werkstatt. Tage später kommt genau dieses Spielzeug an. Der Wunsch ist ein *Bild* (Ball, Bär, Auto, Kreisel), man versteht ihn ohne Lesen.
- **Gerüchte.** Ein Gerücht hat eine Stufe von 1 bis 3. Jeder Papierflieger und jede Zugankunft trägt es in die nächste Region und kann es um eine Stufe übertreiben. Angetippte Figuren sagen die Fassung ihrer Region. Beispiel: „Eine Wurst fehlt.“ / „Zwei Männer und eine Wurst fehlen.“ / „Es war ein Drache.“
- **Wetter.** Fronten ziehen von West nach Ost, der Westen bekommt Schnee etwa zwei Weltstunden vor dem Osten. Der Wald weiß es also immer zuerst und sagt es niemandem.

## Besondere Momente

Etwa alle drei Minuten Echtzeit geschieht etwas, zu dem man „Schau mal!“ sagt. Das bestimmt `sim/takt.ts`, nur in der eigenen Welt: Eine Filmwelt hat keinen Takt, dort kommt nichts ungebeten.

- **Zuerst** kommt nach 60 bis 90 s die Katze hintenherum, wenn die Kamera die Berge zeigt. Schaut sie bis 150 s woanders hin, kommt etwas anderes.
- **Danach** alle 150 bis 200 s etwas, das zur Stunde passt, am liebsten nah am Blick. Dasselbe erst nach einer halben Stunde wieder, notfalls nach einer Viertelstunde.
- **Die Katze** soll man jede Viertelstunde sehen. Nach neun Minuten ohne Katze ist sie darum die Nächste, in den ersten sieben Minuten nach ihr hat anderes Vorrang.
- **Große Dinge** (Sturm, Stromausfall, Schlitten, Feuerwerk, auch vom roten Knopf) schieben den nächsten Moment hinaus.
- **Der Hinweis:** Liegt etwas ab Gewicht 5 außerhalb des Bildes, zeigt die Hinweislampe am Rand dorthin, auch wenn der Film von selbst läuft, dort aber nur acht Sekunden je Ereignis. Ein Tippen fährt hin. Darum braucht jeder Moment einen Ort, dessen Blick ihn wirklich zeigt, für die Katze etwa „Hocker“ und „Pinsel“ (`rim` in `sim/port.ts`).
- **Seltenes** (`selten` in `MOMENTE`) hat eine eigene Pause und wartet auf einen schönen Augenblick, höchstens eine Minute hält es dafür den Takt an. „Tapp“ kommt etwa jede halbe Stunde, der Spaziergang etwa stündlich und nie in den ersten zehn Minuten.
- **Überraschungen:** Unter „Spielen“ startet ein Tipp solche Ereignisse von Hand, die Kamera zeigt sie. Eine neue ist ein Eintrag in `LISTE` (`view/mittendrin/ueberraschungen.ts`) mit Bild, Satz, Start und Blick, dazu die Zeichnung in `ui/spiel-bilder.ts`. Von Hand Gestartetes läuft nebeneinander; von selbst beginnt höchstens ein großes Ereignis, und erst, wenn alles Selbstgestartete vorbei ist. Es gibt keine Liste verbotener Paare: Eine Überraschung sagt nur, was sie braucht (`katze`, `strom`, `zeit`) und in welchen Stunden man sie noch sieht (`sichtbar`). Daraus sucht `überraschungen()` eine Stunde, die für alles Laufende passt. Es sperren sich nur die drei mit der Katze, denn es gibt nur eine. Selbst Gestartetes verschiebt den Zufall nicht und zählt nicht für G9.
- Gespeichert wird nur, wie lange jeder Moment her ist.

Bisher: Polarlicht, Sternschnuppenregen, Laternenumzug, Nebel, Viertelfest (alle Päckchen eines Viertels sind da), Kurzschluss in einer Gegend (die eigenen Leute reparieren), Kreisel, Fuchs, Marktmusik, die kurzen Auftritte der Katze, Katzenbesuch und einmal in vielen Stunden das Wunder am Gleis. Ein neuer Moment ist ein Eintrag in `MOMENTE`, dazu ein Satz in der `jetzt.ts` seiner Gegend. Am hellen Tag kommen vier Schauspiele dazu (`sim/szenen.ts`, `view/szenen.ts`): Der Ballon bringt dem Weihnachtsbaum eine Mütze und holt sie wieder ab, vom Gipfel rollt ein Schneeball und sammelt Schal, Skier und Tännchen ein, eine Riesenseifenblase schwebt über die Stadt, und achtzehn bunte Papierflieger drehen eine Runde. Selten dauert eine Pause bis sieben Minuten, dann tobt meist ein Schneesturm.

## Zwölf fortlaufende Geschichten

**G2, G6 und G9 laufen.** G1 ist bis zum leuchtenden Turm gebaut und ruht, solange das Harzmeer ausgeschaltet ist. Die übrigen sind vorgesehen.

**Format.** Eine Geschichte ist ein Zustand mit einigen benannten Zahlen und bis zu acht Kapiteln (`src/sim/stories`, je Geschichte eine Datei). Gespeichert werden nur Kennungen und Zahlen, die Sätze entstehen beim Lesen. Sie schaut nur zu: Weiter geht es, wenn in der Welt wirklich etwas geschah. Bild und Bewohner lesen ihren Stand. Fehlt ihre Region, ruht sie. Hinter jeder Zeitungsmeldung stehen Thema und Gewicht.

**Taktung.** Höchstens drei Geschichten laufen gleichzeitig, davon nur eine laute (●). Leise (○) laufen im Hintergrund. Zwischen zwei Zustandswechseln liegen mindestens sechs Weltstunden, damit in der Zeitung Platz für den Alltag bleibt.

**Eingriffe** nutzen Vorhandenes: Wetter, Uhr, Weiche, roter Knopf, Antippen und vor allem langes Hinsehen.

### G1 ○ Wir haben jetzt einen

Orte: Harzmeer, Wollweiden, Glutwinkel. Beteiligte: Quast, Masche, Swantje, Perle.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 dunkel | Start | Turm ohne Licht, Quast putzt die Scheibe | Bei Nebel wie bisher: „Der Leuchtturmwärter wäre jetzt nützlich, wir haben leider keinen.“ (`wetter`, 3) |
| 1 gekränkt | Nebel oder 1 Tag | Quast steht mit Zeitung auf der Galerie und winkt der Stadt | „Leserbrief: ‚Doch.‘ Gezeichnet Quast, Leuchtturm.“ (`leuchtturm`, 6) |
| 2 leuchtet | 16 Uhr | Der Strahl streicht über Meer und Stadt, Boote fahren nachts | „Es gibt einen Leuchtturm. Er war vermutlich schon länger da.“ (`leuchtturm`, 8) |
| 3 Docht zu Ende | nach 3 Nächten | Licht flackert und erlischt, Boote bleiben im Hafen | „Der Turm schweigt. Quast hält eine Taschenlampe. Es hilft moralisch.“ (`leuchtturm`, 6) |
| 4 neuer Docht | nächstes Boot vom Mehlsteg | Swantje bringt eine Rolle Garn über das dunkle Wasser | „Docht geliefert. Gestrickt, zwei rechts, zwei links.“ (`leuchtturm`, 5), zurück zu 2 |

- **Stand:** gebaut bis Zustand 2. Zustand 3 und 4 brauchen Boote.
- **Eingriff:** Nebel startet die Geschichte. Wer im dunklen Zustand oben an den Turm tippt, bekommt drei Taschenlampenblitze. Schon ohne Tipp glimmt abends ab und zu die Lampe am Löffel, tagsüber hat dort eine Möwe Wache. An der Geschichte ändert beides nichts.
- **Danach** lautet die Nebelmeldung: „Nebel. Der Leuchtturmwärter war nützlich.“

### G2 ○ Der lange Schal

Orte: Wollweiden, Alte Kante. Beteiligte: Masche, Zwirn, Tender. Zusatzzahl: Länge.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 strickt | Masche sitzt auf der Strickbank | Ein roter Schal wächst von der Bank den Deich entlang | „Der Schal misst jetzt zwölf Schafe.“ (`schal`, 3) |
| 1 zu lang | Länge 1 (ca. 5 Tage) | Er reicht bis zum Gleis | „Mutter Masche ist fertig. Für wen der Schal ist, sagt sie nicht. Er friert offenbar viel.“ (`schal`, 5) |
| 2 verhakt | nächste Zugabfahrt, jedes dritte Mal | Der Zug zieht einen roten Faden hinter sich her, der Schal wird kürzer | „Der Schal blieb am Zug hängen. Ein Stück ist noch da. Der Rest ist Faden.“ (`schal`, 7), zurück zu 0 mit Länge 0,4 |
| 3 übergeben | nächste Zugabfahrt sonst | Der Schal rollt sich zum wartenden Zug hin ein, am Morgen nach der Ankunft trägt ihn der Empfänger | „Der Schneemann hat jetzt einen richtigen Schal. Er wirkt gefasster.“ (`schal`, 8) |

- **Empfänger der Reihe nach:** Schneemann, Leuchtturm, Pinzette, Schraubzwinge. Danach beginnt es von vorn.
- **Fehlt noch:** Zwirn am Schalende, der Schal auf dem Güterwagen und der Leuchtturm als Empfänger, solange ihn noch niemand mit Schal gebaut hat.
- **Eingriff:** Schnee lässt sie schneller stricken. Vorgesehen: Sturm wickelt den Schal über Nacht um eine Mühle, das kostet einen Tag.

### G3 ● Der falsche richtige Zug

Orte: Stadt, ganzer Ring. Beteiligte: Eilig, Tender, Pfeiffer, Stapel.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Alltag | – | verpasst Züge | wie bisher (`eilig`, 4) |
| 1 Hoffnung | 7 weitere Fehlversuche | sitzt mit Koffer in Kragenknopf (Ilse nimmt ihn mit) | „Herr Eilig wechselt die Strecke. Der Fernzug gilt als unpünktlich. Er nennt das Seelenverwandtschaft.“ (`eilig`, 6) |
| 2 erwischt | nächster Fernzug | steigt ein, zu seinem eigenen Entsetzen | „Er hat ihn erwischt. Es war der falsche.“ (`eilig`, 9) |
| 3 auf Reisen | je Halt | steht kurz am Bahnsteig, winkt mit dem Koffer, an jedem Ort winkt jemand zurück | Postkarte je Tag, z. B. „Klemmenau: sehr schön. Wurde von einem Turm angesummt.“ (`postkarte`, 5) |
| 4 heimgekehrt | volle Runde | kommt in Kragenknopf an, der Anschluss fährt gerade ab | „Herr Eilig ist zurück und verpasste sofort den Anschluss. Die Stadt atmet auf.“ (`eilig`, 7), zurück zu 0 |

- **Eingriff:** Wer ihn beim Warten beobachtet, sieht ihn fragend auf die Uhr tippen. Steht die Weiche auf „Stadtbogen“, fährt er nach der Heimkehr noch eine Runde durch die Stadt.
- **Zeitlimit:** Bleibt der Zug aus, geht er nach anderthalb Tagen heim.

### G4 ● Das Gerücht vom Drachen

Orte: Stadt, Streichholzwald, Bücherkuppen. Beteiligte: Fuchs, Löschke, Tann, Kühl, Agathe, Falz. Zusatzzahl: Gerüchtestufe.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Wurst weg | Fuchs stiehlt | Pfotenspuren zum Wald | vorhandene Meldung (`fuchs`, 6) |
| 1 etwas Großes | Gerücht erreicht den Kalten Ofen | Gäste stecken die Köpfe zusammen | „Augenzeugen: Es war groß. Größer als groß, sagt Wirtin Kühl.“ (`drache`, 5) |
| 2 der Drache | Gerücht erreicht Eselsohr | Tann bringt Löschke im Wagen zum Forsthaus. Ab 22:30 geht der mit Eimer und Laterne zwischen Waldrand und Burgruine Streife, der Fuchs trottet hinter ihm her | „Drache im Streichholzwald! Brandwart Löschke hat auf diesen Tag gewartet.“ (`drache`, 8) |
| 3 Begegnung | nächste Fuchsnacht | Fuchs und Löschke sitzen nebeneinander am Lagerfeuer der Ruine und teilen eine Wurst | „Der Drache ist ein Fuchs. Löschke hat ihn trotzdem versorgt, mit Tee.“ (`drache`, 7) |
| 4 Frieden | 1 Tag | Am Waldrand steht abends ein Teller | „Am Waldrand steht jetzt ein Teller. Der Stand meldet unveränderte Verluste.“ (`drache`, 4), Ende. Nach etwa 8 Tagen neu |

- **Eingriff:** Wer dem Fuchs in Zustand 1 oder 2 zehn Sekunden folgt, liefert den Beweis: Lupe meldet, das Große Auge habe „auf etwas sehr Kleines gezeigt“. Es geht direkt zu 3.
- **Kindgerecht:** Der Betrachter sieht immer, dass es der Fuchs ist. Komisch ist, dass nur Löschke es nicht merkt.

### G5 ● Klopfen im Berg

Orte: Gipsgebirge, Stadt. Beteiligte: Salome, Haken, Pfeiffer. Einmalig, verändert die Welt dauerhaft.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 horcht | Tag 3 | Salome mit dem Ohr an der Stollenwand | „Steigerin Salome hört Klopfen. Der Berg gibt an, nichts zu wissen.“ (`klopfen`, 4) |
| 1 gräbt | 1 Tag | Lichter wandern tiefer, der Salzhaufen wächst | „Es klopft in Abständen. Bruder Fußnote vermutet Absicht.“ (`klopfen`, 5) |
| 2 Durchbruch | 2 Tage und ein Zug im Tunnel | Eine Wand fällt, Fensterlicht des Winterexpress zieht vorbei | „Salome hat den Winterexpress entdeckt. Er war bereits bekannt.“ (`klopfen`, 9) |
| 3 Fenster | bleibt | Galerie mit Geländer, Leute schauen dem Zug zu | „Neues Ausflugsziel: ein Loch mit Zug darin.“ (`klopfen`, 4), Ende |

- **Eingriff:** Bei Weiche „See und Tunnel“ kommen mehr Züge durch den Berg, sie gräbt doppelt so schnell.

### G6 ○ Vorläufig wird größer

Orte: Vorläufig, Streichholzwald, Glutwinkel. Beteiligte: Skizze, Zirkel, Erna. Zusatzzahl: fertige Häuser 0–8.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Strich | freier Bauplatz | Zirkel zeichnet einen Grundriss | „Neubaugebiet: sehr flach.“ (`bau`, 3) |
| 1 Gerippe | Baukalender, später Holz geliefert | Leisten stehen | „Es hat bereits Kanten.“ (`bau`, 3) |
| 2 Pappe | Baukalender, später Papier geliefert | graues Haus | „Haus 5 hat Wände. Eine fehlt noch, dafür ist die Aussicht gut.“ (`bau`, 4) |
| 3 fertig | Baukalender, später Glas geliefert | Farbe, Licht im Fenster, Skizze schneidet ein Band durch | „Bürgermeisterin Skizze eröffnet Haus 5. An der Wand steht noch die Teilenummer.“ Jedes Haus hat seine eigene Macke. Kommt Skizze nicht durch, heißt es nur „ist fertig“ (`bau`, 6), weiter mit dem nächsten |

- **Eingriff** (vorgesehen): Der Bauplatz, den der Betrachter am längsten ansieht, kommt als nächster dran.
- **Schleife:** Sind alle acht fertig, holt der Wind am Abend vor dem nächsten Bau ein Haus (`bau`, 7). Übrig bleibt der Strich.
- **Zeitlimit** (sobald geliefert wird): Fehlt eine Lieferung, geht es nach zwei Tagen „mit Resten“ weiter.

### G7 ● Der Rummel zieht um

Orte: Kragenknopf, Masche, Oberputz, Vorläufig. Beteiligte: Kringel, Ohmke, Stapel.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Betrieb | 2 Tage | Riesenrad aus einer Fadenspule, Lichter bis 23 Uhr, Kinder kommen | „Der Rummel ist da. Das Riesenrad ist mittelgroß, das Rad stimmt.“ (`rummel`, 6) |
| 1 Abbau | Morgen danach | Das Rad liegt in Vierteln am Gleis | „Kringel verabschiedet sich vom schönsten Ort der Welt.“ (`rummel`, 3) |
| 2 Fahrt | Langer Samstag | Gondeln auf Güterwagen, noch beleuchtet | keine |
| 3 Aufbau | Ankunft | Rad wächst, erste Lichter | „Kringel begrüßt den schönsten Ort der Welt.“ (`rummel`, 4), zurück zu 0 |

- **Folge für K5:** Beim Einschalten flackern in dieser Region die Lichter, Ohmke hebt den Hörer ab.
- **Eingriff:** Wer abends 20 s zusieht, verlängert um einen Tag („wegen eines sehr großen Zuschauers“).

### G8 ● Die Wetterwartin kündigt

Orte: Gipsgebirge, Stadt. Beteiligte: Siebeck, Haken, Lupe. Zusatzzahl: Fehlprognosen.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Dienst | – | Messungen, Fähnchen am Sieb | normale Vorhersage |
| 1 gekränkt | 3 Fehlprognosen | Sie dreht das Messgerät zur Wand | „Vorhersage: egal.“ (`wetterwartin`, 5) |
| 2 fort | 1 Tag | Siebeck fährt mit Haken hinunter und taucht mit Koffer in der Seilbahngondel wieder auf. Sie zieht zu Lupe, beide schauen herauf | „Das Wetteramt ist unbesetzt. Es schneit trotzdem.“ (`wetterwartin`, 7) |
| 3 Beweis | eine Vorhersage trifft ein | Beide jubeln am Fernrohr | „Sie hatte recht! Siebeck ließ sich das Wetter schriftlich geben.“ (`wetterwartin`, 9), zurück zu 0 |

- **Eingriff:** Der schönste der ganzen Sammlung. Der Betrachter liest die Vorhersage in der Zeitung und *stellt dieses Wetter ein*. Damit rettet er ihren Beruf. Die Vorhersage erscheint auch als Bild (Sonne, Wolke, Flocke), damit Kinder mitmachen können.
- **Voraussetzung:** Die Vorhersage nennt ein kommendes Wetter. Bisher beschreibt sie das aktuelle.
- **Zeitlimit:** Nach drei Tagen trifft auch ohne Zutun eine Vorhersage ein.

### G9 ● Katzendiplomatie

Ort: Klemmenau. Beteiligte: Schnurr, Ohmke, Volta. Zahlen: Vertrauen 0–5, brave Besuche seit dem letzten Spiel, Dose und Fische.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Abwehr | Katze löst Stromausfall aus | Schnurr schwenkt eine Fahne, die Katze interessiert das nicht | vorhandene Meldungen (`katze`, 9 und `strom`, 8) |
| 1 Angebot | nächster Vormittag, sobald Schnurr die Dose hinübergekurbelt hat | Eine offene Fischdose steht auf dem Rahmen | „Klemmenau bietet Verhandlungen an. Und Fisch.“ (`diplomatie`, 5) |
| 2 Annäherung | jeder Katzenbesuch | Sie frisst, die Pfote bleibt neben dem Pult. Am Vormittag füllt Schnurr nach | „Die Katze nahm den Fisch und ließ das Licht an. Katzenwart Schnurr spricht von einem Durchbruch.“ (`diplomatie`, 7) |
| 3 Freundschaft | Vertrauen 5 | Sie legt den Kopf auf den Rahmen und schläft | „Die Katze schläft am Tischrand. Bitte fahren Sie leise.“ (`diplomatie`, 10) |
| verspielt | nach vier braven Besuchen, in 2 und 3 | Vorher steht die Warntafel auf drei Pfoten, und die Stoffmaus am Gabentisch schaukelt ohne Wind. Dann tippt sie wieder aufs Pult, duckt sich und schaut schuldbewusst | „Die Katze wollte spielen und erwischte das Licht. Es tut ihr leid. Man sah es an den Ohren.“ (`diplomatie`, 8) |

- **Eingriff:** Den Blick 5 s auf der Katze halten, ohne die Kamera zu bewegen: Der Besuch zählt doppelt.
- **Wichtig:** Die Freundschaft bleibt, auch nach langer Abwesenheit. In einer neuen Welt tippt die Katze immer bei 19 s aufs Pult, darauf verlässt sich der Film.
- **Die Maus:** Beim ersten Besuch lugt die Kantenmaus ab 9 s neben dem Gabentisch über den Tischrand, und die Katze sieht nur noch sie. Ab 13 s hebt sie die Pfote, bei 15 s huscht die Maus davon, unversehrt. Erst danach trifft die Pfote den Schalter. Solange ist das Nest an der Alten Kante leer. Gerechnet wird alles aus dem Besuch, siehe `sim/maus.ts`.
- **Zwischendurch:** Kurze Auftritte (`AUFTRITTE` in `katzenwarte/auftritte.ts`) zählen nicht als Besuch: Strom, Vertrauen und Dose bleiben, wie sie sind. Ein Besuch geht immer vor. „Hintenherum“: Sie geht gut eine Minute lang hinter Bücherbergen und Gipsgebirge über den Rahmen, bleibt zweimal stehen, zuletzt zwischen zwei Gipsbergen, und blinzelt herüber. Danach meldet Siebeck „ein Hoch über den Bergen. Es hatte Ohren.“ (`katzengang`, 6). „Augen im Dunkeln“: Nachts leuchten zwischen zwei Gipsbergen nur zwei Augen, erst nach einem langen Blinzeln erkennt man sie. „Am Keks“: Sie schläft auf dem vorderen Rahmen, und die Kantenmaus knabbert derweil am Keks. Blinzelt die Katze, hält die Maus still. „Pfote“: Sie angelt von unten nach dem Pinsel und schaut am Ende nach, was da ist. „Ohren“ und „Ballon“: Auf dem Hocker an der linken Kante spielt sie Kuckuck oder schaut dem Heißluftballon nach. Wann einer kommt, bestimmt der Takt (unten).
- **„Tapp“** (`katzenwarte/tapp.ts`): Sie schaltet ein einzelnes Ding aus und schaut unschuldig. Am Tag das Klebebandrad, die Kantenmaus wirft sich nach 20 s gegen den Hebel. Am Abend das Turmlicht der Katzenwarte, Schnurr macht es wieder an. Der Strom bleibt dabei unberührt.
- **„Spaziergang“** (`katzenwarte/tischgang.ts`, `sim/katzengang.ts`, `sim/katzenpublikum.ts`): Der Boden bebt, dann geht sie in 45 s quer durch Vorläufig. Jeder Tritt steht fest und liegt auf freiem Boden, `test/tischgang.test.ts` prüft das. Wer dort baut oder ein Gleis verlegt, muss die Tritte nachstellen. Züge und Autos halten vor ihr oder sind schon vorbei, notfalls wartet sie. Neugierige laufen herbei, rennen zur Seite, winken und gehen genau dorthin zurück, wo sie waren. Alles folgt aus der Sekunde ihres Auftritts: Bricht er ab, etwa beim Laden, ist alles wieder frei. Ihre Pfotenabdrücke verblassen in gut vier Minuten.
- **Fehlt noch:** Schnee, der bei ihrem Schnurren von den Dächern rieselt.

### G10 ● Brief an das Große Auge

Orte: Stadt, dann alle Regionen. Beteiligte: Lupe, Quast, Agathe, Falz.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Frage | Tag 4, klare Nacht | Aus der Sternwarte blitzt es dreimal | „Lupe stellte dem Großen Auge eine Frage. Welche, hat sie vor Aufregung vergessen.“ (`auge-brief`, 6) |
| 1 Antwort | 8 s Blick auf die Sternwarte | Lupe wirft die Mütze, Flieger starten in alle Richtungen | „Es hat zurückgeschaut. Absichtlich!“ (`auge-brief`, 9) |
| 2 Beratung | 1 Tag | In jeder Region stehen Leute beisammen und zeigen nach oben | „Was sagt man zu so etwas? Vorschläge an die Redaktion.“ (`auge-brief`, 5) |
| 3 Gruß | nächste klare Nacht, 21 Uhr | Region für Region geht das Licht aus und in der Reihenfolge des Rings wieder an, am Ende der Leuchtturm | „Wir haben Hallo gesagt. Mit allem, was wir haben.“ (`auge-brief`, 11), Ende. Nach etwa zwölf Tagen wieder |

- **Zeitlimit:** Ohne Antwort fragt Lupe alle drei Nächte erneut. Sie nimmt es nicht persönlich.

### G11 ○ Der Wal zieht um

Bis dahin kommt er jede Nacht zu Besuch: Von 21.9 bis 0.4 Uhr zieht das Leuchten unter der Brücke durch und um die Luftblase (`harzmeer/wal.ts`), ab eins ist er im See.

Orte: See, Harzmeer. Beteiligte: Ansgar, Swantje, Quast.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 im See | nachts 1–4 Uhr | Leuchten unter dem Eis wie bisher | keine |
| 1 fort | 4 Nächte | Der See bleibt dunkel, Ansgar schaut zum ersten Mal auf | „Eisangler Ansgar wirkt besorgt. Er sagte ein Wort.“ (`wal`, 4) |
| 2 im Meer | folgende Nacht | Das Leuchten zieht unter der Zollstockbrücke durch und kreist um die Luftblase | „Swantje sah nachts ein Licht unter dem Boot. Quast streitet ab, es verloren zu haben.“ (`wal`, 7) |
| 3 Besuch | 1 Tag | Ansgar sitzt mit Angel am Kai Unterkante | „Ansgar angelt am Hafen. Er habe da noch einen Bekannten.“ (`wal`, 5) |
| 4 Heimkehr | 2 Nächte | Leuchten wieder im See, Ansgar sitzt an alter Stelle | „Es hat gebissen. Er ließ los.“ (`wal`, 8), zurück zu 0 |

- **Eingriff:** Nachtstunden wählen und still halten. Bewegt sich die Kamera kaum, kommt das Leuchten näher an die Oberfläche.

### G12 ○ Die Post im Mehlsack

Orte: Wollweiden, Harzmeer, Stadt. Beteiligte: Krume, Wanda, Swantje. Zusatzzahl: Zettel 0–6.

| Zustand | Auslöser | Zu sehen | Zeitung |
|---|---|---|---|
| 0 Bestellung | Kahn kommt an | Krume legt einen Zettel in den leeren Sack | „Bäcker Krume reklamiert: Das Mehl sei zu freundlich gemahlen.“ (`mehlpost`, 3) |
| 1 Briefwechsel | jede Fahrt des Kahns | Krume wartet immer früher am Kai, Wanda winkt dem leeren Kahn nach | „Zwischen Mühle und Bäckerei herrscht reger Betrieb. Es geht wohl um Mehl.“ (`mehlpost`, 4) |
| 2 Stille | Nebel oder Sturm nach dem 4. Zettel | Kein Kahn. Krume steht mit Laterne an der Kante, drüben steht auch eine | „Kein Kahn, kein Brot, kein Zettel. Zwei Laternen am Wasser.“ (`mehlpost`, 7) |
| 3 Überfahrt | Nebel oder Sturm vorbei, die Flaute endet nach 1 Tag | Krume schließt zum ersten Mal die Bäckerei und fährt mit Swantje hinüber, Brot unter dem Arm | „Bäckerei heute geschlossen. Die Stadt hat Verständnis und Hunger.“ (`mehlpost`, 9) |
| 4 Sonntage | jeder siebte Tag | Beide sitzen am Mehlsteg, die Mühlen drehen sich | „Die Bäckerei bleibt sonntags zu. Beschwerden: keine.“ (`mehlpost`, 5), bleibt |

- **Eingriff:** Der Betrachter schickt Nebel oder vertreibt ihn, Schneefall bringt Wind. Er kann die beiden also trennen und zusammenbringen, ohne dass es ihm jemand sagt.
- **Zeitlimit:** Bleibt das Wetter gut, tritt nach dem 6. Zettel Zustand 2 durch eine Flaute von selbst ein.

## Die Stadt: was noch fehlt

Die Orte der Stadt sind gebaut und werden benutzt: Bäckerei, Gasthof, Post, Schule, Kirche mit Andacht, Bänke, Eis, Feuer in der Ruine, Futterkrippe, Bergdorf und Bergpost. Diese Ideen sind noch offen:

- **Bahnhof:** Reisende aus den Regionen, erkennbar an ihren Farben (Wollmütze, Rußgesicht, Gipsstaub). Abschied und Wiedersehen. Dritte Uhr für den Fernzug.
- **Post:** Die Wunschpost der Kinder. Der Zettel mit dem Bild fährt aus jeder Gegend zur Werkstatt. Den Wunsch als Bild gibt es schon am Wunschrad in der Geschenkefabrik (`sim/wunsch.ts`): antippen, das Spielzeug mit dem goldenen Stern bis vor eine Haustür begleiten.
- **Weihnachtsmarkt:** Waren aus den Regionen, ein leerer Kreislauf ist an einer leeren Auslage zu sehen. Mehrtagesgäste mit dem Express. Zwirn findet einen entlaufenen Bommel auf einer Mütze.
- **Geschenkefabrik:** Schon da: das eigene Geschenk und die Spielzeugnacht (`sim/spielnacht.ts`), in der die Spielzeuge tanzen, bis Funzel kommt. Offen: Holz, Papier und Band kommen sichtbar an und behalten ihre Farbe. Päckchen gehen auch in die Regionen. Swantje winkt im Vorbeifahren hinein.
- **See:** Kinder lernen laufen, plumpsen, jemand hilft. Pärchen laufen Hand in Hand. Um 20 Uhr fegt jemand das Eis.
- **Bergdorf und Piste:** Skischule als Entenschar hinter Toni. Bei Stromausfall bleibt die Gondel stehen, und die Fahrgäste packen Brote aus. Wanderweg nach Oberputz.
- **Sternwarte:** Abends kommt eine Kindergruppe und winkt herauf.
- **Burgruine:** Kinder spielen tagsüber Ritter. Hier werden Gerüchte lauter.
- **Westwald:** Ein Eichhörnchen vergisst sein Versteck. Jemand zieht einen Baum heim, später leuchtet er im Fenster.
- **Schrebergärten:** Oma Trude füttert Vögel, Tante Hedwig misst ihren Kohl. Der wandernde Zwerg reist einmal durch alle Regionen und schickt Postkarten.
- **Bauhof:** Der Salzhaufen zeigt den Vorrat aus K3. Volta telefoniert mit Ohmke.
- **Modellbauklub:** Was am Tisch gesetzt wird, steht kurz darauf auch draußen, vor allem in Vorläufig.

## Sechzehn kleine Alltagssituationen

Jede dauert 5 bis 30 Sekunden, braucht höchstens drei Figuren und ist ohne Text verständlich. Mit * markierte gibt es schon, teils vereinfacht. Dazu helfen Leute einander auf und Nachbarn gehen ein Stück gemeinsam (`sim/meet.ts`).

1. **Der Gruß.** * Zwei begegnen sich, bleiben stehen, winken, gehen weiter. Drehen sich einmal um.
2. **Der Schwatz.** * Zwei bis drei stehen zusammen und tauschen ein Gerücht. Danach wissen es alle.
3. **Nach Ihnen.** Zwei treffen sich an einer Tür, keiner geht zuerst.
4. **Schneeschippen.** Nach Schneefall schaufelt jeder vor der eigenen Tür, etwas davon zum Nachbarn.
5. **Der Schneeball.** * Ein Kind wirft, der Getroffene sucht den Täter in der falschen Richtung.
6. **Der Schlitten.** Ein Kind zieht ihn hinauf, fährt drei Sekunden, zieht wieder hinauf.
7. **Verlorener Handschuh.** Er liegt am Weg, der Nächste steckt ihn auf einen Zaunpfahl.
8. **Laterne an.** Bei Dämmerung geht jemand die Straße entlang, hinter ihm wird es hell.
9. **Warten auf den Zug.** * Alle schauen gleichzeitig auf die Uhr, dann in die falsche Richtung.
10. **Winken zum Zug.** * Wer am Gleis steht, winkt, im Zug winkt jemand zurück.
11. **Wäsche.** Vor Schneefall wird sie eilig hereingeholt, im Wald zwei Stunden früher.
12. **Der Hund will nicht weiter.** Herrchen zieht, Hund sitzt. Hund gewinnt.
13. **Etwas tragen.** Zwei tragen gemeinsam ein Brett und wollen in verschiedene Richtungen.
14. **Heißgetränk.** Jemand stellt den Becher auf eine Mauer und vergisst ihn. Er dampft weiter.
15. **Hochschauen.** Ein Papierflieger zieht vorbei, alle in der Nähe drehen den Kopf mit.
16. **Mützenschnee.** Wer lange steht, bekommt eine weiße Mütze und schüttelt sie ab.

## Der rote Faden: fünfzehn versteckte Details

*Vorgesehen. In den Modellen mehrerer Regionen sind Fundstellen schon angelegt. Finden, Speichern und Satz fehlen.*

**Prinzip.** Es ist wirklich ein roter Faden: ein Stück Nähgarn, das der Erbauer beim Arbeiten durch die Welt gezogen hat. An fünfzehn Stellen schaut ein Endchen hervor, daran hängt ein Papierschild mit **einem Wort**. Wer sie findet, setzt einen Satz zusammen. Die Bewohner kennen die Schilder und halten sie für Verkehrszeichen.

**Für Kinder** trägt jedes Schild auf der Rückseite ein Stück eines Bildes. Fünfzehn Teile ergeben eine Zeichnung: ein Tisch, davor ein leerer Stuhl, darüber ein Stern.

| Nr. | Ort | Was man findet | Wort |
|---|---|---|---|
| 1 | Alte Kante, unter der Pinzette | Bleistiftstrich „bis hier“, durchgestrichen | Für |
| 2 | Modellbauklub | In der Miniatur ist die Ecke Vorläufig bereits fertig | dich, |
| 3 | Harzmeer, Daumenabdruck | Nur aus einem bestimmten Winkel im Mondlicht sichtbar | weil |
| 4 | In der Luftblase | Ein winziger Schreibtisch mit Lampe, das Licht brennt | du |
| 5 | Wollweiden | Unter den Bommeln weidet ein echter Knopf | hinschaust, |
| 6 | Knäuelberge | Das Ende des dritten Knäuels führt zur Bank von Mutter Masche | auch |
| 7 | Streichholzwald | Ein Stamm ist schon abgebrannt, Löschke hat ihn eingezäunt | wenn |
| 8 | Holzlager Schublade | Auf der Unterseite eine Einkaufsliste: „Leim, Watte, Kekse, mehr Kekse“ | hier |
| 9 | Bücherkuppen | Ein Buch steht aufrecht, Titel „Anleitung“, die Seiten sind leer | einmal |
| 10 | Buchtunnel | Im Vorbeifahren lesbar: Die Lok steht auf Seite 87 | gar |
| 11 | Drahtfenster im Gips | Dahinter hängt eine Taschenuhr, sie geht richtig | nichts |
| 12 | Eierkarton | In einer Mulde liegt ein Ei. Es wird sehr respektvoll behandelt | passiert. |
| 13 | Ringelsiedlung | Die Farbringe eines Hauses ergeben 24 | Bin |
| 14 | Leimsee, an der Laterne am rechten Ufer | Der Stiefel hat die Größe der Pinzette, nicht der Bewohner | gleich |
| 15 | Vorläufig, letzter Bauplatz | Ein Grundriss in Bleistift, darin nur ein Stuhl | zurück. |

> **„Für dich, weil du hinschaust, auch wenn hier einmal gar nichts passiert. Bin gleich zurück.“**

**Auflösung.** Sind alle fünfzehn gefunden, stellen Zirkel und Skizze nachts eine Laterne neben den Stuhl. Er bleibt für immer frei, das Schild sagt „Besetzt, kommt gleich“. Die Zeitung meldet (`faden`, 12): „Der letzte Bauplatz ist vergeben. An wen, wird sich zeigen. Es schaut bereits.“ Damit sind Erbauer, Keks und Pinzette, das Große Auge und die unfertige Ecke dieselbe Geschichte.

**Umsetzung.** Finden heißt antippen aus der Nähe. Gespeichert wird eine Liste von Nummern, angezeigt der Satz mit Lücken und das wachsende Bild. Der letzte Bauplatz ist der neunte und gehört nicht zu den acht aus G6.

## Gestrichen, mit Grund

- **Lebkuchenland:** beliebig, überall schon gesehen, keine Bastelzimmer-Pointe.
- **Schneefabrik, die das Wetter macht:** nähme dem Betrachter die Rolle, die G8 trägt.
- **Zweite Stadt mit Rivalität:** bringt Zank statt Wärme und verdoppelt den Aufwand.
- **Flughafen oder Luftschifflinie:** Ballon und Papierflieger füllen den Himmel, noch ein Träger macht nur Lärm.
- **Geld und Preise:** unsichtbar und ohne Bild.
- **Bösewicht, echter Waldbrand, Unglücke:** passen nicht zum Ton. Löschke ist komischer, wenn nie etwas brennt.
- **Burggespenst in der Ruine:** naheliegend, aber gruselig für Kleine. Das Lagerfeuer trägt den Ort besser.
