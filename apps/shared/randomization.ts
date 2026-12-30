export type Randomization = {fixed: boolean; seed: number; manual: boolean; ranges: number};
export type RandomizationDraft = Omit<Randomization,'seed'|'ranges'> & {seed: number|string; ranges: number|string};
type ProfileHost = EventTarget & {localStorage: Pick<Storage,'setItem'|'getItem'|'removeItem'>};

// One shared profile, separate from project data and individual analysis settings.
export const randomizationStorageKey='geoda-next.randomization.v1';
export const defaultRandomization=Object.freeze({fixed:true,seed:123456789,manual:false,ranges:6});
const randomizationEvent='geoda-randomization';
export function normalizeRandomization(o: unknown): Randomization {
  if(!o||typeof o!=='object'||!('fixed' in o)||!('manual' in o)||!('seed' in o)||!('ranges' in o)||
      typeof o.fixed!=='boolean'||typeof o.manual!=='boolean')
    throw Error('Choose the randomization method.');
  function integer(v: unknown,min: number,max: number,label: string){
    if((typeof v!=='number'&&typeof v!=='string')||!/^\d+$/.test(String(v))||+v<min||+v>max)
      throw Error('Enter '+label+' as an integer from '+min+' to '+max+'.');
    return +v;
  }
  return {fixed:o.fixed,seed:integer(o.seed,0,4294967295,'the seed'),manual:o.manual,
    ranges:integer(o.ranges,1,256,'CPU ranges')};
}
export function readRandomization(host: ProfileHost=window): Randomization {
  try{
    const value=host.localStorage.getItem(randomizationStorageKey);
    return value===null?defaultRandomization:normalizeRandomization(JSON.parse(value));
  }
  catch{return defaultRandomization}
}
export function saveRandomization(o: RandomizationDraft,host: ProfileHost=window){
  const normalized=normalizeRandomization(o),value=JSON.stringify(normalized);
  try{
    if(value===JSON.stringify(defaultRandomization))host.localStorage.removeItem(randomizationStorageKey);
    else host.localStorage.setItem(randomizationStorageKey,value);
  }catch{throw Error('Preferences could not be saved. Allow local storage in this profile and try again.')}
  host.dispatchEvent(new Event(randomizationEvent));
  return normalized;
}
export function observeRandomization(update: (profile: Randomization)=>void,host: ProfileHost=window){
  const reload=(e: Event)=>{
    if(e.type===randomizationEvent || ('key' in e&&(e.key===randomizationStorageKey||e.key===null)))update(readRandomization(host));
  };
  host.addEventListener(randomizationEvent,reload);
  host.addEventListener('storage',reload);
  return ()=>{
    host.removeEventListener(randomizationEvent,reload);
    host.removeEventListener('storage',reload);
  };
}
export function randomizationRanges(o: Pick<Randomization,'manual'|'ranges'>){return o.manual?o.ranges:defaultRandomization.ranges}
export function randomSeed(){return Math.floor(Math.random()*4294967296)}
