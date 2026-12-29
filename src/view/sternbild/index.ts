import * as THREE from 'three';
import { smooth } from '../../core/math.ts';
import type { Figur } from '../../sim/sternbilder.ts';
import { katze } from './katze.ts';
import { schaf } from './schaf.ts';
import { Stift, leuchtstoff, type Figurbild, type P } from './stift.ts';
import { zug } from './zug.ts';

/** Ein Sternbild als leuchtende Zeichnung, dasselbe im Fernrohr und groß am Himmel */
const BILDER: Readonly<Record<Figur, Figurbild>> = { katze, zug, schaf };
/** Orte der Sterne zum Antippen, in der Ebene der Zeichnung */
export const sterne = (figur: Figur): readonly P[] => BILDER[figur].sterne;

export class Sternbild {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly stift: Stift;
  /** Diese Figur steht schon am Himmel und ruht. */
  private ruht: Figur | null = null;
  constructor(ort: 'glas' | 'himmel') {
    this.stift = new Stift(ort);
    this.mesh = new THREE.Mesh(this.stift.geo, leuchtstoff(ort === 'glas'));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }
  /** Im Fernrohr: `an` je Stern in Sekunden (−1: noch nicht), `lebt`, seit wann es fertig ist (−1: noch nicht) */
  zeige(figur: Figur, an: readonly number[], lebt: number, zeit: number, calm: boolean): void {
    this.male(figur, an, lebt, zeit, calm);
    this.licht(1, zeit, calm);
  }
  /** Am Himmel: Neu gezeichnet wird nur, solange sich etwas rührt. */
  steht(figur: Figur, stark: number, zeit: number, calm: boolean): void {
    this.licht(stark, zeit, calm);
    const regt = BILDER[figur].regt(zeit, calm);
    if (stark <= 0.004 || (!regt && this.ruht === figur)) return;
    this.male(figur, ALLE, Infinity, zeit, calm);
    this.ruht = regt ? null : figur;
  }
  private licht(stark: number, zeit: number, calm: boolean): void {
    const { uStark, uZeit } = this.mesh.material.uniforms;
    uStark!.value = stark;
    uZeit!.value = calm ? 0 : zeit;
    this.mesh.visible = stark > 0.004;
  }
  private male(figur: Figur, an: readonly number[], lebt: number, zeit: number, calm: boolean): void {
    const s = this.stift, bild = BILDER[figur], wach = lebt < 0 ? 0 : smooth(0, 1.1, lebt);
    s.neu();
    const orte = bild.male(s, { g: an.map((t) => (t < 0 ? 0 : smooth(0, 0.8, t))), lebt, wach, zeit, calm });
    // Was noch fehlt, funkelt und lockt.
    orte.forEach((p, i) => {
      const t = an[i]!, puls = 0.5 + 0.5 * Math.sin(zeit * 2.6 + i * 1.9);
      if (t < 0) s.stern(p, 0.15 + (calm ? 0.02 : 0.045 * puls), 0.62 + 0.3 * puls);
      else s.stern(p, 0.16 + 0.2 * Math.max(0, 1 - t / 0.6) * smooth(0, 0.08, t), 1.05 + Math.max(0, 1 - t));
    });
    s.fertig();
  }
}
const ALLE = Array.from({ length: 8 }, () => 60);
