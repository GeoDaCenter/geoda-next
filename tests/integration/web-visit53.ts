import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit53} from './visit53.cjs';
exercise((h: ModelResult)=>visit53({...h,fixture:async (name: string)=>{
  const r=await fetch('./'+name+'.geojson');
  if(!r.ok)throw Error('Missing local sample');
  return r.text();
}}));
