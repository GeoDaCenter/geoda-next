type Profile={title:string;breaks:number[];colors:string[];labels?:string[]|null;boundary?:string};
type Theme={method:string;profiles?:Profile[];field:string;breaks:number[];legend:{color:string;label:string}[]};
type Draft={k:number;source:string;field:string;scheme:string;title:string;colors:string[];breaks:string[]|null;
  labels:string[]|null;standard?:boolean;boundary:string;method?:string;naturalBreaks?:string};
// Helpers for the editor draft. Only the Rust engine assigns classes.
import {palette as ramp} from './map-palette.ts';
import {histogramAxes} from './plot-number.ts';

// The No data legend class has no numeric interval. Keep its count in the
// legend without letting it change the frequency scale or the bar widths.
export function categoryHistogram(legend:{count:number}[],range:number[],cuts?:number[]|null){
  const numeric=Array.isArray(cuts);
  const bars=numeric?legend.slice(0,cuts.length+1):legend;
  const {maximum,ticks}=histogramAxes(bars.map(b=>({count:b.count,lo:0,hi:0})),3,false,true);
  const edges=numeric&&cuts.length?[Math.min(range[0]!,cuts[0]!),...cuts,Math.max(range[1]!,cuts.at(-1)!)]:[...range];
  const span=edges.at(-1)!-edges[0]!;
  const widths=numeric&&span>0?edges.slice(1).map((v,i)=>(v-edges[i]!)/span):bars.map(()=>1/bars.length);
  return {edges,widths,counts:bars.map(b=>b.count),maximum,ticks};
}

// One user-defined class has no cutoffs. Standard map ramps still need 2+.
export function palette(scheme:string,k:number){
  return k===1?[ramp(scheme,2)[1]!]:ramp(scheme,k);
}
export const traditional={
  geoquantile:'Quantile', geoequal:'Equal Intervals', geojenks:'Natural Breaks', unique:'Unique Values',
};
export const profileOf=(t:Theme)=>t?.profiles?.find(d=>'custom:'+d.title===t.method);
export const rows=[2,3,4,5,6,7,8,9,10];
export function nextTitle(profiles:{title:string}[]=[]) {
  const taken=new Set(profiles.map(p=>p.title.toLowerCase()));
  for(let i=1;;i++){
    const title='Custom Breaks'+(i===1?'':' '+i);
    if(!taken.has(title.toLowerCase())) return title;
  }
}
export function existing(profile:Profile,field:string) {
  const {title,breaks,colors,labels,boundary='mixed'}=profile;
  return {prior:title,title,field,k:colors.length,breaks:breaks.map(String),colors,
    labels:labels||null,boundary,source:'manual',scheme:'custom'};
}
export function fresh(theme:Theme,facet:'new'):Draft;
export function fresh(theme:Theme,facet?:string|{method:string;k:number}):ReturnType<typeof freshDraft>;
export function fresh(theme:Theme,facet?:string|{method:string;k:number}):Draft|ReturnType<typeof freshDraft>{
  return freshDraft(theme,facet);
}
function freshDraft(theme:Theme,facet?:string|{method:string;k:number}) {
  const saved=theme.profiles?.find(p=>facet==='custom:'+p.title);
  if(saved)return existing(saved,theme.field);
  if(typeof facet==='object'&&facet?.method)return {standard:true,field:theme.field,method:facet.method,k:facet.k};
  if(facet==='edit' && profileOf(theme)) return existing(profileOf(theme)!,theme.field);
  const title=nextTitle(theme.profiles);
  if(facet==='edit' && theme.breaks.length>0 && theme.breaks.length<=9 &&
      theme.breaks.every((n,i)=>!i||n>theme.breaks[i-1]!)){
    const boundary=['geoequal','geojenks'].includes(theme.method)?'lower':
      ['quantile','jenks','equal','unique'].includes(theme.method)?'upper':'mixed';
    const labels=theme.legend.slice(0,theme.breaks.length+1).map(c=>c.label);
    const colors=theme.legend.slice(0,labels.length).map(c=>c.color);
    const sequential=palette('sequential',colors.length);
    const scheme=colors.every((color,i)=>color===sequential[i])?'sequential':'custom';
    return {...existing({title,breaks:theme.breaks,colors,
      labels:theme.method==='unique'?labels:null,boundary},theme.field),scheme,prior:null};
  }
  return {prior:null,title,field:theme.field,k:5,source:'geoquantile',boundary:'mixed',scheme:'sequential',
    breaks:null,labels:null,colors:palette('sequential',5)};
}
// Keep editable text for both bounds, including intermediate blank input.
// The usual request validator rejects invalid or rounded-together breaks.
export function equalRange(draft:{k:number}, fixedRange:string[]) {
  const [lo=NaN,hi=NaN]=fixedRange.map(v=>Number(v.trim()||NaN));
  const cuts=Array.from({length:draft.k-1},(_,i)=>{
    const v=lo+(hi-lo)*(i+1)/draft.k;
    return v>lo&&v<hi?String(v):'';
  });
  return {fixedRange,breaks:cuts,boundary:'lower',labels:null};
}
// The Rust preview expects distinct physical columns, never placeholders.
export function referencePeriods(group:{fields:string[]}){
  return group.fields.filter(Boolean);
}
export function seed<T extends Draft>(draft:T,result:{theme:{breaks:number[];legend:{label:string}[]};range:number[];periodRange?:number[]}) {
  const {theme,range}=result;
  const bounds=draft.source==='geoequal'?{fixedRange:range.map(String),periodRange:result.periodRange}:{};
  const unique=draft.source==='unique';
  const cuts=[...new Set(theme.breaks)];
  if(!cuts.length || cuts.length>9) {
    if(draft.source!=='manual') throw Error('Choose from 2 to 10 distinct categories.');
    const center=range[0]!;
    const step=Math.max(1,Math.abs(center)*0.01);
    for(let i=1;i<draft.k;i++) cuts.push(center+step*(i-draft.k/2));
  }
  const k=cuts.length+1;
  const colors=draft.scheme==='custom' && draft.colors.length===k?draft.colors:palette(draft.scheme==='custom'?'diverging':draft.scheme,k);
  const labels=unique?theme.legend.slice(0,k).map(c=>c.label):draft.labels?.length===k?draft.labels:null;
  return {...draft,...bounds,breaks:cuts.map(String),k,colors,labels,
    boundary:['geoequal','geojenks'].includes(draft.source)?'lower':unique?'upper':'mixed'};
}
export function request(draft:Draft) {
  if(draft.standard) return {field:draft.field,method:draft.method,k:draft.k};
  if(!draft.breaks) return {field:draft.field,method:draft.source==='manual'?'geoquantile':draft.source,k:draft.k,
    ...(draft.source==='geojenks'&&draft.naturalBreaks!=='exact'?{naturalSeed:123456789}:{})};
  const {field,k,title,colors,labels,boundary}=draft;
  const breaks=draft.breaks.map(s=>Number(String(s).trim()||NaN));
  if(breaks.some((v,i)=>!Number.isFinite(v)||(i>0&&v<=breaks[i-1]!)))
    throw Error(draft.source==='geoequal'?'Enter a finite minimum below the maximum.':'Cut-offs must be numbers in increasing order.');
  if(!title.trim())throw Error('Choose a categories title.');
  return {field,method:'custom:'+title,k,definition:{title,breaks,colors,labels,boundary}};
}
export function saveRequest({field,method,k,breaks}:{field:string;method:string;k:number;breaks:number[]},name:string){
  return {model:'save_categories',categories:{field,method,k,breaks,name}};
}
