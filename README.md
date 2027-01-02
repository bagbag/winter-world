# Der Tisch am Rand der Welt

Eine Modellbahn im dunklen Bastelzimmer, die im Browser weiterlebt, auch wenn niemand hinsieht. Leute gehen zur Arbeit, Züge fahren, in der Geschenkefabrik entstehen Päckchen, und am Morgen steht in der Zeitung, was wirklich geschah.

## Starten und bauen

```sh
npm install
npm run dev       # Entwicklung, Adresse steht in der Ausgabe
npm run build     # Typen prüfen, fertige Seite nach dist/
npm run preview   # fertige Seite ansehen
npm run masken    # was verdeckt ist, spart rund ein Viertel der Dreiecke
```

`masken` ist freiwillig: Ohne die Pakete in `masken/` sieht alles gleich aus. Der erste Lauf rechnet auf allen Kernen ein paar Minuten, danach nur, was sich geändert hat. Beim Veröffentlichen läuft es von selbst.

Nötig sind Node, das TypeScript direkt ausführt (entwickelt mit Version 26), und ein Browser mit WebGL 2.

## Bedienen

Ziehen verschiebt, rechte Maustaste dreht und kippt, das Rad holt heran. Am Handy schiebt ein Finger, zwei drehen und zoomen. Einmal antippen stellt jemanden vor, noch einmal begleitet. Die Karte (K) findet Leute und Orte, die Leertaste schaltet den Rundgang, H blendet die Bedienung aus, V schaltet das Vollbild. Mehr in [docs/bedienung.md](docs/bedienung.md).

## Prüfen

Alles Rechenintensive läuft über eine Platzvergabe, damit der Rechner benutzbar bleibt: **höchstens zwölf Läufe zugleich, davon vier mit Browser, je höchstens 10 Sekunden Rechenzeit (Tests, die ganze Tage simulieren, bis zu 30), Browser nur ohne Fenster (headless).**

```sh
npm run -s browser -- node --test test/budget.test.ts   # eine Testdatei
npm run -s browser -- npx tsc --noEmit                  # Typen
npm run -s browser -- --status                          # wer gerade läuft
```

Längeres in mehrere Läufe teilen. `--alone` belegt alle Plätze und ist nur für Zeitmessungen da.

Bilder der Welt macht ein warmer Browser, der die Welt geladen hält. Das erste Bild einer Adresse dauert so lange wie das Laden, jedes weitere etwa eine halbe Sekunde. Er regelt seine Plätze selbst und braucht die Vergabe oben nicht:

```sh
npm run -s bild -- /tmp/bilder 20 hoch markt:0,0,60,0.5,0   # Ordner, Stunde, Stufe, name:x,z,abstand,neigung,drehung
```

Alle Schalter (Wetter, Handyformat, Bildfolgen, eigener Server) stehen im Kopf von `tools/bild.mjs`.

## Ordner

- `src/world`, `src/sim`: Lage und Leben, ohne Bild
- `src/regions`: Regionen und ihre Areale, jedes in seinem Ordner
- `src/view`, `src/audio`: Bild und Klang
- `src/ui`, `src/session.ts`, `src/main.ts`: Bedienung und Verbindung
- `src/sprache`: Deutsch und Englisch, übersetzt wird erst beim Anzeigen
- `test`, `tools`: Prüfungen und Werkzeuge

**Mehr:** [Aufbau](docs/aufbau.md) · [Bauen](docs/bauen.md) · [Geschichten](docs/geschichten.md) · [Der erzählte Film](docs/film/uebersicht.md) · [Bedienung](docs/bedienung.md) · [Deutsch und Englisch](docs/sprache.md) · [Qualität](docs/qualitaet.md) · [Offene Punkte](docs/offen.md)

## Fremdes

Schriften Barlow Semi Condensed, Old Standard TT und UnifrakturCook: SIL Open Font License 1.1. three.js: MIT.
Tonaufnahmen: gemeinfrei, CC0 oder CC BY. Titel, Urheber, Lizenz und Quelle jeder Aufnahme stehen in der App unter „Mitwirkende und Lizenzen“ und in [`tools/audio/quellen.json`](tools/audio/quellen.json).
