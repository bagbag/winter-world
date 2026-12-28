type Block = { readonly from: number; readonly to: number; holder: string | null };

/** Weichen einer Ringstrecke. Eine Weiche gehört immer nur einem Zug: dem, der zuerst in Bremsweite ist. Alle anderen halten davor. In der Stadt macht das `Rail` mit seinen Abschnitten. */
export class Blocks {
  readonly list: readonly Block[];
  private readonly round: number;
  constructor(round: number, spans: readonly (readonly [from: number, to: number])[]) {
    this.round = round;
    this.list = spans.map(([from, to]) => ({ from, to, holder: null }));
  }
  private past(b: Block, head: number): number {
    return (((head - b.from) % this.round) + this.round) % this.round;
  }
  /** Wer schon darauf steht, dem gehört sie. Für den Anfang und nach dem Laden. */
  settle(id: string, head: number, len: number): void {
    for (const b of this.list) {
      if (b.holder === id) b.holder = null;
      if (this.past(b, head) < b.to - b.from + len) b.holder = id;
    }
  }
  leave(id: string): void {
    for (const b of this.list) if (b.holder === id) b.holder = null;
  }
  /** Wie weit die Zugspitze `head` darf. `v` ist das Tempo, `stop` der Weg bis zum nächsten Halt: Wer vorher hält, belegt die Weiche noch nicht. */
  room(id: string, head: number, len: number, v: number, stop: number): number {
    const reach = (v * v) / 1.7 + 9;
    let limit = Infinity;
    for (const b of this.list) {
      const past = this.past(b, head), d = this.round - past;
      if (past < b.to - b.from + len) continue;
      if (b.holder === id) {
        if (d > reach + 30) b.holder = null;
        continue;
      }
      if (d > reach + 2) continue;
      if (b.holder === null && d < reach && stop > d) b.holder = id;
      else limit = Math.min(limit, d - 1.2);
    }
    return limit;
  }
}
