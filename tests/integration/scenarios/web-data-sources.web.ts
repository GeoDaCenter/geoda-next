import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitWebDataSources} from './web-data-sources.cjs';
exercise((h: LegacyRecord)=>visitWebDataSources({...h,fixture:async (name: string)=>{
  const r=await fetch('./'+name+'.geojson');
  if(!r.ok)throw Error('Missing local sample');
  return r.text();
}}));
