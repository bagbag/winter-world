import { stopptanz } from '../src/folge/stopp.ts';
import { prüfeSchritt, prüfeStörung } from './folge-welt.ts';

prüfeSchritt('3', stopptanz);
prüfeStörung('3', 10, stopptanz);
prüfeStörung('3', -10, stopptanz);
