import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import { paint } from '../../../view/material.ts';
import { WARE } from '../../model.ts';
import { BAND_V } from './kit.ts';

/*
 * Das Lesebändchen ist Stoff, der sich wie Wasser benimmt. Es liegt in der yz-Ebene und läuft immer nach vorn oder nach unten,
 * deshalb genügt z − y als Laufmeter: Das Material braucht kein eigenes Merkmal am Netz, und mit `matMoving` ist es ein ruhendes Band.
 */
const W = 2.2, WELLE = 2.3, HUB = 0.085;
export const BAND_B = W;

/** Stoff mit wandernden Falten. Ein Material für alle Bandstücke; die Zeit kommt aus `U.uTime`. */
export function bandMaterial(): THREE.MeshStandardMaterial {
  const k = (Math.PI * 2) / WELLE;
  const m = paint({
    snow: false, roughness: 0.42, head: 'varying vec4 vBand;',
    frag: /* glsl */ `{
      float s = vBand.x - uTime*${BAND_V.toFixed(2)}, q = abs(vBand.y);
      float px = fwidth(vBand.x) + fwidth(vBand.y);
      diffuseColor.rgb *= 0.86 + 0.24*vBand.z;
      // Rips, Webkante und ein eingewebter heller Streifen, an dem man das Fließen sieht
      diffuseColor.rgb *= 1.0 - 0.13*(0.5+0.5*sin(s*62.0))*(1.0-smoothstep(0.02,0.06,px));
      float saum = smoothstep(${(W / 2 - 0.2).toFixed(2)}, ${(W / 2 - 0.16).toFixed(2)}, q);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.78,0.95), saum*0.55);
      float pfeil = abs(fract((s + q*0.55)/4.6) - 0.5)*4.6;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70,0.84,0.98), (1.0-smoothstep(0.10,0.14+px,pfeil))*(1.0-saum)*0.7);
      diffuseColor.rgb += vec3(0.05,0.08,0.11)*pow(max(vBand.z,0.0),3.0);
    }`,
  });
  const vorher = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    vorher.call(m, s, gl);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec4 vBand;')
      .replace('#include <beginnormal_vertex>', /* glsl */ `#include <beginnormal_vertex>
        float bS = position.z - position.y, bV = normal.y + normal.z < 0.0 ? -1.0 : 1.0;
        vec3 bN = normal*bV; vec3 bT = vec3(0.0, -bN.z, bN.y);
        float bP = (bS - uTime*${BAND_V.toFixed(2)})*${k.toFixed(4)}, bQ = bP*0.43 + position.x*0.9;
        float bH = ${HUB}*(sin(bP) + 0.55*sin(bQ));
        float bD = ${(HUB * k).toFixed(4)}*(cos(bP) + 0.2365*cos(bQ))*(abs(bT.y)+abs(bT.z));
        vBand = vec4(bS, position.x, bH/${HUB}*0.65, 0.0);
        objectNormal = normalize(bN - bT*bD)*bV;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += bN*bH;');
  };
  m.customProgramCacheKey = () => 'lesebaendchen';
  return m;
}

export type YZ = readonly [y: number, z: number];
/** Zieht das Band durch die Stützpunkte. `schraeg` schneidet Anfang und Ende unter 45°, dort liegt die Falte. */
export function band(g: Geo, punkte: readonly YZ[], o: { anfang?: number; ende?: number } = {}): void {
  const kurve = new THREE.CatmullRomCurve3(punkte.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), n = Math.ceil(kurve.getLength() / 0.3);
  const p = kurve.getSpacedPoints(n), lang = kurve.getLength(), quer = [-0.5, 0, 0.5];
  const nor = p.map((_, i) => {
    const a = p[Math.max(0, i - 1)]!, b = p[Math.min(n, i + 1)]!, l = Math.hypot(b.y - a.y, b.z - a.z);
    return [(b.z - a.z) / l, -(b.y - a.y) / l] as const;
  });
  const pos: number[] = [], nn: number[] = [];
  const v = (i: number, q: number, s: 1 | -1) => {
    const x = quer[q]! * W, d = (i / n) * lang, [ny, nz] = nor[i]!;
    const schub = (o.anfang ?? 0) * x * Math.max(0, 1 - d / 2.6) + (o.ende ?? 0) * x * Math.max(0, 1 - (lang - d) / 2.6);
    pos.push(x, p[i]!.y - nz * schub, p[i]!.z + ny * schub);
    nn.push(0, s * ny, s * nz);
  };
  for (const s of [1, -1] as const) for (let i = 0; i < n; i++) for (let q = 0; q < quer.length - 1; q++) {
    const t = [[i, q], [i + 1, q + 1], [i, q + 1], [i, q], [i + 1, q], [i + 1, q + 1]] as const;
    for (const [a, b] of s > 0 ? t : [...t].reverse()) v(a, b, s);
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, WARE.papier, { snow: 0, glow: 0.16 });
}
