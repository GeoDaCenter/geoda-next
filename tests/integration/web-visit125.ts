import type {LegacyRecord} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit125} from './visit125.cjs';
exercise((h: LegacyRecord)=>visit125(h));
