import {useEffect,useState} from 'react';
import {readRandomization,observeRandomization,randomizationRanges} from './randomization.ts';

function local(o: ReturnType<typeof readRandomization>){
  return {fixed:o.fixed,seed:String(o.seed),ranges:String(randomizationRanges(o))};
}
export function useSeed(){
  const [s,change]=useState(()=>local(readRandomization()));
  useEffect(()=>observeRandomization((o: Parameters<typeof local>[0])=>change(local(o))),[]);
  const edit=(patch: Partial<typeof s>)=>change(prev=>({...prev,...patch}));
  return {...s,fix:(fixed:boolean)=>edit({fixed}),setSeed:(seed:string)=>edit({seed}),setRanges:(ranges:string)=>edit({ranges})};
}
