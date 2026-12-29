import type {LegacyRecord} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit109} from './visit109.cjs';
exercise((h: LegacyRecord)=>visit109(h));
