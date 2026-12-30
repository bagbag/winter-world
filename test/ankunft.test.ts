import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Insets, Place, PlaceId, Umriss } from '../src/contract.ts';
import type { Eye, Scene } from '../src/regions/contract.ts';
import { alsNetz, areal, world as w, type Bewegt } from './freiraum-welt.ts';

/**
 * Wer irgendwohin reist, sieht dort die Hauptsache: ganz im freien Teil des Bilds, und nichts steht davor.
 * Gereist wird mit demselben Befehl wie auf der Karte. Gepeilt wird an den gebauten Körpern, denn in den einfachen der Kamera kann genau das fehlen, was stört.
 */
const { plots } = await import('../src/regions/all-plots.ts');
const { makeRng } = await import('../src/core/math.ts');
const { Director, makeShots } = await import('../src/film.ts');
const { Session } = await import('../src/session.ts');
const { Shown } = await import('../src/shown.ts');
const { SimPort } = await import('../src/sim/port.ts');
const { citySetting } = await import('../src/view/camera/city.ts');
const { FilmGuard } = await import('../src/view/camera/film-guard.ts');
const { unverdeckt } = await import('../src/view/camera/rahmen.ts');
const { CameraRig } = await import('../src/view/camera/rig.ts');
const { heightAt, houses } = await import('../src/world/layout.ts');
const { winkel } = await import('../src/folge/erzaehler.ts');
Object.assign(globalThis, { window: new EventTarget(), addEventListener: () => {} });
const canvas = Object.assign(new EventTarget(), { style: {} }) as unknown as HTMLCanvasElement;

/** Hier zielt die Kamera auf den Ort selbst: vor der Schnittwand der Fabrik, als Nahaufnahme im Klub, wo der Ort seinen Blick von Hand gewählt hat, und am Rahmen, wo die große Katze Platz braucht. */
const OHNE = new Set<PlaceId>(['ort:klub', 'ort:werkstatt', 'ort:span', 'ort:schublade', 'ort:keks', 'ort:pinsel']);
/** Steht nicht in den Netzen der Areale: Der Schneemann wächst erst, die anderen bewegen sich und entstehen im Bild. */
const WÄCHST = new Set<PlaceId>(['ort:schneemann', 'ort:hafen', 'ort:grosser-zirkel', 'ort:klebebandrad', 'ort:zeichenstift', 'ort:taktgeber', 'ort:spulenhaus']);
/** Hier geht oben etwas anderes weiter: die Stadt über der Tischkante, die Masten der Seilbahn. */
const DARÜBER = new Set<PlaceId>(['ort:ersatzlager', 'ort:mauseloch', 'ort:bergdorf']);
const pult = { x: 385.6, y: -3.8, z: 33 }, shown = new Shown(w), set = citySetting(shown);
const port = new SimPort(shown, { touch: () => {}, puff: () => {} }, { panel: pult, levers: Array(5).fill(pult), view: set.view });
const orte = port.atlas.places.filter((p) => p.rank < 3 || !p.door), häuser = port.atlas.places.filter((p) => p.rank === 3 && p.door);
/** Bildgröße und was Leiste und Fahrkarte davon verdecken */
const BILDER = [{ b: 1280, h: 800, unten: 216 }, { b: 390, h: 844, unten: 119 }] as const;

function reise({ b, h, unten }: (typeof BILDER)[number]) {
  Object.assign(globalThis, { innerWidth: b, innerHeight: h });
  const rig = new CameraRig(new THREE.PerspectiveCamera(winkel(b / h), b / h, 0.3, 2500), set), view = new Session(canvas, shown, port, rig, new Director(makeShots(), new FilmGuard(set), makeRng(7)), [], { seat: () => null, front: () => null, both: () => true });
  view.setup({ autoFilm: false, blur: 'dezent' }, false);
  rig.resize(b, h);
  const rand = (bottom: number): Insets => ({ top: 0, right: 0, bottom, left: 0 }), warte = (sec: number): void => { for (let t = 0; t < sec; t += 1 / 5) view.update(1 / 5); };
  return { rig, view, warte, nach: (to: PlaceId) => {
    view.insets(rand(90));
    view.order({ kind: 'reisen', to });
    warte(0.4);
    // Die Fahrkarte geht erst auf, wenn die Kamera schon fliegt.
    view.insets(rand(unten));
    warte(6);
    rig.cam.updateMatrixWorld();
    return rig;
  } };
}
const ecken = (u: Umriss): THREE.Vector3[] => [-1, 1].flatMap((a) => [u.y0, u.y1].flatMap((y) => [-1, 1].map((b) => new THREE.Vector3((a * u.w) / 2, 0, (b * u.d) / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), u.ry).add(new THREE.Vector3(u.x, y, u.z)))));

