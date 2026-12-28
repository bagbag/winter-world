# Deutsch und Englisch

Alles erscheint auf Deutsch und Englisch. **Die Welt denkt und speichert Deutsch, übersetzt wird erst beim Anzeigen, und der deutsche Satz selbst ist der Schlüssel.** So bleiben Simulation, Chronik, Zeitung und alte Speicherstände, wie sie sind. Den Kern bildet `src/sprache/index.ts`.

**Stand:** Alles ist übersetzt und freigeschaltet. Ohne eigene Wahl gilt die Sprache des Browsers, umgestellt wird in den Einstellungen. **Zum Ansehen beim Entwickeln:** `npm run dev`, dann `?sprache=en` an die Adresse hängen. Fehlendes steht in der Konsole unter `ww.fehlt`.

## Wer schreibt was

- **Wer baut oder belebt, schreibt nur Deutsch**, an derselben Stelle wie immer. Das Englische machen später wenige Schreibende, sonst klingt jede Gegend anders.
- **Nur Geschichten und Film** schreiben ihr Englisch selbst und gleich mit.

## Deutsch so schreiben, dass man es übersetzen kann

1. **Ganze Sätze.** Nichts mit `+` zusammenkleben, keine Endungen anhängen (`Schaf${n > 1 ? 'e' : ''}`). Lieber zwei ganze Fassungen: ``n === 1 ? 'ein Schaf' : `${n} Schafe` ``.
2. **In eine Einfügung gehört** ein Name, ein Ort, eine Zahl oder ein ganzer Satzteil, der selbst übersetzt werden kann. Namen nur im Nominativ einsetzen. „Herrn Eilig“ steht im festen Text.
3. **Frag nie einen Wortlaut ab** (`note.startsWith(…)`). Dafür gibt es Zustand, Haltung oder Kennung.
4. **Namen von Figuren und Häusern nicht mehr ändern.** Daran hängen Kennung, Aussehen und Speicherstand.
5. **In `src/sim` (außer `port.ts`), `src/world`, `plan.ts` und `life.ts` wird nichts übersetzt.** Dort `src/sprache` nicht einbinden.
6. **Gebaute Schrift** (`write`, `druck`) gehört in `schrift` des Modells oder Teils oder in `site.schrift`. Nur dort entsteht sie nach dem Wechsel neu. Ausnahme sind Fahrzeuge und Gleisbauten: `text` aus `view/rolling/kit.ts` übersetzt selbst, ihr `Depot` baut sich beim Wechsel neu. Kennt ihr Alphabet ein Zeichen nicht, wird `test/budget-englisch.test.ts` rot, dann das Zeichen ergänzen. Die Frakturschrift der Druckerei (`druckerei/schrift.ts`) kennt nur die Buchstaben beider Zeitungsnamen.
7. **Oberfläche:** nur über `h`, `text` und `attr` schreiben, nie über `textContent` oder `innerHTML`. Was von Besuchern oder aus fremden Werken stammt, kommt als Textknoten hinein. Beschreiben wir einen Urheber in eigenen Worten, steht der Wortlaut in `DESCRIBED` (`src/credits/recordings.ts`) und wird übersetzt.
8. **Meint ein Wort zweierlei, mach das Deutsche genauer.** „Morgen“ war Tageszeit und nächster Tag, deshalb steht im Heft „Für morgen“.
9. **Ein Satz auf mehreren Schildern** bleibt ein einziger Schlüssel, jedes Schild nimmt sein Wort (`fadenschild` in `src/regions/faden.ts`).

## Englisch eintragen

Texte aus `life.ts` stehen in `life.en.ts` daneben, alles andere eines Areals in seinem `en.ts`. In `src/sim` und `src/ui` heißt die Datei `<datei>.en.ts`. Namen stehen in `src/sprache/namen.en.ts`, Texte aus mehreren Ordnern in `gemeinsam.en.ts`. Eine Liste der Wörterbücher gibt es nicht, sie werden von selbst gefunden.

```ts
// src/regions/stadt/see/en.ts
import { nth, type Texte } from '../../../sprache/index.ts';

export default {
  'Baden ab Juni': 'Swimming from June',
  'wartet mit {0} auf den Biss': 'waiting with {0} for a bite',
  'verkauft {0}': (w) => `selling ${w.toLowerCase()}`,
  'zum {0}. Mal': (n) => `for the ${nth(n)} time`,
} satisfies Texte;
```

