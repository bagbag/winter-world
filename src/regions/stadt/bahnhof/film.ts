import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { dolly, type Blick, type Shot } from '../../shots.ts';

/* ------------------------------ Herr Eilig und der Zug, auch für die Folge */
/** 1.2, 2.3: vor ihm her, sein Gesicht im Bild. Am Bahnhof rennt er an der Tür vorbei und muss zurück. */
export const nebenher: Blick = {
  free: true, ap: 0.5,
  frame: (_, w, p, l) => {
    const e = w.people.eilig;
    const da = clamp((e.z - 33.5) / 5);
    p.set(e.x - 3 - da * 1.2, 1.1, 36.9 - da * 0.5);
    l.set(e.x - 0.4, 0.8, e.z);
  },
};
/** 1.3: Durch die offene Tür sieht man den Zug, dann läuft er ins Bild. Hinter ihm her durch die Halle und am Gleis entlang */
export const hinterher: Blick = {
  free: true, ap: 0.4,
  frame: (_, w, p, l) => {
    const e = w.people.eilig;
    // Erst durch die Tür, dann um die Ecke: Sie schneidet nie durch die Wand.
    const ecke = e.z > 44 ? smooth(-12.3, -16, e.x) : 0;
    const z = clamp(e.z - 3.6, 35.6, 41.4);
    p.set(lerp(lerp(-11.7, -12, clamp((z - 36) / 2)), e.x + 4, ecke), lerp(1.95, 1.7, ecke), lerp(z, 44.9, ecke));
    l.set(Math.max(e.x, lerp(-13.4, e.x, clamp((e.z - 39.3) / 2))), 0.95, Math.max(e.z + 0.6, 40.2));
  },
};
/** 1.4, 6.3: tief am Bahnsteig, vorn der Schuh, hinten der Zug */
export const amSchuh: Blick = {
  free: true, ap: 0.4,
  frame: (_, w, p, l) => {
    p.set(-20.6, 0.55, 45);
    l.set(-17.5, w.people.eilig.pose === 'schuh' ? 0.74 : 1.02, 45.5);
  },
};
/** 1.5, 2.4, 4.4: von vorn, der Zug ist weg */
export const zuSpät: Blick = {
  free: true, ap: 0.4,
  frame: (_, __, p, l) => {
    p.set(-14.3, 1.35, 46.4);
    l.set(-18, 1.05, 44.7);
  },
};
const rennt = (w: World): boolean => w.people.eilig.visible && w.people.eilig.rush;
/** Er ist an der Bahnhofstür vorbeigerannt und kehrt gleich um. Danach geht es durch die Halle auf den Bahnsteig. */
export const zurück = (w: World): boolean => { const e = w.people.eilig; return (e.z > 38 && e.x < -17) || e.z > 39.4; };
const eilig = { flink: true, about: 'person:herr-eilig', alive: (w: World) => w.people.eilig.visible } as const;

export const shots: readonly Shot[] = [
  dolly('bahnhof', 20, [-34, 5.2, 62], [2, 4.4, 61], [-20, 1.5, 45], [-8, 1.6, 45], (w) => (w.rail.trains.some((t) => t.stop === 'bahnhof') ? 3 : 0.7)),
  // Wer rennt, wird bis zum Ende verfolgt: rennen, Schuh, winken, seufzen.
  { id: 'eilig', dur: 14, ...eilig, ...nebenher, pause: 300, erste: true, want: (w) => (rennt(w) && !zurück(w) ? 36 : 0) },
  { id: 'eilig-halle', dur: 7, ...eilig, ...hinterher, nach: 'eilig', schnitt: true, want: (w) => (rennt(w) && zurück(w) ? 36 : 0) },
  { id: 'eilig-schuh', dur: 7, ...eilig, ...amSchuh, nach: 'eilig-halle', schnitt: true, want: (w) => (w.people.eilig.pose === 'schuh' ? 36 : 0) },
  { id: 'eilig-winkt', dur: 8, ...eilig, ...zuSpät, nach: 'eilig-schuh', schnitt: true, want: (w) => (['nachwink', 'seufz'].includes(w.people.eilig.pose) ? 36 : 0) },
];
