import { hatschi } from '../src/folge/hatschi.ts';
import { prüfeStörung } from './folge-welt.ts';

prüfeStörung('5', 10, hatschi);
prüfeStörung('5', -10, hatschi);
