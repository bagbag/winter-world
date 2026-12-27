import type * as THREE from 'three';

/** Eine Lampe in der Lichtkarte (`GroundMaps` in maps.ts) */
export type Lamp = { x: number; z: number; r: number; color: THREE.Color; q: number; power: number; on?: () => number };
/** Was Areale und Bauten zum Anmelden ihrer Lampen brauchen */
export type Lights = { add(x: number, z: number, r: number, color: number, q: number, power?: number, on?: () => number): Lamp };
