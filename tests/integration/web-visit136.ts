import type {LegacyRecord} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit136} from './visit136.cjs';
exercise((h: LegacyRecord)=>visit136(h));
