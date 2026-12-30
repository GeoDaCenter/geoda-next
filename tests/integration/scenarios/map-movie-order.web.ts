import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitMapMovieOrder} from './map-movie-order.cjs';
exercise((h: LegacyRecord)=>visitMapMovieOrder(h));
