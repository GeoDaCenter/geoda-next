import {exercise} from './web-textbook.js';
import {drive45} from './database45-ui.cjs';
import {visit45} from './visit45.cjs';
exercise(h=>visit45({...h,merge:()=>drive45('merge')}));
