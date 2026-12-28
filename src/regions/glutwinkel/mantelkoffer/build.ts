import type { Scene } from '../../contract.ts';
import { heightAt } from '../../../world/layout.ts';
import { griff } from '../../../sim/griffe.ts';
import { before, place } from '../../place.ts';
import { GLOCKE_AT, MAENTEL, einrichtung, futter, glocke, haken, koffer, laeufer, mantel } from './koffer.ts';
import { D, DICK, H, HAELFTE, LAGE, P, W, type Seite } from './masse.ts';

const VOLL = Math.PI * 2;
export const scene: Scene = {
  build: (site) => {
    const { x, y, z, ry } = LAGE, fuß: [number, number, number] = [x, y, z];
    place(site, koffer, fuß, ry);
    const innen = (s: Seite) => { const h = HAELFTE[s], [a, b] = P(h.u, h.v), w = W / 2 - DICK; return { at: [a, y, b] as const, ry: ry + h.ry, box: { x0: -w, x1: w, y0: 0.12, y1: H - DICK, z0: -D / 2 + DICK, z1: D / 2 }, lights: [{ kind: 'lampe', at: [0, H - 0.9, 0.5], power: 2.4 }, { kind: 'fenster', at: [0, 3.2, D / 2], size: [3.6, 5.6], ry: Math.PI, power: 1 }] as const }; };
    const raum = site.interior([innen('links'), innen('rechts')]);
    raum((g) => g.at(x, y, z, ry, () => futter(g)))(site.g);
    site.near(x, z, raum((g) => g.at(x, y, z, ry, () => einrichtung(g))), { seen: before(fuß, ry) });
    site.near(x, z, (g) => laeufer(g, (u, v) => { const [a, b] = P(u, v); return [a, heightAt(a, b), b]; }));
    const maentel = MAENTEL.map((m) => site.part(raum((g) => mantel(g, ...m))));
    const klingel = site.part(glocke), [gu, gy, gv] = GLOCKE_AT, [gx, gz] = P(gu, gv);
    klingel.position.set(gx, y + gy, gz);
    // Die Stange läuft immer ganze Runden, damit danach jeder Mantel wieder dort hängt, wo er hing.
    let runde = 0, tempo = 0, vorher = 0;
    return {
      update: (w, dt, eye) => {
        const g = griff(w, 'ding:garderobenglocke'), k = eye.calm ? 0.4 : 1;
        klingel.rotation.set(0.3 * k * g.schwung * Math.sin(w.time * 34), ry, 0.3 * k * g.schwung * Math.cos(w.time * 31));
        const rest = (VOLL - (runde % VOLL)) % VOLL, will = g.schwung > 0.05 || rest > 0.002 ? Math.min(1.5 * k, 0.12 + (g.schwung > 0.05 ? 9 : rest) * 1.4) : 0;
        tempo += (will - tempo) * Math.min(1, dt * 5);
        const schritt = Math.min(tempo * dt, 0.2);
        runde = g.schwung <= 0.05 && schritt >= rest ? 0 : (runde + schritt) % VOLL;
        vorher += (tempo - vorher) * Math.min(1, dt * 2.5);
        maentel.forEach((m, i) => {
          const [u, h, v, dreh] = haken((i / maentel.length) * VOLL + 0.35 - runde), [a, b] = P(u, v);
          m.position.set(a, y + h, b);
          m.rotation.set(0, ry + dreh, 0.02 * Math.sin(w.time * 0.9 + i * 1.7) * k + (vorher - tempo) * 0.35 + vorher * 0.1, 'YXZ');
        });
      },
    };
  },
};
