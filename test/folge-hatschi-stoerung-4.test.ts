import { hatschi } from '../src/folge/hatschi.ts';
import { prüfeStörung } from './folge-welt.ts';

prüfeStörung('4', 10, hatschi);
prüfeStörung('4', -10, hatschi);
