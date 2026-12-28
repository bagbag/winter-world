import * as THREE from 'three';
import { K, ORT, TISCH } from './masse.ts';
import { U } from '../../../view/material.ts';
import { facing } from '../../place.ts';

/*
 * Der Wechsel zwischen der Anlage und der großen Stadt. Beide sind nach denselben Plänen gebaut: Zu jedem Standpunkt über der Anlage gehört einer über der Stadt,
 * von dem aus alles genau gleich liegt. Beim Wechsel bleibt ein einziges Standbild der alten Seite stehen. Es haftet am Boden
 * und wandert deshalb mit, während die Kamera weiter sinkt. Von der getippten Stelle aus läuft eine Welle über den Boden und gibt die echte Stadt frei; an jeder
 * Stelle sieht man also immer nur eines von beiden. Zweimal gezeichnet wird nur in dem einen Bild, in dem das Standbild entsteht.
 */
/** Von der Stadt auf die Anlage und zurück */
export const HINEIN = facing(ORT.x, ORT.y, ORT.z, ORT.ry).multiply(new THREE.Matrix4().makeTranslation(0, TISCH.y, TISCH.z)).multiply(new THREE.Matrix4().makeScale(K, K, K));

const HINAUS = HINEIN.clone().invert(), HIER = new THREE.Matrix4();

/** Was der Platz im laufenden Bild will. Gilt nur für dieses eine, wie `Stage.guests`. */
const RUHE = {
  /** Speicher schon anlegen, damit der Wechsel selbst nicht stockt */ bereit: false,
  /** In diesem Bild entsteht das Standbild. */ nimm: false,
  /** 1 ganz zu sehen … 0 vergangen */ stark: 0,
  /** So weit ist die Welle, 0 an der getippten Stelle … 1 am Horizont; null: keine Welle, das Standbild liegt fest auf dem Bildschirm und vergeht nach `stark`. */ welle: null as number | null,
  /** Funken an der getippten Stelle, 0 … 1; die Kamera steht dann noch über der Anlage. */ funken: 0,
  /** Getippte Stelle in der Stadt; `y`: So hoch liegt das Standbild, zwischen Boden und Dächern verschiebt es sich gegen beide am wenigsten. */ x: 0, y: 0, z: 0,
  /** Bildhöhe in der Stadt, an ihr misst sich die Welle. */ maß: 1,
  /** So weit ist man aus dem Klub fort, 0 … 1 */ fern: 0,
};
export const blende = { ...RUHE };
/** So laut ist der Klub: Wer in die Stadt hineinsinkt, hört ihn verklingen. */
export const zimmer = { laut: 1 };

