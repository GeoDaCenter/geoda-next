// One shared profile, separate from project data and individual analysis settings.
export const key128='geoda-next.randomization.v1';
export const defaults128=Object.freeze({fixed:true,seed:123456789,manual:false,ranges:6});
const event128='geoda-randomization';
export function normalize128(o){
  if(!o||typeof o.fixed!=='boolean'||typeof o.manual!=='boolean')
    throw Error('Choose the randomization method.');
  function integer(v,min,max,label){
    if(!['number','string'].includes(typeof v)||!/^\d+$/.test(String(v))||+v<min||+v>max)
      throw Error('Enter '+label+' as an integer from '+min+' to '+max+'.');
    return +v;
  }
  return {fixed:o.fixed,seed:integer(o.seed,0,4294967295,'the seed'),manual:o.manual,
    ranges:integer(o.ranges,1,256,'CPU ranges')};
}
export function read128(host=window){
  try{return normalize128(JSON.parse(host.localStorage.getItem(key128)))}
  catch{return defaults128}
}
export function save128(o,host=window){
  const normalized=normalize128(o),value=JSON.stringify(normalized);
  try{
    if(value===JSON.stringify(defaults128))host.localStorage.removeItem(key128);
    else host.localStorage.setItem(key128,value);
  }catch{throw Error('Preferences could not be saved. Allow local storage in this profile and try again.')}
  host.dispatchEvent(new Event(event128));
  return normalized;
}
export function observe128(update,host=window){
  const reload=e=>{
    if(e.type===event128 || e.key===key128 || e.key===null)update(read128(host));
  };
  host.addEventListener(event128,reload);
  host.addEventListener('storage',reload);
  return ()=>{
    host.removeEventListener(event128,reload);
    host.removeEventListener('storage',reload);
  };
}
export function ranges128(o){return o.manual?o.ranges:defaults128.ranges}
export function randomSeed128(){return Math.floor(Math.random()*4294967296)}
