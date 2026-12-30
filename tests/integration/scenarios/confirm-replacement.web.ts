import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visit121} from './confirm-replacement.cjs';
exercise((h: LegacyRecord)=>visit121(h));
