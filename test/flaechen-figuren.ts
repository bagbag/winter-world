/** Was weder fährt noch zu einem Ort gehört: Menschen, Tiere, was sie tragen, Bäume, das Zimmer um den Tisch, der Himmel und die kleinen Schauspiele */
import * as THREE from 'three';
import './wechsel-ansicht.ts';
import { netze, teileVon, type Teil } from './flaechen.ts';

const { Geo } = await import('../src/view/geo.ts');
const { CAST, JOBS, outfitOf } = await import('../src/view/folk/outfit.ts');
const { dress } = await import('../src/view/folk/wardrobe.ts');
const { furnish } = await import('../src/view/folk/beasts.ts');
const { GEAR, ITEMS } = await import('../src/view/folk/items.ts');
const { FLORA } = await import('../src/view/flora/spread.ts');
const { World } = await import('../src/sim/world.ts');
const { ELF_SHAPES, TALLER, putElf } = await import('../src/view/workshop-crew.ts');
const { TOY_SHAPES } = await import('../src/view/workshop-toys.ts');
const { Room } = await import('../src/view/room.ts');
const { Sky } = await import('../src/view/sky.ts');
const { Szenen } = await import('../src/view/szenen.ts');

/** Ab hier zeichnet `FolkView` die mittlere Fassung */
const SICHT = [[0, 20], [6, Infinity]] as const;
/** Jedes für sich, weit genug auseinander */
const reihe = (l: readonly (readonly [name: string, draw: (at: THREE.Matrix4) => Teil[]])[]): Teil[] =>
  l.flatMap(([name, draw], i) => draw(new THREE.Matrix4().makeTranslation((i % 20) * 12, 0, Math.floor(i / 20) * 12)).map((t) => Object.assign(t, { wo: name })));
const netz = (g: THREE.BufferGeometry, at: THREE.Matrix4): Teil[] => {
  const m = new THREE.Mesh(g);
  m.applyMatrix4(at);
  return netze(m, '');
};
const dinge = (l: Readonly<Record<string, (g: InstanceType<typeof Geo>) => void>>) => Object.entries(l).map(([name, draw]) => [name, (at: THREE.Matrix4) => {
  const g = new Geo();
  g.snow = 0;
  draw(g);
  return teileVon(g.parts, name, 'welt', at);
}] as const);

const TIERE = ['hund', 'dackel', 'spitz', 'katze', 'reh', 'hirsch', 'fuchs', 'pferd', 'schaf', 'bommelschaf', 'ziege', 'vogel'] as const;
const welt = new World();
/** Alle, die in der Welt herumlaufen, dazu jede Rolle und jeder Beruf */
const leute = new Map([...[...Object.keys(CAST), ...Object.keys(JOBS)].map((n) => [n, outfitOf(n)] as const), ...welt.people.list.map((p) => [p.name, outfitOf(p.name, { kid: p.kind === 'kind', coat: p.coat, hat: p.hat })] as const)]);
export const figuren = (d: 0 | 1): Teil[] => {
  const alle = reihe([
    ...[...leute].map(([n, o]) => [n, (at: THREE.Matrix4) => netz(dress(o, d), at)] as const),
    ...TIERE.map((k) => [k, (at: THREE.Matrix4) => netz(furnish(k, undefined, d), at)] as const),
  ]);
  return alle.map((t) => Object.assign(t, { sicht: SICHT[d] }));
};
/** Die Wichtel der Geschenkefabrik, aus Einzelteilen zusammengestellt */
export const wichtel = (): Teil[] => reihe(welt.workshop.elves.map((e, i) => [`wichtel ${i}`, (at: THREE.Matrix4) => {
  const out: Teil[] = [], heim = new THREE.Matrix4().makeTranslation(-e.x, -e.y, -e.z);
  putElf({ put: (name: string, m: THREE.Matrix4, tint?: THREE.Color) => {
    const g = new Geo();
    g.snow = 0.25;
    ELF_SHAPES[name]!(g);
    out.push(...teileVon(g.parts, '', 'welt', new THREE.Matrix4().multiplyMatrices(at, heim).multiply(m), tint));
  } } as Parameters<typeof putElf>[0], e, 0, false, TALLER);
  return out;
}] as const));
export const mitgebracht = (): Teil[] => reihe(dinge({ ...Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, v.make])), ...GEAR, ...TOY_SHAPES }));
/** Alle Baumarten, aus der Nähe und aus mittlerer Entfernung */
export const bäume = (level: 0 | 1): Teil[] => reihe(Object.entries(FLORA).map(([name, draw]) => [name, (at: THREE.Matrix4) => {
  const g = new Geo();
  draw(g, level);
  return teileVon(g.parts, name, 'welt', at);
}] as const));
/** Die Kamera bleibt zwischen den Wänden und sinkt am Meer nicht tiefer als bis unter die Tischkante. */
export const AUGEN = new THREE.Box3(new THREE.Vector3(-620, -10, -400), new THREE.Vector3(620, 260, 540));
/** Der Kater ist ein bewegtes Netz mit Knochen; seine Ruhestellung sieht niemand. */
const knochen = (o: THREE.Object3D): boolean => o instanceof THREE.SkinnedMesh || o instanceof THREE.Bone;
export const zimmer = (): Teil[] => netze(new Room('hoch').group, 'zimmer', knochen);
/** Ballon, Schlitten und was sonst fliegt, starten alle im Ursprung; vom Ballonkorb ist nur die Außen- oder die Innenansicht da. */
export const himmel = (): Teil[] => {
  const sky = new Sky([]), [ballon] = sky.group.children.filter((o) => o.children.length > 3), [außen, gäste, innen] = ballon!.children.slice(-3);
  außen!.visible = gäste!.visible = innen!.visible = false;
  return reihe([...sky.group.children].map((o, i) => [`himmel ${i}`, (at: THREE.Matrix4) => {
    o.removeFromParent();
    o.applyMatrix4(at);
    return netze(o, '');
  }] as const));
};
/** Von den Schauspielen ist immer höchstens eines zu sehen. */
export const schauspiele = (): Teil[] => reihe([...new Szenen().group.children].map((o, i) => [`schauspiel ${i}`, (at: THREE.Matrix4) => {
  o.visible = true;
  o.removeFromParent();
  // Die Papierflieger stehen vor dem Abflug alle ineinander; einer genügt.
  if (o instanceof THREE.InstancedMesh) o.count = 1;
  o.applyMatrix4(at);
  return netze(o, '');
}] as const));
