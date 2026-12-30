import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitAnalysisWindows} from './analysis-windows.cjs';
exercise((h: LegacyRecord)=>visitAnalysisWindows(h));
