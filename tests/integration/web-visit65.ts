import {exercise} from './web-textbook.ts';
import {visit65} from './visit65.cjs';
exercise(h=>visit65({...h,openLocal:(_: unknown,load: () => unknown)=>load()}));
