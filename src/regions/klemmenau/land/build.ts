import { fichte, tanne } from '../../../view/flora/conifers.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place } from '../../place.ts';
import { punkt, type Fuß } from '../lage.ts';
import { leuchte, sicherungsbank } from '../umspannwerk/index.ts';
import { bahnsteig, haltschild, uhr, unterstand } from './halt.ts';
import { kabelwege } from './kabel.ts';
import { BAUTEILE, BRIEFKÄSTEN, BÄUME, CHIPDACH, FESTBAUM, GÄRTEN, HALTSCHILDER, KANTE, QUARZ, STEIGE, STEIGLEUCHTEN, TOR, UHR, UNTERSTAND, WEGLEUCHTEN } from './lage.ts';
import { bauteil, beet, briefkästen, festbaum, fundstücke, quarz, tor } from './siedlung.ts';

const STEHT = leuchte('steht'), BEUGT = leuchte('beugt');

/** Was die Orte in Klemmenau verbindet: Halt, Kabelwege, Vorgärten, Haine und Bauteile auf der Platine. */
export const scene: Scene = {
  build: (site) => {
    const { g } = site, boden = ({ x, z }: { readonly x: number; readonly z: number }) => heightAt(x, z);
    const put = <S>(model: Model<S>, o: Fuß, y = boden(o)) => place(site, model, [o.x, y, o.z], o.ry);
    kabelwege(g);
    for (const s of STEIGE) put(bahnsteig(s), s, 0);
    put(unterstand, UNTERSTAND, KANTE);
    const [bx, bz] = punkt(UNTERSTAND, 0, -0.26);
    put(sicherungsbank, { ...UNTERSTAND, x: bx, z: bz }, KANTE);
    HALTSCHILDER.forEach((o, i) => put(haltschild, o, i ? KANTE : boden(o)));
    for (const o of STEIGLEUCHTEN) put(STEHT, o, KANTE);
    for (const o of WEGLEUCHTEN) put(BEUGT, o);
    const anzeige = put(uhr, UHR, boden(UHR) + CHIPDACH);

    put(tor, TOR);
    put(briefkästen, BRIEFKÄSTEN);
    put(festbaum, FESTBAUM);
    for (const o of GÄRTEN) site.near(o.x, o.z, (n) => n.at(o.x, boden(o), o.z, o.ry, () => { beet(n, o); fundstücke(n, o); }));
    for (const b of BÄUME) {
      const art = b.tanne ? tanne : fichte, y = boden(b) - 0.05, ry = b.x * 1.7;
      // Nahes wirft keinen Schatten. Ein grober Kern trägt ihn und den Umriss, die Zweige kommen dazu.
      g.at(b.x, y, b.z, ry, () => art(g, 2), b.s * 0.82);
      site.near(b.x, b.z, (n) => n.at(b.x, y, b.z, ry, () => art(n, 0), b.s));
    }
    for (const o of BAUTEILE) g.at(o.x, boden(o), o.z, o.ry, () => bauteil(g, o));
    g.at(QUARZ.x, boden(QUARZ), QUARZ.z, QUARZ.ry, () => quarz(g));
    return { update: (w) => anzeige.pose({ stunde: w.hour, strom: w.power.level[site.q]!, tag: w.daylight > 0.45 }) };
  },
};
