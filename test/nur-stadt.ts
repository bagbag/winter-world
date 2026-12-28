/** Zuerst einbinden: Prüfungen, die nur die Stadt meinen, laufen ohne die Bewohner der Regionen. Dass diese die Stadt nicht verändern, prüft lives.test.ts. */
import { lives } from '../src/regions/all-lives.ts';

for (const k of Object.keys(lives)) delete (lives as Record<string, unknown>)[k];
