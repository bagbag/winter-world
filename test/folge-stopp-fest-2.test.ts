import { stopptanz } from '../src/folge/stopp.ts';
import { prüfeSchritt, prüfeStörung } from './folge-welt.ts';

prüfeSchritt('2', stopptanz);
prüfeStörung('2', 10, stopptanz);
prüfeStörung('2', -10, stopptanz);
