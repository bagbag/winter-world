// Rechenzeit: 25 s, fünf Läufe eines ganzen Kapitels
import { papierflieger } from '../src/folge/flieger.ts';
import { prüfeSchritt, prüfeStörung } from './folge-welt.ts';

prüfeSchritt('2', papierflieger);
prüfeStörung('2', 10, papierflieger);
prüfeStörung('2', -10, papierflieger);
