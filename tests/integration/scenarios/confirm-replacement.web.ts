import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitConfirmReplacement} from './confirm-replacement.cjs';
exercise((h: LegacyRecord)=>visitConfirmReplacement(h));
