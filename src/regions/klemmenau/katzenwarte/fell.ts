import * as THREE from 'three';
import { U } from '../../../view/material.ts';

/**
 * Fell aus Schalen: Dieselbe Haut wird mehrmals übereinander gezeichnet, jede Lage weiter außen und lückenhafter.
 * `uLagen` = 0 zeichnet die Haut selbst.
 */
export type Fell = { readonly haut: THREE.MeshStandardMaterial; readonly haar: THREE.MeshStandardMaterial; /** Ohne Kantenglättung wären einzelne Haare körnig: hier verlaufen die Schalen weich. */ readonly weich: THREE.MeshStandardMaterial; readonly lagen: { value: number }; /** Waagerechte Richtung zur Anlage, von dort kommt der Widerschein */ readonly vorn: { value: THREE.Vector2 }; /** Fern von der Stadt: nachts dunkler, 0…1 */ readonly fern: { value: number }; /** Sie sitzt im Dunkeln, nur die Augen sind zu sehen, 0…1 */ readonly dunkel: { value: number }; /** Haare je Länge gegenüber sonst: Ganz nah wirken sie sonst wie Schuppen. */ readonly fein: { value: number } };

const WARM = /* glsl */ `
  vec3 wn = normalize(vWn);
  float rand = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.4);
  // Widerschein der Anlage von vorn unten, kühler Saum vom Zimmer
  float schein = clamp(dot(wn.xz, uVorn)*0.55 - wn.y*0.35 + 0.42, 0.0, 1.0);
  float matt = 1.0 - 0.62*uFern*uNight;
  totalEmissiveRadiance += matt * diffuseColor.rgb * (schein * vec3(1.0,0.70,0.42) * (0.17 + 0.16*uFern*uDay + 0.19*uNight) + rand * mix(vec3(0.42,0.46,0.60), vec3(0.34,0.27,0.20), uFern*uDay) * 0.34 * (1.0 + 1.5*uDunkel) + vec3(0.035,0.036,0.042));`;

function material(haar: boolean, lagen: Fell['lagen'], vorn: Fell['vorn'], fern: Fell['fern'], dunkel: Fell['dunkel'], fein: Fell['fein'], weich = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: haar ? 1 : 0.82, alphaToCoverage: haar && !weich, transparent: weich, depthWrite: !weich });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDay: U.uDay, uNight: U.uNight, uLagen: lagen, uVorn: vorn, uFern: fern, uDunkel: dunkel, uFein: fein });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFell; uniform float uLagen; centroid varying vec3 vWn; varying vec3 vHaut; varying float vLage, vLang;')
      .replace(
        '#include <begin_vertex>',
        haar
          ? `float lage = (float(gl_InstanceID) + 1.0) / uLagen;
        // Das Schalennetz ist gröber als die Haut und hebt sich deshalb etwas ab
        vec3 transformed = position + normal * min(aFell.w*0.4, 0.05) + aFell.w * (normal * lage * (1.0 - 0.3*lage) + aFell.xyz * lage*lage*0.85);
        vHaut = position; vLage = lage; vLang = aFell.w;`
          : 'vec3 transformed = vec3(position); vHaut = position; vLage = 0.0; vLang = aFell.w;',
      )
      // Knochen dehnen und stauchen: Die Normale braucht den Kofaktor, sonst sähen flache Lider weiter kugelig aus
      .replace('#include <skinnormal_vertex>', `mat4 hautM = bindMatrixInverse * (skinWeight.x*boneMatX + skinWeight.y*boneMatY + skinWeight.z*boneMatZ + skinWeight.w*boneMatW) * bindMatrix;
        objectNormal = normalize(mat3(cross(hautM[1].xyz, hautM[2].xyz), cross(hautM[2].xyz, hautM[0].xyz), cross(hautM[0].xyz, hautM[1].xyz)) * objectNormal);`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWn = inverseTransformDirection(transformedNormal, viewMatrix);');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform float uDay, uNight; uniform vec2 uVorn; uniform float uFern, uDunkel, uFein; centroid varying vec3 vWn; varying vec3 vHaut; varying float vLage, vLang;
      vec3 h33(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h33(i).x,h33(i+vec3(1,0,0)).x,f.x),mix(h33(i+vec3(0,1,0)).x,h33(i+vec3(1,1,0)).x,f.x),f.y),
                   mix(mix(h33(i+vec3(0,0,1)).x,h33(i+vec3(1,0,1)).x,f.x),mix(h33(i+vec3(0,1,1)).x,h33(i+vec3(1,1,1)).x,f.x),f.y),f.z); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 q = mat3(0.36,0.48,-0.80, -0.80,0.60,0.0, 0.48,0.64,0.60) * vHaut * 8.4 * uFein;
      q += 0.55*vec3(n3(vHaut*2.3), n3(vHaut*2.3+17.0), n3(vHaut*2.3+31.0));
      float klein = clamp(length(fwidth(q)) * 0.55, 0.0, 1.0);
      float busch = n3(vHaut*1.15)*0.65 + n3(vHaut*2.7)*0.35;
      vec3 z = floor(q), r = h33(z);
      ${
        haar
          ? `if (vLang < 0.03) discard;
        float ende = clamp(0.30 + 0.55*r.x + (busch-0.5)*0.75, 0.12, 1.0);
        float d = length(fract(q) - 0.5 - (r-0.5)*0.35);
        float nah = smoothstep(0.0, 0.12, (1.0 - vLage/ende)*0.62 + 0.03 - d + 0.06*step(vLage, ende));
        nah *= step(vLage, ende);
        float fern = clamp(1.25 - vLage*1.15 + (busch-0.5)*1.1, 0.0, 1.0);
        float a = mix(nah, fern*fern, smoothstep(0.35, 0.85, klein));
        ${weich ? 'a = fern*fern*mix(1.0, 0.45 + 0.55*nah, 0.5*(1.0-klein)) * smoothstep(0.02, 0.62, abs(dot(normalize(vNormal), normalize(vViewPosition))));' : ''}
        if (a < ${weich ? '0.01' : '0.12'}) discard;
        diffuseColor.a = a;`
          : ''
      }
      float haut = step(vLang, 0.03);
      float tief = mix(${haar ? '0.62 + 0.55*vLage' : '0.60'}, 1.0, haut);
      diffuseColor.rgb *= tief * mix(1.0 + (r.y-0.5)*${haar ? '0.34' : '0.0'}*(1.0-klein) + (busch-0.5)*0.30, 1.0, haut);`,
      )
      .replace('#include <emissivemap_fragment>', `diffuseColor.rgb *= 1.0 - 0.93*uDunkel;\n#include <emissivemap_fragment>\n${WARM}`);
  };
  m.customProgramCacheKey = () => `katzenfell/${haar}/${weich}`;
  return m;
}
export function fell(): Fell {
  const lagen = { value: 12 }, vorn = { value: new THREE.Vector2(-1, 0) }, fern = { value: 0 }, dunkel = { value: 0 }, fein = { value: 1 };
  return { haut: material(false, lagen, vorn, fern, dunkel, fein), haar: material(true, lagen, vorn, fern, dunkel, fein), weich: material(true, lagen, vorn, fern, dunkel, fein, true), lagen, vorn, fern, dunkel, fein };
}

