import * as THREE from 'three';

/**
 * Gruppe, deren Lagen nur nachführt, wer etwas darin bewegt. three ginge sonst bei jedem Zeichnen alles darunter noch einmal durch.
 * Neu Hineingehängtes braucht einmal `updateMatrixWorld(true)`, außer es steht im Nullpunkt.
 */
export class Ruhegruppe extends THREE.Group {
  override matrixAutoUpdate = false;
  override updateMatrixWorld(force = false): void {
    if (force) super.updateMatrixWorld(true);
  }
}
