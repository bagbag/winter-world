import { smooth } from '../../../core/math.ts';
import { heightAt } from '../../../world/layout.ts';
import { griff } from '../../../sim/griffe.ts';
import { seated } from '../../../sim/people.ts';
import type { Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { EIGEN } from '../dienst.ts';
import { BALKEN_H, FARBEN, balken, batterie, einrichtung, hebel, hof, roller, stege, stube } from './batterie.ts';
import { D, DICK, H, HEBEL, HEBEL_H, LAGE, P, ROLLER, SAEULEN, TOR, TOR_H, W } from './masse.ts';

/** Sekunden, bis ein müder Gast voll ist, und bis die Säule danach wieder leer anzeigt */
const LADEN = 16, LEEREN = 4;
/** Wer an welcher Säule hängt. Gähn an der ersten kommt über zwölf Prozent nie hinaus. */
const STUHL = ['stamm', 'stuhl', 'stillsitzen'] as const;
export const scene: Scene = {
  build: (site) => {
    const { x, y, z, ry } = LAGE, fuß: [number, number, number] = [x, y, z], w = W / 2 - DICK;
    place(site, batterie, fuß, ry);
    const raum = site.interior({
      at: fuß, ry, box: { x0: -w, x1: w, y0: 0.05, y1: H - 1.65, z0: -D / 2 + DICK, z1: D / 2 },
      lights: [{ kind: 'lampe', at: [0.1, 2.9, 0.5], power: 2.4 }, { kind: 'fenster', at: [0, TOR_H / 2, D / 2], size: [TOR * 2, TOR_H], ry: Math.PI, power: 1 }],
    });
    raum((g) => g.at(x, y, z, ry, () => stube(g)))(site.g);
    site.near(x, z, raum((g) => g.at(x, y, z, ry, () => einrichtung(g))), { seen: before(fuß, ry) });
    site.near(x, z, (g) => g.at(x, y, z, ry, () => stege(g)));
    const boden = (u: number, v: number): [number, number, number] => { const [a, b] = P(u, v); return [a, heightAt(a, b), b]; }, [rx, boH, rz] = boden(ROLLER.u, ROLLER.v);
    hof(site.g, boden);
    site.near(rx, rz, (g) => g.at(rx, boH, rz, ry + ROLLER.ry, () => roller(g)));
    const schalter = site.part(hebel), [hx, hz] = P(HEBEL[0], HEBEL[1] + 0.06);
    schalter.position.set(hx, y + HEBEL_H - 0.28, hz);
    const stand = SAEULEN.map(([u, v]) => { const [a, b] = P(u, v + 0.15); return FARBEN.map((c) => { const o = site.part(balken(c)); o.position.set(a, y + 0.82, b); o.rotation.y = ry; return o; }); });
    const voll = SAEULEN.map(() => 0);
    return {
      update: (welt, dt) => {
        const g = griff(welt, 'ding:ladehebel'), strom = welt.power.level[EIGEN]! > 0.5;
        schalter.rotation.set(0.12 + 1.5 * smooth(0, 1, g.schwung), ry, 0, 'YXZ');
        stand.forEach(([rot, grün], i) => {
          // Das Auto lädt den halben Tag, die Gäste nur, solange sie sitzen.
          const gast = welt.people.visits.rooms.get(`klemmenau/ladestation:${STUHL[i]}`)?.seats[0], lädt = i < 3 ? !!gast && seated(gast.pose) : (welt.hour * 60) % 60 < 48;
          voll[i] = Math.max(0, Math.min(i ? 1 : 0.12, voll[i]! + (lädt ? dt / (i < 3 ? LADEN : 60) : -dt / LEEREN)));
          const zeigt = Math.max(0.2, Math.ceil(Math.max(voll[i]!, g.schwung > 0.02 ? smooth(0, 1.6, g.seit - i * 0.12) : 0) * 5) / 5), satt = zeigt > 0.5;
          rot!.visible = strom && !satt; grün!.visible = strom && satt;
          rot!.scale.y = grün!.scale.y = zeigt * BALKEN_H;
        });
      },
    };
  },
};
