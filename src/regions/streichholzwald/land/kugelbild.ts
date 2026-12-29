import * as THREE from 'three';
import { smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { augapfel, pupille } from '../../augen.ts';
import type { Eye, Site } from '../../contract.ts';
import { C, DRY } from '../kit.ts';
import { DICK, LOCKE, MANN, PLATZT, STEHT, KUGEL, boden, kugeln, locke, schneemann, zeiten } from './kugel.ts';
import { SPAN } from './lage.ts';
import { locke as rolle } from './span.ts';
import { griff } from '../../../sim/griffe.ts';

const SCHNEE = 0xf6f9ff, ROT = 0xd8382c, BLAU = 0x2f6fc0, DUNKEL = 0x241a16;
/** Halbmesser 1. Angeklebte Klumpen und Holzspäne zeigen, dass sie rollt. */
const ball = (g: Geo): void => {
  // Oben an der Bahn ist es nachts dunkel, Schnee schimmert trotzdem.
  g.glow = 0.16; g.q = -1;
  g.ball(1, 0, 0, 0, SCHNEE, DRY, 14);
  for (let i = 0; i < 9; i++) {
    const y = 0.92 - (1.84 * (i + 0.5)) / 9, w = Math.sqrt(1 - y * y), a = i * 2.39996;
    g.ball(0.24 + (i % 3) * 0.05, Math.cos(a) * w * 0.86, y * 0.86, Math.sin(a) * w * 0.86, 0xe3ebf8, DRY, 6);
    if (i % 2) g.box(0.34, 0.07, 0.16, Math.cos(a + 0.7) * w, y - 0.04, Math.sin(a + 0.7) * w, 0xe0a552, { snow: 0, ry: -a, rz: 0.5 });
  }
};
const schal = (farbe: number) => (g: Geo): void => { g.torus(0.99, 0.15, 0, 0, 0, farbe, { snow: 0, rx: Math.PI / 2 }); };
const gesicht = (g: Geo): void => {
  g.cone(0.13, 0.62, 0, 0, 0, 0xf08a2c, { snow: 0, rx: Math.PI / 2 }, 8);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.3; g.ball(0.055, Math.sin(a) * 0.5, -0.36 + 0.1 * a * a, -0.02 - 0.12 * a * a, DUNKEL, DRY, 5); }
};
const knöpfe = (g: Geo): void => { for (const [y, z] of [[0.22, 0.95], [-0.08, 0.98], [-0.38, 0.9]] as const) g.ball(0.075, 0, y, z * DICK.bauch, DUNKEL, DRY, 6); for (const s of [-1, 1]) { g.beam([s * 0.8, 0.2, 0.1], [s * 1.6, 0.75, 0.25], 0.05, C.balken, DRY); g.ball(0.11, s * 1.62, 0.78, 0.26, C.kopf, DRY, 7); } };
const haube = (g: Geo): void => { g.ball(0.72, 0, 0, 0, SCHNEE, { snow: 0, sy: 0.6 }, 12); for (const [x, y, z, r] of [[-0.5, -0.12, 0.3, 0.26], [0.48, -0.15, 0.25, 0.3], [0, 0.3, 0.1, 0.34], [0.1, -0.2, 0.55, 0.24]] as const) g.ball(r, x, y, z, 0xe9f0fb, DRY, 8); };
/** So viele rollen zugleich. Wer schneller tippt, sieht die ältesten nicht mehr. */
const VORRAT = { einzeln: 6, je: 3 } as const;
const ACHSE = new THREE.Vector3(), ROLLT = new THREE.Quaternion(), LIEGT = new THREE.Quaternion(), KIPPT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 1.15);