1. **Der Schlüssel ist der deutsche Text Zeichen für Zeichen**, mit „“, Punkten und `\n`. Jede Einfügung `${…}` wird der Reihe nach `{0}`, `{1}`. Der Inhalt einer Lücke wird für sich übersetzt. Fehlt er, bleibt der ganze Satz deutsch.
2. **Ändert sich ein deutscher Satz, zieht sein Schlüssel mit.**
3. **Gleiches Deutsch heißt gleiches Englisch**, auf dem ganzen Tisch, in der Form fürs Schild: `'Schnee': 'Snow'`. Braucht der Satz es klein, macht er es selbst klein, siehe `verkauft`.
4. **Schilder:** höchstens so breit wie das Deutsche, sonst schrumpft die Schrift. Nennt eine Notiz ein Schild, dann mit denselben Wörtern.
5. **Neu erzählen, nicht übersetzen.** Notizen ohne „is“: *asleep*, *looking for his other glove*. Britische Schreibung, “ ” und ’. Ein Witz, der nicht hinüberkommt, wird durch einen anderen ersetzt, der zum Bild passt.
6. **Nie gezeigter Text**, den die Prüfung trotzdem meldet: `'Schild „{0}“': null`. Das gilt nur für den eigenen Ordner.

### Name oder Wort?

Wolle, Kranz und Nuss sind Familien und zugleich gewöhnliche Wörter, ein Schlüssel hat aber nur eine Übersetzung.

- **Groß und klein unterscheidet:** `'LEIM'` auf dem Eimer, `'leim'` in der Werkstatt und die Familie `'Leim'` sind drei Schlüssel.
- **Der längere Schlüssel gewinnt.** `'Haus Wolle'` als eigener Eintrag gilt vor `'Haus {0}'`.
- **Kommt das Wort allein oder in einer Lücke dazu** („verkauft Wolle“), gehört der kurze Schlüssel dem Wort, und die Familie steht ausgeschrieben da: `'Haus Wolle'`, `'Emil Wolle'`. Geht das nicht, wird das deutsche Wort genauer („Strickwolle“). Der Name ändert sich nie.
- Trägt jemand den kurzen Schlüssel ein zweites Mal anders ein, wird die Prüfung rot und nennt beide Dateien. **Eine Lücke meldet sie nicht:** „verkauft {0}“ nähme still den Familiennamen. Bei neuen Waren also daran denken.
- **Dürfen beide gleich heißen, bleibt es bei einem Schlüssel.** So bei Masche und Span (Wichtel und Halt) und bei Krümel (Wichtel, das Schaf kommt nur in ganzen Sätzen vor).
- **`'{0} {1}'`** setzt nur Vor- und Nachnamen zusammen: einzelne großgeschriebene Wörter, sonst nichts.

## Prüfen

```sh
npm run -s browser -- node tools/sprache.mjs            # Übersicht und Fehler
npm run -s browser -- node tools/sprache.mjs src/ui     # dazu jeder fehlende und verwaiste Text darunter
npm run -s browser -- node --test test/sprache.test.ts
```

`tools/sprache.mjs` liest den Quelltext. `test/sprache-lauf-*.test.ts` lassen die Welt laufen und finden, was dort nicht steht: gebildete Namen, Einzelwörter, leere Lücken.

| Immer rot | Rot, sobald der Ordner übersetzt ist, vorher nur gezählt |
|---|---|
| derselbe Schlüssel mit zwei Übersetzungen, falsche oder fehlende Lücken, leere Übersetzung, `src/sprache` in der Welt | deutscher Text ohne Eintrag, Eintrag ohne deutschen Text, Name anders als in der Liste |

Welche Ordner noch nicht übersetzt sind, steht in `OFFEN` in `tools/sprache.mjs`. Dort darf jeder Deutsch ergänzen, ohne dass etwas rot wird. Ist ein Ordner fertig, streicht der Koordinator seine Zeile. Ist die Liste leer, kommt `ENGLISCH_FERTIG` in `src/sprache/index.ts` auf `true`, ein Test erinnert daran. Erst dann erscheint der Umschalter. Neue Ordner sind von Anfang an streng.
