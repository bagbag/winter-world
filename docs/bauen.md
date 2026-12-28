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

**6. Eintragen** in `plan.ts` und `build.ts` der Region, Filmeinstellungen in deren `film.ts`. Bis die Handlisten entfallen (siehe [offen.md](offen.md)), Neues auch in `view/flora/keep.ts` nachtragen, in der Stadt zusätzlich in `view/camera/solids.ts`. Sonst fährt die Kamera hinein oder es wächst ein Baum hindurch.

**7. Prüfen:** Typen, `test/regions.test.ts` (Lage), `test/abstand.test.ts` (nichts steht auf Wegen, Plätzen, Straßen und Gleisen; was dort stehen soll, kommt mit Grund in die Liste der Ausnahmen), `test/budget.test.ts` (Aufwand), dann Bilder nach [qualitaet.md](qualitaet.md).

## Eine Region einschalten

Was den Regionen noch fehlt, steht in [offen.md](offen.md).

Vorbild ist `src/regions/wollweiden`: Region mit eigenen Bauten, Wegen und drei Arealen.

1. **Areale vollständig**, jedes nach der Anleitung oben. Hilfslichter und Probeböden sind entfernt.
2. **`plan.ts` der Region**: `key`, `plots`, `districts`, dazu Orte, Grundflächen und Wege zwischen den Arealen. `budget` begrenzt, was dort gebaut wird, `trail` gibt den Fußwegen Farbe und Breite.
3. **`build.ts` der Region**: dieselben Schlüssel in `districts`, dazu die Bauten der Region.
4. **Boden**: Ebene Bauflächen stehen in `world/table/ways.ts`, das Relief in `world/table/height.ts`. Sockel und Boden müssen zusammenpassen.
5. **Anschlüsse**: Wege enden an den `gates` und an den Fußwegen in `regions/network.ts`. Einen Fußweg über den Ring trägt zusätzlich `ringGates` in `world/table/network.ts` ein, sonst fehlt die Schranke.
6. **Einschalten**: je eine Zeile in `all-plans.ts`, `all-views.ts`, `all-lives.ts` und `all-sounds.ts` unter `regions/`, Filmeinstellungen in `all-shots.ts`. Dort braucht die Region mindestens einen Auftakt (`Shot.auftakt`): ein Fernbild, das zu jeder Zeit geht und in freier Luft liegt, denn dorthin fliegt die Kamera. Der Schlüssel ist der Ordnername. `regions/map.ts` und das Stromviertel folgen von selbst.
7. **Prüfen**: `test/region-<name>.test.ts` lässt die Region mit Bewohnern und Ringzügen einen Tag laufen. Dazu `test/regions.test.ts`, `test/table.test.ts`, `test/abstand.test.ts`, `test/budget.test.ts` und alle `test/sim*.test.ts`. Dazu Bilder vom ganzen Tisch, von der Grenze zu jedem Nachbarn und von jedem Areal, bei Tag und bei Nacht.

Eine Region erscheint erst, wenn sie Landschaft, Fernbild, Ortskern, Bewohner, Ablauf, Klang und Nachtlicht hat. Bis dahin ist die rohe Platte das bessere Bild: Der Erbauer ist eben noch nicht so weit.
