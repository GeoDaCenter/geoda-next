import type {LegacyRecord} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit113} from './visit113.cjs';
exercise((h: LegacyRecord)=>visit113(h));
