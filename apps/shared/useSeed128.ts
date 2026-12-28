import {useEffect,useState} from 'react';
import {read128,observe128,ranges128} from './preferences128.mjs';

function local(o: {fixed:boolean,seed:number}){
  return {fixed:o.fixed,seed:String(o.seed),ranges:String(ranges128(o))};
}
export function useSeed128(){
  const [s,change]=useState(()=>local(read128()));
  useEffect(()=>observe128((o: Parameters<typeof local>[0])=>change(local(o))),[]);
  const edit=(patch: Partial<typeof s>)=>change(prev=>({...prev,...patch}));
  return {...s,fix:(fixed:boolean)=>edit({fixed}),setSeed:(seed:string)=>edit({seed}),setRanges:(ranges:string)=>edit({ranges})};
}
