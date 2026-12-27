import * as THREE from 'three';
import { makeRng } from '../../../core/math.ts';
import { paint } from '../../../view/material.ts';

/** Bemaltes Fensterglas. Jedes Bild erzählt etwas aus der Stadt, keines aus einem Lehrbuch. */
export type Bild = 'stern' | 'lok' | 'brezel' | 'schaf' | 'fisch' | 'schneemann' | 'mond' | 'sonne' | 'tanne' | 'rose';
type Feld = { readonly bild: Bild; readonly x: number; readonly w: number; /** Grundfarbe und Rand, Farbton in Grad */ readonly ton: number; readonly rand: readonly [number, number] };
const W = 2048, H = 512, WEIT = 208, SCHMAL = 176;
const FELDER: readonly Feld[] = [
  { bild: 'lok', x: 0, w: WEIT, ton: 212, rand: [4, 44] }, { bild: 'schaf', x: WEIT, w: WEIT, ton: 150, rand: [44, 350] }, { bild: 'brezel', x: WEIT * 2, w: WEIT, ton: 350, rand: [44, 212] },
  { bild: 'fisch', x: WEIT * 3, w: WEIT, ton: 192, rand: [28, 330] }, { bild: 'schneemann', x: WEIT * 4, w: WEIT, ton: 262, rand: [44, 160] }, { bild: 'stern', x: WEIT * 5, w: WEIT, ton: 224, rand: [350, 44] },
  { bild: 'mond', x: WEIT * 6, w: SCHMAL, ton: 238, rand: [44, 4] }, { bild: 'sonne', x: WEIT * 6 + SCHMAL, w: SCHMAL, ton: 14, rand: [212, 44] }, { bild: 'tanne', x: WEIT * 6 + SCHMAL * 2, w: SCHMAL, ton: 206, rand: [350, 128] },
  { bild: 'rose', x: WEIT * 6 + SCHMAL * 3, w: 256, ton: 218, rand: [44, 350] },
];
/** Lichtfarbe, die ein Fenster nachts auf den Schnee wirft */
export const schein = (b: Bild): number => new THREE.Color().setHSL(FELDER.find((f) => f.bild === b)!.ton / 360, 0.7, 0.55).getHex();