/** Schneekugeln, Holzlocke und Schneemann am langen Span */
export function kugelbild(site: Site): { readonly group: THREE.Group; update(w: World, eye: Eye): void } {
  const group = new THREE.Group(), hier = boden(heightAt), fuß = heightAt(SPAN.x, SPAN.z);
  group.position.set(SPAN.x, fuß, SPAN.z);
  const augen = (an: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D[] => [-1, 1].map((s) => { const a = site.part(augapfel), p = site.part(pupille); p.position.z = 0.1; a.add(p); a.position.set(s * x, y, z); an.add(a); return a; });
  const vorrat = (n: number, farbe?: number): readonly { readonly o: THREE.Object3D; readonly band: THREE.Object3D | null }[] => {
    const schlingt = farbe === undefined ? null : schal(farbe);
    return Array.from({ length: n }, () => {
      const o = site.part(ball), band = schlingt && site.part(schlingt);
      if (band) o.add(band);
      group.add(o);
      return { o, band };
    });
  };
  const einzeln = vorrat(VORRAT.einzeln), rot = vorrat(VORRAT.je, ROT), blau = vorrat(VORRAT.je, BLAU);
  // Die kleine Holzlocke stand schon immer hier. Seit sie springt, gehört sie zu den bewegten Teilen.
  const lx = LOCKE.x - SPAN.x, lz = LOCKE.z - SPAN.z, ly = hier(lx, lz) - 0.05, holz = new THREE.Group(), leib = site.part((g) => rolle(g, LOCKE.r, LOCKE.w)), schaut = new THREE.Group(), mütze = site.part(haube);
  // Überschlag um die eigene Mitte
  const mitte = new THREE.Group(), innen = new THREE.Group();
  mitte.position.y = LOCKE.r;
  innen.position.y = -LOCKE.r;
  innen.add(leib, schaut, mütze);
  mitte.add(innen);
  holz.add(mitte);
  leib.rotation.y = LOCKE.ry;
  mütze.position.y = LOCKE.r * 2 - 0.05;
  const lockig = augen(schaut, 0.27, LOCKE.r * 2 - 0.12, 0.42), mund = site.part((g) => g.ball(0.13, 0, 0, 0, DUNKEL, { snow: 0, sz: 0.5 }, 8));
  mund.position.set(0, LOCKE.r * 1.25, LOCKE.r * 0.95);
  schaut.add(mund);
  group.add(holz);
  const kopf = new THREE.Group(), nase = site.part(gesicht), bauch = site.part(knöpfe);
  nase.position.z = DICK.kopf * 0.9;
  kopf.add(nase);
  const blick = augen(kopf, 0.24, 0.17, DICK.kopf * 0.86);
  group.add(kopf, bauch);

  let vorher = -Infinity;
  const wolke = (x: number, y: number, z: number, n: number, k: number): void => { for (let i = 0; i < n; i++) { const a = i * 2.39996; site.puff(SPAN.x + x + Math.cos(a) * 0.4 * k, fuß + y + (i % 3) * 0.25 * k, SPAN.z + z + Math.sin(a) * 0.4 * k, (0.3 + (i % 3) * 0.14) * k, 1.25, 1.1, 1.6 + (i % 4) * 0.5, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0.2); } };
  return {
    group,
    update: (w, eye) => {
      const alle = kugeln(w, hier, fuß, eye.calm);
      for (const [platz, da] of [[einzeln, alle.filter((k) => k.art === 'klein' || k.art === 'dick')], [rot, alle.filter((k) => k.art === 'rot')], [blau, alle.filter((k) => k.art === 'blau')]] as const) platz.forEach(({ o, band }, i) => {
        const k = da.at(-1 - i);
        o.visible = k !== undefined;
        if (!k) return;
        o.position.set(...k.wo);
        o.scale.setScalar(k.r);
        // Die Schals stehen schräg zur Rollachse, darum taumeln sie sichtbar. Im Schneemann liegen sie waagrecht.
        ROLLT.setFromAxisAngle(ACHSE.set(Math.sin(k.achse), 0, Math.cos(k.achse)), -k.dreh).multiply(KIPPT);
        o.quaternion.copy(ROLLT).slerp(LIEGT.identity(), k.sitzt);
        // Am Kopf rutscht der Schal unter die Nase, sonst verdeckt er die Augen.
        if (k.art === 'rot' && band) band.position.y = -0.72 * k.sitzt, band.scale.setScalar(1 - 0.22 * k.sitzt);
      });

      const l = locke(w, hier, eye.calm), zu = Math.atan2(eye.x - SPAN.x - lx, eye.z - SPAN.z - lz);
      holz.position.set(lx + l.x, ly + l.y, lz + l.z);
      mitte.rotation.z = eye.calm ? 0 : l.dreht + l.schüttelt;
      schaut.visible = l.augen > 0.02;
      schaut.rotation.y = zu;
      const zwinkert = w.time % 2.1 < 0.12 ? 0.12 : 1, weit = l.staunt ? 1.35 : 1.1;
      for (const a of lockig) a.scale.set(weit * l.augen, weit * l.augen * zwinkert, 1);
      mund.visible = l.staunt;
      mütze.visible = l.haube > 0.02;
      mütze.scale.setScalar(Math.max(l.haube, 0.01));

      const s = schneemann(w);
      kopf.visible = bauch.visible = s !== null;
      if (s !== null) {
        const da = smooth(0, 0.25, s), blickt = Math.atan2(eye.x - SPAN.x - MANN[0], eye.z - SPAN.z - MANN[1]), y = hier(...MANN) + DICK.bauch * 0.93;
        kopf.position.set(MANN[0], y + DICK.bauch * 0.72 + DICK.kopf * 0.8, MANN[1]);
        kopf.rotation.set(0, blickt, eye.calm ? 0 : 0.12 * Math.sin(s * 5) * smooth(1.2, 1.6, s));
        kopf.scale.setScalar(da);
        bauch.position.set(MANN[0], y, MANN[1]);
        bauch.rotation.set(0, blickt, eye.calm ? 0 : 0.07 * Math.sin(s * 10) * smooth(1.2, 1.6, s));
        bauch.scale.setScalar(da);
        for (const a of blick) a.scale.set(0.85, 0.85 * (s % 1.9 > 1.78 ? 0.12 : 1), 0.8);
      }

      // Schneestaub: beim Losrollen, am Kissen, bei der Landung und wenn sie platzt
      for (const q of griff(w, KUGEL).tipps) {
        const jetzt = w.time - q.zeit, war = vorher - q.zeit, trifft = (t: number): boolean => jetzt >= t && war < t && jetzt - t < 0.5, rennen = q.nr % 3 === 0;
        if (eye.calm) continue;
        if (trifft(zeiten.PRALL)) wolke(3.2, 4, 5.3, 6, 0.8);
        if (trifft(zeiten.LANDET)) wolke(rennen ? MANN[0] : -0.6, hier(-0.6, 9.4) + 0.2, rennen ? MANN[1] : 9.4, 7, 0.9);
        if (!rennen && trifft(PLATZT)) wolke(lx, ly + 0.6, lz, 16, q.nr % 3 === 2 ? 1.5 : 1.15);
        if (rennen && s === null && trifft(STEHT)) wolke(MANN[0], hier(...MANN) + 0.9, MANN[1], 20, 1.6);
      }
      vorher = w.time;
    },
  };
}
