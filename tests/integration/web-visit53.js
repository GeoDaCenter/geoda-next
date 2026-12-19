import {exercise} from './web-textbook.js';
import {visit53} from './visit53.cjs';
exercise(h=>visit53({...h,fixture:async name=>{
  const r=await fetch('./'+name+'.geojson');
  if(!r.ok)throw Error('Missing local sample');
  return r.text();
}}));
