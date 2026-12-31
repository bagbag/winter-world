import * as THREE from 'three';
import { clamp } from '../../core/math.ts';
import { beimWechsel, t } from '../../sprache/index.ts';
import { Geo } from '../geo.ts';
import type { Interiors } from '../interior.ts';
import { matMoving } from '../material.ts';
import { roehren } from '../table/roehren.ts';
import { Glass } from './glass.ts';
import { letters, rod } from '../rolling/kit.ts';
import type { InteriorPlan } from '../../regions/contract.ts';
import type { Cabin, Schein, Mirrored, Stop } from './types.ts';

/** Der Wagen, in dem man gerade sitzt */
export type Ridden = { readonly frame: THREE.Matrix4; readonly cabin: Cabin | undefined; readonly folk: readonly Mirrored[]; readonly stop: Stop | undefined };
/** So viele Sekunden braucht der Wagen durchs Portal. */
const FADE = 0.6;
const inTunnel = (x: number, z: number): boolean => roehren.some(({ path, von, bis }) => {
  const q = path.nearest(x, z);
  return q.d < 1.5 && q.s > von && q.s < bis;
});
type Built = { readonly group: THREE.Group; readonly glass: Glass; readonly room: number; readonly board: THREE.Mesh; /** Was darauf steht */ says: string };
/** Holztafel an zwei Ketten: oben klein, ob man fährt oder da ist, darunter groß der Halt */
function sign(g: Geo, boards: Cabin['boards'], { name, here, ruf }: Stop): void {
  for (const [x, y, z] of boards) g.at(x, y, z, 0, () => {
    g.box(0.28, 0.084, 0.012, 0, -0.042, 0, 0x2f4d3c, { stuff: 'holz' });
    for (const s of [-1, 1]) {
      g.box(0.29, 0.007, 0.017, 0, s * 0.042 - 0.0035, 0, 0xc9983f, { stuff: 'metall' });
      g.box(0.007, 0.091, 0.017, s * 0.142, -0.0455, 0, 0xc9983f, { stuff: 'metall' });
      rod(g, [s * 0.11, 0.04, 0], [s * 0.11, 0.14, 0], 0.003, 0xc9983f, { stuff: 'metall' });
      g.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
        letters(g, t(here ? 'Wir halten hier' : ruf ? 'Wir halten gleich' : 'Nächster Halt').toUpperCase(), 0, 0.026, 0.008, 0.012, 0, ruf ? 0xffb0a0 : 0xe9d9a8, ruf ? { glow: 0.8 } : {}, 1, 0.255);
        // Zwei rote Lampen: Der Fahrer weiß Bescheid.
        if (ruf) for (const k of [-1, 1]) g.ball(0.011, k * 0.122, 0.028, 0.008, 0xff3b28, { glow: 2 }, 8);
        letters(g, t(name).toUpperCase(), 0, -0.011, 0.008, 0.034, 0, 0xfff4d6, {}, 1, 0.255);
      });
    }
  });
}

/** Innenräume zum Mitfahren. Gebaut wird einer erst, wenn man einsteigt, und zu sehen ist nur der eigene. */
export class CabinView {
  readonly group = new THREE.Group();
  private readonly rooms: Interiors;
  private readonly built = new Map<Cabin, Built>();
  private now: Built | null = null;
  private dark = 0;
  /** Licht eines offenen Platzes. Es gilt für das nächste Bild, wie `Stage.guests`. */
  schein: Schein | null = null;
  private readonly scheine = new Map<InteriorPlan, number>();

  constructor(rooms: Interiors) {
    this.rooms = rooms;
    // Nie zu sehen: An dieser Scheibe übersetzt `Engine` den Shader, sonst stockte das Bild beim ersten Einsteigen.
    const { mesh } = new Glass({ panes: [{ x: 0, y: 0, z: 0, w: 1, h: 1 }], blocks: [], walls: { low: 0, high: 0, sill: 0 }, room: { box: { x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 1 }, lights: [] } });
    mesh.visible = false;
    this.group.add(mesh);
  }
  /** Vor `Interiors.update`, denn der Raum fährt mit. */
  update(r: Ridden | null, dt: number): void {
    const next = r?.cabin ? this.get(r.cabin) : null;
    if (next !== this.now) {
      if (this.now) this.group.remove(this.now.group);
      if (next) this.group.add(next.group);
      this.now = next;
    }
    const { schein } = this;
    this.schein = null;
    if (!next || !r) {
      if (!schein) return this.rooms.carry(null);
      let q = this.scheine.get(schein.plan);
      if (q === undefined) this.scheine.set(schein.plan, (q = this.rooms.add([schein.plan], -1)));
      return this.rooms.carry({ q, frame: schein.frame, dark: 0, power: undefined });
    }
    const under = inTunnel(r.frame.elements[12]!, r.frame.elements[14]!);
    this.dark = clamp(this.dark + (under ? dt : -dt) / FADE);
    this.rooms.carry({ q: next.room, frame: r.frame, dark: this.dark, power: r.cabin!.power });
    next.group.matrix.copy(r.frame);
    next.glass.show(r.folk);
    next.board.visible = !!r.stop;
    if (r.stop) {
      const says = `${t(r.stop.here ? 'Wir halten hier' : 'Nächster Halt')}/${t(r.stop.name)}/${!!r.stop.ruf}`;
      if (says !== next.says) {
        next.says = says;
        const g = new Geo();
        sign(g, r.cabin!.boards, r.stop);
        for (const p of g.parts) Object.assign(p, { q: next.room, snow: 0 });
        next.board.geometry.dispose();
        next.board.geometry = g.form();
      }
    }
  }
  private get(c: Cabin): Built {
    let b = this.built.get(c);
    if (b) return b;
    const room = this.rooms.add([c.room], -1), glass = new Glass(c), group = new THREE.Group();
    const draw = (): Geo => {
      const g = new Geo();
      c.draw(g);
      for (const p of g.parts) Object.assign(p, { q: room, snow: 0 });
      return g;
    };
    const g = draw();
    this.rooms.fill(g.parts);
    // Schatten wirft schon der Kasten, wie man ihn von außen sieht.
    const mesh = g.mesh(matMoving, false);
    mesh.frustumCulled = false;
    beimWechsel(() => {
      mesh.geometry.dispose();
      mesh.geometry = draw().form();
    });
    const board = new THREE.Mesh(new THREE.BufferGeometry(), matMoving);
    board.frustumCulled = false;
    board.receiveShadow = true;
    group.add(mesh, board, glass.mesh);
    group.matrixAutoUpdate = false;
    this.built.set(c, (b = { group, glass, room, board, says: '' }));
    return b;
  }
}
