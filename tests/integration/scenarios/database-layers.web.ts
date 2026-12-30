import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {drive45} from '../database-layers-ui.cjs';
import {visit45} from './database-layers.cjs';
exercise((h: LegacyRecord)=>visit45({...h,merge:()=>drive45('merge')}));
