import type { People, Person, Pose } from '../sim/people.ts';
import type { Script } from '../sim/visit.ts';

/** Bewegung abseits des Bodens: auf Leitern, Tritten und Rutschen, in Wagen. */
export type Lage = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
export function setze(P: People, p: Person, l: Lage, pose: Pose): void {
  [p.x, p.z] = [l.x, l.z];
  p.goal = l.ry;
  p.speed = 0;
  p.pose = pose;
  P.float(p, l.y);
}
/** Bewegt jemanden dort, wo kein Boden zählt: über die Bahnsteigkante, auf Tritte, eine Rutsche hinunter. Jeder Punkt hat seine eigene Höhe. */
export function* gleite(P: People, p: Person, ziele: readonly (readonly [x: number, y: number, z: number])[], tempo: number, pose: Pose = 'geh'): Script {
  let von = [p.x, p.y, p.z] as readonly [number, number, number];
  try {
    for (const z of ziele) {
      const [dx, dy, dz] = [z[0] - von[0], z[1] - von[1], z[2] - von[2]], start = P.w.time, dauer = Math.hypot(dx, dy, dz) / tempo;
      const ry = Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : p.goal;
      for (let t = 0; t < 1; ) {
        t = dauer > 0 ? Math.min(1, (P.w.time - start) / dauer) : 1;
        setze(P, p, { x: von[0] + dx * t, y: von[1] + dy * t, z: von[2] + dz * t, ry }, pose);
        if (pose === 'geh') p.speed = tempo;
        yield;
      }
      von = z;
    }
  } finally {
    p.pose = 'steh';
    p.speed = 0;
    p.lift = 0;
  }
}
