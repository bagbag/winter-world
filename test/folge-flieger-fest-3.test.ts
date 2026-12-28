// Rechenzeit: 25 s, fünf Läufe eines ganzen Kapitels
import { papierflieger } from '../src/folge/flieger.ts';
import { prüfeSchritt, prüfeStörung } from './folge-welt.ts';

prüfeSchritt('3', papierflieger);
prüfeStörung('3', 10, papierflieger);
prüfeStörung('3', -10, papierflieger);
