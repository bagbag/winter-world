import * as THREE from 'three';
import { TAU, approach, clamp, lerp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import { griff, imTakt } from '../../../sim/griffe.ts';
import type { Eye, Site } from '../../contract.ts';
import { BLUBB, BRUNNEN, DAUER, HEIM, HERR, KINDER, PLATSCHER, REIFEN, auftritt, darfAuf, offen, strahl } from './brunnen.ts';
import { WARE, flat, slab, type P2 } from './kit.ts';
import { truppe, unterwegs } from './truppe.ts';

const FARBE = { tusche: 0x2a5f9e, blau: 0x46a6de, hell: 0x8fd3f2, weiß: 0xf3fbff } as const, NASS = { snow: 0, glow: 0.12 } as const, TEMPO = 2.2, TROPFEN = 12;
/** Bis hierher reicht das Wasser, wenn es offen ist. */
const RAND = BRUNNEN.r * 0.96, FLACH = { ...NASS, rx: -Math.PI / 2 } as const;
/** Mit der Hand gezogener Kreis: Er wackelt `n`-mal. */
const krakel = (r: number, n: number, tief = 0.03): P2[] => Array.from({ length: n * 4 }, (_, i) => { const a = (i / (n * 4)) * TAU, q = r * (1 - tief + tief * Math.cos(a * n)); return [Math.cos(a) * q, Math.sin(a) * q]; });
/** Streifen der Breite `breit(k)` längs einer Linie, k = 0…1 */
const strich = (n: number, p: (k: number) => P2, breit: (k: number) => number): P2[] => {
  const seite = (s: number): P2[] => Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n, [x0, y0] = p(k - 0.01), [x1, y1] = p(k + 0.01), l = Math.hypot(x1 - x0, y1 - y0), [x, y] = p(k), b = (breit(k) / 2) * s;
    return [x - ((y1 - y0) / l) * b, y + ((x1 - x0) / l) * b];
  });
  return [...seite(-1), ...seite(1).reverse()];
};
/** Wasser, wie man es malt: Tuscherand, Blau, darauf weiße Wellenstriche */
function wasser(g: Geo): void {
  g.cyl(RAND, RAND, 0.012, 0, 0, 0, FARBE.tusche, NASS, 30);
  flat(g, krakel(RAND * 0.96, 14), 0, 0.018, 0, FARBE.blau, FLACH);
  for (const [a, r, l] of [[0.35, 1.5, 0.5], [1.05, 1.72, 0.42], [2.1, 1.7, 0.44], [2.75, 1.45, 0.5], [3.6, 1.62, 0.5], [4.25, 1.4, 0.46], [4.9, 1.66, 0.5], [5.6, 1.42, 0.46]] as const)
    flat(g, strich(12, (k) => [(k - 0.5) * l, 0.05 * Math.sin(k * TAU * 1.5)], (k) => 0.06 * Math.sqrt(Math.max(0.1, Math.sin(k * Math.PI)))), Math.cos(a) * r, 0.026, Math.sin(a) * r, FARBE.weiß, FLACH);
}
/** Ein Strahl im Lauf von der Mitte nach außen, Höhe 1 */
const WEIT = 0.92, bogen = (k: number): P2 => [0.07 + WEIT * k, 0.02 + 4 * 0.86 * k * (1 - k) * (1 - 0.35 * k) * 1.18];
/** Sechs Strahlen und einer in der Mitte: aus Papier geschnitten, mit Tusche umrandet, von beiden Seiten bemalt */
function strahlen(g: Geo): void {
  const blatt = (p: (k: number) => P2, breit: (k: number) => number): void => {
    // Jede Lage steht beiderseits ein Stück vor der vorigen.
    for (const [mehr, dick, farbe] of [[0.07, 0.03, FARBE.tusche], [0, 0.044, FARBE.hell]] as const) slab(g, strich(12, p, (k) => breit(k) + mehr), dick, 0, 0, -dick / 2, farbe, NASS);
    slab(g, strich(6, (k) => p(0.22 + k * 0.4), (k) => 0.045 * Math.sqrt(Math.max(0.1, Math.sin(k * Math.PI)))), 0.056, 0, 0, -0.028, FARBE.weiß, NASS);
  };
  for (let i = 0; i < 6; i++) g.at(0, 0, 0, (i / 6) * TAU + 0.3, () => blatt(bogen, (k) => 0.09 + 0.1 * Math.sin(k * Math.PI)));
  for (const a of [0, Math.PI / 2]) g.at(0, 0, 0, a + 0.05, () => blatt((k) => [0.02 * Math.sin(k * 5), k * 1.08], (k) => 0.05 + 0.2 * Math.sin(Math.min(1, k * 1.02) * Math.PI) ** 1.5 * k * 1.3));
}
/** Schwimmreif, Kopf und Arme schauen oben heraus */
const reif = (farbe: number) => (g: Geo): void => {
  for (let i = 0; i < 8; i++) g.add(new THREE.TorusGeometry(0.34, 0.12, 7, 3, TAU / 8).toNonIndexed(), 0, 0, 0, 1, 1, 1, i % 2 ? FARBE.weiß : farbe, { ...NASS, ry: (i / 8) * TAU, rx: Math.PI / 2 });
};
const kringel = (g: Geo): void => { flat(g, krakel(1, 9, 0.05), 0, 0, 0, FARBE.weiß, FLACH, [krakel(0.88, 9, 0.05)]); };
const welle = (g: Geo): void => void g.torus(1, 0.05, 0, 0, 0, FARBE.weiß, { ...NASS, rx: Math.PI / 2 });
/** Läuft auf einen Tipp über das Papier, wenn der Brunnen zu bleiben muss. Unter dem offenen Wasser sieht man ihn nicht. */
const blubb = (g: Geo): void => { flat(g, krakel(1.06, 9, 0.05), 0, 0, 0, FARBE.tusche, FLACH, [krakel(0.68, 9, 0.05)]); flat(g, krakel(1, 9, 0.05), 0, 0.006, 0, FARBE.blau, FLACH, [krakel(0.74, 9, 0.05)]); };
const tropfen = (g: Geo): void => void g.ball(0.085, 0, 0, 0, FARBE.hell, { ...NASS, sy: 1.3 }, 5);
const figur = (size: number, i: number, coat: number, hat: number, name: string): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: i * 1.7, size, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 0, name, kind: size < 0.9 ? 'kind' : 'mensch' });

