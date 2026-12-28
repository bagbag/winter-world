import * as THREE from 'three';
import type { Ref, Spot } from '../contract.ts';

const MANY = 16, SPARKS = 6;
/** Sekunden von einem Aufblitzen zum nächsten und Dauer davon */
const EVERY = 6, GLINT = 0.9;

/** Warme Ringe und ein gelegentliches Aufblitzen im Bild: um Hervorgehobenes und, auf Wunsch, um alles Messing. Gleich groß in jeder Entfernung. */
export class Hints {
  readonly group = new THREE.Group();
  private readonly rings: THREE.Sprite[] = [];
  private shown: readonly Ref[] = [];
  /** Messing in Sicht, das ab und zu aufblitzt */
  private readonly sparks: THREE.Sprite[] = [];
  private brass: readonly Ref[] = [];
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
    const d = document.createElement('canvas');
    d.width = d.height = 64;
    const f = d.getContext('2d')!;
    f.fillStyle = '#fff';
    f.beginPath();
    for (let i = 0; i < 8; i++) f.lineTo(32 + Math.sin((i * Math.PI) / 4) * (i % 2 ? 4 : 30), 32 + Math.cos((i * Math.PI) / 4) * (i % 2 ? 4 : 30));
    f.fill();
    const glint = new THREE.CanvasTexture(d);
    for (let i = 0; i < SPARKS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glint, color: new THREE.Color(1.6, 1.25, 0.7), transparent: true, depthTest: false, depthWrite: false }));
      s.visible = false;
      this.sparks.push(s);
      this.group.add(s);
    }
  }
  reveal(refs: readonly Ref[], seconds: number): void {
    this.shown = refs.slice(0, MANY - 1);
    this.left = seconds;
  }
  /** Was gerade lockt; leer im Film und beim Fotografieren */
  lure(refs: readonly Ref[]): void {
    this.brass = refs;
  }
  update(dt: number, cam: THREE.PerspectiveCamera, marked: Ref | null, spot: (r: Ref) => Spot | null, calm: boolean): void {
    this.time += dt;
    this.left -= dt;
    const list = [...(marked ? [marked] : []), ...(this.left > 0 ? this.shown : [])], beat = calm ? 1 : 1 + Math.sin(this.time * 4) * 0.08;
    this.sparks.forEach((s, i) => {
      // Jedes blitzt für sich, bei ruhiger Bewegung nur als stiller, blasser Punkt.
      const at = i < this.brass.length ? spot(this.brass[i]!) : null, u = ((this.time + i * 1.7) % EVERY) / GLINT, k = calm ? 0.35 : u < 1 ? Math.sin(u * Math.PI) : 0;
      s.visible = !!at && k > 0.01;
      if (!at || !s.visible) return;
      s.position.set(at.x, at.y, at.z);
      s.scale.setScalar((((calm ? 12 : 26) * k) / innerHeight) * 2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.position.distanceTo(s.position)));
      s.material.opacity = k;
      s.material.rotation = calm ? 0 : u * 0.8;
    });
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
