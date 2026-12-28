import { stopptanz } from '../src/folge/stopp.ts';
import { prüfeSchritt, prüfeStörung } from './folge-welt.ts';

prüfeSchritt('4', stopptanz);
prüfeStörung('4', 10, stopptanz);
prüfeStörung('4', -10, stopptanz);