export function badebrunnen(site: Site): { readonly figures: Folk[]; readonly update: (w: World, eye: Eye) => void } {
  const teich = site.part(wasser), sprudel = site.part(strahlen), ring = site.part(welle), blau = site.part(blubb), spritzer: THREE.Object3D[] = Array.from({ length: TROPFEN }, () => site.part(tropfen));
  const rollen = [...KINDER, HERR], figures = [figur(0.8, 1, 0.58, 0.1, 'Badekind'), figur(0.76, 2, 0.02, 0.6, 'Badekind'), figur(0.82, 3, 0.36, 0.95, 'Badekind'), figur(1.04, 4, 0.72, 0.02, 'Herr am Brunnen')];
  const zuhause = rollen.map((r): XZ => { const { x, z } = auftritt(r, 0); return [x, z]; }), von = [...zuhause];
  const wege = (i: number): XZ[] => [von[i]!, ...HEIM], weit = 38;
  const folge = truppe(DAUER, weit / TEMPO, (w) => w.hour > 8.6 && w.hour < 18.6);
  const reifen = [WARE.band, 0xf2b632, WARE.papier].map((c) => site.part(reif(c))), kringeln = rollen.map(() => site.part(kringel));
  let zeit = 0, /** Wasser der Vorstellung, und was ein Tipp öffnet */ bad = 0, frei = 0, spritzt = 0, tief = rollen.map(() => 0);
  return {
    figures,
    update: (w, { calm }) => {
      const stand = folge(w), { t, fern, geht, brichtAuf } = stand, dt = w.time - zeit, sprung = !(dt >= 0 && dt < 0.5);
      zeit = w.time;
      // Brechen sie mitten im Bad auf, geht das Wasser zu, sobald alle herausgeklettert sind.
      const zu = (ist: number, schnell: number): number => (sprung ? 0 : Math.max(0, ist - schnell * dt));
      bad = t === null ? (fern > 1.2 || !geht ? zu(bad, 1) : bad) : Math.max(offen(t), zu(bad, 2));
      spritzt = t === null ? zu(spritzt, 0.8) : Math.max(strahl(t), zu(spritzt, 2));
      // Auf einen Tipp geht das Wasser auf und sprudelt, außer jemand steht auf dem Papier oder klettert gerade heraus.
      const { schwung } = griff(w, 'ding:badebrunnen'), blubbt = imTakt(w, 'ding:badebrunnen'), ziel = schwung * (t !== null ? darfAuf(t) : geht ? smooth(1.7, 2.3, fern) : 1);
      frei = sprung ? ziel : approach(frei, ziel, 3 * dt);
      const auf = Math.max(bad, frei), steigt = Math.max(spritzt, frei);
      teich.visible = auf > 0.01;
      teich.position.set(BRUNNEN.x, 0.062, BRUNNEN.z);
      teich.scale.set(Math.max(0.01, auf), 1, Math.max(0.01, auf));
      sprudel.visible = steigt > 0.02;
      sprudel.position.set(BRUNNEN.x, 0.06, BRUNNEN.z);
      sprudel.scale.set(1, Math.max(0.02, steigt * (1.45 + (calm ? 0 : 0.07 * Math.sin(w.time * 5))) * (1 + (calm ? 0.15 : 0.4) * schwung)), 1);

      const platscht = t === null ? undefined : PLATSCHER.findLast(([s]) => t >= s && t < s + 1.1), tippt = platscht || steigt > 0.5 || blubbt === null ? undefined : [0, BRUNNEN.x, BRUNNEN.z, 0.8] as const;
      const p = platscht ?? tippt, q = platscht ? t! - platscht[0] : tippt ? blubbt! : Infinity, stark = p?.[3] ?? 0, k = clamp(q / 1.1);
      ring.visible = !!platscht;
      if (p) ring.position.set(p[1], 0.085, p[2]);
      ring.scale.set(0.2 + k * 0.75 * stark ** 0.5, 1 - k, 0.2 + k * 0.75 * stark ** 0.5);
      // Muss er zu bleiben, läuft wenigstens ein blauer Ring über die Zeichnung, hinaus und zurück.
      blau.visible = blubbt !== null && auf < 0.99;
      blau.position.set(BRUNNEN.x, 0.064, BRUNNEN.z);
      blau.scale.setScalar(0.35 + 1.45 * Math.sin(((blubbt ?? 0) / BLUBB) * Math.PI));
      spritzer.forEach((o, i) => {
        const a = i * 2.4, r = (0.5 + (i % 3) * 0.35) * q * stark, y = (3.4 + (i % 4) * 0.8) * Math.sqrt(stark) * q - 7 * q * q;
        o.visible = !calm && ((!!p && y > 0) || (q >= 1.1 && steigt > 0.5));
        o.scale.setScalar(1);
        if (q < 1.1) o.position.set(p![1] + Math.cos(a) * r, 0.1 + y, p![2] + Math.sin(a) * r);
        else {
          // Spritzt gerade niemand, laufen sie die Strahlen hinunter.
          const l = (w.time * 0.75 + (i % 2) / 2 + i * 0.13) % 1, [x, h] = bogen(l), b = -((i % 6) / 6) * TAU - 0.3;
          o.position.set(BRUNNEN.x + Math.cos(b) * x, 0.06 + h * sprudel.scale.y + 0.13, BRUNNEN.z + Math.sin(b) * x);
          o.scale.setScalar(0.75 * Math.sin(l * Math.PI));
        }
      });

      if (brichtAuf) figures.forEach((f, i) => { [von[i], tief[i]] = [[f.x, f.z], f.y]; });
      else if (!geht) von.splice(0, von.length, ...zuhause);
      const gang = t === null ? unterwegs(figures.map((_, i) => wege(i)), stand, TEMPO) : [];
      figures.forEach((f, i) => {
        if (t === null) {
          // Vom Rand des Brunnens an geht es zu Fuß, vorher wird geklettert.
          const { x, z, heading, alpha, da } = gang[i]!;
          Object.assign(f, { x, y: geht ? tief[i]! * (1 - clamp(fern / 0.7)) : 0, z, heading: da ? Math.atan2(BRUNNEN.x - x, BRUNNEN.z - z) : heading, pose: da ? 'steh' : geht ? 'renn' : 'geh', mood: 'froh', alpha });
        } else Object.assign(f, auftritt(rollen[i]!, t), { alpha: 1 });
        // Wer im Wasser ist, schaukelt mit seinem Reif.
        const nass = clamp(-f.y / 0.3), wiegt = calm ? 0 : 0.02 * Math.sin(w.time * 2.1 + i * 1.9), o = reifen[i], k = kringeln[i]!;
        f.y += wiegt * nass;
        if (o) {
          // Geht das Wasser auf oder zu, treiben die Reifen mit seinem Rand.
          // Nur zum Baden: Öffnet ein Tipp das Wasser, schwämmen sie sonst leer herum.
          o.visible = bad > 0.01;
          o.position.set(lerp(BRUNNEN.x, REIFEN[i]![0], bad), 0.11 + wiegt, lerp(BRUNNEN.z, REIFEN[i]![1], bad));
          o.scale.setScalar(Math.max(0.01, bad));
        }
        k.visible = nass > 0.05;
        k.position.set(f.x, 0.096, f.z);
        k.scale.setScalar(nass * ((o ? 0.56 : 0.42) + (calm ? 0 : 0.05 * Math.sin(w.time * 1.6 + i * 2))));
      });
    },
  };
}
