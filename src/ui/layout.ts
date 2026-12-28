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

/** Schiebt Tasten auseinander, bis keine die andere bedeckt. Punkte in Pixeln, Ergebnis im Rahmen. */
export function spread(points: readonly { x: number; y: number }[], gapX: number, gapY: number, width: number, height: number): { x: number; y: number }[] {
  const p = points.map((q) => ({ x: q.x, y: q.y }));
  const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
  for (let round = 0; round < 120; round++) {
    let moved = false;
    for (let a = 0; a < p.length; a++)
      for (let b = a + 1; b < p.length; b++) {
        const A = p[a]!, B = p[b]!, dx = B.x - A.x, dy = B.y - A.y, ox = gapX - Math.abs(dx), oy = gapY - Math.abs(dy);
        if (ox <= 0.5 || oy <= 0.5) continue;
        moved = true;
        if (ox / gapX < oy / gapY) {
          const m = (dx < 0 ? -ox : ox) / 2;
          A.x -= m;
          B.x += m;
        } else {
          const m = (dy < 0 ? -oy : oy) / 2;
          A.y -= m;
          B.y += m;
        }
      }
    for (const q of p) {
      q.x = clamp(q.x, gapX / 2, width - gapX / 2);
      q.y = clamp(q.y, gapY / 2, height - gapY / 2);
    }
    if (!moved) break;
  }
  return p;
}

/** Wie `spread`, aber wenn der Platz nicht für alle reicht, fallen Punkte vom Ende der Liste weg, bis keiner einen anderen bedeckt. */
export function seat(points: readonly { x: number; y: number }[], gapX: number, gapY: number, width: number, height: number): { x: number; y: number }[] {
  for (let n = points.length; n > 1; n--) {
    const p = spread(points.slice(0, n), gapX, gapY, width, height);
    if (!p.some((a, i) => p.slice(i + 1).some((b) => gapX - Math.abs(a.x - b.x) > 2 && gapY - Math.abs(a.y - b.y) > 2))) return p;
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
