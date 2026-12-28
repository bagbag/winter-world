import * as THREE from 'three';
import { K, ORT, TISCH } from './masse.ts';
import { facing } from '../../place.ts';
import { TOWN_X, TOWN_Z } from '../../../world/layout.ts';

/*
 * Der Wechsel zwischen der Anlage und der großen Stadt. Beide sind nach denselben Plänen gebaut: Zu jedem Standpunkt über der Anlage gehört einer über der Stadt,
 * von dem aus alles genau gleich liegt. Beim Wechsel bleibt ein einziges Standbild der alten Seite stehen und vergeht über der neuen.
 * Es haftet am Boden und wandert deshalb mit, während die Kamera weiter sinkt. Zweimal gezeichnet wird nur in dem einen Bild, in dem es entsteht.
 */
/** Von der Stadt auf die Anlage und zurück */
export const HINEIN = facing(ORT.x, ORT.y, ORT.z, ORT.ry).multiply(new THREE.Matrix4().makeTranslation(0, TISCH.y, TISCH.z)).multiply(new THREE.Matrix4().makeScale(K, K, K));

/** Was der Platz im laufenden Bild will. Gilt nur für dieses eine, wie `Stage.guests`. */
export const blende = {
  /** Speicher schon anlegen, damit der Wechsel selbst nicht stockt */ bereit: false,
  /** In diesem Bild entsteht das Standbild. */ nimm: false,
  /** 1 ganz zu sehen … 0 vergangen */ stark: 0,
  /** So hoch über der Stadt liegt das Standbild: am Ziel zwischen Boden und Dächern, dort verschiebt es sich gegen beide am wenigsten. */ hoch: 0,
  /** Haftet es am Boden? Sonst liegt es fest auf dem Bildschirm. */ haftet: true,
};

export function standbild(): { mesh: THREE.Mesh; update(): void } {
  let ziel: THREE.WebGLRenderTarget | null = null, zeichnet = false;
  const uniforms = { tBild: { value: null as THREE.Texture | null }, uStark: { value: 0 }, uHaftet: { value: 1 }, uHoch: { value: 0 }, uVon: { value: new THREE.Matrix4() }, uStrahl: { value: new THREE.Matrix4() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.5, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vN; uniform sampler2D tBild; uniform float uStark, uHaftet, uHoch; uniform mat4 uVon, uStrahl;
    void main(){
      vec2 s = vN; float stark = uStark;
      vec4 f = uStrahl*vec4(vN, 0.5, 1.0); vec3 r = f.xyz/f.w - cameraPosition;
      if (uHaftet > 0.5) {
        vec3 o = cameraPosition + r*((uHoch - cameraPosition.y)/min(r.y, -1e-5));
        // Jenseits der Tischkante ist im Standbild der Klub: Er vergeht zuerst.
        vec2 rand = abs(o.xz)/vec2(${TOWN_X.toFixed(1)}, ${TOWN_Z.toFixed(1)});
        stark = mix(stark, pow(stark, 5.0), smoothstep(0.94, 1.02, max(rand.x, rand.y)));
        if (r.y < -1e-5) { vec4 p = uVon*vec4(o, 1.0); s = p.xy/p.w; }
      }
      gl_FragColor = vec4(texture2D(tBild, clamp(s, -1.0, 1.0)*0.5+0.5).rgb, stark); }`,
  }));
  const v = new THREE.Vector2();
  mesh.frustumCulled = false;
  mesh.renderOrder = 1e6;
  mesh.onBeforeRender = (gl, scene, camera) => {
    if (zeichnet) return;
    uniforms.uStrahl.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    if (!uniforms.uStark.value && !nimm) {
      if (ziel) gl.initRenderTarget(ziel);
      return;
    }
    if (!nimm || !ziel) return;
    gl.getDrawingBufferSize(v);
    ziel.setSize(v.x, v.y);
    // Aus der Lage auf der Anlage wird die in der Stadt.
    uniforms.uVon.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(HINEIN);
    const vorher = gl.getRenderTarget();
    zeichnet = true;
    mesh.visible = false;
    gl.setRenderTarget(ziel);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(vorher);
    mesh.visible = true;
    zeichnet = false;
  };
  let nimm = false;
  return {
    mesh,
    update() {
      ({ nimm } = blende);
      if (blende.bereit && !ziel) {
        ziel = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 2 });
        uniforms.tBild.value = ziel.texture;
      } else if (!blende.bereit && ziel) {
        ziel.dispose();
        ziel = uniforms.tBild.value = null;
      }
      uniforms.uStark.value = blende.stark;
      uniforms.uHoch.value = blende.hoch;
      uniforms.uHaftet.value = blende.haftet ? 1 : 0;
      mesh.visible = !!ziel;
      Object.assign(blende, { bereit: false, nimm: false, stark: 0, haftet: true });
    },
  };
}
