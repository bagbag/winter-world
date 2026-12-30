import type { World } from '../../sim/world.ts';
import { an, between, dabei, dolly, dort, fahrt, nurMit, solange, type Shot, type V } from '../shots.ts';
import { HAEUSER } from './bauplaetze/lage.ts';
import { FELD, bild, malt } from './land/bild.ts';
import { KLEBEBANDRAD, RAD } from './land/lage.ts';
import { HALL, PIER, VISE } from './rathaus/lage.ts';

const rathaus = an(HALL), ZWINGE = 'vorlaeufig/rathaus:zwinge', FAEHRE = 'vorlaeufig/rathaus:faehre';
/** Nummer des Hauses, an dem gerade so gearbeitet wird; −1, wenn an keinem */
const haus = (w: World, was: 'richten' | 'probewohnen', noch = 0): number => HAEUSER.findIndex((_, i) => dabei(w, `vorlaeufig/bauplaetze:${was}-${i + 1}`, noch).length > 0);
/** Fährt schräg vor dem Haus vorbei, das gerade dran ist. Punkte von seinem Fuß aus. */
const vorHaus = (id: string, dur: number, was: 'richten' | 'probewohnen', k: number, a: V, b: V, l: V): Shot => {
  let last = 0, seen = -Infinity;
  return {
    id, dur, about: null, ...solange((w, noch) => dabei(w, `vorlaeufig/bauplaetze:${was}-${haus(w, was, noch) + 1}`, noch), k),
    frame: (u, w, pos, look) => {
      // Zieht der Bau weiter, bleibt der Blick bis zum Schnitt, wo er war. Eine Sekunde ohne Bild heißt: neu geschnitten.
      const i = haus(w, was);
      if (i >= 0 && Math.abs(w.time - seen) > 1) last = i;
      seen = w.time;
      const p = an(HAEUSER[last]!), [ax, ay, az] = p(...a), [bx, by, bz] = p(...b);
      pos.set(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
      look.set(...p(...l));
    },
  };
};

export const shots: readonly Shot[] = [
  dolly('vorlaeufig-fern', 17, [226, 34, 232], [244, 29, 236], [284, 3, 160], [288, 3, 162], () => 1, { auftakt: true, about: 'region:vorlaeufig', ap: 0.3 }),
  // Die Amtsstube hinter der Fassade. Von vorn ahnt man davon nichts. Mittags eröffnet sie draußen ein Band.
  dolly('vorlaeufig-amtsstube', 18, rathaus(6.5, 3.4, -15), rathaus(3.4, 2.5, -12), rathaus(4, 1.6, -2.6), rathaus(3.8, 1.3, -2.8), nurMit('vorlaeufig/rathaus:schreibtisch', 2, undefined, (w) => between(w, 9.5, 12.6) || between(w, 16.1, 21)), { free: true, about: 'person:bürgermeisterin-skizze' }),
  dolly('vorlaeufig-band', 18, rathaus(-9, 6.4, 24), rathaus(-3, 5.6, 21), rathaus(0, 2, 5), rathaus(0, 1.6, 5.4), nurMit('vorlaeufig/rathaus:band', 6), { about: 'person:bürgermeisterin-skizze' }),
  vorHaus('vorlaeufig-bau', 18, 'richten', 2.2, [10, 7.5, 18], [3, 6, 17], [0, 2.4, 1]),
  vorHaus('vorlaeufig-probewohnen', 17, 'probewohnen', 2.4, [-5, 4, -14], [-1.5, 3.2, -12], [-1.2, 1.5, -1]),
  // Oben auf der Schraubzwinge misst einer aus dem Fingerhut. Nur sein Kopf schaut heraus, darum so nah.
  dolly('vorlaeufig-zwinge', 19, [VISE.x + 4, 19.6, VISE.z + 16], [VISE.x + 1, 18.8, VISE.z + 12.4], [VISE.x - 2, 15.6, VISE.z + 4], [VISE.x - 2, 15.8, VISE.z + 4], nurMit(ZWINGE, 2, (w) => dabei(w, ZWINGE).some((p) => p.y > 10), (w) => w.hour < 18.2), { about: 'person:landvermesser-zirkel' }),
  dolly('vorlaeufig-rad', 18, [289, 5, 158], [299, 10, 160], [RAD.x - 1, 8, RAD.z], [RAD.x, 11, RAD.z], (w) => (between(w, 9, 22) ? 1.6 : 0.8), { about: 'ort:klebebandrad', zeigt: [KLEBEBANDRAD] }),
  // Der Zeichenstift bei der Arbeit, am Abend das leuchtende Bild
  dolly('vorlaeufig-stift', 19, [318, 22, 262], [340, 25, 260], [FELD.x - 4, 1, FELD.z], [FELD.x + 3, 1, FELD.z], (w) => (malt(bild(w)) || between(w, 18, 23) ? 1.8 : 0), { about: 'ort:zeichenstift' }),
  // Einer wartet auf die Fähre, seit es den Steg gibt. Vormittags fährt er mit. Hochkant säße er von rechts hinter dem Schild.
  dolly('vorlaeufig-steg', 17, [213, 4.6, 166], [210, 3.4, 164], [PIER.x, 1.2, PIER.z - 2], [PIER.x, 1.2, PIER.z - 2], nurMit(FAEHRE, 1.6, dort(FAEHRE, PIER.x, PIER.z - 2, 4), (w) => !between(w, 7.3, 14.4)), { about: 'person:fahrgast-demnächst', hochkant: fahrt([191, 3.6, 171], [194, 3, 168], [198.4, 1.3, 158], [198.4, 1.3, 158]) }),
  dolly('vorlaeufig-brunnen', 17, [279, 5, 157], [274, 4, 153.6], [270, 1.6, 141], [270, 1.6, 141], () => 1, { about: 'ort:rathaus', zeigt: ['ding:badebrunnen'] }),
  // Von vorn sieht es aus wie ein Rathaus. Es ist aber nur vorn eins.
  dolly('vorlaeufig-rathaus', 17, [257.5, 8.4, 157], [261, 7, 152.5], [269, 4.8, 131], [269, 4.8, 131], () => 1, { about: 'ort:rathaus', zeigt: ['ding:papprathaus'] }),
];
