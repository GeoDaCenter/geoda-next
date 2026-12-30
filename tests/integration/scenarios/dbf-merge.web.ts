import {exercise} from '../web-textbook.ts';
import {visit105} from './dbf-merge.cjs';
exercise(h=>visit105({...h,file:(run: () => unknown)=>run()}));
