/** Senkrechte Schauebene: eine Schauseite mit Etagen, etwa ein aufgeschnittener Berg, eine Bühne oder Bücherterrassen. */
export type ViewWall = {
  readonly id: string;
  /** Mitte der Vorderkante; ry zeigt zum Betrachter wie `Rect.ry` */
  readonly x: number; readonly z: number; readonly ry: number; readonly w: number;
  /** Tiefste und höchste Blickhöhe. `u` zählt von der Mitte nach rechts, quer zur Schauseite. */
  readonly low: number; readonly high: (u: number) => number;
  /** So weit hinter der Kante liegt, was man ansieht */
  readonly depth: number;
  /** Tiefe des Raums dahinter */
  readonly room: number;
};
/** Lage zur Ebene: u quer, n vor (+) oder hinter (−) der Kante */
export function onWall(w: ViewWall, x: number, z: number): { u: number; n: number } {
  const c = Math.cos(w.ry), s = Math.sin(w.ry), dx = x - w.x, dz = z - w.z;
  return { u: dx * c - dz * s, n: dx * s + dz * c };
}
export function offWall(w: ViewWall, u: number, n: number): [x: number, z: number] {
  const c = Math.cos(w.ry), s = Math.sin(w.ry);
  return [w.x + u * c + n * s, w.z - u * s + n * c];
}
/** Schaut man von vorn darauf? 1 frontal, 0 von der Seite oder von hinten */
export const facing = (w: ViewWall, yaw: number): number => Math.max(0, Math.cos(yaw - w.ry));
