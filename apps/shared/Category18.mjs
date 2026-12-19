// Helpers for the editor draft. Only the Rust engine assigns classes.
const schemes={
  diverging:['#a50026','#d73027','#f46d43','#fdae61','#fee090','#e0f3f8','#abd9e9','#74add1','#4575b4','#313695'],
  sequential:['#f7fbff','#deebf7','#c6dbef','#9ecae1','#78b4d4','#56a0ce','#3182bd','#2171b5','#08519c','#08306b'],
  thematic:['#1f78b4','#33a02c','#e31a1c','#ff7f00','#6a3d9a','#a6cee3','#b2df8a','#fb9a99','#fdbf6f','#cab2d6'],
};
export const traditional={
  geoquantile:'Quantile', geoequal:'Equal Intervals', geojenks:'Natural Breaks', unique:'Unique Values',
};
export function palette(scheme,k) {
  const colors=schemes[scheme]||schemes.diverging;
  return Array.from({length:k},(_,i)=>colors[scheme==='thematic'?i:Math.round(i*9/(k-1))]);
}
export const profileOf=t=>t?.profiles?.find(d=>'custom:'+d.title===t.method);
export const rows=[2,3,4,5,6,7,8,9,10];
export function nextTitle(profiles=[]) {
  const taken=new Set(profiles.map(p=>p.title.toLowerCase()));
  for(let i=1;;i++){
    const title='Custom Breaks'+(i===1?'':' '+i);
    if(!taken.has(title.toLowerCase())) return title;
  }
}
export function existing(profile,field) {
  const {title,breaks,colors,labels,boundary='mixed'}=profile;
  return {prior:title,title,field,k:colors.length,breaks:breaks.map(String),colors,
    labels:labels||null,boundary,source:'manual',scheme:'custom'};
}
export function fresh(theme,facet) {
  if(facet?.method)return {standard:true,field:theme.field,method:facet.method,k:facet.k};
  if(facet==='edit' && profileOf(theme)) return existing(profileOf(theme),theme.field);
  const title=nextTitle(theme.profiles);
  if(facet==='edit' && theme.breaks.length>0 && theme.breaks.length<=9 &&
      theme.breaks.every((n,i)=>!i||n>theme.breaks[i-1])){
    const boundary=['geoequal','geojenks'].includes(theme.method)?'lower':
      ['quantile','jenks','equal','unique'].includes(theme.method)?'upper':'mixed';
    const labels=theme.legend.slice(0,theme.breaks.length+1).map(c=>c.label);
    return {...existing({title,breaks:theme.breaks,colors:theme.legend.slice(0,labels.length).map(c=>c.color),
      labels:theme.method==='unique'?labels:null,boundary},theme.field),prior:null};
  }
  return {prior:null,title,field:theme.field,k:4,source:'manual',boundary:'mixed',scheme:'diverging',
    breaks:null,labels:null,colors:palette('diverging',4)};
}
// Keep editable text for both bounds, including intermediate blank input.
// The usual request validator rejects invalid or rounded-together breaks.
export function equalRange(draft, fixedRange) {
  const [lo,hi]=fixedRange.map(v=>Number(v.trim()||NaN));
  const cuts=Array.from({length:draft.k-1},(_,i)=>{
    const v=lo+(hi-lo)*(i+1)/draft.k;
    return v>lo&&v<hi?String(v):'';
  });
  return {fixedRange,breaks:cuts,boundary:'lower',labels:null};
}
export function seed(draft,result) {
  const {theme,range}=result;
  const bounds=draft.source==='geoequal'?{fixedRange:range.map(String),periodRange:result.periodRange}:{};
  const unique=draft.source==='unique';
  const cuts=[...new Set(theme.breaks)];
  if(!cuts.length || cuts.length>9) {
    if(draft.source!=='manual') throw Error('Choose from 2 to 10 distinct categories.');
    const center=range[0];
    const step=Math.max(1,Math.abs(center)*0.01);
    for(let i=1;i<draft.k;i++) cuts.push(center+step*(i-draft.k/2));
  }
  const k=cuts.length+1;
  const colors=draft.scheme==='custom' && draft.colors.length===k?draft.colors:palette(draft.scheme,k);
  const labels=unique?theme.legend.slice(0,k).map(c=>c.label):draft.labels?.length===k?draft.labels:null;
  return {...draft,...bounds,breaks:cuts.map(String),k,colors,labels,
    boundary:['geoequal','geojenks'].includes(draft.source)?'lower':unique?'upper':'mixed'};
}
export function request(draft) {
  if(draft.standard) return {field:draft.field,method:draft.method,k:draft.k};
  if(!draft.breaks) return {field:draft.field,method:draft.source==='manual'?'geoquantile':draft.source,k:draft.k};
  const {field,k,title,colors,labels,boundary}=draft;
  const breaks=draft.breaks.map(s=>Number(String(s).trim()||NaN));
  if(breaks.some((v,i)=>!Number.isFinite(v)||(i>0&&v<=breaks[i-1])))
    throw Error(draft.source==='geoequal'?'Enter a finite minimum below the maximum.':'Cut-offs must be numbers in increasing order.');
  if(!title.trim())throw Error('Choose a categories title.');
  return {field,method:'custom:'+title,k,definition:{title,breaks,colors,labels,boundary}};
}
export function saveRequest({field,method,k,breaks},name){
  return {model:'save_categories',categories:{field,method,k,breaks,name}};
}
