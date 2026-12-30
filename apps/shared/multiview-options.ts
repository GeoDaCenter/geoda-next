import {oneOf,finite,isInteger,inRange,isRecord,isList} from './guards.ts';
import themes from './category-labels.json' with {type:'json'};
import facets from './conditional.json' with {type:'json'};
type Options = Record<string,unknown>;
function conditionalAxes(options: Options){
  return ['hm','vm'].filter(key=>options[key]!=='none');
}
// Conditional fields follow the original dialog: active cell variables,
// then X and (for scatter only) Y. Disabled conditions never block edits.
function conditionalFields<T>(names: T[],{hm,vm,facet}: Options): T[]{
  return [...(hm==='none'?[]:[names[2]!]),...(vm==='none'?[]:[names[3]!]),
    ...names.slice(0,facet==='scatter'?2:1)];
}
// Stable dialog roles for compact recipes that omit disabled conditions.
function conditionalRoles(o: Options){
  return conditionalFields([2,3,0,1],o);
}
function conditionalNames({fields,options:{hm,vm}}: {fields: string[];options: Options}):[string,string,string,string]{
  let i=0;
  const h=hm!=='none'?fields[i++]:null,v=vm!=='none'?fields[i++]:null;
  const x=fields[i],y=fields[i+1]||x;
  if(!x||!y)throw Error('Missing conditional plot fields.');
  return [x,y,h||x,v||y];
}
function classification(options: Options,o: Options,key: string,n: string,cut: string,allowNone: boolean){
  const method=o[key];
  if(typeof method!=='string'||!(Object.hasOwn(themes,method)||method==='none'&&allowNone||
     method==='inline'||/^custom:.{1,128}$/.test(method)))return false;
  if(!isInteger(o[n])||o[n]<2||o[n]>10)return false;
  options[key]=method;
  options[n]=o[n];
  if(method==='inline'){
    const a=o[cut];
    if(!Array.isArray(a)||a.length<1||a.length>9||!a.every((v,i)=>finite(v)&&(!i||v>a[i-1])))return false;
    options[cut]=a.slice();
  }
  return true;
}
function conditionalOptions(fields: string[],o: Options){
  if(typeof o.facet!=='string'||!Object.hasOwn(facets,o.facet))return null;
  const count=Number(o.hm!=='none')+Number(o.vm!=='none');
  if(!count||fields.length!==count+(o.facet==='scatter'?2:1))return null;
  const options: Options={facet:o.facet};
  if('syncFields' in o){
    if(!Array.isArray(o.syncFields)||o.syncFields.length!==fields.length||o.syncFields.some(v=>typeof v!=='boolean'))return null;
    options.syncFields=o.syncFields.slice();
  }
  if(o.intervals!==undefined){
    if(!isInteger(o.intervals)||o.intervals<1||o.intervals>200)return null;
    options.intervals=o.intervals;
  }
  if(o.legendBackground!==undefined){
    if(typeof o.legendBackground!=='string'||!/^#[0-9a-f]{6}$/i.test(o.legendBackground))return null;
    options.legendBackground=o.legendBackground;
  }
  if(o.displayDigits!==undefined&&isInteger(o.displayDigits)&&o.displayDigits>=0&&o.displayDigits<=9)
    options.displayDigits=o.displayDigits;
  for(const [key,n,cut] of [['hm','hk','hCuts'],['vm','vk','vCuts'],['theme','k','colorCuts']] as const){
    if(!classification(options,o,key,n,cut,true))return null;
  }
  if(o.smoother!=null){
    if(!isRecord(o.smoother))return null;
    const {span,iterations,delta}=o.smoother;
    if(!finite(span)||span<.01||span>1||!isInteger(iterations)||iterations<0||iterations>10||
       !finite(delta)||delta<.01||delta>1)return null;
    options.smoother={span,iterations,delta};
  }
  return options;
}
// Share one boundary axis so a page change never loses a line segment.
const pcpLimit=512,pcpStride=31;
function axisPages(length: number){return Math.max(1,Math.ceil((length-1)/pcpStride));}
function axisRange(length: number,page: number){
  const total=axisPages(length);
  const start=(Math.min(page,total)-1)*pcpStride;
  return {start,end:Math.min(length,start+pcpStride+1),total};
}
const triple=(v: unknown,lo: number,hi: number): v is number[]=>isList(v)&&v.length===3&&v.every(t=>inRange(t,lo,hi));
function multiOptions(kind: string,fields: string[],o: Options){
  const settings: Options={};
  if('syncFields' in o){
    if(!Array.isArray(o.syncFields)||o.syncFields.length!==(kind==='bubble'?4:fields.length)||o.syncFields.some(v=>typeof v!=='boolean'))return null;
    settings.syncFields=o.syncFields.slice();
  }
  const flags=kind==='bubble'?['timeScaleX','timeScaleY','axisFixed','standard','origin','outlines','scientific']:kind==='pcp'?['standard','showAxes','showStats','displayFixed','scientific']:kind==='3d'?['rotate','distances','neighbors','connections','dataPoints']:[];
  for(const key of [...flags,'status']){
    if(key in o){
      if(typeof o[key]!=='boolean')return null;
      settings[key]=o[key];
    }
  }
  const controls: [string,number,number][]=kind==='bubble'?[['opacity',0,1],['scale',.05,2],['axisDigits',0,9],['displayDigits',0,9]]:kind==='pcp'?[['digits',0,6],['displayDigits',0,9]]:
    [['zoom',.35,3],['roll',-180,180],['quality',1,3],['radius',1,12],['lineWidth',.5,5]];
  for(const [key,lo,hi] of controls){
    if(!(key in o))continue;
    if(!inRange(o[key],lo,hi)||(oneOf(key,['digits','quality','axisDigits','displayDigits'])&&!isInteger(o[key])))return null;
    settings[key]=o[key];
  }
  if(kind==='3d'){
    if(o.pan!==undefined){
      if(!Array.isArray(o.pan)||o.pan.length!==2||!o.pan.every(v=>inRange(v,-1,1)))return null;
      settings.pan=o.pan.slice();
    }
    if(o.angles!==undefined){
      const a=o.angles;
      if(!Array.isArray(a)||a.length!==2||!inRange(a[0],-360,360)||!inRange(a[1],-90,90))return null;
      settings.angles=a.slice();
    }
    if(o.projectTo!==undefined){
      const a=o.projectTo;
      if(!Array.isArray(a)||a.length>3||new Set(a).size!==a.length||!a.every(i=>oneOf(i,[0,1,2])))return null;
      settings.projectTo=a.slice();
    }
    if(o.brushCenter!==undefined||o.brushSize!==undefined){
      if(!triple(o.brushCenter,-.5,.5)||!triple(o.brushSize,.0001,1))return null;
      settings.brushCenter=o.brushCenter.slice();
      settings.brushSize=o.brushSize.slice();
    }
  }else{
    if(kind==='bubble'?fields.length<2||fields.length>3:
      fields.length<2||fields.length>pcpLimit||new Set(fields).size!==fields.length)return null;
    if(kind==='pcp'&&o.axisPage!==undefined){
      if(!isInteger(o.axisPage)||o.axisPage<1||o.axisPage>axisPages(fields.length))return null;
      if(fields.length>pcpStride+1)settings.axisPage=o.axisPage;
    }
    const color=o.colorField??(kind==='bubble'&&fields[2]||fields[0]);
    if(!color||typeof color!=='string'||color.length>1024)return null;
    settings.colorField=color;
    if(!classification(settings,{theme:kind==='bubble'?'stddev':'none',k:6,...o},'theme','k','colorCuts',true))return null;
  }
  for(const key of kind==='3d'?['point','lineColor','background','highlight']:oneOf(kind,['bubble','pcp'])?['point','background','legendBackground']:['point']){
    if(o[key]===undefined)continue;
    if(typeof o[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(o[key]))return null;
    settings[key]=o[key];
  }
  if(o.shape!==undefined){
    if(!oneOf(o.shape,['rectangle','circle','line']))return null;
    settings.shape=o.shape;
  }
  return settings;
}

export {conditionalAxes,conditionalFields,conditionalNames,conditionalRoles,conditionalOptions,pcpLimit,axisPages,axisRange,multiOptions};
