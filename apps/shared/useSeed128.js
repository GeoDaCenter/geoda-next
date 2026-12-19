import {useEffect,useState} from 'react';
import {read128,observe128,ranges128} from './preferences128.mjs';

function local(o){
  return {fixed:o.fixed,seed:String(o.seed),ranges:String(ranges128(o))};
}
export function useSeed128(){
  const [s,change]=useState(()=>local(read128()));
  useEffect(()=>observe128(o=>change(local(o))),[]);
  const edit=patch=>change(prev=>({...prev,...patch}));
  return {...s,fix:fixed=>edit({fixed}),setSeed:seed=>edit({seed}),setRanges:ranges=>edit({ranges})};
}
