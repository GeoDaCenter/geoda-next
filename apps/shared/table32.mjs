// Resolve source fields once at preview time. Static variables broadcast
// across periods. Group definitions, unlike playback position, must match
// at commit. The native/Wasm transaction enforces the same condition.
import {groupOf} from './time20.mjs';
import {toolPreview} from './DataTools.mjs';
import {formula,shuffled} from './Calculator17.mjs';

export function operands(settings) {
  switch(settings.mode){
    case 'rates':case 'bivariate':return ['x','y'];
    case 'univariate':case 'lag':return ['x'];
    default:return [];
  }
}

export function allTimes(settings) {
  return operands(settings).some(key=>settings[key+'All']);
}

export function seriesPlan(time,settings,target) {
  const name=target.trim();
  if(!name||!time?.groups?.length||!allTimes(settings))throw Error('Choose a time group and a result name.');
  if(time.groups.some(g=>g.name.toLowerCase()===name.toLowerCase()))
    throw Error('Choose a new time group name.');
  const byPeriod=operands(settings).filter(key=>settings[key+'All']).map(key=>{
    const group=groupOf(time,settings[key]);
    if(!group||group.fields.length!==time.labels.length)throw Error('Time groups changed. Refresh the preview.');
    return [key,group];
  });
  const occupied=new Set();
  return time.labels.map((label,i)=>{
    const next={...settings};
    for(const [key,group] of byPeriod)next[key]=group.fields[i];
    const suffix=label.replace(/[^\p{L}\p{N}_]+/gu,'_');
    let field=name+'_'+suffix;
    if(occupied.has(field.toLowerCase()))field+='_'+(i+1);
    occupied.add(field.toLowerCase());
    return {field,label,settings:next};
  });
}

export async function seriesPreview({time,settings,target,count,calculate,current=()=>true}) {
  const plan=seriesPlan(time,settings,target);
  const fields=[];
  let keys;
  for(const {field,label,settings:step} of plan){
    if(!current())return null;
    const rate=step.mode==='rates'||step.mode==='lag';
    try{
      const expression=rate?undefined:formula(step);
      const raw=await calculate({rate,field,settings:step,expression});
      if(!current())return null;
      const result=shuffled(raw,step);
      const {values}=result;
      keys??=result.sourceKeys||result.keys;
      if(!Array.isArray(keys)||keys.length!==count||!Array.isArray(values)||values.length!==count||
        !Array.isArray(result.keys)||result.keys.length!==count)
        throw Error('Expected one result per source row.');
      let ordered=values;
      if(!result.keys.every((key,i)=>key===keys[i])){
        const byKey=new Map(result.keys.map((key,i)=>[key,values[i]]));
        if(byKey.size!==count||!keys.every(key=>byKey.has(key)))throw Error('Source keys changed.');
        ordered=keys.map(key=>byKey.get(key));
      }
      if(ordered.some(v=>v!==null&&!Number.isFinite(v)))throw Error('Expected numeric values.');
      fields.push({field,values:ordered});
    }catch(e){throw Error('Time '+label+' · '+e.message);}
  }
  const preview=toolPreview({...fields[0],keys,sourceKeys:keys},count);
  const summaries=fields.slice(1);
  return {...preview,summaries,extra:summaries.map(c=>c.field),apply:{keys,fields,series:{name:target.trim(),before:time}}};
}
