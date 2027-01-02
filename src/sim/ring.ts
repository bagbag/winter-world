import { network } from '../regions/network.ts';
import { ringGates } from '../world/table/network.ts';
import { Blocks } from './blocks.ts';
import { Crossings, type Gate, type Track } from './crossing.ts';
import { Freight } from './freight.ts';
import { Freitag, RING_POINTS, type SavedFreitag } from './freitag.ts';
import { Gaben } from './gaben.ts';
import { Line, type LineTrain, type LineVehicle, type SavedVehicle } from './line.ts';
import type { Rail } from './rail.ts';

export type Halten = (v: LineVehicle, ahead: (s: number) => number) => number;
/** Der Große Ring mit seinen Schranken und Weichen. Ohne Züge bleiben sie offen. */
export class RingRail {
  readonly line: Line;
  readonly freight = new Freight();
  readonly gates: readonly Gate[];
  /** Er kommt auch in die Stadt. Ohne die Züge des Rings fährt auch er nicht. */
  readonly freitag: Freitag | null;
  readonly gaben: Gaben | null;
  /** Alle Züge, die den Ring befahren, mit der Strecke, auf der sie es tun. Der Freitag ist der letzte. */
  readonly trains: readonly { readonly line: Line; readonly v: LineVehicle }[];
  readonly blocks: Blocks;
  private readonly crossings: Crossings;

  constructor(trains: readonly LineTrain[], rail: Rail) {
    const { path, stops } = network.lines[0]!;
    this.line = new Line(path, stops, trains);
    this.freitag = trains.length ? new Freitag(rail, stops) : null;
    const { line, freitag } = this, own = line.vehicles.map((v) => ({ line, v }));
    // Der Freitag wechselt zwischen See und Stadt die Strecke, und mit ihr sein Fahrzeug.
    this.trains = freitag ? [...own, { get line() { return freitag.line; }, get v() { return freitag.train; } }] : own;
    this.gaben = this.freitag && new Gaben(this.freitag);
    this.blocks = new Blocks(path.len, [RING_POINTS.herein, RING_POINTS.hinaus]);
    const track: Track = { margin: (s, half) => Math.min(this.line.margin(s, half), this.freitag?.track.margin(s, half) ?? Infinity) };
    this.crossings = new Crossings(ringGates.map(({ s }) => ({ track, s })));
    this.gates = this.crossings.gates;
    this.settle();
  }
  /** `hält`: Wie weit ein Zug aus einem weiteren Grund darf, `ahead` ist sein Weg bis zu einer Stelle des Rings. `leaving`: Der Päckchenzug steht an der Umladehalle und nimmt Ware mit. `onGate`: Auf diesem Übergang ist ein Auto. */
  step(dt: number, leaving: boolean, onGate?: (gate: number) => boolean, hält: Halten = () => Infinity): void {
    this.crossings.step(dt, [], onGate);
    this.line.step(dt, (v) => {
      const head = v.s + v.len / 2;
      return Math.min(this.crossings.trainLimit(this.gates[0]!.track, (s) => this.line.ahead(v, s)), this.blocks.room(v.id, head, v.len, v.v, v.left), this.freitag?.behind(head) ?? Infinity, hält(v, (s) => this.line.ahead(v, s)));
    });
    this.freitag?.step(dt, this.blocks, this.crossings, this.line, hält);
    this.freight.step(dt, this.line, leaving);
  }
  /** Lage der Züge aus einem Speicherstand. Was nicht passt, beginnt am Startplatz. */
  load(ring: readonly SavedVehicle[], freitag: SavedFreitag | undefined): void {
    if (this.line.load(ring) && freitag) this.freitag?.restore(freitag, this.line);
    this.settle();
  }
  private settle(): void {
    for (const v of this.line.vehicles) this.blocks.settle(v.id, v.s + v.len / 2, v.len);
    this.freitag?.settle(this.blocks);
  }
}
