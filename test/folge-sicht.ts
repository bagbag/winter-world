import * as THREE from 'three';
import type { Eye, Scene } from '../src/regions/contract.ts';
import type { Figur } from '../src/folge/typen.ts';
import type { World } from '../src/sim/world.ts';
import { alsNetz, areal, type Bewegt } from './freiraum-welt.ts';

const { plots } = await import('../src/regions/all-plots.ts');

/** Was so nah an der Figur ist, gehört zu ihr: Hut, Koffer, Ruder, und bei der Maus, die ihr Areal selbst baut, der eigene Kopf. In Teilen ihrer Größe */
const BEI_IHR = 0.5;
/** Gesicht und Brust als Raster: quer und hoch, in Teilen ihrer Größe */
const QUER = [-0.1, 0, 0.1], HOCH = [0.5, 0.62, 0.74, 0.86];
/** Ein Areal samt dem, was sich darin bewegt */
type Bau = { readonly fest: readonly { readonly m: THREE.Mesh; readonly box: THREE.Box3 }[]; readonly bewegt: Bewegt };
const gebaut = new Map<string, Bau>();
const kasten = (m: THREE.Mesh): THREE.Box3 => (m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!)).clone().applyMatrix4(m.matrixWorld);
const regionen = new Map<string, Scene & { readonly districts?: Readonly<Record<string, Scene>> }>();
for (const region of new Set(plots.map((p) => p.id.split('/')[0]!))) regionen.set(region, (await import(`../src/regions/${region}/build.ts`)).scene);
function bau(id: string): Bau {
  let b = gebaut.get(id);
  if (!b) {
    const region = regionen.get(id.split('/')[0]!)!, bewegt: Bewegt = { view: null, teile: [] };
    const fest = areal(id, id.includes('/') ? region.districts![id]! : region, undefined, bewegt).map((t) => { const m = alsNetz(t); return { m, box: kasten(m) }; });
    gebaut.set(id, (b = { fest, bewegt }));
  }
  return b;
}

/**
 * Welcher Teil von Gesicht und Brust hinter etwas liegt, 0…1. Gepeilt wird an den gebauten Körpern der Areale, samt dem, was sich bewegt.
 * Leute, Fahrzeuge, Katze und Maus und die Häuser von der Stange stehen dort nicht: Vor ihnen schützt nur das Bild.
 */
export function verstellt(w: World, cam: THREE.PerspectiveCamera, f: Figur): number {
  const von = cam.position, seite = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), strahl = new THREE.Raycaster(), eye: Eye = { ...von, x: von.x, y: von.y, z: von.z, distance: 5, calm: false, camera: cam };
  const ziele = HOCH.flatMap((h) => QUER.map((q) => new THREE.Vector3(f.x, f.y + f.hoch * h, f.z).addScaledVector(seite, q * f.hoch))), raum = new THREE.Box3().setFromPoints([von, ...ziele]);
  const nah = plots.filter((p) => p.ground.some((b) => f.x > b.x0 - 12 && f.x < b.x1 + 12 && f.z > b.z0 - 12 && f.z < b.z1 + 12)).map((p) => p.id as string), netze: THREE.Mesh[] = [];
  for (const id of new Set([...nah, ...nah.map((q) => q.split('/')[0]!)])) {
    const { fest, bewegt } = bau(id);
    for (const { m, box } of fest) if (box.intersectsBox(raum)) netze.push(m);
    // Ein Sprung: Alles steht gleich dort, wohin es gehört.
    bewegt.view?.update?.(w, 60, eye);
    for (const o of bewegt.teile) if (!o.parent) o.updateMatrixWorld(true);
    for (const o of bewegt.teile) {
      let da = true;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) da &&= q.visible;
      if (da) for (const m of o.children) if (m instanceof THREE.Mesh && kasten(m).intersectsBox(raum)) netze.push(m);
    }
  }
  return ziele.filter((z) => {
    strahl.set(von, z.clone().sub(von).normalize());
    strahl.far = von.distanceTo(z) - BEI_IHR * f.hoch;
    return strahl.far > 0 && strahl.intersectObjects(netze, false).length > 0;
  }).length / ziele.length;
}
