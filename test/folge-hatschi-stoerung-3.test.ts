import { hatschi } from '../src/folge/hatschi.ts';
import { prüfeStörung } from './folge-welt.ts';

prüfeStörung('3', 10, hatschi);
prüfeStörung('3', -10, hatschi);
