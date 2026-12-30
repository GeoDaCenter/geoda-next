// Resolve source fields once at preview time. Static variables broadcast
// across periods. Group definitions, unlike playback position, must match
// at commit. The native/Wasm transaction enforces the same condition.
import {groupOf,type TimeGroups,type TimeGroup} from './time-groups.ts';
import {errorMessage} from './errorMessage.ts';
type Settings = Record<string,unknown>;
type Calculation = {keys:string[];sourceKeys?:string[];values:unknown[]};
import {toolPreview} from './table-preview.ts';

export function operands(settings: Settings) {
  switch(settings.mode){
    case 'date':return ['dateColumn'];
    case 'rates':case 'bivariate':return ['x','y'];
    case 'univariate':case 'lag':return ['x'];
    default:return [];
  }
}

export function allTimes(settings: Settings) {
  return operands(settings).some(key=>settings[key+'All']);
}

export function seriesPlan<S extends Settings>(time: TimeGroups,settings: S,target: string) {
  const name=target.trim();
  if(!name||!time?.groups?.length||!allTimes(settings))throw Error('Choose a time group and a result name.');
  if(time.groups.some(g=>g.name.toLowerCase()===name.toLowerCase()))
    throw Error('Choose a new time group name.');
  const byPeriod=operands(settings).filter(key=>settings[key+'All']).map((key): [string,TimeGroup]=>{
    const group=groupOf(time,settings[key]);
    if(!group||group.fields.length!==time.labels.length)throw Error('Time groups changed. Refresh the preview.');
    return [key,group];
  });
  const occupied=new Set();
  return time.labels.map((label,i)=>{
    const next={...settings};
    const options: Settings=next;
    for(const [key,group] of byPeriod)options[key]=group.fields[i];
    const suffix=label.replace(/[^\p{L}\p{N}_]+/gu,'_');
    let field=name+'_'+suffix;
    if(occupied.has(field.toLowerCase()))field+='_'+(i+1);
    occupied.add(field.toLowerCase());
    return {field,label,settings:next};
  });
}

export async function seriesPreview<S extends Settings>({time,settings,target,count,calculate,current=()=>true}: {
  time:TimeGroups;settings:S;target:string;count:number;current?:()=>boolean;
  calculate:(request:{rate:boolean;field:string;settings:S})=>Promise<Calculation>;
}) {
  const plan=seriesPlan(time,settings,target);
  const fields=[];
  let keys:string[]|undefined;
  for(const {field,label,settings:step} of plan){
    if(!current())return null;
    const rate=step.mode==='rates'||step.mode==='lag';
    try{
      const result=await calculate({rate,field,settings:step});
      if(!current())return null;
      const {values}=result;
      keys??=result.sourceKeys||result.keys;
      if(!Array.isArray(keys)||keys.length!==count||!Array.isArray(values)||values.length!==count||
        !Array.isArray(result.keys)||result.keys.length!==count)
        throw Error('Expected one result per source row.');
      let ordered=values;
      if(!result.keys.every((key,i)=>key===keys![i])){
        const byKey=new Map(result.keys.map((key,i)=>[key,values[i]]));
        if(byKey.size!==count||!keys.every(key=>byKey.has(key)))throw Error('Source keys changed.');
        ordered=keys.map(key=>byKey.get(key));
      }
      if(ordered.some(v=>v!==null&&!Number.isFinite(v)))throw Error('Expected numeric values.');
      fields.push({field,values:ordered});
    }catch(e){throw Error('Time '+label+' · '+errorMessage(e));}
  }
  if(!keys)throw Error('Choose a time group with observed periods.');
  const preview=toolPreview({...fields[0],keys,sourceKeys:keys},count);
  const summaries=fields.slice(1);
  return {...preview,summaries,extra:summaries.map(c=>c.field),apply:{keys,fields,series:{name:target.trim(),before:time}}};
}