type G = CanvasRenderingContext2D;
const BLEI = '#15110f';
/** Zeichnet die Figur im Feld −1 … 1, y nach unten; jede Scheibe bekommt ihre Bleirute. */
function figur(g: G, b: Bild): void {
  const f = (c: string) => { g.fillStyle = c; g.fill(); g.stroke(); };
  const v = (c: string, ...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.closePath(); f(c); };
  const o = (c: string, x: number, y: number, rx: number, ry = rx) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); f(c); };
  const s = (c: string, x: number, y: number, r: number, n: number, k: number) => { const p: number[] = []; for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI, q = i % 2 ? r * k : r; p.push(x + Math.sin(a) * q, y - Math.cos(a) * q); } v(c, ...p); };
  const haus = (x: number, w: number, h: number, c: string, d: string) => { v(c, x, 0.95, x, 0.95 - h, x + w, 0.95 - h, x + w, 0.95); v(d, x - 0.04, 0.95 - h, x + w / 2, 0.95 - h - w * 0.7, x + w + 0.04, 0.95 - h); v('#ffe08a', x + w * 0.35, 0.8, x + w * 0.35, 0.62, x + w * 0.65, 0.62, x + w * 0.65, 0.8); };
  if (b === 'stern') { s('#ffd23e', 0, -0.35, 0.62, 8, 0.45); o('#fff3c4', 0, -0.35, 0.2); haus(-0.85, 0.5, 0.42, '#c8402f', '#7a2a5c'); haus(-0.28, 0.56, 0.55, '#e8a23a', '#8c2f2b'); haus(0.36, 0.5, 0.42, '#3f9a62', '#2c4a7c'); }
  if (b === 'lok') {
    for (const [x, y, r] of [[-0.35, -0.62, 0.2], [-0.02, -0.8, 0.26], [0.4, -0.78, 0.3]] as const) o('#f1f4fb', x, y, r);
    v('#e2b64c', -0.62, -0.05, -0.7, -0.42, -0.36, -0.42, -0.44, -0.05); v('#cf3327', -0.8, 0.45, -0.8, -0.05, 0.2, -0.05, 0.2, 0.45); v('#2f7a4c', 0.2, 0.45, 0.2, -0.4, 0.8, -0.4, 0.8, 0.45); v('#ffe08a', 0.34, 0, 0.34, -0.26, 0.66, -0.26, 0.66, 0); v('#7a4c2c', -0.95, 0.95, -0.95, 0.82, 0.95, 0.82, 0.95, 0.95);
    for (const x of [-0.55, 0, 0.55]) { o('#e2b64c', x, 0.58, 0.24); o('#8c2f2b', x, 0.58, 0.09); }
  }
  if (b === 'schaf') { v('#4fae5e', -0.95, 0.95, -0.95, 0.6, 0, 0.45, 0.95, 0.6, 0.95, 0.95); for (const x of [-0.4, -0.15, 0.2, 0.42]) v('#4b3a34', x, 0.75, x, 0.25, x + 0.12, 0.25, x + 0.12, 0.75); for (const [x, y] of [[-0.5, 0], [-0.25, -0.24], [0.1, -0.28], [0.4, -0.12], [0.45, 0.16], [0.1, 0.24], [-0.3, 0.24], [0, 0]] as const) o('#fff6e6', x, y, 0.29); o('#5a4640', -0.62, -0.2, 0.2, 0.26); v('#e2402f', -0.62, 0.1, -0.4, -0.02, -0.28, 0.12, -0.35, 0.55, -0.52, 0.5, -0.48, 0.2); }
  if (b === 'brezel') {
    const zug = () => { g.beginPath(); g.moveTo(-0.3, 0.62); g.bezierCurveTo(0.2, 0.2, 0.95, -0.1, 0.72, -0.5); g.bezierCurveTo(0.5, -0.85, 0.05, -0.6, 0, -0.15); g.bezierCurveTo(-0.05, -0.6, -0.5, -0.85, -0.72, -0.5); g.bezierCurveTo(-0.95, -0.1, -0.2, 0.2, 0.3, 0.62); };
    const l = g.lineWidth; g.lineCap = 'round'; g.lineWidth = 0.34; zug(); g.stroke(); g.strokeStyle = '#e8952e'; g.lineWidth = 0.24; zug(); g.stroke(); g.strokeStyle = BLEI; g.lineWidth = l;
    for (const [x, y] of [[-0.6, -0.55], [0.58, -0.58], [0.66, -0.25], [-0.68, -0.22], [0.2, 0.32], [-0.22, 0.34]] as const) { g.fillStyle = '#fffaf0'; g.fillRect(x - 0.04, y - 0.04, 0.09, 0.09); }
    s('#ffd23e', 0, 0.88, 0.16, 5, 0.45); s('#ffd23e', -0.7, 0.75, 0.13, 5, 0.45); s('#ffd23e', 0.7, 0.75, 0.13, 5, 0.45);
  }
  if (b === 'fisch') { o('#e6f6ff', 0, 0.5, 0.92, 0.42); o('#1f6fb5', 0, 0.5, 0.66, 0.27); v('#ff8a2c', 0.1, 0.4, 0.42, 0.62, -0.05, 0.62); o('#ff8a2c', -0.02, -0.05, 0.34, 0.5); v('#ffc23e', -0.32, 0.1, -0.62, -0.1, -0.33, -0.2); v('#ffc23e', 0.3, 0.1, 0.6, -0.1, 0.31, -0.2); o('#fffaf0', -0.12, -0.32, 0.09); o('#fffaf0', 0.14, -0.32, 0.09); g.beginPath(); g.moveTo(0, -0.55); g.lineTo(0.05, -1); g.stroke(); }
  if (b === 'schneemann') { o('#f4f8ff', 0, 0.55, 0.46, 0.4); o('#f4f8ff', 0, -0.02, 0.34, 0.3); o('#f4f8ff', 0, -0.45, 0.25); v('#c8302a', -0.32, -0.28, 0.32, -0.28, 0.3, -0.14, 0.24, 0.3, 0.08, 0.28, 0.1, -0.12, -0.3, -0.14); v('#5b2f7a', -0.36, -0.62, 0.36, -0.62, 0.22, -0.68, 0.2, -1, -0.2, -1, -0.22, -0.68); v('#ff8a2c', 0, -0.48, 0.02, -0.38, -0.36, -0.38); o('#d9a441', 0.72, -0.5, 0.16, 0.24); v('#7a4c2c', 0.68, -0.26, 0.76, -0.26, 0.76, 0.9, 0.68, 0.9); }
  if (b === 'mond') { o('#ffe08a', 0, -0.2, 0.68); o('#3b4fae', 0.28, -0.38, 0.52); v('#2b2230', -0.52, 0.95, -0.5, 0.35, -0.34, 0.05, -0.46, -0.3, -0.26, -0.18, -0.1, -0.18, 0.06, -0.32, 0, 0.08, 0.14, 0.4, 0.16, 0.95); v('#c8302a', -0.38, 0.02, 0, 0.02, 0, 0.12, -0.38, 0.12); s('#fff3c4', 0.5, -0.5, 0.2, 5, 0.45); }
  if (b === 'sonne') { s('#ffb52e', 0, 0, 0.95, 12, 0.62); o('#ffe27a', 0, 0, 0.5); o('#e2702a', -0.18, -0.1, 0.06); o('#e2702a', 0.18, -0.1, 0.06); g.beginPath(); g.arc(0, 0.05, 0.26, 0.3, Math.PI - 0.3); g.stroke(); }
  if (b === 'tanne') { v('#8a5a30', -0.1, 0.95, -0.1, 0.7, 0.1, 0.7, 0.1, 0.95); for (const [y, w] of [[0.72, 0.72], [0.3, 0.56], [-0.1, 0.4]] as const) v(y > 0.5 ? '#2f8a4c' : y > 0 ? '#3fa35c' : '#58b86c', -w, y, 0, y - 0.72, w, y); s('#ffd23e', 0, -0.82, 0.2, 5, 0.45); for (const [x, y] of [[-0.4, 0.58], [0.1, 0.5], [0.42, 0.62], [-0.16, 0.14], [0.24, 0.1], [0, -0.3]] as const) o('#ff5a3c', x, y, 0.08); }
  if (b === 'rose') { for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * Math.PI * 2); o(i % 2 ? '#e2402f' : '#ffc23e', 0, -0.56, 0.2, 0.32); g.restore(); } s('#fff3c4', 0, 0, 0.32, 8, 0.5); }
}
export function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), rng = makeRng(1748);
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = BLEI;
  g.fillRect(0, 0, W, H);
  for (const { bild, x, w, ton, rand } of FELDER) {
    const h = bild === 'rose' ? 256 : H, scheibe = (px: readonly (readonly [number, number])[], t: number, s: number, l: number) => { g.fillStyle = `hsl(${t + rng.range(-9, 9)} ${s}% ${l + rng.range(-7, 7)}%)`; g.beginPath(); for (const [a, b] of px) g.lineTo(a, b); g.closePath(); g.fill(); g.stroke(); };
    g.save();
    g.beginPath();
    g.rect(x, 0, w, h);
    g.clip();
    g.strokeStyle = BLEI;
    g.lineJoin = 'round';
    g.lineWidth = 3.2;
    // Grund aus schrägen Rauten
    const n = bild === 'rose' ? 7 : 5, k = w / n;
    for (let r = -1; r * k * 0.8 < h + k; r++) for (let i = -1; i <= n; i++) {
      const a = x + (i + (r % 2 ? 0.5 : 0)) * k, y = r * k * 0.8;
      scheibe([[a + k / 2, y - k * 0.8], [a + k, y], [a + k / 2, y + k * 0.8], [a, y]], ton + (rng() < 0.18 ? 34 : 0), 66, 35);
    }
    // Feld der Figur mit Strahlenkranz
    const cx = x + w / 2, cy = bild === 'rose' ? h / 2 : h * 0.57, R = w * 0.44;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, b = ((i + 1) / 20) * Math.PI * 2, q = R * 1.1;
      scheibe([[cx, cy], [cx + Math.cos(a) * q, cy + Math.sin(a) * q * 1.12], [cx + Math.cos(b) * q, cy + Math.sin(b) * q * 1.12]], ton + (i % 2 ? 26 : -14), 60, i % 2 ? 56 : 46);
    }
    // Rand aus Steinchen
    if (bild !== 'rose') for (let y = 0, i = 0; y < h; y += 21, i++) for (const e of [0, 1]) scheibe([[x + e * (w - 15), y], [x + e * (w - 15) + 15, y], [x + e * (w - 15) + 15, y + 21], [x + e * (w - 15), y + 21]], rand[(i + e) % 2]!, 84, 50);
    g.translate(cx, cy);
    g.scale(R * 0.96, R * 0.96);
    g.lineWidth = 3.4 / R;
    figur(g, bild);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Fläche w × h mit einem Bild, Vorderseite nach +z, Fuß auf y = 0 */
export function scheibe(b: Bild, w: number, h: number): THREE.BufferGeometry {
  const p = (b === 'rose' ? new THREE.CircleGeometry(w / 2, 20) : new THREE.PlaneGeometry(w, h)).translate(0, h / 2, 0), f = FELDER.find((q) => q.bild === b)!, uv = p.getAttribute('uv'), low = b === 'rose' ? 0.5 : 0;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (f.x + 1 + uv.getX(i) * (f.w - 2)) / W, low + uv.getY(i) * (1 - low));
  return p;
}

/** Leuchtet in der eigenen Farbe, so stark wie `emissive`: Innenraum und Glas hängen an Andacht und Netz, nicht an der Dämmerung. */
const EIGEN = 'totalEmissiveRadiance *= diffuseColor.rgb;';
export function glasMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  return paint({ map, roughness: 0.28, frag: EIGEN, lamp: 0.5 });
}
export const raumMaterial = (): THREE.MeshStandardMaterial => paint({ snow: false, roughness: 0.8, frag: EIGEN, lamp: 0.15 });
