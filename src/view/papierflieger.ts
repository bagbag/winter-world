import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.ts';
import { AUSGUCK, FENSTER, LATERNE, TRITT } from '../folge/flieger.ts';
import { buehne, filmlicht, lage, requisiten } from '../folge/flug.ts';
import { flieger } from '../regions/buecherkuppen/bibliothek/flieger.ts';
import { C, buch, falten } from '../regions/buecherkuppen/bibliothek/kit.ts';
import { STAND } from '../regions/buecherkuppen/bibliothek/masse.ts';
import type { V3 } from '../regions/model.ts';
import type { World } from '../sim/world.ts';
import { BLATTRAND } from './folk/acts.ts';
import { lampion } from './folk/items.ts';
import { NECK } from './folk/skeleton.ts';
import { outfitOf } from './folk/outfit.ts';
import { shapeOf } from './folk/wardrobe.ts';
import type { FolkView } from './folk/folk.ts';
import { BLATT, FINGER, STRICHE, kinderzeichnung, malhand } from './kinderzeichnung.ts';
import type { Lamp } from './lightmap.ts';
import { U } from './material.ts';
import { Props } from './props.ts';

/** Wo er auf der Melone liegt, gebaut am Kopf in Ruhelage: Der Kiel ruht auf der Krone, die Nase zeigt nach vorn. */
const SITZ = new THREE.Matrix4().compose(new THREE.Vector3(-0.02, 1.278, -0.01), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.12, -0.08, 'YXZ')), new THREE.Vector3(1, 1, 1));
const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), P2 = new THREE.Vector3(), Q2 = new THREE.Quaternion(), S2 = new THREE.Vector3();

const FALZ = 'Fliegerkind Falz';
/** Das Malbrett liegt auf zwei Büchern über dem Falttisch: Höhe der Platte über dem Fuß der Rampe */
const { fliegerrampe: R } = STAND, BRETT = 1.3, BRETTFUSS = 0.98;
const TISCH = new THREE.Matrix4().makeRotationY(R.ry).setPosition(R.x, R.y, R.z).multiply(new THREE.Matrix4().makeTranslation(-2.7, BRETT, -1.53));
/** Kommas Fenster liegt an der Rückwand, zur Rampe hin. */
const SIMS = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(FENSTER.x, FENSTER.y, FENSTER.z);
/** Falz steht auf einem Buch, sonst verdeckt das Seil das Gesicht. */
const STUFE = new THREE.Matrix4().makeRotationY(R.ry).setPosition(R.x, R.y, R.z).multiply(new THREE.Matrix4().makeTranslation(AUSGUCK[0], 0.3, AUSGUCK[1])).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
/** Zu Falz' Rechten, in Reichweite */
const NEBENAN = new THREE.Matrix4().makeRotationY(R.ry).setPosition(R.x, R.y, R.z).multiply(new THREE.Matrix4().makeTranslation(LATERNE[0], 0.3, LATERNE[1]));
const KIND = shapeOf(outfitOf(FALZ)).head;
/** Je Finger: Beginn und Dauer des Strichs in Sekunden, dazwischen setzt Falz ab und schaut */
const ZUG: readonly (readonly [von: number, sek: number])[] = [[0.9, 0.8], [2.6, 0.9], [4.6, 1.3]];

