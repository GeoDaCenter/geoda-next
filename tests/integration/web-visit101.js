import {exercise} from './web-textbook.js';
import {visit101} from './visit101.cjs';
exercise(h=>visit101({...h,file:(_,run)=>run()}));
