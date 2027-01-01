import { smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { ARM_H, D, DICK, FELD, FORM_H, H, HANG, LAGE, P, STUFE, W } from './masse.ts';
import { KNAUF_Y, amt, einrichtung, feder, handstempel, knauf, stube } from './stempel.ts';

/** Was ein Stempel hier so sagt */
const ABDRUCK = ['GESEHEN', 'ERLEDIGT', 'SCHNEE', 'SEHR SCHÖN', 'NOCHMAL', 'STEMPEL FEHLT'] as const;
/** Sekunden nach dem Tippen: Aufprall, Abheben, wieder oben */
const AUF = 0.3, AB = 0.65, OBEN = 1.5;
export const scene: Scene = {
  build: (site) => {
    const { x, y, z, ry } = LAGE, fuß: [number, number, number] = [x, y, z], w = W / 2 - DICK;
    place(site, amt, fuß, ry);
    const raum = site.interior({
      at: fuß, ry, box: { x0: -w, x1: w, y0: STUFE, y1: H - 0.1, z0: -D / 2 + DICK, z1: D / 2 },
      lights: [{ kind: 'lampe', at: [-0.9, 2.1, 0.2], power: 1.6 }, { kind: 'lampe', at: [1, 1.1, 0.4], power: 0.8 }, { kind: 'fenster', at: [0, 1.2, D / 2], size: [w * 2, 2.1], ry: Math.PI, power: 1 }],
    });
    raum((g) => g.at(x, y, z, ry, () => stube(g)))(site.g);
    site.near(x, z, raum((g) => g.at(x, y, z, ry, () => einrichtung(g))), { seen: before(fuß, ry) });
    const [fx, fz] = P(...FELD), oben = site.part(knauf), hand = site.part(handstempel), zug = site.part(feder);
    oben.position.set(x, y + KNAUF_Y, z);
    oben.rotation.y = hand.rotation.y = ry;
    hand.position.set(fx, y + HANG, fz);
    zug.position.set(fx, y + ARM_H, fz);
    const feld = site.sign({ text: 'BITTE WARTEN', w: 1.9, h: 0.74, o: { bg: '#f3ecd8', fg: '#c8352b', border: '#c8352b', px: 130 }, at: [fx, y + FORM_H + 0.008, fz], ry, rx: -Math.PI / 2, wechselt: true });
    let da = -1;
    return {
      update: (welt, _dt, eye) => {
        const g = griff(welt, 'ding:stempel'), t = g.schwung > 0 ? g.seit : OBEN + 9;
        // Er fällt, bleibt kurz liegen und federt zurück.
        const tief = t < AUF ? (t / AUF) ** 2 : 1 - smooth(AB, OBEN, t), nach = t > OBEN && !eye.calm ? 0.07 * Math.sin((t - OBEN) * 9) * Math.exp(-(t - OBEN) * 1.6) : 0, h = FORM_H + 0.01 + (HANG - FORM_H) * (1 - tief) + nach;
        hand.position.y = y + h;
        zug.scale.y = ARM_H - h - 1.68;
        oben.position.y = y + KNAUF_Y - 0.32 * (t < AUF ? 0 : 1 - smooth(AUF + 0.1, 1.1, t)) * (eye.calm ? 0.4 : 1);
        if (t >= AUF && t < OBEN) {
          const neu = (Math.floor((welt.time - g.seit) / 5) + g.mal) % ABDRUCK.length;
          if (neu !== da) feld.write(ABDRUCK[(da = neu)]!);
        }
      },
    };
  },
};
