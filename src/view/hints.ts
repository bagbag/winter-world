import * as THREE from 'three';
import type { Ref, Spot } from '../contract.ts';

const MANY = 16;

/** Warme Ringe im Bild: um Hervorgehobenes und, auf Wunsch, um alles Messing. Gleich groß in jeder Entfernung. */
export class Hints {
  readonly group = new THREE.Group();
  private readonly rings: THREE.Sprite[] = [];
  private shown: readonly Ref[] = [];
  private left = 0;
  private time = 0;

  constructor() {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d')!;
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.arc(48, 48, 40, 0, Math.PI * 2);
    g.stroke();
    const map = new THREE.CanvasTexture(c);
    for (let i = 0; i < MANY; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: new THREE.Color(1.5, 0.95, 0.4), transparent: true, depthTest: false, depthWrite: false }));
      s.visible = false;
      s.renderOrder = 50;
      this.rings.push(s);
      this.group.add(s);
    }
  }
  reveal(refs: readonly Ref[], seconds: number): void {
    this.shown = refs.slice(0, MANY - 1);
    this.left = seconds;
  }
  update(dt: number, cam: THREE.PerspectiveCamera, marked: Ref | null, spot: (r: Ref) => Spot | null, calm: boolean): void {
    this.time += dt;
    this.left -= dt;
    const list = [...(marked ? [marked] : []), ...(this.left > 0 ? this.shown : [])], beat = calm ? 1 : 1 + Math.sin(this.time * 4) * 0.08;
    this.rings.forEach((s, i) => {
      const at = i < list.length ? spot(list[i]!) : null;
      s.visible = !!at;
      if (!at) return;
      s.position.set(at.x, at.y, at.z);
      // 44 Bildpunkte
      s.scale.setScalar(((44 / innerHeight) * 2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.position.distanceTo(s.position))) * beat);
      s.material.opacity = i || !marked ? Math.min(1, this.left * 2) : 1;
    });
  }
}
