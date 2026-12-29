import * as THREE from 'three';
import { TAU, lerp, smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import { floorAt } from '../../../world/layout.ts';
import type { Draw, Site } from '../../contract.ts';
import { place } from '../../place.ts';
import { C, DRY, WARE, matchstick } from '../kit.ts';
import { schlitten } from '../kleinteile.ts';
import { streichholz } from '../trees.ts';
import { EINWURF } from '../land/lage.ts';
import { fertigung, holzSchub, uhr } from './fertigung.ts';
import { FLUG, HOLZ, LAGE, LIEGT, MAST, PLOPP, SEKUNDEN, SPRINGER, SPRITZT, TAUCHTOPF, TOPF, klammer, kran, krone, probe, sprung, tauchgänge, type Sprung } from './tauchen.ts';
import { SCHNEEMANN, tauchkran } from './topf.ts';

const TROPFEN = 12, BODEN = MAST[1];
const V = new THREE.Vector3(), ZIEL = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** Lage eines Holzes: ein Punkt darauf (`an`, vom Fuß aus), Drehung um die Senkrechte, Neigung (0 Kopf oben, π Kopf unten) */
function lege(o: THREE.Object3D, x: number, y: number, z: number, an: number, ry: number, rx: number): void {
  o.rotation.set(rx, ry, 0, 'YXZ');
  V.copy(Y).applyEuler(o.rotation);
  o.position.set(x - V.x * an, y - V.y * an, z - V.z * an);
}
type Paar = { readonly holz: THREE.Object3D; readonly kopf: THREE.Object3D };
/** Einheitsschnur von a nach b */
function spanne(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  o.position.copy(a);
  o.lookAt(o.parent ? V.copy(b).applyMatrix4(o.parent.matrixWorld) : b);
  o.scale.set(1, 1, a.distanceTo(b));
}
/** Wo die Nase von jemandem ist */
const nase = (p: Person, out: THREE.Vector3): THREE.Vector3 => out.set(p.x + Math.sin(p.heading) * 0.18 * p.size, p.y + 0.97 * p.size, p.z + Math.cos(p.heading) * 0.18 * p.size);

/** Tauchtopf mit Kran, das große Holz auf seinem ganzen Weg und der Schlitten. Alles aus `fertigung` und den Tipps abgeleitet. `springt`: Weltzeit, zu der zuletzt ein Hölzchen aus der Kiste sprang */
export function taucherei(site: Site): (w: World, dt: number, ruhig: boolean, springt: number) => void {
  const bau = place(site, tauchkran, MAST);
  const roh = site.part((g) => {
    g.box(HOLZ.dick, 7.8, HOLZ.dick, 0, HOLZ.fuß, 0, C.span, { snow: 0, stuff: 'holz' });
    for (let i = 0; i < 6; i++) g.box(0.035, 1.1 + (i % 3) * 0.5, 0.02, Math.sin((i * TAU) / 4) * 0.23, 0.5 + ((i * 1.7) % 4.6), Math.cos((i * TAU) / 4) * 0.23, C.spanDunkel, { snow: 0, ry: (i * TAU) / 4 });
  });
  const rot = site.part((g) => streichholz(g, 0));
  const wagen = site.part((g) => {
    schlitten(g, false);
    // Drehschemel: Darauf liegt das Holz, und darauf dreht es sich auch.
    g.box(0.9, 0.16, 0.16, 0, 0.49, 0.62, C.brettDunkel, DRY);
    g.box(0.9, 0.27, 0.18, 0, 0.49, -0.8, C.brettDunkel, DRY);
    for (const s of [-1, 1]) g.box(0.1, 0.16, 0.2, s * 0.42, 0.76, -0.8, WARE.band, DRY);
  });
  const leine = site.part((g) => void g.box(0.03, 0.03, 1, 0, -0.015, 0.5, WARE.band, DRY));
  const tropf: Draw = (g) => void g.ball(0.07, 0, 0, 0, 0xd42a1e, DRY, 7);
  const tropfen = Array.from({ length: TROPFEN }, () => site.part(tropf));
  // Zwei davon: Während eines springt, liegt das vorige noch auf dem Stapel.
  const { lang, dick } = SPRINGER, holz: Draw = (g) => matchstick(g, [0, 0, 0], [0, lang, 0], dick, { head: null, snow: 0 }), rund: Draw = (g) => void g.ball(dick * 0.8, 0, lang, 0, C.kopf, { sy: 1.4, snow: 0 }, 10);
  const [springer, voriger] = [0, 1].map(() => ({ holz: site.part(holz), kopf: site.part(rund) })) as [Paar, Paar];
  const zeigt = (p: Paar, h: Sprung | null): void => {
    p.holz.visible = h !== null;
    p.kopf.visible = h?.rot ?? false;
    if (h) for (const o of [p.holz, p.kopf]) lege(o, h.x, BODEN + h.y, h.z, lang / 2, h.ry, h.rx);
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  let haucht = 0, lag = false, sprang = -1e3, zuvor = false;

  return (w, dt, ruhig, springt) => {
    const f = fertigung(w), s = f.schlitten, [taucht, lädt] = uhr(w), k = kran(taucht, lädt), { tipps } = griff(w, TAUCHTOPF), p = probe(tipps, w.time, ruhig);
    /* -------------------------------------------------- Probeholz, Spritzer, Schneemann */
    const g = p.gang, [ab, wucht] = g ? SPRITZT(g.stufe) : [0, 0], platsch = p.seit - ab, ruht = tipps.length ? w.time - tipps.at(-1)!.zeit : Infinity;
    // Auch wer schneller tippt, als es taucht, bekommt sein Blubb.
    const blubb = tipps.length && g && !tauchgänge(tipps).some((q) => q.nr === tipps.at(-1)!.nr) ? krone(ruht) * 0.35 : 0;
    const getroffen = g ? w.people.list.filter((q) => q.farbnase && Math.abs(q.farbnase.von - (g.start + ab + FLUG)) < 0.01) : [];
    const rein = platsch < 0.4 && g ? krone(platsch) : 0, groß = krone(taucht - PLOPP), seit = w.time - springt, klein = krone(seit - SPRINGER.taucht) * 0.8;
    if (springt !== sprang) (zuvor = springt > sprang && !ruhig), (sprang = springt);
    zeigt(springer, sprung(seit, ruhig));
    zeigt(voriger, zuvor && seit < SPRINGER.da ? sprung(SPRINGER.da, false) : null);
    const kleckst = tauchgänge(tipps).find((q) => q.stufe > 0), schnee = kleckst ? smooth(0, 0.12, w.time - kleckst.start - SPRITZT(kleckst.stufe)[0] - FLUG) * (1 - smooth(SEKUNDEN - 1.6, SEKUNDEN - 0.2, ruht)) : 0;
    bau.pose({ kran: k, probe: p, krone: Math.max(rein, groß, klein, blubb), wucht: groß > rein ? 0.9 : wucht, nase: schnee });
    tropfen.forEach((o, i) => {
      const n = g ? Math.round(TROPFEN * wucht) : 0, u = platsch - (i % 3) * 0.03;
      o.visible = !ruhig && i < n && u > 0 && g !== null && u < 0.95;
      if (!o.visible) return;
      const von = a.set(MAST[0] + TOPF.x, BODEN + TOPF.spiegel + p.topf, MAST[2] + TOPF.z);
      // Der erste fliegt dem Nächsten auf die Nase, der zweite dem Schneemann mitten ins Gesicht.
      const wer = g!.stufe > 0 ? getroffen[i] : undefined, mann = g!.stufe > 0 && i === getroffen.length;
      if (wer || mann) {
        const v = Math.min(1, u / FLUG);
        if (wer) nase(wer, ZIEL);
        else ZIEL.set(MAST[0] + SCHNEEMANN.x + Math.sin(SCHNEEMANN.ry) * SCHNEEMANN.vor, BODEN + SCHNEEMANN.nase, MAST[2] + SCHNEEMANN.z + Math.cos(SCHNEEMANN.ry) * SCHNEEMANN.vor);
        o.visible = v < 1;
        o.position.lerpVectors(von, ZIEL, v).y += 1.5 * v * (1 - v) * 2;
      } else {
        const r = i * 2.4 + g!.nr, weit = 1.1 + (i % 4) * 0.35, hoch = 3 + (i % 3) * 0.7;
        o.position.set(von.x + Math.sin(r) * weit * u * 1.6, von.y + hoch * u - 5.2 * u * u, von.z + Math.cos(r) * weit * u * 1.6);
        o.visible = o.position.y > BODEN;
      }
      o.scale.setScalar(0.7 + (i % 3) * 0.35);
    });

    /* -------------------------------------------------- Das große Holz */
    const kranHält = k.schub !== null, trägt = f.phase === 'fährt' || (f.phase === 'lädt' && !kranHält), schiebt = f.phase === 'schiebt';
    roh.visible = kranHält && !k.rot;
    rot.visible = (kranHält && k.rot) || trägt || (schiebt && holzSchub(w.time - f.seit)[1] < 1);
    if (kranHält) {
      const [x, y, z] = klammer(k);
      lege(k.rot ? rot : roh, x, y - k.schub!, z, HOLZ.griff, k.a - Math.PI / 2, Math.PI - k.kipp);
    } else if (trägt) lege(rot, s.x, BODEN + LAGE.y, s.z, HOLZ.mitte, s.ry + s.schwenk + Math.PI, Math.PI / 2 - LAGE.steil);
    else if (schiebt) {
      // Vom Schlitten die Schrägen hinauf, kurz auf der Kante, dann plumpst es in den Schlitz.
      const t = w.time - f.seit, los = smooth(0, 0.5, t), [hinauf, hinein] = holzSchub(t), d = s.ry + s.schwenk - EINWURF.ry;
      const y = lerp(lerp(LAGE.y, 1.1, los), EINWURF.y, hinauf) + floorAt(EINWURF.x, EINWURF.z1) - BODEN, z = lerp(lerp(s.z, EINWURF.z, los), EINWURF.z1, Math.min(1, hinauf * 1.06));
      lege(rot, lerp(s.x, EINWURF.x, los), BODEN + y - 0.85 * hinein ** 2, z, HOLZ.mitte, EINWURF.ry + Math.atan2(Math.sin(d), Math.cos(d)) * (1 - los) + Math.PI, Math.PI / 2 - LAGE.steil * (1 - los));
    }

    /* -------------------------------------------------- Schlitten und Leine */
    wagen.position.set(s.x, BODEN, s.z);
    wagen.rotation.y = s.ry;
    a.set(s.x + Math.sin(s.ry) * 1.24, BODEN + 0.44, s.z + Math.cos(s.ry) * 1.24);
    const z = f.zieht;
    // In der rechten Hand, wie `zieh` in view/folk/acts.ts sie nach hinten hält; sonst liegt sie im Schnee.
    if (z) b.set(z.x - Math.cos(z.heading) * 0.2 - Math.sin(z.heading) * 0.17, z.y + 0.5 * z.size, z.z + Math.sin(z.heading) * 0.2 - Math.cos(z.heading) * 0.17);
    else b.set(s.x + Math.sin(s.ry + 0.15) * 2, BODEN + 0.03, s.z + Math.cos(s.ry + 0.15) * 2);
    spanne(leine, a, b);

    /* -------------------------------------------------- Atem und aufstiebender Schnee */
    haucht += dt;
    if (f.phase === 'trocknet' && haucht > 0.28) {
      haucht = 0;
      for (const q of w.people.list) if (q.pose === 'bläst' && Math.hypot(q.x - MAST[0], q.z - MAST[2]) < 5) {
        nase(q, ZIEL);
        const dx = MAST[0] - ZIEL.x, dz = MAST[2] + 2.15 - ZIEL.z, d = Math.hypot(dx, dz) || 1;
        site.puff(ZIEL.x + (dx / d) * 0.12, ZIEL.y - 0.05, ZIEL.z + (dz / d) * 0.12, 0.16, 1, 0.8, 0.5, (dx / d) * 1.5, (dz / d) * 1.5, 0.5);
      }
    }
    const liegt = lädt > LIEGT - 0.1;
    if (liegt && !lag && f.phase === 'lädt') for (let i = 0; i < 5; i++) site.puff(s.x + Math.sin(i * 2.5) * 0.7, BODEN + 0.2, s.z + Math.cos(i * 2.5) * 1.2, 0.5, 1, 1.2, 0.3, Math.sin(i * 2.5) * 0.6, Math.cos(i * 2.5) * 0.6, 0.4);
    lag = liegt;
  };
}
