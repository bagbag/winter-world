import * as THREE from 'three';
import type { Spot } from '../contract.ts';
import { clamp, damp, lerp, smooth } from '../core/math.ts';
import { OBEN, brandholz, schild } from '../regions/streichholzwald/flamme.ts';
import { C } from '../regions/streichholzwald/kit.ts';
import { glut, mütze } from '../regions/streichholzwald/trees.ts';
import { LATERNEN, SÜD } from '../sim/loeschen/lichterketten.ts';
import { FLUG, LIEGT, VERSINKT, mützenbahn } from '../sim/loeschen/muetzenflug.ts';
import { SITZT, löscherSeit, sein } from '../sim/loeschen/kerzenloescher.ts';
import { eimerketten, eistees, funkenzug, pumpen, schläuche, schlittenAmKran, schneeladungen, wagenAnDerWache } from '../sim/loeschke.ts';
import { GÄHNT, HÜPFER, HÜPFT, WURF, brände, schneeplatz, spitze, type Lage } from '../sim/streichholz.ts';
import type { World } from '../sim/world.ts';
import { floorAt } from '../world/layout.ts';
import { hölzer } from '../world/wald.ts';
import type { FolkView } from './folk/folk.ts';
import { KURZ, geweht, matTree, type Forest } from './forest.ts';
import { Geo } from './geo.ts';
import { packen } from './kopie.ts';
import type { Lamp } from './lightmap.ts';
import { Brandhölzer, krümmung } from './loeschen/brandholz.ts';
import { Eimerketten, type Ausflug } from './loeschen/eimerkette.ts';
import { Eistees, type Gast, type Leuchte, type Sicht } from './loeschen/eistee.ts';
import { Feuerschein } from './loeschen/feuerschein.ts';
import { Flammen, HÖHE, MUND, type Flamme } from './loeschen/flammen.ts';
import { Spritzenwagen } from './loeschen/pumpe.ts';
import { Schläuche } from './loeschen/schlauch.ts';
import { IM_SCHNEE, Schneeladungen, type Eingeschneit } from './loeschen/schneeladung.ts';
import { Wasser } from './loeschen/wasser.ts';
import type { Sky } from './sky.ts';

const BUNT = [0x3f78b8, 0xc8402e, 0x3f9a62, 0xe0a63a].map((c) => new THREE.Color(c));
/** Zwischen diesen Entfernungen verschwindet das Gesicht: Weiter weg sähe man nur noch Flecken. */
const NAH = 70, FERN = 95;
const WARM = new THREE.Color(0xff9a48);
/** Eine Mütze zum Aufsetzen. Fliegt sie herunter, sieht man von unten ins Dunkle und nicht hindurch. */
const löschkes = (g: Geo): void => { mütze(g, 0xffffff, true); g.cyl(0.46, 0.46, 0.02, 0, OBEN + 0.08, 0, 0x4a4040, { snow: 0 }, 8); };
/** Eine offene Laterne zum Schlafen: Man soll sehen, wer darin liegt. */
const laterne = (g: Geo): void => {
  const e = { snow: 0 } as const;
  g.cyl(0.17, 0.19, 0.05, 0, -0.27, 0, 0x4a3524, e, 8);
  g.cyl(0.05, 0.2, 0.11, 0, 0.27, 0, 0x4a3524, e, 8);
  for (let i = 0; i < 4; i++) g.beam([Math.sin(i * 1.571 + 0.785) * 0.165, -0.25, Math.cos(i * 1.571 + 0.785) * 0.165], [Math.sin(i * 1.571 + 0.785) * 0.165, 0.24, Math.cos(i * 1.571 + 0.785) * 0.165], 0.014, 0xc9a25a, e);
  g.beam([0, 0.3, 0], [0, 0.36, 0], 0.012, 0x4a3524, e);
};
/** Ein müder Funke: rund, Zipfelmütze, Augen zu. Er sieht nach Schlafen aus und nicht nach Feuer. Die Füße stehen bei 0, er schaut nach +z. */
const fünkchen = (g: Geo): void => {
  const e = { snow: 0 } as const, warm = { snow: 0, glow: -0.55 } as const, blau = 0x3f62a8;
  g.ball(0.42, 0, 0.43, 0, 0xffb04a, { ...warm, sy: 0.96 }, 14);
  for (const q of [-1, 1]) {
    g.ball(0.12, q * 0.17, 0.08, 0.14, 0xf08a2c, { ...warm, sz: 1.3 }, 7);
    g.ball(0.1, q * 0.4, 0.36, 0.12, 0xf08a2c, warm, 7);
    g.ball(0.07, q * 0.24, 0.38, 0.33, 0xf0704a, { ...warm, sz: 0.4 }, 7);
    // Zugefallene Augen: zwei Bögen nach unten
    for (const [a, b] of [[-0.075, -0.03], [-0.03, 0.03], [0.03, 0.075]] as const) g.beam([q * 0.155 + a, 0.485 - (Math.abs(a) < 0.05 ? 0.035 : 0), 0.4], [q * 0.155 + b, 0.485 - (Math.abs(b) < 0.05 ? 0.035 : 0), 0.4], 0.016, 0x3a1c10, e);
  }
  g.ball(0.045, 0, 0.345, 0.405, 0x5a2414, { ...e, sz: 0.5 }, 7);
  // Die Zipfelmütze fällt zur Seite, unten der weiße Rand, am Ende die Bommel.
  g.cyl(0.36, 0.38, 0.11, 0, 0.6, -0.02, 0xf4efe4, e, 12);
  g.cyl(0.2, 0.35, 0.24, 0, 0.7, -0.02, blau, e, 10);
  g.beam([0, 0.9, -0.02], [0.2, 1.02, 0], 0.15, blau, e);
  g.beam([0.2, 1.02, 0], [0.42, 0.88, 0.04], 0.1, blau, e);
  g.ball(0.11, 0.47, 0.79, 0.05, 0xf4efe4, e, 7);
};
/** Der Stock, an dem die eine im Norden steckt. Sein Ursprung ist die Mitte der Laterne. */
const stock = (g: Geo): void => { g.beam([0, -1, -0.45], [0, 0.42, -0.4], 0.035, C.brettDunkel, NASS); g.beam([0, 0.42, -0.4], [0, 0.36, 0.02], 0.025, C.brettDunkel, NASS); };
const NASS = { snow: 0.2 } as const;
/** So groß ist ein müder Funke, und so schnell fällt eine Flamme in sich zusammen, wenn sie aus ist. */
const FUNKE = 0.6, ERLISCHT = 0.35;
/** Höhe eines Hüpfers über die Zeit: einmal hoch, einmal klein hinterher */
const hüpfer = (t: number): number => (t < 0 || t > HÜPFT ? 0 : t < 0.55 ? Math.sin((t / 0.55) * Math.PI) : 0.28 * Math.sin(((t - 0.55) / (HÜPFT - 0.55)) * Math.PI));
/** 0 … 1 … 0 zwischen `a` und `b`, mit weichen Rändern */
const während = (t: number, a: number, b: number, rand = 0.18): number => smooth(a, a + rand, t) * (1 - smooth(b - rand, b, t));