type Bau = { readonly fest: readonly { readonly m: THREE.Mesh; readonly box: THREE.Box3 }[]; readonly bewegt: Bewegt };
const gebaut = new Map<string, Bau>(), kasten = (m: THREE.Mesh): THREE.Box3 => (m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!)).clone().applyMatrix4(m.matrixWorld);
const regionen = new Map<string, Scene & { readonly districts?: Readonly<Record<string, Scene>> }>();
for (const region of new Set(plots.map((p) => p.id.split('/')[0]!))) regionen.set(region, (await import(`../src/regions/${region}/build.ts`)).scene);
function bau(id: string): Bau {
  let b = gebaut.get(id);
  if (!b) {
    const region = regionen.get(id.split('/')[0]!)!, bewegt: Bewegt = { view: null, teile: [] };
    gebaut.set(id, (b = { fest: areal(id, id.includes('/') ? region.districts![id]! : region, undefined, bewegt).map((t) => { const m = alsNetz(t); return { m, box: kasten(m) }; }), bewegt }));
  }
  return b;
}
/** Alles Gebaute, das in diesen Raum ragt, auch Bewegtes, wie es gerade steht */
function* körper(raum: THREE.Box3, cam: THREE.PerspectiveCamera): Generator<{ m: THREE.Mesh; box: THREE.Box3 }> {
  const eye: Eye = { x: cam.position.x, y: cam.position.y, z: cam.position.z, distance: 5, calm: false, camera: cam };
  for (const id of new Set([...regionen.keys(), ...plots.map((p) => p.id)])) {
    if (id.includes('/') && !plots.find((p) => p.id === id)!.ground.some((g) => raum.max.x > g.x0 - 20 && raum.min.x < g.x1 + 20 && raum.max.z > g.z0 - 20 && raum.min.z < g.z1 + 20)) continue;
    const { fest, bewegt } = bau(id);
    yield* fest.filter(({ box }) => box.intersectsBox(raum));
    bewegt.view?.update?.(w, 60, eye);
    const alle = [...bewegt.teile, ...(bewegt.view?.group ? [bewegt.view.group] : [])];
    for (const o of alle) if (!o.parent) o.updateMatrixWorld(true);
    for (const o of alle) {
      let da = true;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) da &&= q.visible;
      const netze: THREE.Mesh[] = [];
      if (da) o.traverseVisible((m) => { if (m instanceof THREE.Mesh && !(m instanceof THREE.InstancedMesh)) netze.push(m); });
      for (const m of netze) { const box = kasten(m); if (box.intersectsBox(raum)) yield { m, box }; }
    }
  }
}
/** Welcher Teil der Hauptsache hinter etwas liegt. Was dicht an ihr steht, gehört dazu. */
function verstellt(u: Umriss, cam: THREE.PerspectiveCamera): number {
  const auge = cam.position, um = new THREE.Box3().setFromPoints(ecken(u)).expandByScalar(2), netze = [...körper(new THREE.Box3().setFromPoints([auge, ...ecken(u)]), cam)].map(({ m }) => m), strahl = new THREE.Raycaster(), ein = new THREE.Vector3();
  let zu = 0, alle = 0;
  for (const a of [-0.8, -0.4, 0, 0.4, 0.8]) for (const y of [0.15, 0.4, 0.65, 0.9]) {
    const ziel = new THREE.Vector3((a * u.w) / 2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), u.ry + (Math.abs(Math.sin(Math.atan2(auge.x - u.x, auge.z - u.z) - u.ry)) > 0.8 ? Math.PI / 2 : 0)).add(new THREE.Vector3(u.x, u.y0 + (u.y1 - u.y0) * y, u.z));
    strahl.set(auge, ziel.sub(auge).normalize());
    alle++;
    if (!strahl.ray.intersectBox(um, ein)) continue;
    strahl.far = auge.distanceTo(ein);
    if (strahl.intersectObjects(netze, false).length) zu++;
  }
  return zu / alle;
}

test('Jeder Ort der Karte nennt seine Hauptsache, oder es gibt einen Grund', () => {
  assert.deepEqual(port.atlas.places.filter((p) => !p.umriss && !OHNE.has(p.id)).map((p) => p.id), []);
});

test('Der Umriss passt zu dem, was dort gebaut ist: Er schneidet nichts oben ab und reicht nicht ins Leere', () => {
  const falsch: string[] = [], cam = new THREE.PerspectiveCamera(32, 1.6), P = new THREE.Vector3();
  for (const p of orte) {
    // Was auf dem Rahmen und im Zimmer liegt, baut kein Areal.
    if (!p.umriss || Math.abs(p.at.x) > 380 || Math.abs(p.at.z) > 240) continue;
    const u = p.umriss, raum = new THREE.Box3().setFromPoints(ecken(u)), innen = raum.clone().expandByVector(new THREE.Vector3(-0.1 * u.w, 0, -0.1 * u.d));
    raum.max.y = innen.max.y = 99;
    // Hügel und Berge baut das Gelände, gewöhnliche Häuser das Dorf.
    let mitte = -Infinity, rand = -Infinity;
    for (let a = -0.5; a <= 0.5; a += 0.05) for (let b = -0.5; b <= 0.5; b += 0.05) rand = Math.max(rand, heightAt(u.x + a * u.w, u.z + b * u.d));
    for (const h of houses) if (Math.abs(h.x - u.x) < u.w / 2 && Math.abs(h.z - u.z) < u.d / 2) rand = Math.max(rand, h.y + h.floors * 2 + 2.5);
    for (const { m, box } of körper(raum, cam)) {
      // Was erst über ihr beginnt, ein Seil oder ein Dach nebenan, gehört nicht dazu.
      if (box.max.y <= mitte || box.min.y > u.y1) continue;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        if (!raum.containsPoint(P.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld))) continue;
        rand = Math.max(rand, P.y);
        if (innen.containsPoint(P)) mitte = Math.max(mitte, P.y);
      }
    }
    if ((mitte > u.y1 + 1 && !DARÜBER.has(p.id)) || (rand < u.y1 - 2 && !WÄCHST.has(p.id))) falsch.push(`${p.id}: reicht bis ${mitte.toFixed(1)}, am Rand ${rand.toFixed(1)}, genannt ist ${u.y1}`);
  }
  assert.deepEqual(falsch, []);
});

