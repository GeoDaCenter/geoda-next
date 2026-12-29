import {exercise} from './web-textbook.ts';
import {visit105} from './visit105.cjs';
exercise(h=>visit105({...h,file:(run: () => unknown)=>run()}));
