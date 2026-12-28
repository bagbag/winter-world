/** Das Harzmeer: eine glatte Fläche auf Meereshöhe. Farbe und Muster kommen aus der Bodenkarte, Glanz und Lichtstraßen von hier. */
import * as THREE from 'three';
import { boundsOf } from '../../world/table/index.ts';
import { plans } from '../../regions/all-plans.ts';
import { BUBBLE, SEA } from '../../world/table/shapes.ts';
import { GLSL_COMMON, U } from '../material.ts';

/** `tint` ist die Bodenfarbe des ganzen Tisches, vorab mit ihrer Deckung malgenommen */
export function buildSea(tint: THREE.IUniform): THREE.Mesh {
  const b = boundsOf('harzmeer'), g = new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0 - 0.5).rotateX(-Math.PI / 2).translate((b.x0 + b.x1) / 2, SEA.level, (b.z0 + b.z1) / 2 + 0.25);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, uSea: tint },
    vertexShader: 'varying vec3 vWp; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${GLSL_COMMON}
      uniform sampler2D uSea; varying vec3 vWp;
      void main(){
        ${plans.harzmeer ? `if (distance(vWp.xz, vec2(${BUBBLE.x}.0, ${BUBBLE.z}.0)) < 2.0) discard; // Schreibtisch in der Luftblase` : ''}
        vec2 p = vWp.xz; vec3 V = normalize(cameraPosition - vWp);
        vec4 t = texture2D(uSea, mapUv(p)); vec3 c = t.rgb/max(t.a,0.01);
        float ice = smoothstep(0.32, 0.55, c.r);
        // Erstarrtes Harz: breite, flache Schlieren
        float a = vnoise(p*0.045 + vec2(uTime*0.006,0.0)), b2 = vnoise(p*0.16 - a*2.0);
        c *= 0.86 + 0.28*b2*(1.0-ice);
        vec3 day = vec3(0.98,0.95,0.90)*uDay*1.05 + vec3(0.05,0.075,0.14);
        vec3 o = c*day + c*lightAt(p)*1.1;
        // Spiegelbild der Lampen, zum Auge hin gezogen
        vec2 rv = -V.xz/max(V.y,0.22); vec3 rl = vec3(0.0);
        for (int i=1;i<7;i++) rl += lightAt(p + rv*float(i)*2.2 + (b2-0.5)*2.0);
        float fres = pow(1.0-clamp(V.y,0.0,1.0), 4.0);
        o += rl*0.085*(0.35+fres)*(1.0-ice);
        o += (0.04+fres*0.55)*(1.0-ice)*(vec3(0.42,0.50,0.58)*uDay*0.75 + vec3(0.02,0.035,0.075));
        o += smoothstep(0.80,0.90,b2)*0.05*uDay*(1.0-ice);
        o += uAurora*vec3(0.03,0.20,0.13)*(1.0-ice)*(0.3+fres);
        gl_FragColor = vec4(applyMist(o, vWp, cameraPosition), 1.0);
      }`,
  }));
  m.name = 'harzmeer';
  return m;
}