for (const bild of BILDER) test(`Wer hinreist, sieht die Hauptsache groß, ganz und frei: ${bild.b} × ${bild.h}`, () => {
  const { nach } = reise(bild), falsch: string[] = [];
  for (const hour of [11, 21]) {
    w.hour = hour;
    w.step(1 / 30);
    for (const p of orte) {
      if (!p.umriss) continue;
      const rig = nach(p.id), { cam, shown: v } = rig, hoch = bild.b < bild.h, u = hoch ? { ...p.umriss, ...p.umriss.hochkant } : p.umriss, wo = `${p.id} um ${hour} Uhr`;
      // Hochkant ist manches zu breit: Dann bleibt es groß und ragt links und rechts gleich weit hinaus. Nennt der Ort dafür das Wichtigste, ist das ganz da.
      const zuBreit = hoch && !p.umriss.hochkant && rig.height > Math.min(58, 1.7 * p.framing.height);
      if (Math.abs(new THREE.Vector3(u.x, (u.y0 + u.y1) / 2, u.z).project(cam).x) > 0.15) falsch.push(`${wo}: steht nicht in der Mitte`);
      for (const e of ecken(u)) {
        const q = e.clone().project(cam), y = ((1 - q.y) / 2) * bild.h;
        if ((Math.abs(q.x) > 1 && !zuBreit) || y < 0 || y > bild.h - bild.unten) { falsch.push(`${wo}: ragt aus dem Bild (${q.x.toFixed(2)}, ${y.toFixed(0)})`); break; }
      }
      if (v.pitch > Math.max(0.86, p.framing.pitch + 0.01)) falsch.push(`${wo}: von oben (${v.pitch.toFixed(2)})`);
      const { x, y, z } = cam.position, frei = unverdeckt(set.sight, u, { x, y, z }), zu = verstellt(u, cam);
      if (frei < 0.7 || zu > 0.35) falsch.push(`${wo}: verdeckt (frei ${frei.toFixed(2)}, gebaut ${zu.toFixed(2)})`);
    }
  }
  assert.deepEqual(falsch, []);
});

/** Steht unter dem Dach des Kragenknopfs: Aus jeder Richtung, die zur Wahl steht, ist etwas davor. */
const UNTERM_DACH: ReadonlySet<Place['id']> = new Set(['ort:haus-streichholzwald-bude']);
test('Auch vor jedem gewöhnlichen Haus steht nichts, was es ganz verdeckt', () => {
  const { nach } = reise(BILDER[0]), falsch: string[] = [];
  for (const p of häuser) {
    const { x, y, z } = nach(p.id).cam.position, frei = p.umriss ? unverdeckt(set.sight, p.umriss, { x, y, z }) : 1;
    if (frei < 0.45 && !UNTERM_DACH.has(p.id)) falsch.push(`${p.id}: ${frei.toFixed(2)}`);
  }
  assert.deepEqual(falsch, []);
});

test('Wer dort die Kamera anfasst, behält sein Bild, und „Zurück“ führt genau dorthin zurück', () => {
  const { rig, view, warte, nach } = reise(BILDER[0]), da: Place['id'][] = ['ort:kirche', 'ort:salzlampe', 'ort:klebebandrad', 'ort:kante'];
  for (const id of da) {
    const auge = nach(id).cam.position.clone(), blick = rig.cam.quaternion.clone(), hier = { ...rig.shown };
    nach('ort:teich');
    view.order({ kind: 'zurück' });
    warte(6);
    assert.ok(rig.cam.position.distanceTo(auge) < 0.5, `${id}: Zurück führt woandershin`);
    rig.turn(0.0001, 0);
    warte(3);
    assert.ok(rig.cam.position.distanceTo(auge) < 1.5 && rig.cam.quaternion.angleTo(blick) < 0.03, `${id}: Das Bild springt, ${rig.cam.position.distanceTo(auge).toFixed(1)} weit; vorher ${JSON.stringify(hier)}`);
  }
});
