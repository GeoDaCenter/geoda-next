import {exercise} from './web-textbook.ts';
import {visit101} from './visit101.cjs';
exercise(h=>visit101({...h,file:(_: unknown,run: () => unknown)=>run()}));
