import type {LegacyRecord} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {drive45} from './database45-ui.cjs';
import {visit45} from './visit45.cjs';
exercise((h: LegacyRecord)=>visit45({...h,merge:()=>drive45('merge')}));
