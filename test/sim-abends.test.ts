// Rechenzeit: 25 s, simuliert ganze Tage
import { worldDays } from './sim-welt.ts';

void worldDays(1, [1, 18], { cat: 0.1, storm: 0.5 }, { parcels: 5, misses: 1 });
