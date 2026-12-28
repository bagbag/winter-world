// Rechenzeit: 25 s, simuliert ganze Tage
import { worldDays } from './sim-welt.ts';

void worldDays(1, [4, 12], { cat: 0.3, storm: 0.6 }, { parcels: 5, misses: 1 });
