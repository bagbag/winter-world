import * as THREE from 'three';

/** Ein Mond als Nachtlicht an der Wand hinter der Katzenwarte. Er brennt nur, solange jemand mit der Katze Verstecken spielt: Dann ist das dunkle Zimmer gemütlich. */
export class Nachtlicht {
  readonly group = new THREE.Group();
  private readonly mond: THREE.MeshBasicMaterial;
  private readonly schein: THREE.ShaderMaterial;

  constructor(x: number, y: number, z: number) {
    const form = new THREE.Shape();
    form.absarc(0, 0, 13, 0.5, Math.PI * 2 - 0.5, false);
    form.absarc(6.2, 0, 8.6, Math.PI * 2 - 0.85, 0.85, true);
    this.mond = new THREE.MeshBasicMaterial({ color: 0xffd48a });
    this.schein = new THREE.ShaderMaterial({
      uniforms: { uAn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vQ; void main(){ vQ=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uAn; varying vec2 vQ; void main(){ float d=length(vQ); float a=pow(max(1.0-d,0.0),1.9); gl_FragColor=vec4(vec3(1.0,0.56,0.24)*a*0.34*uAn,1.0); }',
    });
    const hof = new THREE.Mesh(new THREE.PlaneGeometry(560, 460), this.schein), sichel = new THREE.Mesh(new THREE.ShapeGeometry(form, 40), this.mond);
    hof.renderOrder = 1;
    sichel.position.z = 1.5;
    sichel.rotation.z = 0.5;
    this.group.add(hof, sichel);
    this.group.position.set(x, y, z);
    this.group.rotation.y = -Math.PI / 2;
    this.group.visible = false;
  }
  /** `an` 0…1 */
  set(an: number): void {
    this.group.visible = an > 0.01;
    this.mond.color.setRGB(1, 0.8, 0.5).multiplyScalar(an * 1.3);
    this.schein.uniforms.uAn!.value = an;
  }
}
