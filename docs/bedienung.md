# Bedienung

**Leitsatz: Die Welt ist die Bedienung.** Wer nur zuschaut, verpasst nichts. Wer anfasst, bekommt immer eine sichtbare Antwort und richtet nie bleibenden Schaden an.

Die Oberfläche steht in `src/ui` und kennt nur den Vertrag `src/contract.ts` und `src/sprache`. Die Welt antwortet ihr über `src/sim/port.ts`, Kamera und Film über `src/session.ts`. `ui.html` zeigt sie in der Entwicklung über einem Standbild mit erfundenen Daten.

## Heute

**Start:** „Herantreten“ oder „Leise herantreten“ (ohne Ton). Danach führt die Filmkamera, bis man eingreift. Nach 75 Sekunden Ruhe übernimmt sie wieder, außer wenn jemand ausgewählt oder eine Fläche offen ist, beim Fotografieren, bei ruhiger Darstellung oder wenn man es am Pult abschaltet.

| Absicht | Maus | Finger | Tasten |
|---|---|---|---|
| schieben | ziehen | ein Finger | Pfeile, W A S D |
| drehen, kippen | rechte oder mittlere Taste ziehen, auch Umschalt oder Strg | zwei Finger drehen, zwei Finger gemeinsam auf und ab | Q, E, Bild auf, Bild ab |
| näher, weiter | Rad | zwei Finger spreizen | +, − |
| Film an, aus | Film | Film | Leertaste |
| Karte, Heft, Uhr, Pult | Leiste | Leiste | K, N, U, P |
| jemanden suchen | Karte | Karte | / |
| Gegend besuchen, ganzer Tisch | Karte | Karte | 1 bis 9, 0 |
| voriger Blick | Karte | Karte | Rücktaste |
| Foto, Ton | Leiste | Leiste | F, M |
| Griffe zeigen | Pult | Pult | G |
| Bedienung aus, ein | Pult | Pult | H |
| eine Ebene zurück | schließen | schließen | Escape |

Die Tabulatortaste führt durch eine Liste „In Sicht“ mit allem, was sich im Bild antippen lässt. Buchstaben und Ziffern lassen sich am Pult abschalten.

### Antippen

- **Der erste Tipp stellt vor, der zweite begleitet.** Eine Figur oder ein Fahrzeug bekommt zuerst eine Fahrkarte, die Kamera bleibt stehen. Beim Begleiten dreht Ziehen um sie herum.
- **Orte und Häuser** zeigen ebenfalls erst die Fahrkarte, der zweite Tipp reist hin. An der Haustür klopft es, und wer daheim ist, antwortet.
- **Boden und Bäume:** Aus der Nähe fliegt ein Schneeball oder rieselt Schnee vom Baum. Landet der Ball dicht neben jemandem, der steht, trifft er und bringt ihn zum Lachen. Aus der Ferne legt der Tipp die Fahrkarte weg. Das Begleiten löst er nie.
- **Verdecktes zählt nicht** bei Figuren, Fahrzeugen und Griffen. Orte sind auch zu treffen, wenn etwas davorsteht. Wer dicht danebensteht, findet sich unter „Mehr“ bei „Auch hier“.

**Die Fahrkarte** sagt, wer das ist und was gerade geschieht. Unter „Mehr“ stehen Tagesplan, Bekannte oder Anwesende. Sie ist gelocht, solange man jemanden begleitet. In Zügen kann man vorn mitfahren und sich dabei umsehen. Wer einsteigt oder heimgeht, ist nicht fort: Die Kamera bleibt am Wagen oder vor der Haustür, die Fahrkarte sagt es.

**Reisen** ist ein Bogen: heraus, hinüber, heran, meist in höchstens gut drei Sekunden. Jede Eingabe bricht ihn ab. Die letzten zehn Blicke sind gemerkt. Eine Gegend, die noch rohe Platte ist, antwortet mit einem Satz.

### Flächen

Die Leiste zeigt Uhr und Wetter, Karte, Film, Heft, Foto, Ton, Pult und den roten Überraschungsknopf. Im Film tritt sie nach vier ruhigen Sekunden zurück.

- **Uhr:** Stunde, Gang der Uhr (läuft, eilt sechsfach, steht) und Wetter. Der Gang betrifft nur die Uhr. Gewähltes Wetter bleibt, bis man „Wechselhaft“ oder ein anderes wählt.
- **Karte:** Gleisbild mit fahrenden Zügen und eine Suche nach Figuren, Fahrzeugen und Orten. Ohne Eingabe stehen dort Ereignisse, Bekannte, zuletzt Besuchte, wer unterwegs ist, und die Gegenden. Auf dem Handy weicht die Tafel, solange man sucht; quer steht die Liste neben ihr. In der vergrößerten Gegend lassen sich Weichen stellen. „Film von hier“ beginnt mit einem Fernbild der Gegend und bleibt erst einmal dort. Es fehlt nur, wo es keine Einstellungen gibt.
- **Heft:** Zeitung mit bis zu sieben Ausgaben, Geschichten, Bekannte, Funde und Adventskalender. Eine Geschichte erscheint, sobald man jemanden daraus angetippt oder in der Zeitung von ihr gelesen hat. Sie zeigt nur, was schon geschah, und führt mit einem Tipp dorthin. Bekannt wird, wem man das Herz gibt oder eine Weile folgt.
- **Pult:** fünf Stromhebel, Klang in drei Reglern, Gruß am Bahnhof mit Link zum Verschicken, Bewegung, Detailstufe, einzelne Hilfen, Heft leeren, Hilfe mit Kurztasten und Mitwirkende: wessen Aufnahmen, Schriften und Programme mitlaufen, mit Lizenz und Quelle.
- **Foto:** Unschärfe regeln, die Welt stillhalten, auf das tippen, was scharf sein soll (oder Pfeiltasten), auslösen mit Knopf, Leertaste oder Eingabe. Das Bild wird als Datei gespeichert.

**In der Welt beschriftet** Prägeband vom ganzen Tisch aus alle neun Gegenden, aus Regionshöhe die wichtigsten Orte. Eine Gegend außerhalb des Bildes steht mit Pfeil am Rand, damit vom ganzen Tisch aus keine fehlt. Näher dran steht nichts im Bild. Die Zoomstufen richten sich nach der sichtbaren Bildhöhe, weil derselbe Abstand im Hochformat etwas anderes zeigt. Geschieht etwas Besonderes außerhalb des Bildes, leuchtet höchstens eine Signallampe am Rand.

**Sprache:** Deutsch oder Englisch, auf der Startkarte und am Pult unter „Darstellung“. Beim Wechsel läuft die Welt weiter, Kamera, Fahrkarte und offene Fläche bleiben. Der Gruß bleibt, wie er getippt wurde. *Der Umschalter ist noch nicht freigeschaltet, siehe [sprache.md](sprache.md).* In der Entwicklung zeigt ihn `?sprache=en` oder `?sprache=de` in der Adresse.

**Gespeichert** wird im Browser: Einstellungen unter `tischrand.wahl`, das Heft unter `tischrand.heft`, die Welt samt Gruß, Weiche und Zeitungen unter `tischrand.welt`. Wer wiederkommt, findet in der Zeitung, was inzwischen geschah.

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
- Alles Übrige fehlt.

**Verworfen:** dauernd sichtbare Minikarte, Leute hochheben, Züge selbst fahren, freies Bauen, Erfolge und Benachrichtigungen, Anzeige der Vorräte. Vorräte sieht man als Stapel in der Welt, eine Anzeige machte daraus eine Wirtschaftssimulation.
