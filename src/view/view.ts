import * as THREE from 'three';

/** Ein Sichtkegel als Zahlenreihe. Tausende Teile fragen ihn in jedem Bild, und jede Ebene von three ist dabei ein eigener Gang durch zwei Objekte. */
export class Seiten {
  /** Je Ebene Normale und Abstand */
  readonly e = new Float64Array(24);
  set({ planes }: THREE.Frustum): void {
    planes.forEach(({ normal: n, constant }, i) => this.e.set([n.x, n.y, n.z, constant], i * 4));
  }
  gleicht({ e }: Seiten): boolean {
    return this.e.every((v, i) => v === e[i]);
  }
  trifft(x: number, y: number, z: number, r: number): boolean {
    const { e } = this;
    for (let i = 0; i < 24; i += 4) if (e[i]! * x + e[i + 1]! * y + e[i + 2]! * z + e[i + 3]! < -r) return false;
    return true;
  }
  /** Liegt die Kugel ganz darin? */
  umfasst(x: number, y: number, z: number, r: number): boolean {
    const { e } = this;
    for (let i = 0; i < 24; i += 4) if (e[i]! * x + e[i + 1]! * y + e[i + 2]! * z + e[i + 3]! < r) return false;
    return true;
  }
  kasten({ min, max }: THREE.Box3): boolean {
    const { e } = this;
    for (let i = 0; i < 24; i += 4) {
      const a = e[i]!, b = e[i + 1]!, c = e[i + 2]!;
      if (a * (a > 0 ? max.x : min.x) + b * (b > 0 ? max.y : min.y) + c * (c > 0 ? max.z : min.z) + e[i + 3]! < 0) return false;
    }
    return true;
  }
  /** Liegt der Kasten ganz darin? */
  umfasstKasten({ min, max }: THREE.Box3): boolean {
    const { e } = this;
    for (let i = 0; i < 24; i += 4) {
      const a = e[i]!, b = e[i + 1]!, c = e[i + 2]!;
      if (a * (a > 0 ? min.x : max.x) + b * (b > 0 ? min.y : max.y) + c * (c > 0 ? min.z : max.z) + e[i + 3]! < 0) return false;
    }
    return true;
  }
}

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
  /** Dasselbe wie `frustum`, schneller zu fragen */
  readonly seiten = new Seiten();

  set(cam: THREE.PerspectiveCamera, look: THREE.Vector3, rows: number, cut = false): this {
    cam.updateMatrixWorld();
    this.pos.copy(cam.position);
    this.cut = cut || this.look.distanceTo(look) > this.dist * 2;
    this.look.copy(look);
    this.dist = Math.max(1, cam.position.distanceTo(look));
    this.px = (2 * Math.tan((cam.fov * Math.PI) / 360)) / rows;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    this.seiten.set(this.frustum);
    return this;
  }
  /** Abstand in Blickrichtung, hinter der Kamera negativ. So herum aufsteigend ordnet auch three, was nicht durchscheint. */
  tiefe(p: THREE.Vector3): number {
    const e = this.m.elements;
    return e[3]! * p.x + e[7]! * p.y + e[11]! * p.z + e[15]!;
  }
  /** Ragt diese Kugel ins Bild? */
  sieht(x: number, y: number, z: number, r: number): boolean {
    return this.seiten.trifft(x, y, z, r);
  }
}
