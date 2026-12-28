import { hatschi } from '../src/folge/hatschi.ts';
import { prüfeStörung } from './folge-welt.ts';

prüfeStörung('1', 10, hatschi);
prüfeStörung('1', -10, hatschi);