/** Ein Gesicht. Augen: 1 offen, 0 zu, über 1 vor Staunen groß; `links` allein kann blinzeln. `zu`: Sie sind zufrieden geschlossen. */
type Miene = { auge: number; links: number; zu: boolean; mundX: number; mundY: number; lächelt: boolean; zunge: number };

/**
 * Rauch, Glut, Flammen mit Gesicht, was sie vom Holz übrig lassen, und Mützen. Alles sind Instanzen: höchstens ein Aufruf je Form, auch wenn der ganze
 * Wald leuchtet, und keiner für Formen, die gerade nicht zu sehen sind. Eine Lichtquelle je Flamme gibt es nicht. Alles sitzt in der Lage
 * seines Holzes und schwankt im selben Shader mit.
 */
export class Streichhölzer {
  readonly group = new THREE.Group();
  private readonly sitze: readonly { readonly nr: number; readonly lage: THREE.Matrix4; readonly dreh: number }[];
  private readonly netze: Record<'glut' | 'schild' | 'mütze' | 'laterne' | 'stock' | 'funke', THREE.InstancedMesh>;
  private readonly brand: Brandhölzer;
  private readonly flammen: Flammen;
  private readonly schläuche = new Schläuche();
  readonly wasser = new Wasser();
  private readonly eistees = new Eistees();
  private readonly schnee = new Schneeladungen();
  readonly eimer = new Eimerketten();
  private readonly pumpe = new Spritzenwagen();
  /** Wohin das Wasser eine Flamme gerade drückt und wie sehr */
  private readonly druck = new Map<number, { x: number; z: number; wie: number }>();
  private lagen: ReadonlyMap<number, Lage> = new Map();
  private readonly schein = new Feuerschein(hölzer());
  /** Der Schein der Flammen, und was seinen mitträgt: Laternen, der Eimer, wer schlafen geht */
  readonly lamps: Lamp[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly o = new THREE.Object3D();
  private readonly achse = new THREE.Vector3();
  /** Hölzer, die der Wald gerade nicht selbst zeichnet */
  private gekürzt = new Set<number>();
  private voll = true;
  private qualm = 0;
  private kurz = 0;
  private zuvor = 0;
  /** Wie weit die Laternen schon dahängen, wie viele in jeder schlafen, und wie hell sie davon ist */
  private hängt = 0;
  private betten: readonly number[] = LATERNEN.map(() => 0);
  private readonly glimmt = LATERNEN.map(() => 0);

  constructor(forest: Forest) {
    this.sitze = hölzer().map((h) => { const s = forest.sitz(h.x, h.z), e = s.lage.elements; return { ...s, dreh: Math.atan2(e[8]!, e[0]!) }; });
    const netz = (form: (g: Geo) => void, zahl = this.sitze.length, bunt = false): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      // Schmal wie die Bäume (`Forest`), sonst bräuchte derselbe Anstrich einen zweiten Shader.
      const netzform = packen(g.build()).setAttribute(KURZ, new THREE.InstancedBufferAttribute(new Float32Array(zahl), 1)), n = new THREE.InstancedMesh(netzform, matTree, zahl);
      n.frustumCulled = false;
      n.count = 0;
      if (bunt) for (let i = 0; i < zahl; i++) n.setColorAt(i, BUNT[0]!);
      this.group.add(n);
      return n;
    };
    const alle = this.sitze.length, holz = new Geo();
    brandholz(holz);
    this.brand = new Brandhölzer(holz.build(), alle);
    this.flammen = new Flammen(alle + LATERNEN.length + 16);
    this.netze = { glut: netz(glut), schild: netz(schild), mütze: netz(löschkes, alle, true), laterne: netz(laterne, LATERNEN.length + 6), stock: netz(stock, 1), funke: netz(fünkchen, alle + LATERNEN.length) };
    this.group.add(this.brand.mesh, this.flammen.mesh, this.schein.mesh, this.schläuche.group, this.wasser.group, this.eistees.group, this.schnee.group, this.eimer.group, this.pumpe.group);
  }
  /** Hängt eine Instanz an. Sie schwankt wie das Holz, das gerade dran ist. */
  private leg(n: THREE.InstancedMesh, m: THREE.Matrix4): void {
    n.setMatrixAt(n.count, m);
    (n.geometry.getAttribute(KURZ) as THREE.InstancedBufferAttribute).setX(n.count++, this.kurz);
  }
  /** Setzt eine Instanz auf den Kopf: `hoch` darüber, `k` groß, `s` gestreckt, am Holz, von dem noch `rest` steht. Gedreht und gewachsen wird um den Kopf. Hat er sich mit so viel `kohle` gekrümmt, sitzt sie genauso schief wie er. */
  private setze(n: THREE.InstancedMesh, i: number, rest: number, k: number, s = 1, hoch = 0, dreh = 0, kohle = 0): void {
    const { o } = this, schief = 0.23 * kohle;
    o.rotation.set(0, dreh, -schief, 'ZYX');
    o.scale.set(k, k * s, k);
    o.position.set(krümmung(kohle) - Math.sin(schief) * OBEN * k * s, OBEN * rest + hoch - Math.cos(schief) * OBEN * k * s, 0);
    o.updateMatrix();
    this.leg(n, this.m.multiplyMatrices(this.sitze[i]!.lage, o.matrix));
  }
  /** Die Mitte des Kopfs, wie er gerade steht: so hoch wie sein Holz noch ist, gekrümmt und im Wind */
  private readonly wurzel = (i: number): THREE.Vector3 => {
    const l = this.lagen.get(i), rest = l?.rest ?? 1, { lage } = this.sitze[i]!, v = new THREE.Vector3(krümmung(l?.ruß ?? 0), OBEN * rest, 0).applyMatrix4(lage), [x, z] = geweht(lage.elements[12]!, lage.elements[14]!, OBEN * rest);
    return v.set(v.x + x, v.y, v.z + z);
  };
  /** Vor den Figuren rufen: Wer einen Eimer oder den Balken der Pumpe hält, greift im selben Bild dorthin. */
  greifen(w: World): void {
    this.eimer.greifen(eimerketten(w));
    this.pumpe.greifen(pumpen(w));
  }
  update(w: World, dt: number, forest: Forest, sky: Sky, auge: THREE.Vector3, figuren: FolkView): void {
    const { netze } = this, { calm } = sky, liste = hölzer(), t = w.time, seit = Math.max(1e-3, Math.min(0.25, t - this.zuvor)), deckel = löscherSeit(w);
    this.zuvor = t;
    this.lagen = new Map(brände(w));
    const rohre = schläuche(w);
    this.schläuche.update(rohre, t, this.wasser, (e, out) => figuren.hände(e, false, out), this.wurzel);
    const sicht: Sicht = { hände: (e, out) => figuren.hände(e, false, out), kopf: (e, out) => figuren.kopf(e, out), wo: this.wurzel, s: (i) => liste[i]!.s, mund: (i) => MUND(this.lagen.get(i)?.kraft ?? 1) };
    this.eimer.update(t, seit > 0.0011 ? seit : 0, auge, sky, this.wasser, { ...sicht, faust: (e, links, out) => figuren.faust(e, links, out) });
    this.pumpe.update([...pumpen(w), wagenAnDerWache(w)].filter((q) => q !== null), t, auge, calm, this.wasser, sicht);
    this.wasser.update(t, seit > 0.0011 ? seit : 0, auge, sky, this.wurzel);
    this.eistees.update(eistees(w), t, seit > 0.0011 ? seit : 0, auge, sky, sicht);
    this.schnee.update([...schneeladungen(w), schlittenAmKran(w)].filter((q) => q !== null), t, auge, sky, { ...sicht, mund: (i) => MUND(Math.min(IM_SCHNEE, this.lagen.get(i)?.kraft ?? 1)) });
    for (const n of Object.values(netze)) n.count = 0;
    this.brand.beginnt();
    const flammen: Flamme[] = [];
    let hopp = 0, hx = 0, hz = 0, n = 0, rauchen = 0, dampf = 40;
    this.qualm += dt;
    const zieht = this.qualm > (calm ? 0.36 : 0.16), gekürzt = new Set<number>(), gerade = (x: number): boolean => x >= 0 && x < seit;
    if (zieht) this.qualm = 0;
    for (const [i, l] of this.lagen) {
      n++;
      const h = liste[i]!, k = spitze(w, i), hüpft = hüpfer(l.hüpft) * (calm ? 0.25 : 1);
      if (h.mütze) {
        if (hüpft > hopp) [hopp, hx, hz] = [hüpft, h.x, h.z];
        continue;
      }
      // Je kürzer es ist, desto weniger schwankt es.
      this.kurz = 1 - l.rest;
      if (l.platz !== 'holz' || l.ruß > 0 || l.stufe === 3) gekürzt.add(i), this.verkürzt(i, l, forest, calm);
      if (l.stufe === 2) this.setze(netze.glut, i, l.rest, 1 + (calm ? 0.02 : 0.05) * Math.sin(t * 7 + i * 1.7));
      if (l.stufe === 3 || l.aus < ERLISCHT) this.lebt(i, l, t, dt, calm, auge, flammen, i === sein() && deckel > 1 && deckel < SITZT);
      if (l.funke || (l.laterne && l.geholt < HÜPFER + 0.25)) this.döst(i, l, t, calm, auge);
      if (gerade(l.schnee - HÜPFER) && !calm) { const p = schneeplatz(i); for (let q = 0; q < 5; q++) sky.puff(p.x + Math.sin(q * 1.26) * 0.25, p.y + 0.1, p.z + Math.cos(q * 1.26) * 0.25, 0.25, 0.5, 0.6, 0.5, Math.sin(q * 1.26) * 0.6, Math.cos(q * 1.26) * 0.6, 0.3); }
      // Rauch: ein dünner Faden, beim Glühen dichter.
      if (zieht && l.platz === 'holz' && (l.stufe === 1 || l.stufe === 2) && rauchen++ < 14) sky.puff(k.x, k.y + 0.7, k.z, l.stufe === 2 ? 0.95 : 0.8, 1.2, calm ? 3 : 2.4, 1.2, 0.18, 0.05, 0.3);
      // Aus: Vom schwarzen Kopf kräuselt sich noch eine Weile ein dünner Faden.
      if (zieht && l.platz === 'holz' && l.aus < 14 && rauchen++ < 14) { const v = this.wurzel(i); sky.puff(v.x + 0.08 * Math.sin(t * 2 + i), v.y + 0.5, v.z, 0.16, 0.45, calm ? 2.8 : 2.2, 1.3, 0.14, 0.04, 0.2 * (1 - l.aus / 18)); }
      // Jeder Treffer zischt, der letzte am meisten.
      const zischt = gerade(l.aus) ? 1 : l.stufe === 3 && gerade(l.getroffen) ? 0.35 : 0;
      if (zischt) for (let q = 0; q < Math.ceil((calm ? 4 : 14) * zischt) && dampf-- > 0; q++) {
        const a = q * 2.4 + t;
        sky.puff(k.x + Math.sin(a) * 0.5, k.y + 0.3 + (q % 4) * 0.2, k.z + Math.cos(a) * 0.5, 0.6 + (q % 3) * 0.22, 1.25, 1.1 + (q % 4) * 0.25, 1.5, Math.sin(a) * 1.3, Math.cos(a) * 1.3, 0.3);
      }
      // Von selbst vorbei: ein Kringel steigt auf.
      if (gerade(l.verpufft)) for (let q = 0; q < 12; q++) { const a = (q / 12) * Math.PI * 2; sky.puff(k.x + Math.sin(a) * 0.35, k.y + 0.9, k.z + Math.cos(a) * 0.35, 0.5, 1.2, 2.2, 0.9, Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0.5); }
      if (l.mütze !== null && l.platz === 'holz') this.mützt(i, l, k, hüpft, calm);
      if (l.stups !== null) this.segelt(i, l, k, calm);
      if (l.landet && l.stups !== null && !calm && gerade(l.stups - FLUG)) for (let q = 0; q < 6; q++) sky.puff(l.landet.x + Math.sin(q * 1.05) * 0.4, l.landet.y + 0.15, l.landet.z + Math.cos(q * 1.05) * 0.4, 0.3, 0.6, 0.7, 0.5, Math.sin(q * 1.05) * 0.7, Math.cos(q * 1.05) * 0.7, 0.35);
    }
    this.brand.fertig();
    this.wandern(w, t, dt, calm, auge);
    for (const { leuchte } of rohre) if (leuchte && this.netze.laterne.count < LATERNEN.length + 6) this.leuchtet({ ort: new THREE.Vector3(leuchte[0], floorAt(...leuchte) + 0.3, leuchte[1]), dreh: 0.4, k: 1 }, t, flammen);
    for (const q of [...this.eistees.leuchten, ...this.schnee.leuchten, ...this.eimer.leuchten, ...this.pumpe.leuchten]) if (this.netze.laterne.count < LATERNEN.length + 6) this.leuchtet(q, t, flammen);
    // Im Eimer trägt sie ihr Licht mit.
    for (const q of this.eimer.fort.values()) this.lamps.push({ x: q.x, z: q.z, r: 6, color: WARM, q: -1, power: 0.7 * q.da });
    n += this.netze.laterne.count;
    this.flammen.zeige(flammen, auge, calm);
    this.lamps.push(...this.schein.update(this.lagen, this.wurzel, t, dt, calm));
    for (const i of this.gekürzt) if (!gekürzt.has(i)) forest.ersetzt(this.sitze[i]!.nr, null);
    this.gekürzt = gekürzt;
    forest.hüpft(hx, hz, hopp);
    if (!n && !this.voll) return;
    this.voll = n > 0;
    for (const q of Object.values(netze)) {
      q.visible = q.count > 0;
      q.instanceMatrix.needsUpdate = q.geometry.getAttribute(KURZ)!.needsUpdate = true;
      if (q.instanceColor) q.instanceColor.needsUpdate = true;
    }
  }
  /** Die Laterne eines Trupps, abgestellt im Schnee oder an seinem Gepäck */
  private leuchtet({ ort, dreh, k }: Leuchte, t: number, flammen: Flamme[]): void {
    const { o } = this, { x, y, z } = ort;
    o.position.copy(ort);
    o.rotation.set(0, dreh, 0);
    o.scale.setScalar(k);
    o.updateMatrix();
    this.kurz = 1;
    this.leg(this.netze.laterne, o.matrix);
    flammen.push({ x, y: y - 0.12 * k, z, s: 0.2 * k, kraft: 0.3 + 0.03 * Math.sin(t * 9), streck: 1, eigen: 0.3, los: 1, bx: 0, bz: 0, delle: 0, augeL: 1, augeR: 1, mundX: 1, mundY: 0.5, zu: 0, lächelt: 1, zunge: 0, gesicht: 0 });
    this.lamps.push({ x, z, r: 9, color: WARM, q: -1, power: 0.8 * Math.min(1, k / 0.6) });
  }
  /** Ein müder Funke, die Füße auf `y`, `k` groß, mit dem Gesicht zu dem, der zuschaut. `streck`: Er atmet oder gähnt. */
  private funke(i: number, x: number, y: number, z: number, k: number, t: number, auge: THREE.Vector3, streck = 1): void {
    const { o } = this;
    if (k < 0.02) return;
    o.position.set(x, y, z);
    o.rotation.set(0, Math.atan2(auge.x - x, auge.z - z), 0.07 * Math.sin(t * 1.3 + i), 'YXZ');
    o.scale.set(k * (2 - streck), k * streck, k * (2 - streck));
    o.updateMatrix();
    this.kurz = 1;
    this.leg(this.netze.funke, o.matrix);
  }
  /** Er gähnt einmal auf dem Kopf, hüpft in den Schnee und döst dort, bis ihm jemand die Laterne hinhält. Bei ruhiger Bewegung verschwindet er hier und erscheint dort. */
  private döst(i: number, l: Lage, t: number, calm: boolean, auge: THREE.Vector3): void {
    const seit = l.schnee, { s } = hölzer()[i]!, p = schneeplatz(i), k = this.wurzel(i), groß = FUNKE * (1 + 0.7 * smooth(60, 150, auge.distanceTo(k)));
    if (seit < -GÄHNT) return;
    const oben = k.y + 0.3 * s, da = smooth(-GÄHNT, -GÄHNT + 0.3, seit), atmet = 1 + 0.035 * Math.sin(t * 1.9 + i);
    if (seit < 0) return this.funke(i, k.x, oben, k.z, groß * da, t, auge, 1 + 0.16 * während(seit, -0.75, -0.05, 0.25));
    const u = clamp(seit / HÜPFER), v = u * u * (3 - 2 * u);
    if (u < 1 && calm) this.funke(i, k.x, oben, k.z, groß * (1 - u), t, auge);
    if (u < 1) return calm ? this.funke(i, p.x, p.y, p.z, groß * u, t, auge) : this.funke(i, lerp(k.x, p.x, v), lerp(oben, p.y, u * u) + 4 * u * (1 - u) * 0.7, lerp(k.z, p.z, v), groß, t, auge, 1.1);
    if (l.geholt === Infinity) return this.funke(i, p.x, p.y - 0.04, p.z, groß, t, auge, atmet * (1 - 0.3 * Math.exp(-(seit - HÜPFER) * 5)));
    const f = clamp(l.geholt / HÜPFER), q = l.laterne!, w = f * f * (3 - 2 * f), klein = lerp(groß, 0.3, f) * (1 - smooth(HÜPFER, HÜPFER + 0.25, l.geholt));
    this.funke(i, lerp(p.x, q.x, calm ? 0 : w), lerp(p.y, q.y - 0.12, calm ? 0 : f) + (calm ? 0 : 4 * f * (1 - f) * 0.6), lerp(p.z, q.z, calm ? 0 : w), calm ? groß * (1 - f) : klein, t, auge);
  }
  /** Müde Funken, die allein ins Bett gehen, und die Laternen, in denen sie schlafen */
  private wandern(w: World, t: number, dt: number, calm: boolean, auge: THREE.Vector3): void {
    const zug = funkenzug(w), schlafen = zug.schlafen(), { o } = this;
    this.hängt = damp(this.hängt, schlafen ? 1 : 0, 3, dt);
    if (schlafen) this.betten = schlafen;
    this.lamps.length = 0;
    if (this.hängt > 0.02) LATERNEN.forEach((q, i) => {
      const voll = this.betten[i]!, k = i < SÜD ? 1 : 1.5;
      o.position.set(q.x, q.y, q.z);
      o.rotation.set(0, 0, calm ? 0 : 0.05 * Math.sin(t * 1.3 + i * 1.9));
      o.scale.setScalar(this.hängt * k);
      o.updateMatrix();
      this.kurz = 1;
      this.leg(this.netze.laterne, o.matrix);
      if (i === SÜD) this.leg(this.netze.stock, o.matrix);
      const da = (this.glimmt[i] = damp(this.glimmt[i]!, schlafen && voll ? 0.6 + 0.4 * smooth(0, 20, voll) : 0, 2.5, dt));
      this.funke(i, q.x, q.y - 0.22 * k, q.z, 0.36 * k * da, t, auge, 1 + 0.04 * Math.sin(t * 1.6 + i));
      if (da > 0.02 && (i === 3 || i === SÜD)) this.lamps.push({ x: q.x, z: q.z + 0.8, r: 7, color: WARM, q: -1, power: 0.5 * da });
    });
    zug.lichter(w).forEach((l, n) => {
      const groß = FUNKE * (1 + 0.7 * smooth(60, 150, Math.hypot(auge.x - l.x, auge.y - l.y, auge.z - l.z)));
      this.funke(l.i, l.x, l.y, l.z, lerp(groß, 0.3, l.rauf), t, auge, 1 + 0.08 * Math.sin(t * 9 + l.i));
      if (n % 3 === 0 && n < 36) this.lamps.push({ x: l.x, z: l.z, r: 5, color: WARM, q: -1, power: 0.55 });
    });
  }
  /** Was vom Holz noch steht, der leere Platz, und das Schildchen */
  private verkürzt(i: number, l: Lage, forest: Forest, calm: boolean): void {
    const { netze, o, m } = this, h = hölzer()[i]!, { nr, lage } = this.sitze[i]!;
    if (l.platz === 'leer') m.makeScale(0, 0, 0).setPosition(h.x, h.y, h.z);
    else {
      // Sie leuchtet ihr Holz an, je größer, desto mehr. Aus ist aus: Danach ist der Kopf gleich schwarz.
      const glut = l.unterwegs ? 0.35 : l.stufe === 3 ? smooth(0, 0.5, l.seit) * Math.min(1.25, 0.55 + 0.5 * l.kraft) : 0.7 * Math.exp(-Math.min(l.aus, 60) * 3);
      this.brand.leg(lage, l.rest, l.ruß, glut, Math.max(this.wasser.nass(i), this.eistees.tee.nass(i)));
      m.multiplyMatrices(lage, o.matrix.makeScale(1, l.rest, 1));
    }
    forest.ersetzt(nr, m);
    if (l.schild === Infinity) return;
    const x = h.x + Math.sin(l.schildRy) * 1.05, z = h.z + Math.cos(l.schildRy) * 1.05, auf = smooth(0, 0.35, l.schild), wippt = 0.12 * Math.sin(l.schild * 11) * Math.exp(-l.schild * 2.2);
    o.position.set(x, floorAt(x, z), z);
    o.rotation.set(0, l.schildRy, wippt);
    o.scale.setScalar(Math.max(0.01, auf) * 1.15);
    o.updateMatrix();
    this.leg(netze.schild, o.matrix);
  }
  /** Die Flamme als kleine Figur: wie groß sie ist, wohin sie sich duckt und was für ein Gesicht sie macht. Sie wurzelt am Kopf und fällt in sich zusammen, sobald sie aus ist. `schwebt`: Der Kerzenlöscher ist über ihr. */
  private lebt(i: number, l: Lage, t: number, dt: number, calm: boolean, auge: THREE.Vector3, flammen: Flamme[], schwebt: boolean): void {
    const h = hölzer()[i]!, w = this.wurzel(i), ruhig = calm ? 0.15 : 1, a = t * 5 + i * 2.1, klein = l.stufe === 3 ? 1 : 1 - smooth(0, ERLISCHT, l.aus), dx = auge.x - w.x, dz = auge.z - w.z, eben = Math.hypot(dx, dz) || 1, weit = Math.hypot(eben, auge.y - w.y);
    // Sie springt auf und lodert kurz höher. Bei ruhiger Bewegung wächst sie nur langsam.
    const auf = klein < 1 ? klein : calm ? smooth(0, 1.6, l.seit) : smooth(0, 0.35, l.seit) * (1 + 0.3 * Math.exp(-l.seit * 3) * Math.sin(l.seit * 14));
    const duck = l.duckt > -0.2 && l.duckt < 0.8 ? während(l.duckt, -0.2, 0.8, 0.2) : 0, seite = l.seite % 2 ? 1 : -1, bebt = l.getroffen < 0.5 ? Math.sin(l.getroffen * 34) * (1 - l.getroffen * 2) * ruhig : 0;
    const lodert = l.lodert < 1.2 ? Math.exp(-l.lodert * 2.5) : 0;
    const hüpft = l.stufe === 3 && !l.stelltSich && l.duckt > 0.9 && l.duckt < 1.8 ? Math.abs(Math.sin((l.duckt - 0.9) * 7)) * ruhig : 0;
    const atmet = l.stelltSich ? 0.05 * Math.sin(t * 2.6) : ruhig * (0.05 * Math.sin(a) + 0.03 * Math.sin(a * 2.3 + 1));
    let kraft = l.kraft * auf;
    // Das Wasser drückt sie weg, und dort, wo es trifft, fehlt ihr etwas.
    const hier = l.gehoben > 0.1 ? undefined : this.wasser.treffer.get(i) ?? this.eistees.tee.treffer.get(i), gast = this.eistees.gäste.get(i), schnee = this.schnee.verschneit.get(i), haube = schnee?.haube ?? 0, d = this.druck.get(i) ?? { x: 0, z: 0, wie: 0 };
    if (hier) d.x = hier.vx, d.z = hier.vz;
    d.wie = damp(d.wie, hier ? 1 : 0, hier ? 9 : 4, dt);
    if (d.wie > 0.01) this.druck.set(i, d);
    else this.druck.delete(i);
    // Im Schnee steckt sie fest, und nur ihre Spitze schaut heraus.
    kraft = lerp(kraft, Math.min(kraft, IM_SCHNEE), haube);
    const platzt = schnee?.geniest != null ? Math.exp(-schnee.geniest * 3) : 0;
    const quer = (1 - haube) * (seite * duck * 1.25 + bebt * 0.28 + ruhig * 0.08 * Math.sin(a * 0.45)), rx = dz / eben, rz = -dx / eben, hoch = HÖHE(kraft);
    // Zum Strohhalm beugt sie sich hin. Beim Schluckauf hüpft sie.
    const zumHalm = (gast?.trinkt ?? 0) * 0.22, hickst = hicks(gast) * (calm ? 0.3 : 1);
    const fort = this.eimer.fort.get(i), kreist = this.eimer.schwindlig.get(i) ?? null, taumelt = kreist === null ? 0 : (1 - smooth(1.8, 3, kreist)) * (calm ? 0.3 : 1);
    if (fort) return this.fährt(i, fort, l, t, calm, weit, flammen);
    // Auf der Fontäne hüpft sie mit jedem Stoß.
    w.y += l.gehoben;
    const g = kreist !== null && taumelt > 0.05 ? { ...miene(i, l, t, duck), auge: 0.35 + 0.75 * Math.max(0, Math.sin(t * 8)), links: 0.35 + 0.75 * Math.max(0, -Math.sin(t * 8)), zu: false, mundX: 0.8, mundY: 0.5 + 0.2 * Math.sin(t * 5), lächelt: false, zunge: 0.6 } : miene(i, l, t, duck, gast, schnee, schwebt);
    flammen.push({
      x: w.x, y: w.y, z: w.z, s: h.s * klein, kraft, streck: (1 + atmet + (lodert * 0.3 + hüpft * 0.14) * (1 - haube) + platzt * 0.45 * ruhig + hickst * 0.3 + (gast?.trinkt ?? 0) * 0.03 * Math.sin(t * 9)) * (1 - 0.4 * duck), eigen: (i * 0.618) % 1, los: 0.7 * smooth(0, 0.5, l.gehoben),
      bx: (taumelt * 0.75 * Math.sin(t * 5.2) + quer * rx + d.x * d.wie * 0.5 + (gast?.x ?? 0) * zumHalm) * hoch * 0.6, bz: (taumelt * 0.75 * Math.cos(t * 5.2) + quer * rz + d.z * d.wie * 0.5 + (gast?.z ?? 0) * zumHalm) * hoch * 0.6, delle: Math.max(d.wie, l.getroffen < 0.5 ? 0.7 - l.getroffen * 1.4 : 0),
      augeL: g.links, augeR: g.auge, mundX: g.mundX, mundY: g.mundY, zu: g.zu ? 1 : 0, lächelt: g.lächelt ? 1 : 0, zunge: g.zunge, gesicht: 1 - smooth(NAH, FERN, weit),
    });
  }
  /** Unterwegs im Eimer: Erst freut sie sich diebisch, dann schaut sie einem ins Gesicht, und auf dem Rückweg wird ihr angst und bange. */
  private fährt(i: number, q: Ausflug, l: Lage, t: number, calm: boolean, weit: number, flammen: Flamme[]): void {
    const wackelt = (calm ? 0.05 : 0.22) * q.drin, a = t * 6 + i, buh = q.lugt !== null && q.lugt < 2.4, blinzelt = (t + i) % 1.9 < 0.5;
    const g = buh ? (q.lugt! < 0.5 ? { auge: 0.1, mundX: 0.8, mundY: 0.5, lächelt: 1, zunge: 0 } : { auge: 1.4, mundX: 1.3, mundY: 1.2, lächelt: 0, zunge: q.lugt! > 1.1 ? 1 : 0 })
      : q.entdeckt ? { auge: 1.4, mundX: 0.8, mundY: 0.9 + 0.3 * Math.sin(t * 13), lächelt: 0, zunge: 0 } : { auge: q.drin < 1 ? 1.3 : 1, mundX: 1.15, mundY: q.drin < 1 ? 1 : 0.75, lächelt: q.drin < 1 ? 0 : 1, zunge: 0 };
    if (q.s * q.da < 0.02) return;
    flammen.push({
      x: q.x, y: q.y, z: q.z, s: q.s * q.da, kraft: q.kraft * lerp(l.kraft, 1, q.drin), streck: 1 + 0.35 * (4 * q.drin * (1 - q.drin)) + 0.06 * Math.sin(t * 11), eigen: (i * 0.618) % 1, los: smooth(0, 0.2, q.drin) * (1 - smooth(0.8, 1, q.drin)),
      bx: Math.sin(a) * wackelt, bz: Math.cos(a * 0.7) * wackelt, delle: 0, augeL: !q.entdeckt && blinzelt && q.drin === 1 ? 0.12 : g.auge, augeR: g.auge, mundX: g.mundX, mundY: g.mundY, zu: 0, lächelt: g.lächelt, zunge: g.zunge, gesicht: 1 - smooth(NAH * 0.6, FERN * 0.7, weit),
    });
  }
  /** Heruntergestupst: Sie überschlägt sich im Bogen, bleibt auf der Seite im Schnee liegen und versinkt. Bei ruhiger Bewegung verschwindet sie auf dem Kopf. */
  private segelt(i: number, { stups, landet, hüpft, rest }: Lage, k: Spot, calm: boolean): void {
    const n = this.netze.mütze, t = stups!, { o } = this, { s } = hölzer()[i]!, da = 1.03 * (calm ? 1 - smooth(0, 0.7, t) : 1);
    if (!landet || da < 0.02) return;
    n.setColorAt(n.count, BUNT[(i * 7) % BUNT.length]!);
    if (calm) return this.setze(n, i, rest, da);
    // Sie beginnt genau dort, wo sie eben noch saß, auch mitten im Hüpfer.
    const u = clamp(t / FLUG), v = this.wurzel(i), p = mützenbahn(k, landet, u), sinkt = smooth(FLUG + LIEGT, FLUG + LIEGT + VERSINKT, t), quer = Math.atan2(landet.x - k.x, landet.z - k.z), mitte = 0.35 * s;
    v.set(p.x + (v.x - k.x) * (1 - u), p.y + (v.y - k.y + 1.1 * s * hüpfer(hüpft - t)) * (1 - u) + mitte - sinkt * s, p.z + (v.z - k.z) * (1 - u));
    o.quaternion.setFromAxisAngle(this.achse.set(Math.cos(quer), 0, -Math.sin(quer)), u * (Math.PI * 2 + 1.3));
    o.scale.setScalar(s * da * (1 - 0.5 * sinkt));
    o.position.set(0, -OBEN - 0.35, 0).multiply(o.scale).applyQuaternion(o.quaternion).add(v);
    o.updateMatrix();
    this.kurz = 1;
    this.leg(n, o.matrix);
  }
  /** Fliegt aus der Hand hinauf, plumpst auf den Kopf und schmilzt nach Minuten wieder fort. */
  private mützt(i: number, { mütze: t, her, rest, ruß }: Lage, k: Spot, hüpft: number, calm: boolean): void {
    const n = this.netze.mütze, nr = n.count, geht = smooth(240, 236, t!), plumps = t! >= 0 && t! < 0.5 && !calm ? 1 - 0.25 * Math.sin((t! / 0.5) * Math.PI * 2) * (1 - t! / 0.5) : 1;
    n.setColorAt(nr, BUNT[(i * 7) % BUNT.length]!);
    if (t! >= 0 || !her) {
      // Beim Aufplumpsen staucht sie sich vom Rand her: Oben bliebe sonst der Kopf nicht darunter.
      this.setze(n, i, rest, 1.03 * Math.max(0.01, t! < 0 ? 1 + t! / WURF : geht), plumps, hüpft * 1.1 + 0.65 * Math.max(0, 1 - plumps), hüpft * 3, ruß);
      return;
    }
    // Waagerecht ist sie zuerst da: Sie fällt von oben auf den Kopf und nicht durch ihn hindurch.
    const u = 1 + t! / WURF, q = Math.max(0, 1 - u * 1.3), b = 4 * u * (1 - u) * 2.4;
    this.setze(n, i, rest, 1.03, 1, 0, calm ? 0 : u * 9, ruß * u);
    // Der Weg vom Werfer zum Kopf, in der Welt
    n.getMatrixAt(nr, this.m);
    this.m.elements[12]! += (her.x - k.x) * q;
    this.m.elements[13]! += (her.y - k.y) * q + b;
    this.m.elements[14]! += (her.z - k.z) * q;
    n.setMatrixAt(nr, this.m);
  }
}
/** Dreimal hickst sie: 0…1 */
const hicks = (g: Gast | undefined): number => (g?.hicks == null ? 0 : Math.max(...[0.15, 0.85, 1.75].map((a) => während(g.hicks!, a, a + 0.32, 0.12))));
/** Was sie gerade denkt */
function miene(i: number, l: Lage, t: number, duck: number, gast?: Gast, schnee?: Eingeschneit, schwebt = false): Miene {
  const g: Miene = { auge: 1, links: 1, zu: false, mundX: 1, mundY: 0.75, lächelt: true, zunge: 0 }, zu = (): void => void ((g.zu = true), (g.auge = g.links = 0));
  // Ab und zu blinzelt sie.
  if ((t + i * 1.37) % 3.4 < 0.13) g.auge = g.links = 0.1;
  // Etwas Großes schwebt über ihr.
  if (schwebt) return { ...g, auge: 1.4, links: 1.4, mundX: 0.55, mundY: 0.7, lächelt: false };
  if (schnee?.geniest != null && schnee.geniest < 4.5) {
    // Hatschi! Erst erschrickt sie selbst, dann sieht sie, wen es getroffen hat, und lacht.
    if (schnee.geniest < 0.35) return { ...g, auge: 0.1, links: 0.1, mundX: 1.3, mundY: 1.4, lächelt: false };
    if (schnee.geniest < 1.3) return { ...g, auge: 1.4, links: 1.4, mundX: 0.55, mundY: 0.6, lächelt: false };
    if (t % 1.4 < 1) zu();
    return { ...g, mundX: 1.3, mundY: 1.05 + 0.2 * Math.sin(t * 14), lächelt: false };
  }
  if (schnee && schnee.haube > 0.5) {
    if (schnee.zu > 0.5) return zu(), g;
    // Ha… ha… Die Augen werden schmal, der Mund bei jedem Mal größer.
    if (schnee.juckt > 0.05) { const ha = Math.max(0, Math.sin(t * 5.2)); return { ...g, auge: 0.4 - 0.25 * ha, links: 0.4 - 0.25 * ha, mundX: 0.7 + 0.35 * ha, mundY: 0.35 + 1.1 * ha, lächelt: false }; }
    if (l.winzig) return { ...g, auge: 0.7, links: 0.7 };
    // Sehr stolz: große Augen, dann genüsslich zu
    if (l.seit % 4.2 < 1.5) return zu(), g;
    return { ...g, auge: 1.2, links: 1.2 };
  }
  // Juchhu! Sie reitet auf dem Wasser und kneift vor Vergnügen die Augen zu.
  if (l.gehoben > 0.05) { if (t % 1.3 < 0.6) zu(); else g.auge = g.links = 1.35; return { ...g, mundX: 1.4, mundY: 1.15 + 0.2 * Math.sin(t * 13), lächelt: false }; }
  if (l.stelltSich) {
    // Tut, als schliefe sie. Mit einem Auge schaut sie, ob man es glaubt.
    zu();
    if (l.getroffen > 1.05 && l.getroffen < 1.75) g.auge = 1;
    return g;
  }
  // Am Strohhalm macht sie die Augen genüsslich zu, zwischendurch schaut sie, wie viel noch da ist.
  if (gast && gast.trinkt > 0.3) { if (t % 3.1 < 2.1) zu(); return { ...g, mundX: 0.42, mundY: 0.42 + 0.08 * Math.sin(t * 9), lächelt: false }; }
  if (gast?.hicks != null && gast.hicks < 2.3) return hicks(gast) > 0.1 ? { ...g, auge: 1.4, links: 1.4, mundX: 0.7, mundY: 0.9, lächelt: false } : { ...g, auge: 1.1, links: 1.1, mundX: 0.7 };
  if (duck > 0.05) return { ...g, auge: 0.2, links: 0.2, mundX: 0.8, mundY: 0.4, lächelt: false };
  if (l.lodert < 1.4) return { ...g, auge: 1.4, links: 1.4, mundX: 1.35, mundY: 1.25, lächelt: false };
  if (l.getroffen < 0.45) return { ...g, auge: 0.2, links: 0.2, mundX: 0.55, mundY: 0.7, lächelt: false };
  // Daneben! Sie streckt die Zunge heraus.
  if (l.duckt < 2.4) return { ...g, links: 0.12, mundX: 1.05, mundY: 0.6, lächelt: false, zunge: während(l.duckt, 0.8, 2.4) };
  if (l.winzig) return { ...g, auge: 1.25, links: 1.25, mundX: 0.45, mundY: 0.45, lächelt: false };
  // Sonst lacht sie, und alle paar Sekunden neckt sie den, der zuschaut.
  const neckt = während((t + i * 2.3) % 6.5, 4.6, 6.2);
  if (l.seit > 1.2 && neckt > 0.02) return { ...g, mundX: 1.05, mundY: 0.6, lächelt: false, zunge: neckt };
  return l.seit < 1.2 || (t + i) % 5 < 1.6 ? { ...g, mundX: 1.15, mundY: 0.95, lächelt: false } : g;
}
