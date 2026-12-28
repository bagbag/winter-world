import { network } from '../regions/network.ts';
import { ringGates } from '../world/table/network.ts';
import { Crossings, type Gate } from './crossing.ts';
import { Freight } from './freight.ts';
import { Line, type LineTrain } from './line.ts';

/** Der Große Ring mit seinen Schranken. Ohne Züge bleiben sie offen. */
export class RingRail {
  readonly line: Line;
  readonly freight = new Freight();
  readonly gates: readonly Gate[];
  private readonly crossings: Crossings;

  constructor(trains: readonly LineTrain[]) {
    const { path, stops } = network.lines[0]!;
    this.line = new Line(path, stops, trains);
    this.crossings = new Crossings(ringGates.map(({ s }) => ({ track: this.line, s })));
    this.gates = this.crossings.gates;
  }
  /** `leaving`: Der Päckchenzug steht an der Umladehalle und nimmt Ware mit. */
  step(dt: number, leaving: boolean): void {
    this.crossings.step(dt, []);
    this.line.step(dt, (v) => this.crossings.trainLimit(this.line, (s) => this.line.ahead(v, s)));
    this.freight.step(dt, this.line, leaving);
  }
}
