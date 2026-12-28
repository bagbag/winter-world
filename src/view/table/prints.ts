/** Alles Gedruckte und Geschriebene am Tisch und im Zimmer: ein Blatt, ein Netz. Nach einem Sprachwechsel malt es sich neu. */
import * as THREE from 'three';
import { beimWechsel, t } from '../../sprache/index.ts';

const SIZE = 1024;
/** Ausschnitte des Blatts: x, y, Breite, Höhe */
const TILES = {
  zeitung: [0, 0, 512, 640], schlagzeile: [0, 0, 512, 328], klappe: [512, 0, 400, 256], plan: [512, 256, 512, 80], modell: [512, 336, 420, 180],
  berge: [512, 520, 250, 120], bäume: [768, 520, 250, 120], schienen: [512, 648, 250, 120], schnee: [768, 648, 250, 120], häuser: [512, 776, 250, 120], mond: [768, 776, 250, 120],
} as const;
export type Print = keyof typeof TILES;

export class Prints {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  /** Blatt mit der Mitte `at`, Schauseite nach `ry` (0 blickt nach +z), Drehung `turn` in der Fläche, mit `flat` liegend */
  put(name: Print, w: number, h: number, at: readonly [number, number, number], ry: number, turn = 0, flat = false): void {
    const [x0, y0, tw, th] = TILES[name], m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(flat ? -Math.PI / 2 : 0, ry, turn, 'YXZ')).setPosition(...at), v = new THREE.Vector3(), n = new THREE.Vector3(0, 0, 1).transformDirection(m);
    for (const [p, q] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
      this.pos.push(...v.set(p * w, q * h, 0).applyMatrix4(m).toArray());
      this.nor.push(...n.toArray());
      this.uv.push((x0 + (p + 0.5) * tw) / SIZE, 1 - (y0 + (0.5 - q) * th) / SIZE);
    }
  }
  geometry(): THREE.BufferGeometry {
    const n = this.pos.length / 3, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

/** Das gemalte Blatt für alle `Prints` */
export function printed(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const draw = () => {
    write(c.getContext('2d')!);
    map.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  beimWechsel(draw);
  return map;
}

const SERIF = '"Old Standard TT", serif', PLAIN = '"Barlow Semi Condensed", sans-serif';
function write(c: CanvasRenderingContext2D): void {
  const fit = (s: string, x: number, y: number, w: number, size: number, font: string) => {
    c.font = `${size}px ${font}`;
    c.font = `${Math.min(size, (size * w) / c.measureText(s).width)}px ${font}`;
    c.fillText(s, x, y);
  };
  /** Zettel mit Zeilen gleicher Größe */
  const note = (name: Print, text: string, paper: string, ink: string, size: number) => {
    const [x, y, w, h] = TILES[name], lines = t(text).split('\n');
    c.fillStyle = paper;
    c.fillRect(x, y, w, h);
    c.fillStyle = ink;
    lines.forEach((l, i) => fit(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.3 + size * 0.34, w * 0.88, size, PLAIN));
  };
  c.clearRect(0, 0, SIZE, SIZE);
  c.textAlign = 'center';
  c.fillStyle = '#c9c0a6';
  c.fillRect(0, 0, 512, 640);
  c.fillStyle = '#4b463d';
  fit(t('Tischrand-Bote'), 256, 74, 420, 70, '"UnifrakturCook", serif');
  c.fillRect(28, 94, 456, 3);
  fit(t('Gips ausverkauft'), 256, 162, 450, 64, SERIF);
  fit(t('Unbekannter kauft alles auf'), 256, 204, 420, 32, SERIF);
  c.fillStyle = '#8b8371';
  for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) if (k !== 1 || i > 11) c.fillRect(30 + k * 154, 236 + i * 16, i % 7 === 6 ? 84 : 142, 6);
  c.fillStyle = '#9d937c';
  c.fillRect(184, 236, 142, 170);
  c.fillStyle = '#d8cfb5';
  c.beginPath();
  for (const [x, y] of [[192, 396], [240, 288], [262, 330], [284, 300], [318, 396]] as const) c.lineTo(x, y);
  c.fill();
  note('klappe', 'Zug steckt im Berg?\nHier klopfen.', '#efe4c4', '#39424d', 54);
  note('plan', 'Der Tisch, von oben', '#2c5874', '#cfe0ea', 50);
  note('modell', 'Das Zimmer.\nFehlt noch: ich.', '#efe4c4', '#39424d', 58);
  for (const [name, text] of [['berge', 'Berge,\nübrig'], ['bäume', 'Bäume,\nklein'], ['schienen', 'Schienen,\nkrumm'], ['schnee', 'Schnee,\nReserve'], ['häuser', 'Häuser,\nnoch ohne Dach'], ['mond', 'Ersatzmond']] as const) note(name, text, '#d9ccab', '#3a3430', 44);
}
