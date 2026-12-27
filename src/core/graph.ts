/** Ergebnis einer Suche. `prev` zeigt je Punkt zurück Richtung Start, -1 am Start und wo kein Weg hinführt. */
export type Search = { readonly dist: Float64Array; readonly prev: Int32Array };
/** Ruft `visit` für jeden Nachbarn von `u` mit den Kosten der Kante auf. */
export type Edges = (u: number, visit: (v: number, cost: number) => void) => void;

/**
 * Kürzeste Wege (Dijkstra) über Punkte 0…n-1. Kosten dürfen nicht negativ sein.
 * Mehrere Starts mit eigenen Anfangskosten sind erlaubt: Ein Auto beginnt auf den Folgespuren, nicht auf seiner eigenen.
 * Mit `goal` endet die Suche dort; dann gelten nur die Werte des Ziels und der Punkte auf dem Weg dorthin.
 * Bei gleichen Kosten geht die kleinere Nummer vor, damit jeder Lauf dasselbe ergibt.
 */
export function shortest(n: number, starts: Iterable<readonly [node: number, cost: number]>, edges: Edges, goal = -1): Search {
  const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  // Binäre Halde aus zwei gleich langen Listen. Überholte Einträge bleiben liegen und werden beim Entnehmen übergangen.
  const cost: number[] = [], node: number[] = [];
  const before = (c: number, v: number, i: number) => c < cost[i]! || (c === cost[i]! && v < node[i]!);
  const push = (v: number, c: number) => {
    let i = cost.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (!before(c, v, up)) break;
      cost[i] = cost[up]!;
      node[i] = node[up]!;
      i = up;
    }
    cost[i] = c;
    node[i] = v;
  };
  const pop = (): number => {
    const top = node[0]!, c = cost.pop()!, v = node.pop()!, size = cost.length;
    if (size) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= size) break;
        if (k + 1 < size && before(cost[k + 1]!, node[k + 1]!, k)) k++;
        if (before(c, v, k)) break;
        cost[i] = cost[k]!;
        node[i] = node[k]!;
        i = k;
      }
      cost[i] = c;
      node[i] = v;
    }
    return top;
  };

  for (const [v, c] of starts)
    if (c < dist[v]!) {
      dist[v] = c;
      push(v, c);
    }
  let u = -1;
  const visit = (v: number, c: number) => {
    const d = dist[u]! + c;
    if (d < dist[v]!) {
      dist[v] = d;
      prev[v] = u;
      push(v, d);
    }
  };
  while (cost.length) {
    u = pop();
    if (done[u]) continue;
    if (u === goal) break;
    done[u] = 1;
    edges(u, visit);
  }
  return { dist, prev };
}

/** Punkte vom Start bis `to`, beide eingeschlossen; null, wenn kein Weg hinführt. */
export function routeTo(r: Search, to: number): number[] | null {
  if (r.dist[to] === Infinity) return null;
  const out: number[] = [];
  for (let v = to; v >= 0; v = r.prev[v]!) out.push(v);
  return out.reverse();
}