/** Auge: Iris hinter einer Hornhaut, Schlitzpupille, zwei Glanzlichter, Schatten vom Oberlid. */
export function augenlicht(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uDay: U.uDay, uNight: U.uNight, uWeite: { value: 0.3 }, uLid: { value: 0 }, uBlick: { value: new THREE.Vector2() }, uFern: { value: 0 }, uDunkel: { value: 0 } },
    vertexShader: 'varying vec3 vP, vN, vV, vW; void main(){ vP=normalize(position); vN=normalize(normalMatrix*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=normalize(mat3(modelMatrix)*normal); vec4 m=viewMatrix*w; vV=-m.xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: /* glsl */ `
      uniform float uDay, uNight, uWeite, uLid, uFern, uDunkel; uniform vec2 uBlick; varying vec3 vP, vN, vV, vW;
      float h1(float x){ return fract(sin(x*91.7)*4375.5); }
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        // Die Iris liegt etwas hinter der Oberfläche
        vec2 p = vP.xy - uBlick;
        float r = length(p), a = atan(p.y, p.x);
        vec3 c = mix(vec3(0.95,0.62,0.16), vec3(0.52,0.55,0.16), smoothstep(0.30,0.70,r));
        float f = a*22.0, i = floor(f); float strahl = mix(h1(i), h1(i+1.0), smoothstep(0.0,1.0,fract(f)));
        c *= 0.72 + 0.42*strahl;
        c *= 1.0 + 0.35*smoothstep(-0.1,-0.6,p.y);
        c = mix(c, vec3(0.10,0.055,0.02), smoothstep(0.70,0.80,r));
        c = mix(c, vec3(0.035,0.018,0.012), smoothstep(0.80,0.86,r));
        float w = mix(0.10, 0.56, uWeite), h = mix(0.62, 0.58, uWeite);
        float s = length(vec2(p.x/(w*(1.0-0.45*pow(abs(p.y)/h,2.0)*(1.0-uWeite))), p.y/h));
        c = mix(vec3(0.006,0.005,0.008), c, smoothstep(0.90,1.03,s));
        if (vP.z < 0.0) c = vec3(0.03,0.015,0.01);
        // Schatten des Oberlids
        c *= 1.0 - 0.6*smoothstep(0.05,0.75,vP.y + uLid*0.6);
        float hell = 0.40 + 0.5*uDay + (0.12 + 1.1*uFern*smoothstep(0.86,0.5,r))*uNight + 0.9*uDunkel*smoothstep(0.86,0.5,r);
        vec3 R = reflect(-v, n);
        float g1 = smoothstep(0.955,0.985,dot(R, normalize(vec3(-0.38,0.62,0.70))));
        float g2 = smoothstep(0.985,0.997,dot(R, normalize(vec3(0.45,-0.30,0.85))));
        float saum = pow(1.0-clamp(dot(n,v),0.0,1.0),3.0);
        // unten spiegelt sich die Anlage
        vec3 lichter = vec3(1.0,0.66,0.34) * smoothstep(0.985,0.998,dot(R, normalize(vec3(0.05,-0.72,0.62)))) * (0.04+0.10*uNight);
        gl_FragColor = vec4(c*hell + g1*vec3(1.0,0.97,0.92)*0.95 + g2*vec3(1.0,0.8,0.6)*0.4 + saum*vec3(0.10,0.12,0.18) + lichter, 1.0);
      }`,
  });
}
