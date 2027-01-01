import * as THREE from 'three';

/**
 * Gruppe, deren Lagen nur nachführt, wer etwas darin bewegt. three ginge sonst bei jedem Zeichnen alles darunter noch einmal durch.
 * Neu Hineingehängtes braucht einmal `updateMatrixWorld(true)`, außer es steht im Nullpunkt. In Arealen wird nichts nachgehängt, siehe `View`.
 */
export class Ruhegruppe extends THREE.Group {
  override matrixAutoUpdate = false;
  override updateMatrixWorld(force = false): void {
    if (force) super.updateMatrixWorld(true);
  }
}
