import { network } from '../regions/network.ts';
import { ringGates } from '../world/table/network.ts';
import { Crossings, type Gate } from './crossing.ts';
import { Line, type LineTrain } from './line.ts';

/** Der Große Ring mit seinen Schranken. Ohne Züge bleiben sie offen. */
export class RingRail {
  readonly line: Line;
  readonly gates: readonly Gate[];
  private readonly crossings: Crossings;

  constructor(trains: readonly LineTrain[]) {
    const { path, stops } = network.lines[0]!;
    this.line = new Line(path, stops, trains);
    this.crossings = new Crossings(ringGates.map(({ s }) => ({ track: this.line, s })));
    this.gates = this.crossings.gates;
  }
  step(dt: number): void {
    this.crossings.step(dt, []);
    this.line.step(dt, (v) => this.crossings.trainLimit(this.line, (s) => this.line.ahead(v, s)));
  }
}
