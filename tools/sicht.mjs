// Welche Dreiecke sieht man aus wenigstens einer Richtung? Zeichnet dafür jede Richtung einmal selbst, ohne Grafikkarte und überall gleich. Gebraucht von `masken.mjs`.

/** Blickrichtungen rundum, zum Betrachter hin: je Höhe (Grad) `rund` Stück, von Höhe zu Höhe versetzt */
export function richtungen(rund, hoehen) {
  return hoehen.flatMap((h, j) => Array.from({ length: rund }, (_, i) => {
    const a = ((i + (j % 2) / 2) / rund) * 2 * Math.PI, g = (h * Math.PI) / 180;
    return [Math.sin(a) * Math.cos(g), Math.sin(g), Math.cos(a) * Math.cos(g)];
  }));
}
/** Gezeichnet wird in Blöcken dieser Kante: Sie passen in den Zwischenspeicher des Prozessors, und wo nichts ist, entsteht keiner. */
const BLOCK = 512, tiefe = new Float32Array(BLOCK * BLOCK), wer = new Int32Array(BLOCK * BLOCK);
/** Wie viele Proben im Abstand `schritt` jedes Dreieck aus Richtung `d` trifft. Abgewandte zählen nicht. */
function proben(pos, ecken, [dx, dy, dz], schritt) {
  const l = Math.hypot(dx, dz) || 1, rx = dz / l, rz = -dx / l, ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx, n = ecken.length / 3, p = new Float32Array(n * 9), zahl = new Uint32Array(n);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
  for (let i = 0; i < ecken.length; i++) {
    const v = ecken[i] * 3, x = pos[v], y = pos[v + 1], z = pos[v + 2], a = (x * rx + z * rz) / schritt, b = (x * ux + y * uy + z * uz) / schritt;
    p[i * 3] = a;
    p[i * 3 + 1] = b;
    p[i * 3 + 2] = x * dx + y * dy + z * dz;
    x0 = Math.min(x0, a);
    x1 = Math.max(x1, a);
    y0 = Math.min(y0, b);
  }
  const spalten = Math.ceil((x1 - x0 + 2) / BLOCK), bloecke = new Map();
  for (let i = 0; i < n; i++) {
    const o = i * 9, ax = p[o], ay = p[o + 1], bx = p[o + 3], by = p[o + 4], cx = p[o + 6], cy = p[o + 7];
    if ((bx - ax) * (cy - ay) - (cx - ax) * (by - ay) <= 0) continue;
    const s1 = Math.floor((Math.max(ax, bx, cx) - x0) / BLOCK), z1 = Math.floor((Math.max(ay, by, cy) - y0) / BLOCK);
    for (let z = Math.floor((Math.min(ay, by, cy) - y0) / BLOCK); z <= z1; z++) for (let s = Math.floor((Math.min(ax, bx, cx) - x0) / BLOCK); s <= s1; s++) {
      const k = z * spalten + s, b = bloecke.get(k);
      if (b) b.push(i);
      else bloecke.set(k, [i]);
    }
  }
  for (const [nr, drin] of bloecke) {
    const seite = x0 + (nr % spalten) * BLOCK, oben = y0 + Math.floor(nr / spalten) * BLOCK;
    tiefe.fill(-Infinity);
    wer.fill(-1);
    for (const i of drin) {
      const o = i * 9, ax = p[o] - seite, ay = p[o + 1] - oben, bx = p[o + 3] - seite, by = p[o + 4] - oben, cx = p[o + 6] - seite, cy = p[o + 7] - oben, az = p[o + 2], bz = p[o + 5], cz = p[o + 8], f = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      const links = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), rechts = Math.min(BLOCK - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), von = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), bis = Math.min(BLOCK - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      const gs = (by - cy) / f, gv = (cy - ay) / f;
      for (let y = von; y <= bis; y++) {
        const py = y + 0.5, px = links + 0.5;
        const s0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / f, v0 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / f;
        // Wo die Zeile das Dreieck schneidet, auf eine Probe genau. Darin entscheidet weiter jede Probe selbst.
        let anfang = 0, ende = rechts - links;
        for (let k = 0; k < 3; k++) {
          const wert = k === 0 ? s0 : k === 1 ? v0 : 1 - s0 - v0, g = k === 0 ? gs : k === 1 ? gv : -gs - gv;
          if (g > 0) anfang = Math.max(anfang, Math.floor(-wert / g) - 1);
          else if (g < 0) ende = Math.min(ende, Math.ceil(-wert / g) + 1);
          else if (wert < 0) ende = -1;
        }
        let s = s0 + gs * anfang, v = v0 + gv * anfang;
        for (let x = links + anfang, k = y * BLOCK + x, bis = links + ende; x <= bis; x++, k++, s += gs, v += gv) {
          const t = 1 - s - v;
          if (s < 0 || v < 0 || t < 0) continue;
          const z = s * az + v * bz + t * cz;
          if (z > tiefe[k]) {
            tiefe[k] = z;
            wer[k] = i;
          }
        }
      }
    }
    for (let k = 0; k < wer.length; k++) if (wer[k] >= 0) zahl[wer[k]]++;
  }
  return zahl;
}
/** Je Teil und Richtung darf so viel fehlen, höchstens aber ein Viertel davon: Sonst verschwänden Teile von einem Bildpunkt ganz, und mit vielen davon der weiße Saum am Budendach. */
function bleibt(pos, ecken, teil, schritt, richtungen, frei, nur) {
  const n = teil.length, sicht = richtungen.map((d) => proben(pos, ecken, d, schritt)), out = new Uint8Array(n);
  for (let a = 0, b; a < n; a = b) {
    for (b = a; b < n && teil[b] === teil[a]; ) b++;
    if (!nur(teil[a])) continue;
    const darf = sicht.map((v) => Math.min(frei, v.subarray(a, b).reduce((s, q) => s + q, 0) / 4)), fehlt = new Uint32Array(sicht.length), meiste = Array.from({ length: b - a }, (_, i) => sicht.reduce((m, v) => Math.max(m, v[a + i]), 0));
    for (const i of meiste.map((_, i) => i).sort((x, y) => meiste[x] - meiste[y] || x - y)) {
      if (!meiste[i]) continue;
      if (sicht.some((v, k) => v[a + i] && fehlt[k] + v[a + i] > darf[k])) out[a + i] = 1;
      else sicht.forEach((v, k) => (fehlt[k] += v[a + i]));
    }
  }
  return out;
}
/**
 * Je Dreieck 1, wenn es bleibt. `ecken`: drei Nummern je Dreieck; `teil`: sein Bauteil, aufeinanderfolgend.
 * `rang(teil)`: 0, was auf dieser Stufe stets gezeichnet wird. Höhere Ränge fehlen je nach Abstand oder kommen später. Darum verdeckt jeder Rang nur seinesgleichen und höhere.
 */
export function sichtbar(pos, ecken, teil, schritt, richtungen, frei, rang) {
  const out = new Uint8Array(teil.length);
  for (const r of new Set(teil.map(rang))) {
    const da = [], stelle = [];
    for (let i = 0; i < teil.length; i++) if (rang(teil[i]) <= r) {
      da.push(ecken[i * 3], ecken[i * 3 + 1], ecken[i * 3 + 2]);
      stelle.push(i);
    }
    bleibt(pos, Uint32Array.from(da), stelle.map((i) => teil[i]), schritt, richtungen, frei, (t) => rang(t) === r).forEach((b, k) => b && (out[stelle[k]] = 1));
  }
  return out;
}
