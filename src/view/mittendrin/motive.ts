import type { View } from '../camera/arc.ts';

/** Blicke, die immer ein schönes Foto geben, tags und nachts einzeln angesehen: Glühweinstand vor der Kirche, Schneemann, Lebkuchenhaus, Geschenkefabrik, Laterne vor den Häusern */
export const MOTIVE: readonly View[] = [
  { x: -22, y: 1.4, z: -14, dist: 22, pitch: 0.12, yaw: 0.3 },
  { x: 6, y: 1.4, z: 70.5, dist: 11, pitch: 0.12, yaw: 0.1 },
  { x: -12, y: 1.4, z: 5, dist: 16, pitch: 0.1, yaw: -0.5 },
  { x: -72.9, y: 12.5, z: 67.9, dist: 16, pitch: 0.05, yaw: 0.3 },
  { x: -60, y: 1.4, z: 17, dist: 20, pitch: 0.15, yaw: 0.6 },
];
