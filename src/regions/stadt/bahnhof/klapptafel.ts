import * as THREE from 'three';
import { t } from '../../../sprache/index.ts';
import { paint } from '../../../view/material.ts';
import { malNach } from '../../../view/schriften.ts';

/** Fallblattanzeige. Jede Stelle blättert durch ihr Alphabet, bis sie stimmt. */
export type FlapSpec = { readonly rows: number; readonly cols: number; readonly w: number; readonly h: number };
export type FlapBoard = THREE.Mesh & {
  /** Zeilen mit \n getrennt, wie bei `sign`. `stripes` färbt die Marke vor jeder Zeile. */
  write(text: string, stripes?: readonly (string | undefined)[]): void;
  /** Weltzeit in Sekunden. Nach einer Lücke steht sofort der richtige Text da. */
  tick(time: number): void;
};
const ABC = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789:.,-!?×';
const RATE = 18, MOST = 14, LEAD = 0.05;

export function flapBoard({ rows, cols, w, h }: FlapSpec): FlapBoard {
  const c = document.createElement('canvas');
  const cell = Math.floor(2048 / (cols + 1)), tall = Math.round((cell * (h / rows)) / (w / (cols + 1)));
  c.width = cell * (cols + 1);
  c.height = tall * rows;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const n = rows * cols;
  /** Blätter bis zum Ziel, gezählt ab `began` */
  const goal = new Int16Array(n), left = new Int16Array(n), drawn = new Float32Array(n).fill(-1);
  let began = -1e9, now = 0, stripes: readonly (string | undefined)[] = [];
  const letter = (k: number) => ABC[((k % ABC.length) + ABC.length) % ABC.length]!;

  const half = (x: number, y: number, ch: string, lower: boolean, squash: number, shade: number) => {
    const gap = cell * 0.05, mid = y + tall / 2, hh = tall / 2 - gap;
    g.save();
    g.translate(x, mid);
    g.scale(1, squash);
    g.beginPath();
    g.rect(gap, lower ? 1 : -hh, cell - gap * 2, hh - 1);
    g.fillStyle = `rgb(${34 + shade},${37 + shade},${41 + shade})`;
    g.fill();
    g.clip();
    g.fillStyle = '#ffe9b0';
    g.fillText(ch, cell / 2, tall * 0.045);
    g.restore();
  };
  const draw = (i: number, steps: number) => {
    const x = ((i % cols) + 1) * cell, y = Math.floor(i / cols) * tall;
    g.fillStyle = '#0b0c0e';
    g.fillRect(x, y, cell, tall);
    const k = Math.floor(steps), f = steps - k, old = letter(goal[i]! - Math.ceil(steps)), next = letter(goal[i]! - k);
    half(x, y, f ? next : old, false, 1, 10);
    half(x, y, f ? letter(goal[i]! - k - 1) : old, true, 1, 0);
    // Das fallende Blatt: vorn der alte obere, hinten der neue untere Halbbuchstabe
    if (f > 0.5) half(x, y, letter(goal[i]! - k - 1), false, (f - 0.5) * 2, 22);
    else if (f) half(x, y, next, true, 1 - f * 2, 22);
    drawn[i] = steps;
  };
  const paintAll = () => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${tall * 0.74}px "Barlow Semi Condensed", sans-serif`;
    let changed = false;
    for (let i = 0; i < n; i++) {
      const s = Math.max(0, left[i]! - Math.max(0, now - began - ((i % cols) + Math.floor(i / cols)) * LEAD) * RATE), q = Math.round(s * 4) / 4;
      if (q === drawn[i]) continue;
      draw(i, q);
      changed = true;
    }
    if (changed) tex.needsUpdate = true;
  };
  const marks = () => {
    for (let r = 0; r < rows; r++) {
      g.fillStyle = '#0b0c0e';
      g.fillRect(0, r * tall, cell, tall);
      g.fillStyle = stripes[r] ?? '#22252a';
      g.fillRect(cell * 0.3, r * tall + tall * 0.12, cell * 0.44, tall * 0.76);
    }
    tex.needsUpdate = true;
  };
  marks();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint({ map: tex, roughness: 0.55, lamp: 1.5 }));
  malNach(() => {
    drawn.fill(-1);
    paintAll();
  });
  return Object.assign(m, {
    write(text: string, s: readonly (string | undefined)[] = []) {
      const lines = text.toUpperCase().split('\n');
      let any = false;
      for (let r = 0; r < rows; r++)
        for (let k = 0; k < cols; k++) {
          const i = r * cols + k, to = Math.max(0, ABC.indexOf(lines[r]?.[k] ?? ' '));
          if (to === goal[i]) {
            left[i] = 0;
            continue;
          }
          left[i] = Math.min(MOST, (to - goal[i]! + ABC.length) % ABC.length);
          goal[i] = to;
          any = true;
        }
      if (s.some((v, i) => v !== stripes[i])) {
        stripes = [...s];
        marks();
      }
      if (any) began = now;
      paintAll();
    },
    tick(time: number) {
      if (time - now > 1 || time < now) began = -1e9;
      now = time;
      paintAll();
    },
  });
}

/** Was die Tafeln melden. Uhrzeiten gibt es keine, denn die Züge kommen, wenn sie kommen. */
export type Arrival = { readonly name: string; /** Sekunden bis zur Einfahrt, 0 am Bahnsteig */ readonly eta: number; readonly stripe: string };
/** Wie bald ein Zug kommt, so genau es die Tafel sagt */
export const frist = (eta: number): string => (eta <= 0 ? 'jetzt!' : eta < 60 ? 'in Kürze' : 'später');
/** Erst übersetzen, dann mit Leerzeichen auffüllen: Danach sind es keine Sätze mehr. */
export function timetable(list: readonly Arrival[], misses: number, cols: number): { text: string; stripes: string[] } {
  const row = (a: string, b: string) => a.slice(0, cols - b.length - 1).padEnd(cols - b.length) + b;
  const rows = [...list].sort((a, b) => a.eta - b.eta).map((z) => ({ s: row(t(z.name), t(frist(z.eta))), c: z.stripe }));
  return { text: [...rows.map((r) => r.s), row(t('Herr Eilig'), t(`${misses} × knapp`))].join('\n'), stripes: [...rows.map((r) => r.c), '#e0a13a'] };
}
