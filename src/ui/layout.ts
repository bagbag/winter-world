import type { Insets } from '../contract.ts';

export type Box = { left: number; top: number; right: number; bottom: number };

/**
 * Verdeckter Rand: Jede Fläche wird der Seite zugeschlagen, an der sie am wenigsten Bild kostet.
 * Die größte kommt zuerst, damit kleine Teile in ihrem Schatten nichts zusätzlich kosten.
 */
export function insetsOf(boxes: readonly Box[], width: number, height: number): Insets {
  const i = { top: 0, right: 0, bottom: 0, left: 0 };
  const area = (b: Box) => (b.right - b.left) * (b.bottom - b.top);
  for (const b of [...boxes].sort((p, q) => area(q) - area(p))) {
    if (b.right <= b.left || b.bottom <= b.top) continue;
    const need = { top: b.bottom, right: width - b.left, bottom: height - b.top, left: b.right };
    if ((Object.keys(need) as (keyof Insets)[]).some((k) => need[k] <= i[k])) continue;
    const cost = (k: keyof Insets) => (Math.max(0, need[k] - i[k])) / (k === 'top' || k === 'bottom' ? height : width);
    const side = (Object.keys(need) as (keyof Insets)[]).reduce((p, q) => (cost(q) < cost(p) ? q : p));
    i[side] = need[side];
  }
  return i;
}

export type Point = { readonly x: number; readonly y: number };
/** Mitte einer Taste; ohne eigene Breite gilt `gapX`. */
type Key = Point & { readonly w?: number };
/**
 * Verschiebt eine Fläche der Größe w × h um ihre Mitte so, dass sie möglichst wenige Punkte der Linien verdeckt, und nicht weiter als nötig.
 * Mit `inside` bleibt sie in diesem Rahmen und darf dafür bis an dessen Rand.
 */
export function clear(p: Point, w: number, h: number, lines: readonly Point[], inside?: Box): { x: number; y: number } {
  const fit = (v: number, a: number, b: number, half: number) => Math.min(Math.max(v, a + half), Math.max(a + half, b - half));
  const xs = inside ? [p.x, inside.left + w / 2, inside.right - w / 2] : [p.x, p.x - w / 2, p.x + w / 2, p.x - w, p.x + w], ys = inside ? [p.y, inside.top + h / 2, inside.bottom - h / 2] : [p.y, p.y - h, p.y + h];
  let best = { x: p.x, y: p.y }, least = Infinity;
  for (const x0 of xs) for (const y0 of ys) {
    const x = inside ? fit(x0, inside.left, inside.right, w / 2) : x0, y = inside ? fit(y0, inside.top, inside.bottom, h / 2) : y0;
    const cost = lines.filter((q) => Math.abs(q.x - x) < w / 2 && Math.abs(q.y - y) < h / 2).length + Math.hypot(x - p.x, y - p.y) * 0.01;
    if (cost < least) [best, least] = [{ x, y }, cost];
  }
  return best;
}
const wide = (a: Key, b: Key, gapX: number): number => ((a.w ?? gapX) + (b.w ?? gapX)) / 2;

/** Schiebt Tasten auseinander, bis keine die andere bedeckt. Punkte in Pixeln, Ergebnis im Rahmen. */
export function spread(points: readonly Key[], gapX: number, gapY: number, width: number, height: number): { x: number; y: number }[] {
  const p = points.map((q) => ({ x: q.x, y: q.y }));
  const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
  for (let round = 0; round < 120; round++) {
    let moved = false;
    for (let a = 0; a < p.length; a++)
      for (let b = a + 1; b < p.length; b++) {
        const A = p[a]!, B = p[b]!, dx = B.x - A.x, dy = B.y - A.y, gap = wide(points[a]!, points[b]!, gapX), ox = gap - Math.abs(dx), oy = gapY - Math.abs(dy);
        if (ox <= 0.5 || oy <= 0.5) continue;
        moved = true;
        if (ox / gap < oy / gapY) {
          const m = (dx < 0 ? -ox : ox) / 2;
          A.x -= m;
          B.x += m;
        } else {
          const m = (dy < 0 ? -oy : oy) / 2;
          A.y -= m;
          B.y += m;
        }
      }
    for (const [i, q] of p.entries()) {
      const half = (points[i]!.w ?? gapX) / 2;
      q.x = clamp(q.x, half, width - half);
      q.y = clamp(q.y, gapY / 2, height - gapY / 2);
    }
    if (!moved) break;
  }
  return p;
}

/** Wie `spread`, aber wenn der Platz nicht für alle reicht, fallen Punkte vom Ende der Liste weg, bis keiner einen anderen bedeckt. */
export function seat(points: readonly Key[], gapX: number, gapY: number, width: number, height: number): { x: number; y: number }[] {
  for (let n = points.length; n > 1; n--) {
    const p = spread(points.slice(0, n), gapX, gapY, width, height);
    if (!p.some((a, i) => p.slice(i + 1).some((b, k) => wide(points[i]!, points[i + 1 + k]!, gapX) - Math.abs(a.x - b.x) > 2 && gapY - Math.abs(a.y - b.y) > 2))) return p;
  }
  return spread(points.slice(0, 1), gapX, gapY, width, height);
}

/**
 * Rückt Schilder in den Rahmen und an allem Belegten vorbei, so wenig wie möglich nach oben oder unten.
 * Wer zuerst in der Liste steht, bleibt am ehesten an seinem Platz. `null`: Es ist keiner frei.
 */
export function tuck(signs: readonly { x: number; y: number; w: number }[], h: number, frame: Box, taken: readonly Box[]): ({ x: number; y: number } | null)[] {
  const full = [...taken];
  return signs.map(({ x: x0, y: y0, w }) => {
    const x = Math.max(frame.left + w / 2, Math.min(frame.right - w / 2, x0)), low = frame.top + h / 2, high = frame.bottom - h / 2;
    const near = full.filter((b) => b.left < x + w / 2 && b.right > x - w / 2);
    const y = [Math.max(low, Math.min(high, y0)), ...near.flatMap((b) => [b.top - h / 2, b.bottom + h / 2])]
      .filter((v) => v >= low && v <= high && !near.some((b) => b.top < v + h / 2 && b.bottom > v - h / 2)).sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0))[0];
    if (y === undefined) return null;
    full.push({ left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 });
    return { x, y };
  });
}