export function standbild(): { mesh: THREE.Mesh; update(): void } {
  let ziel: THREE.WebGLRenderTarget | null = null, zeichnet = false, nimm = false;
  const uniforms = {
    tBild: { value: null as THREE.Texture | null }, uStark: { value: 0 }, uWelle: { value: 0 }, uFunken: { value: 0 }, uMitte: { value: new THREE.Vector3() }, uMass: { value: 1 }, uFein: { value: 4 },
    uVon: { value: new THREE.Matrix4() }, uStrahl: { value: new THREE.Matrix4() }, uHier: { value: HIER }, uTime: U.uTime, uNight: U.uNight,
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.5, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vN; uniform sampler2D tBild; uniform float uStark, uWelle, uFunken, uMass, uFein, uTime, uNight; uniform vec3 uMitte; uniform mat4 uVon, uStrahl, uHier;
    float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float rausch(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.0),f.x),f.y); }
    // Glitzer in Bildpunkten, damit er nah und fern gleich fein ist
    float glitzer(vec2 p, float dicht){
      vec2 c = floor(p), f = fract(p)-0.5; float a = h21(c), b = h21(c+7.7), r = length(f-(vec2(a,b)-0.5)*0.5);
      return step(1.0-dicht, h21(c+3.1))*smoothstep(0.26, 0.04, r)*pow(0.5+0.5*sin(uTime*(9.0+9.0*a)+b*40.0), 3.0);
    }
    void main(){
      vec4 f = uStrahl*vec4(vN, 0.5, 1.0);
      vec3 auge = (uHier*vec4(cameraPosition, 1.0)).xyz, r = (uHier*vec4(f.xyz/f.w, 1.0)).xyz - auge;
      if (uStark > 0.0) { gl_FragColor = vec4(texture2D(tBild, vN*0.5+0.5).rgb, 1.0)*uStark; return; }
      vec3 o = auge + r*((uMitte.y - auge.y)/min(r.y, -1e-5));
      float d = length(o.xz-uMitte.xz), m = r.y < -1e-5 ? d/(d+uMass) : 1.0;
      float n = rausch(o.xz*0.16)*0.65 + rausch(o.xz*0.5)*0.35 - 0.5;
      float s = m + n*0.16*m*(1.0-m)*2.0;
      float front = uFunken > 0.0 ? 0.03+uFunken*0.2 : uWelle, e = s-front, w = fwidth(s)*1.5+0.002;
      float alt = uFunken > 0.0 ? 0.0 : smoothstep(-w, w, e);
      vec2 px = gl_FragCoord.xy/uFein;
      // Saum: Goldglitzer dicht an der Kante, dahinter verweht er; davor wirbelt Schnee auf.
      float saum = exp(-pow(e/0.012, 2.0)), hinten = e < 0.0 ? exp(e*16.0) : exp(-e*70.0), staub = exp(-pow((e-0.006)/0.028, 2.0))*smoothstep(0.3, 0.75, rausch(o.xz*0.9+uTime*1.5));
      float kraft = uFunken > 0.0 ? (1.0-uFunken*uFunken)*2.6*smoothstep(0.0, 0.06, uFunken) : smoothstep(0.0, 0.05, uWelle)*(1.0-smoothstep(0.75, 1.0, uWelle));
      float hell = mix(1.3, 0.8, uNight), g = (glitzer(px, 0.5*hinten) + glitzer(px*0.55+31.0, 0.35*hinten)*1.3);
      vec3 gold = vec3(1.0, 0.55, 0.14), licht = (gold*saum*0.45 + mix(gold, vec3(1.0, 0.93, 0.75), 0.5)*g*4.0)*hell*kraft;
      float schnee = uFunken > 0.0 ? 0.0 : staub*0.55*kraft;
      vec4 bild = vec4(0.0);
      if (alt > 0.0) { vec2 q = vN; if (r.y < -1e-5) { vec4 p = uVon*vec4(o, 1.0); q = p.xy/p.w; } bild = vec4(texture2D(tBild, clamp(q, -1.0, 1.0)*0.5+0.5).rgb, 1.0)*alt; }
      gl_FragColor = vec4(mix(bild.rgb, vec3(0.86, 0.9, 1.0)*mix(1.0, 0.4, uNight), schnee) + licht, mix(bild.a, 1.0, schnee));
    }`,
  }));
  const v = new THREE.Vector2();
  mesh.frustumCulled = false;
  mesh.renderOrder = 1e6;
  mesh.onBeforeRender = (gl, scene, camera) => {
    if (zeichnet) return;
    uniforms.uStrahl.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    uniforms.uFein.value = Math.max(3, gl.domElement.height / 220);
    if (!nimm || !ziel) {
      if (ziel) gl.initRenderTarget(ziel);
      return;
    }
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
      const { stark, welle, funken, x, y, z, maß } = blende;
      // In seinem ersten Bild deckt das Standbild genau das, was es gerade festhält.
      uniforms.uStark.value = nimm ? 1 : stark;
      uniforms.uWelle.value = welle ?? 0;
      uniforms.uFunken.value = funken;
      uniforms.uMitte.value.set(x, y, z);
      uniforms.uMass.value = maß;
      uniforms.uHier.value = funken ? HINAUS : HIER;
      // Das Standbild entsteht in `onBeforeRender`, dafür muss die Fläche in diesem Bild gezeichnet werden.
      mesh.visible = !!ziel && (nimm || stark > 0 || welle !== null || funken > 0);
      zimmer.laut = 1 - blende.fern;
      Object.assign(blende, RUHE);
    },
  };
}