/** Was nur die Folge zeigt: den Flieger, die Zeichnung und den Fensterkasten. Nach den Figuren gezeichnet: Nur dann sitzt er im selben Bild auf dem wippenden Kopf. */
export class Papierflieger {
  private props = new Props({
    brief: (g) => flieger(g, 'brief', 1, 0xfff0cf, 0xd2483c, { glow: 0.2, snow: 0 }),
    warm: (g) => flieger(g, 'brief', 1, 0xdfb57c, 0xc8452a, { glow: 0.2, snow: 0 }),
    bild: kinderzeichnung,
    // Einmal längs und einmal quer gefaltet gewesen: Die Knicke stehen noch ein wenig vor.
    bogen: (g) => {
      const w = BLATTRAND + 0.03, h = 0.24, p = (x: number, y: number): V3 => [x * w, y * h, 0.03 + 0.045 * (1 - Math.abs(x)) + 0.02 * (1 - Math.abs(y))];
      for (const x of [-1, 1]) for (const y of [-1, 1]) falten(g, [[p(0, 0), p(x, 0), p(x, y)], [p(0, 0), p(x, y), p(0, y)]], x * y > 0 ? 0xfff6e2 : 0xe9dcc2, { glow: 0.3 });
    },
    laterne: (g) => {
      for (const [i, farbe] of [C.heft, C.lineal, C.leseglas].entries()) buch(g, 0.24, 0.11, 0.2, 0, i * 0.11, 0, farbe, { snow: 0 });
      g.at(0, 0.4, 0, 0, () => lampion(g, 0), 0.72);
    },
    // Dunkles Glas vor der Stirnlampe, am größeren Kopf eines Kindes
    aus: (g) => void g.ball(0.05, 0, NECK + (1.131 - NECK) * KIND, 0.213 * KIND, 0x59636b, { sz: 0.55, snow: 0 }, 10),
    tritt: (g) => buch(g, 1.4, TRITT, 0.46, -0.12, 0, 0, C.deckel, { snow: 0.1 }),
    brett: (g) => {
      g.box(BLATT.w + 0.2, 0.03, BLATT.h + 0.16, 0, -0.036, 0, C.holzHell, { snow: 0, stuff: 'holz' });
      for (const s of [-1, 1]) buch(g, 0.3, BRETT - BRETTFUSS - 0.036, BLATT.h * 0.9, s * 0.52, BRETTFUSS - BRETT, 0, s < 0 ? C.deckel : C.heft, { snow: 0 });
      kinderzeichnung(g);
    },
    strich: (g) => void g.box(1, 0.0015, STRICHE.w, 0.5, 0, 0, STRICHE.farbe, { snow: 0 }),
    hand: malhand,
    sims: (g) => {
      // Geschlossener Kasten: Dahinter steht Komma auf einer Leiste, von den Beinen ist nichts zu sehen.
      const o = { snow: 0, stuff: 'holz' } as const, w = 1.02, t = 0.5, h = 0.62;
      g.box(w, h, 0.05, 0, -h, t - 0.025, C.holzTief, o).box(w, 0.05, t, 0, -h, t / 2, C.holzTief, o);
      for (const s of [-1, 1]) g.box(0.05, h, t, s * (w / 2 - 0.025), -h, t / 2, C.holzTief, o);
      g.box(w + 0.1, 0.05, 0.13, 0, -0.02, t - 0.03, C.holzHell, { snow: 0.5, stuff: 'holz' });
      // Die Lampe auf dem Sims, von uns aus rechts
      g.box(0.13, 0.17, 0.13, -0.4, 0.045, t - 0.05, 0xffbf73, { glow: 2.4, snow: 0 }).box(0.16, 0.022, 0.16, -0.4, 0.03, t - 0.05, C.eisen, { snow: 0 }).cone(0.12, 0.09, -0.4, 0.215, t - 0.05, C.eisen, { snow: 0, ry: Math.PI / 4 }, 4);
      for (const [x, y] of [[-0.3, -0.3], [0, -0.33], [0.3, -0.3]] as const) for (let i = 0; i < 3; i++) g.box(0.2, 0.026, 0.012, x, y, t + 0.004, C.seite, { snow: 0, rz: (i * Math.PI) / 3 });
    },
  }, 10, 0, 0);
  readonly mesh = this.props.mesh;
  readonly lamps: readonly Lamp[] = [{ x: 0, z: 0, r: 1, color: new THREE.Color(), q: -1, power: 0 }];
  update(w: World, figuren: FolkView): void {
    const f = lage(w), b = buehne(w), q = requisiten(w);
    U.uBuehne.value.set(b.x, b.z, b.r, b.y);
    const { ist } = filmlicht(w), lampe = this.lamps[0]!;
    if (ist) Object.assign(lampe, { x: ist.x, z: ist.z, r: ist.r, power: ist.power }), lampe.color.set(ist.farbe);
    else lampe.power = 0;
    this.props.begin();
    if (f) {
      P.set(f.x, f.y, f.z);
      Q.setFromEuler(E.set(f.rx, f.ry, f.rz, 'YXZ'));
      S.setScalar(f.k);
      if (f.hut > 0 && figuren.kopf(w.people.eilig, M)) {
        M.multiply(SITZ).decompose(P2, Q2, S2);
        P.lerp(P2, f.hut);
        Q.slerp(Q2, f.hut);
        S.lerp(S2, f.hut);
      }
      this.props.put(q.warm ? 'warm' : 'brief', M.compose(P, Q, S));
    }
    if (q.blatt !== null) this.malt(w.time - q.blatt);
    if (q.sims) this.props.put('sims', SIMS);
    if (q.tritt) this.props.put('tritt', STUFE);
    if (q.bild) this.blatt(w, figuren);
    const falz = w.people.list.find((p) => p.pose === 'blinkt');
    if (falz && figuren.hände(falz, false, M)) this.props.put('bogen', M);
    if (q.steht) this.props.put('laterne', N.makeTranslation(0, TRITT, 0).premultiply(NEBENAN));
    const stirn = q.aus && w.people.list.find((p) => p.name === FALZ);
    if (stirn && figuren.kopf(stirn, M)) this.props.put('aus', M);
    this.props.end();
  }
  /** Quast schaut es an, dann zeigt die Zeichnung zu ihm. Hält er es an die Jacke, zeigt sie zu uns. */
  private blatt(w: World, figuren: FolkView): void {
    const p = w.people.list.find((q) => q.pose === 'blatt' || q.pose === 'drückt');
    if (!p || !figuren.hände(p, false, M)) return;
    if (p.pose === 'drückt') return this.props.put('bild', M.multiply(N.makeTranslation(0, 0, 0.03)).multiply(N.makeRotationX(Math.PI / 2 - 0.12)).multiply(N.makeScale(0.5, 1, 0.5)));
    // Je näher die Hände an der Jacke sind, desto steiler steht es.
    const fern = clamp((P.setFromMatrixPosition(M).distanceTo(P2.set(p.x, P.y, p.z)) / p.size - 0.24) / 0.12);
    M.multiply(N.makeTranslation(0, 0.09 * fern, 0.02 - 0.1 * (1 - fern))).multiply(N.makeRotationX(-Math.PI / 2 + 0.7 * fern)).multiply(N.makeRotationY(Math.PI)).multiply(N.makeScale(0.5, 1, 0.5));
    this.props.put('bild', M);
  }
  /** Die letzten Finger entstehen Strich für Strich, der Stift führt sie. */
  private malt(t: number): void {
    this.props.put('brett', TISCH);
    // Zwischen den Strichen hebt die Hand ab und wandert zum nächsten Anfang, am Ende zieht sie sich zurück.
    let x = 0.12, z = 0.1, hoch = 0.05;
    FINGER.forEach(([[au, av], [bu, bv]], i) => {
      const [von, sek] = ZUG[i]!, u = clamp((t - von) / sek), k = u * u * (3 - 2 * u), hin = smooth(von - 0.5, von, t);
      x = lerp(x, lerp(au, bu, k), hin);
      z = lerp(z, -lerp(av, bv, k), hin);
      hoch = lerp(hoch, 0, smooth(von - 0.18, von, t)) + 0.05 * smooth(von + sek, von + sek + 0.25, t);
      if (k > 0) this.props.put('strich', N.compose(P.set(au, STRICHE.y, -av), Q.setFromEuler(E.set(0, Math.atan2(bv - av, bu - au), 0)), S.set(Math.hypot(bu - au, bv - av) * k, 1, 1)).premultiply(TISCH));
    });
    const [von, sek] = ZUG[2]!, weg = smooth(von + sek + 0.2, von + sek + 1.3, t);
    this.props.put('hand', N.makeTranslation(x + weg * 0.03, STRICHE.y + hoch, z + weg * 0.13).premultiply(TISCH));
  }
}
