import { TAU, smooth } from '../../../core/math.ts';
import { pose } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import { fichte, tanne } from '../../../view/flora/conifers.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Eye, Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place } from '../../place.ts';
import { punkt, type Fuß } from '../lage.ts';
import { drahtwege, leuchte, sicherungsbank } from '../umspannwerk/index.ts';
import { ABSTAND, GLIED, PERLE, SCHWEIF, bahnen, funke, größe, perle, stromstärke, weglänge, type Hindernisse } from './funken.ts';
import { FERNLEITUNG, LEUCHTEN, ORTSLEITUNG } from '../umspannwerk/lage.ts';
import { bahnsteig, haltschild, uhr, unterstand } from './halt.ts';
import { kabelwege } from './kabel.ts';
import { BAUTEILE, BRIEFKÄSTEN, BÄUME, CHIPDACH, FESTBAUM, GÄRTEN, HALTSCHILDER, KANTE, QUARZ, STEIGE, STEIGLEUCHTEN, TOR, UHR, UNTERSTAND, WEGLEUCHTEN } from './lage.ts';
import { bauteil, beet, briefkästen, festbaum, fundstücke, tor } from './siedlung.ts';
import { plan } from '../plan.ts';
import { still } from '../umspannwerk/kit.ts';
import { taktStand, taktgeber } from './taktgeber.ts';

const STEHT = leuchte('steht'), BEUGT = leuchte('beugt');
/** Blau hebt sich vom Kupfer ab. Heller geglüht würde es im Bild weiß wie Schnee, darum ist nur der dünne Kern fast weiß. */
const BLITZBLAU = 0x1478ff, KERN = 0xc4ecff;
/** Funkenstern: spitze Strahlen in der Ebene der Platine und schräg nach oben, vorn der längste */
const stern = (g: Geo): void => {
  g.ball(0.26, 0, 0, 0, KERN, still(1.1), 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, l = i ? (i % 2 ? 0.62 : 0.95) : 1.25, steil = i % 2 ? 0.75 : 0.12;
    g.cone(0.17, l, 0, 0, 0, i % 2 ? KERN : BLITZBLAU, { ...still(i % 2 ? 0.9 : 1.2), ry: a, rx: Math.PI / 2 - steil }, 4);
  }
};
/** Ein Glied des Blitzes, längs z auf der Bahn, beide Enden auf ihrer Mitte: breite blaue Zacken, darauf der helle Kern */
const zacken = (g: Geo): void => {
  const p = [[0, 0.5], [0.42, 0.2], [-0.42, -0.14], [0, -0.5]] as const;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1]!, [bx, bz] = p[i]!, dx = bx - ax, dz = (bz - az) * GLIED, l = Math.hypot(dx, dz), o = { ry: Math.atan2(dx, dz) }, x = (ax + bx) / 2, z = ((az + bz) / 2) * GLIED;
    g.box(0.34, 0.16, l + 0.2, x, -0.08, z, BLITZBLAU, { ...still(1.2), ...o });
    g.box(0.11, 0.05, l + 0.04, x, 0.07, z, KERN, { ...still(1), ...o });
  }
};
const drahtperle = (g: Geo): void => void g.ball(1, 0, 0, 0, 0xffd27a, still(1.6), 8);
/** Alles, was auf der Platine herumsteht */
export const hindernisse = (): Hindernisse => ({
  blocks: [plan, ...Object.values(plan.districts)].flatMap((c) => [...(c.blocks ?? []), ...(c.houses ?? []).map((h) => ({ x: h.x, z: h.z, ry: h.ry, w: h.w, d: h.d, top: 4, solid: true }))]),
  runde: [
    ...BÄUME.map((t) => ({ x: t.x, z: t.z, r: t.s * 0.85 })),
    ...[...WEGLEUCHTEN, ...STEIGLEUCHTEN, ...LEUCHTEN, ...ORTSLEITUNG].map((o) => ({ x: o.x, z: o.z, r: 0.4 })), ...FERNLEITUNG.map((o) => ({ x: o.x, z: o.z, r: 1.3 })),
  ],
});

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
    const takt = put(taktgeber, QUARZ);
    // Funken auf den Bahnen, Perlen auf den Drähten. Sie brennen auch bei Tag, sonst sähe man den Strom nur nachts.
    const läufer = bahnen(hindernisse()).flatMap((b, nr) => SCHWEIF.map(([r, nach], i) => ({ o: site.part(i ? zacken : stern), b, nr, r, nach })));
    const drähte = drahtwege(heightAt).flatMap((weg) => { const len = weglänge(weg), n = Math.round(len / ABSTAND); return Array.from({ length: n }, (_, nr) => ({ o: site.part(drahtperle), weg, len, nr, n })); });
    const ort = pose(), vorn = pose();
    const strom = (w: World, { calm: ruhig, x: ax, z: az }: Eye): void => {
      const stärke = stromstärke(w);
      for (const { o, b, nr, r, nach } of läufer) {
        const f = funke(b.p.len, nr, w.time - nach, ruhig), k = f ? r * f.k * größe(b, f.s) * stärke : 0;
        if (!(o.visible = k > 0.02)) continue;
        b.p.at(f!.s, ort);
        // Wer selbst auf der Platine steht, hätte sie sonst groß wie Kürbisse vor der Nase.
        const nah = k * smooth(6, 20, Math.hypot(ort.x - ax, ort.z - az));
        o.position.set(ort.x, heightAt(ort.x, ort.z) + 0.25 * nah + f!.hoch, ort.z);
        // Richtung über ein Stück Weg gemittelt: An den Knicken der Bahn schwenkt er herum, statt umzuspringen.
        b.p.at(Math.max(0, f!.s - 0.7), ort);
        b.p.at(Math.min(b.p.len, f!.s + 0.7), vorn);
        o.rotation.y = Math.atan2(vorn.x - ort.x, vorn.z - ort.z);
        o.scale.setScalar(nah);
      }
      for (const { o, weg, len, nr, n } of drähte) {
        const { at, k } = perle(weg, len, nr, n, w.time);
        if (!(o.visible = k * stärke > 0.05)) continue;
        o.position.set(...at);
        o.scale.setScalar(PERLE * k * stärke);
      }
    };
    return {
      update: (w, _, eye) => {
        anzeige.pose({ stunde: w.hour, strom: w.power.level[site.q]!, tag: w.daylight > 0.45 });
        takt.pose(taktStand(w, eye.calm));
        strom(w, eye);
      },
    };
  },
};
