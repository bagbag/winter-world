import { lerp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Solid } from '../../../view/camera/sight.ts';
import { landkoerper } from '../land/koerper.ts';
import { begins, ease } from './ablauf.ts';
import { baustand, type Baustand } from './baustand.ts';
import { ACHSE, BAUPLAETZE, kranFuer, mondAt } from './index.ts';
import { JIB, REACH, type KranState } from './kran.ts';
import { HX, HZ, MASSE, auf } from './masse.ts';

type Stand = KranState & { readonly x: number };
/** Kran über dem Haken von Platz `i`; `x` ist sein Stand auf der Allee */
const craneAt = (i: number, bau: number): Stand => {
  const { platz, lage } = BAUPLAETZE[i]!;
  return { ...kranFuer(platz, lage, ACHSE, bau), x: lage.x };
};
export function crane(b: Baustand): Stand {
  const to = craneAt(b.hier, b.bau[b.hier]!);
  if (b.fahrt >= 1) return to;
  const from = craneAt(b.vorher, 1), k = ease(0, 1, b.fahrt), mix = (key: 'dreh' | 'katze' | 'haken' | 'x'): number => lerp(from[key], to[key], k), x = mix('x');
  return { dreh: mix('dreh'), katze: mix('katze'), haken: mix('haken'), x, weg: x };
}

/** Ab hier steht so viel vom Haus, dass die Kamera nicht mehr hindurchfahren soll. */
const STEHT = begins('wand-links');
/** Was auf der Allee kommt und geht und deshalb nicht in `blocks` steht: Häuser, soweit gebaut, und der Kran. Dazu die Körper aus `land`. Für die Kamera. */
export function koerper(w: World): Solid[] {
  const b = baustand(w.day, w.hour), c = crane(b), out = landkoerper(w);
  BAUPLAETZE.forEach(({ lage }, i) => {
    if (b.bau[i]! < STEHT || (i === b.hier && b.wind)) return;
    const m = MASSE[i]!, [x, z] = auf(lage, HX, HZ), traufe = 0.67 + m.floors * 1.7;
    out.push({ kind: 'quader', x, z, ry: lage.ry, w: m.w, d: m.d, y0: -0.2, y1: traufe }, { kind: 'dach', x, z, ry: lage.ry, w: m.w + 0.9, d: m.d + 0.9, y0: traufe - 0.2, y1: traufe + 2.7 });
  });
  const long = REACH.max + 0.5 + 5.6, mid = (REACH.max + 0.5 - 5.6) / 2;
  out.push({ kind: 'kegel', x: c.x, z: ACHSE, r0: 1.7, r1: 0.6, y0: 0, y1: 17.5 }, { kind: 'quader', x: c.x + Math.cos(c.dreh) * mid, z: ACHSE - Math.sin(c.dreh) * mid, ry: c.dreh, w: long, d: 1.9, y0: JIB - 1.2, y1: JIB + 0.4 });
  out.push({ kind: 'kegel', x: c.x, z: ACHSE, r0: 3, r1: 2, y0: 16.9, y1: 16.9 + 0.6 + 5.4 * mondAt(w).auf });
  return out;
}
