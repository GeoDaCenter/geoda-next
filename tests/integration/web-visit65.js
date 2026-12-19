import {exercise} from './web-textbook.js';
import {visit65} from './visit65.cjs';
exercise(h=>visit65({...h,openLocal:(_,load)=>load()}));
