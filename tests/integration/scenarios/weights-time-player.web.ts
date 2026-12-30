import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitWeightsTimePlayer} from './weights-time-player.cjs';
exercise((h: LegacyRecord)=>visitWeightsTimePlayer(h));
