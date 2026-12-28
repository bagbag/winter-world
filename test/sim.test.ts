// Rechenzeit: 25 s, simuliert ganze Tage
import './nur-stadt.ts';
import { worldDays } from './sim-welt.ts';

void worldDays(3, [1, 15.2], { cat: 0.4, storm: 1.2 }, { parcels: 20, misses: 3 });
