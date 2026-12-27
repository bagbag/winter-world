import * as THREE from 'three';
import { makeRng } from '../core/math.ts';
import { pose, type Path } from '../core/path.ts';
import {
  GRID, GX, GZ, HALF_X, HALF_Z, LAKE, PLATEAU, ROAD_HALF, SIDING_S, SIDING_W, WALK_EDGE, WORKSHOP, arms, crossingDefs, doorNode, hasWalk, heights, lakeDist, nodes,
  poi, railFront, railMain, railTown, river, roads, sidingOffset, tunnels, walk, workshopTop, zebras,
} from '../world/layout.ts';
import { Geo } from './geo.ts';
import { GLSL_COMMON, U, matStatic, paint } from './material.ts';

const PX = 17;

function paths(g: CanvasRenderingContext2D, p: Path, w: number, color: string, from = 0, to = p.len, off = 0): void {
  const o = pose();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  g.beginPath();
  for (let s = from; ; s = Math.min(to, s + 0.5)) {
    p.at(s, o, off);
    if (s === from) g.moveTo(o.x, o.z);
    else g.lineTo(o.x, o.z);
    if (s >= to) break;
  }
  g.stroke();
}

/** Bodenbemalung: R Straße, G Pflaster/Gehweg, B Kies und Trampelpfad. */
function groundPaint(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = HALF_X * 2 * PX;
  c.height = HALF_Z * 2 * PX;
  const g = c.getContext('2d')!;
  g.scale(PX, PX);
  g.translate(HALF_X, HALF_Z);
  g.fillStyle = '#000';
  g.fillRect(-HALF_X, -HALF_Z, HALF_X * 2, HALF_Z * 2);
  g.globalCompositeOperation = 'lighter';
  // Kies: Schotterbett, Höfe, Pfade
  paths(g, railMain, 3.4, '#00f');
  g.globalCompositeOperation = 'source-over';
  paths(g, railTown, 3.4, '#00f');
  for (const sd of [SIDING_W, SIDING_S]) {
    g.strokeStyle = '#00f';
    g.lineWidth = 3.4;
    g.beginPath();
    const o = pose();
    for (let s = sd.from; s <= sd.to; s += 0.5) {
      railFront.at(s, o, sidingOffset(sd, s));
      g.lineTo(o.x, o.z);
    }
    g.stroke();
  }
  g.fillStyle = '#00f';
  g.fillRect(-40, 53.6, 56, 6.4);
  g.fillRect(-103, 53.6, 41, 3.4);
  g.beginPath();
  g.ellipse(PLATEAU.x + 0.5, PLATEAU.z + 0.4, 5.4, 4.6, 0, 0, 7);
  g.fill();
  g.fillRect(96, -4.5, 8, 5);
  // Wege von den Türen
  g.lineCap = 'round';
  for (const n of [...doorNode.filter((q) => q !== undefined), poi.pinzette!, poi.schneemann!, poi['gärten']!, poi['gärten2']!, poi.waldrand!, poi.seeufer!, poi.eis!]) {
    for (const l of walk[n]!.links) {
      g.strokeStyle = '#00f';
      g.lineWidth = 1;
      g.beginPath();
      l.pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.stroke();
    }
  }
  // Gehwege, Markt, Bahnhofsplatz
  g.fillStyle = '#0f0';
  g.beginPath();
  g.roundRect(-27.2, -5.2, 30.4, 20.4, 3);
  g.fill();
  g.fillRect(-27, 38.5, 31, 5.4);
  g.fillRect(-27, -13, 10, 2.2);
  g.fillRect(54, 3.6, 8, 1.4);
  for (const r of roads) {
    const wl = hasWalk(r, -1), wr = hasWalk(r, 1);
    if (r.walks) paths(g, r.path, WALK_EDGE * (wl && wr ? 2 : 1), '#0f0', 0, r.path.len, wl && wr ? 0 : WALK_EDGE / 2);
    if (!(wl && wr) && r.walks) {
      paths(g, r.path, WALK_EDGE * 2, '#0f0', 0, 11);
      paths(g, r.path, WALK_EDGE * 2, '#0f0', r.path.len - 11, r.path.len);
    }
  }
  for (const n of Object.keys(arms)) {
    if (n.startsWith('t')) continue;
    // Eckflächen der Kreuzungen
    const a = arms[n]!;
    g.fillStyle = '#0f0';
    g.beginPath();
    a.forEach((q, i) => {
      for (const s of [-1, 1]) {
        const x = q.x - q.dz * WALK_EDGE * s, z = q.z + q.dx * WALK_EDGE * s;
        if (i === 0 && s < 0) g.moveTo(x, z);
        else g.lineTo(x, z);
      }
    });
    g.fill();
  }
  for (const r of roads) paths(g, r.path, ROAD_HALF * 2, '#f00');
  // Kurvenradien aufweiten
  g.fillStyle = '#f00';
  for (const n of Object.keys(arms)) {
    const [x, z] = nodes[n]!;
    g.beginPath();
    g.arc(x, z, n.startsWith('t') ? 2.6 : 3.1, 0, 7);
    g.fill();
  }
  // Zebrastreifen und Mittellinien: Straße + Pflaster = Farbe
  g.fillStyle = '#ff0';
  for (const z of zebras) {
    g.save();
    g.translate(z.x, z.z);
    g.rotate(Math.atan2(z.dz, z.dx));
    for (let k = -2; k <= 2; k++) g.fillRect(-0.72, k * 0.9 - 0.24, 1.44, 0.48);
    g.restore();
  }
  for (const r of roads) if (r.path.len > 20) {
    g.setLineDash([1.1, 1.5]);
    paths(g, r.path, 0.13, '#ff0', 7.5, r.path.len - 7.5);
    g.setLineDash([]);
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Weiche Verschattung am Fuß von Gebäuden und Bäumen. */
export function contactShade(spots: { x: number; z: number; r: number; k: number }[], boxes: { x: number; z: number; ry: number; w: number; d: number }[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  const s = 8;
  c.width = HALF_X * 2 * s;
  c.height = HALF_Z * 2 * s;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.scale(s, s);
  g.translate(HALF_X, HALF_Z);
  for (const b of boxes) {
    g.save();
    g.translate(b.x, b.z);
    g.rotate(-b.ry);
    g.shadowColor = 'rgba(20,24,40,0.85)';
    g.shadowBlur = 1.5 * s;
    g.fillStyle = 'rgba(30,34,50,0.8)';
    g.fillRect(-b.w / 2, -b.d / 2, b.w, b.d);
    g.restore();
  }
  g.shadowBlur = 0;
  for (const p of spots) {
    const r = g.createRadialGradient(p.x, p.z, 0, p.x, p.z, p.r);
    r.addColorStop(0, `rgba(24,30,46,${p.k})`);
    r.addColorStop(1, 'rgba(24,30,46,0)');
    g.fillStyle = r;
    g.fillRect(p.x - p.r, p.z - p.r, p.r * 2, p.r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  return t;
}

const FRAG_GROUND = /* glsl */ `
  vec2 muv = mapUv(vWp.xz);
  vec3 pm = texture2D(uPaint, muv).rgb;
  float ao = texture2D(uShade, muv).r;
  float dist = distance(vWp, cameraPosition);
  float fine = 1.0 - smoothstep(35.0, 90.0, dist);
  float road = smoothstep(0.38,0.62,pm.r), stone = smoothstep(0.38,0.62,pm.g), gravel = smoothstep(0.2,0.8,pm.b)*(1.0-road)*(1.0-stone);
  float mark = road*stone; stone *= 1.0-road;
  float n1 = vnoise(vWp.xz*0.35), n2 = vnoise(vWp.xz*2.3), n3 = vnoise(vWp.xz*9.0);
  // Wiese unter Schnee
  // Schnee hält sich auf Simsen: Bänder nach Höhe, gestört durch Rauschen
  float ledge = vnoise(vec2(vWp.y*0.9 + n1*3.0, (vWp.x+vWp.z)*0.12));
  float steep = 1.0 - smoothstep(0.40, 0.60, wn.y + (n2-0.5)*0.22 + (ledge-0.5)*0.42 + uCover*0.06);
  vec3 snowC = mix(vec3(0.74,0.80,0.91), vec3(0.88,0.91,0.96), n1*0.6+n2*0.4) * (0.965+0.05*n3*fine);
  vec3 grass = mix(vec3(0.20,0.24,0.13), vec3(0.34,0.31,0.18), n2);
  float bare = smoothstep(0.80-uCover*0.02, 0.93, n1*0.62+n2*0.38 + (0.45-uCover)*0.42);
  vec3 base = mix(snowC, grass, bare*0.8);
  float strata = vnoise(vec2(vWp.y*2.4 + vnoise(vWp.xz*0.3)*4.0, dot(vWp.xz,vec2(0.21,0.17))));
  float crack = vnoise(vec2(dot(vWp.xz,vec2(1.1,-0.9)), vWp.y*0.7));
  vec3 rock = mix(vec3(0.17,0.17,0.21), vec3(0.44,0.40,0.39), strata*0.7+crack*0.3) * (0.78+0.4*vnoise(vec2(dot(vWp.xz,vec2(3.1,2.7)), vWp.y*3.0)));
  base = mix(base, rock, steep);
  // Kies
  base = mix(base, mix(vec3(0.40,0.37,0.34), vec3(0.58,0.55,0.51), n3)*0.9, gravel*(0.82-0.55*uCover*smoothstep(0.3,0.7,n2)));
  // Pflaster
  vec2 q = vWp.xz*vec2(1.9,2.6); q.x += 0.5*mod(floor(q.y),2.0);
  vec2 qf = abs(fract(q)-0.5); float joint = smoothstep(0.38,0.47,max(qf.x,qf.y))*fine;
  vec3 stoneC = mix(vec3(0.42,0.40,0.40), vec3(0.60,0.57,0.54), h21(floor(q)))*(1.0-joint*0.45);
  stoneC = mix(stoneC, snowC, smoothstep(0.35,0.95, uCover*0.95 + (n2-0.5)*0.9 + joint*0.12)*0.85);
  base = mix(base, stoneC, stone);
  // Straße
  vec2 rq = vWp.xz*2.4; vec3 roadC = mix(vec3(0.115,0.12,0.14), vec3(0.17,0.17,0.19), n3*0.6+n2*0.4);
  roadC = mix(roadC, vec3(0.80,0.78,0.72), mark*0.9);
  float rs = texture2D(uRoadSnow, muv).r;
  roadC = mix(roadC, snowC*0.97, smoothstep(0.08,0.62, rs + (n2-0.5)*0.22*step(0.02,rs))*0.96);
  base = mix(base, roadC, road);
  // Bordstein
  float curb = smoothstep(0.05,0.3,pm.r)*(1.0-smoothstep(0.5,0.8,pm.r))*smoothstep(0.1,0.4,pm.g+pm.r);
  base *= 1.0 - curb*0.28;
  // Glitzer: feine Kristalle nahe der Kamera
  float gl = step(0.992, h21(floor(vWp.xz*14.0))) * (1.0-smoothstep(14.0,34.0,dist)) * (1.0-road)*(1.0-stone)*(1.0-steep);
  base += gl*0.35*(0.5+0.5*sin(uTime*1.3*uTwinkle + h21(floor(vWp.xz*14.0)+3.0)*40.0 + cameraPosition.x));
  diffuseColor.rgb = base * mix(0.42,1.0,ao);
`;

export function buildGround(shade: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const step = 1;
  const nx = (GX - 1) / step + 1, nz = (GZ - 1) / step + 1;
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3);
  const H = (a: number, b: number) => heights[Math.min(GZ - 1, Math.max(0, b)) * GX + Math.min(GX - 1, Math.max(0, a))]!;
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) {
      const i = (b * nx + a) * 3, x = a * step, z = b * step;
      pos[i] = x * GRID - HALF_X;
      pos[i + 1] = H(x, z);
      pos[i + 2] = z * GRID - HALF_Z;
      const dx = H(x - 1, z) - H(x + 1, z), dz = H(x, z - 1) - H(x, z + 1), l = Math.hypot(dx, 2 * GRID, dz);
      nor[i] = dx / l;
      nor[i + 1] = (2 * GRID) / l;
      nor[i + 2] = dz / l;
    }
  // In Kacheln zerlegen, damit außerhalb des Bildes nichts gezeichnet wird
  const mat = paint({
    snow: false, roughness: 0.92, frag: FRAG_GROUND,
    head: 'uniform sampler2D uPaint, uShade, uRoadSnow;',
  });
  const base = mat.onBeforeCompile;
  const pt = groundPaint();
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r);
    s.uniforms.uPaint = { value: pt };
    s.uniforms.uShade = { value: shade };
  };
  const attrPos = new THREE.BufferAttribute(pos, 3), attrNor = new THREE.BufferAttribute(nor, 3);
  const col = new THREE.BufferAttribute(new Uint8Array(nx * nz * 3).fill(255), 3, true), aux = new THREE.BufferAttribute(new Uint8Array(nx * nz * 3), 3);
  const TX = 6, TZ = 4, cx = (nx - 1) / TX, cz = (nz - 1) / TZ;
  for (let ty = 0; ty < TZ; ty++)
    for (let tx = 0; tx < TX; tx++) {
      const idx: number[] = [];
      for (let b = ty * cz; b < (ty + 1) * cz; b++)
        for (let a = tx * cx; a < (tx + 1) * cx; a++) {
          const i = b * nx + a;
          idx.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', attrPos);
      g.setAttribute('normal', attrNor);
      g.setAttribute('color', col);
      g.setAttribute('aMat', aux);
      g.setIndex(idx);
      const x0 = tx * cx * GRID - HALF_X, z0 = ty * cz * GRID - HALF_Z;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + (cx * GRID) / 2, 12, z0 + (cz * GRID) / 2), 46);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  group.add(skirt());
  group.add(water());
  group.add(rails());
  return group;
}

/** Schnittkanten der Platte mit Erdschichten; vorn links bleibt die Werkstatt offen. */
function skirt(): THREE.Mesh {
  const mat = paint({
    snow: false, roughness: 0.95, lamp: 0.0001,
    frag: /* glsl */ `
      float t = vWp.x + vWp.z, y = vWp.y - texture2D(uHeight, mapUv(clamp(vWp.xz, -HALF+0.6, HALF-0.6))).r;
      float w = (vnoise(vec2(t*0.13, 1.0))-0.5)*1.6 + (vnoise(vec2(t*0.6, 4.0))-0.5)*0.3;
      float d = -y + w*smoothstep(0.3,1.5,-y);
      vec3 c = vec3(0.86,0.89,0.94);
      c = mix(c, vec3(0.20,0.14,0.10), smoothstep(0.28,0.36,-y));
      c = mix(c, vec3(0.36,0.25,0.16), smoothstep(1.3,1.5,d));
      c = mix(c, vec3(0.52,0.40,0.27), smoothstep(2.7,2.85,d));
      c = mix(c, vec3(0.34,0.32,0.34), smoothstep(4.0,4.25,d));
      c = mix(c, vec3(0.42,0.40,0.44), smoothstep(8.0,8.3,d));
      float peb = smoothstep(0.72,0.80, vnoise(vec2(t,vWp.y)*2.1));
      c = mix(c, vec3(0.60,0.56,0.50), peb*0.55*step(0.5,-y));
      c *= 0.86 + 0.28*vnoise(vec2(t,vWp.y)*7.0);
      diffuseColor.rgb = c;`,
  });
  const BOT = -6.4;
  const pos: number[] = [], nor: number[] = [];
  const quad = (a: number[], b: number[], ya0: number, ya1: number, yb0: number, yb1: number, n: number[]) => {
    const p = [[a[0]!, ya0, a[1]!], [b[0]!, yb0, b[1]!], [b[0]!, yb1, b[1]!], [a[0]!, ya0, a[1]!], [b[0]!, yb1, b[1]!], [a[0]!, ya1, a[1]!]];
    for (const q of p) {
      pos.push(...q);
      nor.push(...n);
    }
  };
  const W = WORKSHOP;
  for (let i = 0; i < GX - 1; i++) {
    const x0 = i * GRID - HALF_X, x1 = x0 + GRID;
    const h0 = heights[(GZ - 1) * GX + i]!, h1 = heights[(GZ - 1) * GX + i + 1]!;
    if (x0 >= W.x0 && x1 <= W.x1) {
      quad([x0, HALF_Z], [x1, HALF_Z], BOT, W.y0, BOT, W.y0, [0, 0, 1]);
      const top = workshopTop((x0 + x1) / 2);
      quad([x0, HALF_Z], [x1, HALF_Z], top, h0, top, h1, [0, 0, 1]);
    } else quad([x0, HALF_Z], [x1, HALF_Z], BOT, h0, BOT, h1, [0, 0, 1]);
    quad([x1, -HALF_Z], [x0, -HALF_Z], BOT, heights[i + 1]!, BOT, heights[i]!, [0, 0, -1]);
  }
  for (let j = 0; j < GZ - 1; j++) {
    const z0 = j * GRID - HALF_Z, z1 = z0 + GRID;
    quad([HALF_X, z1], [HALF_X, z0], BOT, heights[(j + 1) * GX + GX - 1]!, BOT, heights[j * GX + GX - 1]!, [1, 0, 0]);
    quad([-HALF_X, z0], [-HALF_X, z1], BOT, heights[j * GX]!, BOT, heights[(j + 1) * GX]!, [-1, 0, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

export const whale = { value: new THREE.Vector4(0, 0, 0, 0) };

/** Eis auf dem See, offenes Wasser im Bach. Nachts zieht tief unten etwas Großes seine Bahn. */
function water(): THREE.Group {
  const group = new THREE.Group();
  const seg = 96;
  const pos: number[] = [LAKE.x, LAKE.y, LAKE.z];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    let r = 0.6;
    while (r < 1.3 && lakeDist(LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.z + Math.sin(a) * LAKE.rz * r) < 1.05) r += 0.01;
    pos.push(LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.y, LAKE.z + Math.sin(a) * LAKE.rz * r);
    if (i) idx.push(0, i + 1, i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const common = {
    vertexShader: 'varying vec3 vWp; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  };
  const ice = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...U, uWhale: whale, uDeep: deep },
      ...common,
      fragmentShader: `${GLSL_COMMON}
      uniform vec4 uWhale; uniform float uDeep; varying vec3 vWp;
      float ell(vec2 p, vec2 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.0)/max(k1,1e-4); }
      void main(){
        vec2 p = vWp.xz; vec3 V = normalize(cameraPosition - vWp);
        float n = vnoise(p*0.25), n2 = vnoise(p*1.4);
        float cr = 1.0 - smoothstep(0.0, 0.035, abs(vnoise(p*0.42+7.0)-0.5)) ;
        cr = max(cr, 0.7*(1.0 - smoothstep(0.0,0.03, abs(vnoise(p*0.9+2.0)-0.5))));
        float shore = smoothstep(0.80,1.02, length((p-vec2(${LAKE.x}.0,${LAKE.z}.0))/vec2(${LAKE.rx.toFixed(1)},${LAKE.rz.toFixed(1)})));
        vec3 ice = mix(vec3(0.16,0.33,0.42), vec3(0.34,0.55,0.63), n*0.6+0.25*n2);
        ice = mix(ice, vec3(0.72,0.84,0.90), cr*0.35);
        // Kufenspuren in Bahnen
        float ring = length((p-vec2(${LAKE.x}.0,${LAKE.z}.0))/vec2(${LAKE.rx.toFixed(1)},${LAKE.rz.toFixed(1)}));
        ice = mix(ice, vec3(0.80,0.88,0.93), 0.28*smoothstep(0.86,1.0,vnoise(vec2(ring*150.0, atan(p.y-34.0,p.x-78.0)*3.0)))*step(ring,0.76)*step(0.26,ring));
        float drift = smoothstep(0.62,0.86, n*0.45+n2*0.25+shore*0.75+uCover*0.12);
        ice = mix(ice, vec3(0.83,0.88,0.95), drift*0.9);
        float fres = pow(1.0-clamp(V.y,0.0,1.0),4.0);
        vec3 light = vec3(0.95,0.92,0.86)*uDay*0.95 + vec3(0.055,0.075,0.13);
        vec3 c = ice*light + ice*texture2D(uLight, mapUv(p)).rgb*0.8;
        // gespiegeltes Lampenlicht vom Ufer
        vec2 rv = -V.xz/max(V.y,0.25)*1.6;
        vec3 rl = vec3(0.0); for(int i=1;i<5;i++) rl += texture2D(uLight, mapUv(p + rv*float(i)*1.4 + (n2-0.5)*0.8)).rgb;
        c += rl*0.10*(0.25+fres)*(1.0-drift);
        c += fres*(1.0-drift)*(vec3(0.30,0.36,0.44)*uDay*0.6 + vec3(0.02,0.03,0.06));
        c += uAurora*vec3(0.03,0.20,0.13)*(1.0-drift)*(0.4+fres);
        // Unter dem Eis
        if (uDeep > 0.001) {
          vec2 dp = p + V.xz/max(V.y,0.3)*-1.1;
          vec2 q = dp - uWhale.xy; float ca=cos(uWhale.z), sa=sin(uWhale.z); q = vec2(q.x*ca+q.y*sa, -q.x*sa+q.y*ca);
          float bend = sin(uTime*0.9 + q.x*0.35)*0.10*(3.0-q.x)*0.35; q.y += bend;
          float taper = mix(1.0, 0.22, smoothstep(0.5,-6.0,q.x));
          float d = ell(q, vec2(6.2, 2.0*taper));
          d = min(d, ell(vec2(q.x+6.3, abs(q.y)-0.95)*mat2(0.86,0.5,-0.5,0.86), vec2(0.55,1.15)));
          d = min(d, ell(vec2(q.x-1.6, abs(q.y)-2.0)*mat2(0.8,0.6,-0.6,0.8), vec2(0.5,1.35)));
          float body = 1.0 - smoothstep(-0.5,0.35,d);
          float halo = exp(-max(d,0.0)*1.1);
          float spots = smoothstep(0.80,0.93, vnoise(q*2.6))*body;
          float eye = 1.0 - smoothstep(0.10,0.2, length(vec2(q.x-4.3, abs(q.y)-0.95)));
          vec3 g = vec3(0.04,0.34,0.40)*halo*0.5 + vec3(0.08,0.62,0.66)*body*(0.30+0.35*smoothstep(-2.0,0.0,d)) + vec3(0.6,1.0,0.9)*spots*1.3 + vec3(1.0,0.95,0.7)*eye*1.6;
          c += g*uDeep*(1.0-drift*0.75)*(1.0-cr*0.35);
        }
        gl_FragColor = vec4(applyMist(c, vWp, cameraPosition),1.0);
      }`,
    }),
  );
  group.add(ice);

  const rp: number[] = [], ri: number[] = [];
  const o = pose();
  for (let i = 0; i <= 40; i++) {
    river.at((i / 40) * river.len, o);
    for (const s of [-1, 1]) rp.push(o.x - o.dz * 2.1 * s, -0.46, o.z + o.dx * 2.1 * s);
    if (i) ri.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setIndex(ri);
  group.add(
    new THREE.Mesh(
      rg,
      new THREE.ShaderMaterial({
        uniforms: U, side: THREE.DoubleSide, ...common,
        fragmentShader: `${GLSL_COMMON} varying vec3 vWp;
        void main(){ vec2 p=vWp.xz; vec3 V=normalize(cameraPosition-vWp);
          float n = vnoise(vec2(p.x*2.2, p.y*0.9-uTime*1.5)) , m=vnoise(vec2(p.x*4.0,p.y*2.0-uTime*2.2));
          vec3 c = mix(vec3(0.05,0.14,0.18), vec3(0.15,0.30,0.36), n);
          c += smoothstep(0.72,0.9,n*0.6+m*0.4)*0.35;
          vec3 light = vec3(0.95,0.92,0.86)*uDay + vec3(0.06,0.08,0.13);
          c = c*light + texture2D(uLight,mapUv(p)).rgb*(0.10+0.25*step(0.62,m)) + pow(1.0-clamp(V.y,0.0,1.0),3.0)*vec3(0.2,0.25,0.3)*uDay;
          gl_FragColor = vec4(applyMist(c,vWp,cameraPosition),1.0); }`,
      }),
    ),
  );
  return group;
}
export const deep = { value: 0 };

function rails(): THREE.Mesh {
  const g = new Geo();
  g.snow = 0.25;
  const o = pose(), o2 = pose();
  const rng = makeRng(4);
  const lay = (at: (s: number, out: typeof o) => void, len: number, skip: (s: number) => boolean) => {
    for (let s = 0; s < len; s += 0.62) {
      if (skip(s)) continue;
      at(s, o);
      g.box(1.9, 0.12, 0.26, o.x, 0.02, o.z, rng() < 0.5 ? 0x4a3829 : 0x57432f, { ry: Math.atan2(o.dx, o.dz) });
    }
    for (let s = 0; s < len - 0.01; s += 1.24) {
      if (skip(s) || skip(s + 1.24)) continue;
      at(s, o);
      at(Math.min(len, s + 1.27), o2);
      for (const k of [-0.55, 0.55]) {
        const a = [o.x - o.dz * k, 0.2, o.z + o.dx * k], b = [o2.x - o2.dz * k, 0.2, o2.z + o2.dx * k];
        const l = Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!);
        g.box(0.1, 0.14, l, (a[0]! + b[0]!) / 2, 0.13, (a[2]! + b[2]!) / 2, 0x8d8f96, { ry: Math.atan2(b[0]! - a[0]!, b[2]! - a[2]!), snow: 0 });
      }
    }
  };
  const inTunnel = (s: number) => tunnels.some(([a, b]) => s > a + 3 && s < b - 3);
  lay((s, out) => railMain.at(s, out), railMain.len, inTunnel);
  lay((s, out) => railTown.at(s, out), railTown.len, () => false);
  for (const sd of [SIDING_W, SIDING_S])
    lay((s, out) => {
      railFront.at(sd.from + s, out, sidingOffset(sd, sd.from + s));
      const a = { ...out };
      railFront.at(sd.from + s + 0.2, o2, sidingOffset(sd, sd.from + s + 0.2));
      const l = Math.hypot(o2.x - a.x, o2.z - a.z) || 1;
      out.dx = (o2.x - a.x) / l;
      out.dz = (o2.z - a.z) / l;
    }, sd.to - sd.from, () => false);
  // Bohlen am Übergang
  for (const c of crossingDefs) {
    const p = (c.track === 'front' ? railFront : railTown).at(c.sTrack, o);
    const ry = Math.atan2(p.dx, p.dz);
    for (const [k, w] of [[-1.15, 0.8], [0, 0.82], [1.15, 0.8]] as const)
      for (let u = -3.6; u <= 3.6; u += 0.6) g.box(w, 0.2, 0.52, c.x - p.dz * k + p.dx * u, 0.02, c.z + p.dx * k + p.dz * u, 0x6a5846, { ry, snow: 0 });
  }
  const m = g.mesh(matStatic, false, true);
  return m;
}
