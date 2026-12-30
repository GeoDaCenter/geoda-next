import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visit53} from './web-data-sources.cjs';
exercise((h: LegacyRecord)=>visit53({...h,fixture:async (name: string)=>{
  const r=await fetch('./'+name+'.geojson');
  if(!r.ok)throw Error('Missing local sample');
  return r.text();
}}));
