import {exercise} from '../web-textbook.ts';
import {visit101} from './gml-recent-files.cjs';
exercise(h=>visit101({...h,file:(_: unknown,run: () => unknown)=>run()}));
