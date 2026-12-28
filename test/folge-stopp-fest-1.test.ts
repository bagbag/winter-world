import { stopptanz } from '../src/folge/stopp.ts';
import { prüfeSchritt, prüfeStörung } from './folge-welt.ts';

prüfeSchritt('1', stopptanz);
prüfeStörung('1', 10, stopptanz);
prüfeStörung('1', -10, stopptanz);
