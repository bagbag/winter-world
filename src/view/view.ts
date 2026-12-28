import * as THREE from 'three';

/**
 * Der Blick eines Bildes. Einziger Eingang aller Detailstufen, Karten und Schatten:
 * Niemand fragt die Kamerasteuerung, deshalb gilt für Film, Begleiten und freie Kamera dasselbe.
 */
export class View {
  readonly pos = new THREE.Vector3();
  /** Punkt, auf den geschaut wird */
  readonly look = new THREE.Vector3();
  readonly frustum = new THREE.Frustum();
  /** Entfernung zum Blickpunkt */
  dist = 1;
  /** Größe eines Bildpunkts in Entfernung 1 */
  px = 0.001;
  /** Harter Schnitt: alles sofort nachziehen statt weich folgen */
  cut = true;
  private m = new THREE.Matrix4();

  set(cam: THREE.PerspectiveCamera, look: THREE.Vector3, rows: number, cut = false): this {
    cam.updateMatrixWorld();
    this.pos.copy(cam.position);
    this.cut = cut || this.look.distanceTo(look) > this.dist * 2;
    this.look.copy(look);
    this.dist = Math.max(1, cam.position.distanceTo(look));
    this.px = (2 * Math.tan((cam.fov * Math.PI) / 360)) / rows;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    return this;
  }
}
