// Read classifications, time groups and selected matrix metadata. Never resolve a project
// path, network resource, layer credentials or data source from XML.
import schemes from './geoda-palettes.json' with {type:'json'};
import limits from './legacy-files.ts';
export const {maxXmlBytes}=limits;
const palettes: Record<string,Record<number,string[]>>=schemes;

export type Classification = {
  title: string;
  breaks: number[];
  labels?: string[] | null;
  colors: string[];
  boundary: string;
};
export type ClassificationExport = {
  options: {field: string; definition: Classification};
  legend: {label: string}[];
  range: number[];
};
export type ProjectTime = {groups: {name:string;fields:string[]}[]; labels:string[]};

function reject(message: string): never {throw Error(message)}
const children=(node: Element,name: string)=>Array.from(node.children).filter(el=>el.tagName===name);
function one(node: Element,key: string,required?: true): Element;
function one(node: Element,key: string,required: boolean): Element | undefined;
function one(node: Element,key: string,required=true){
  const els=children(node,key);
  if(els.length>1||required&&!els.length)reject('Expected one '+key+' in the GeoDa project.');
  return els[0];
}
function text(el: Element){
  if(el.children.length)reject('Invalid text in '+el.tagName+'.');
  return el.textContent.trim();
}
function read(node: Element,key: string,fallback?: string): string{
  const el=one(node,key,fallback===undefined);
  return el?text(el):fallback??reject('Missing '+key);
}
function num(s: string){
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!Number.isFinite(+s))reject('Expected a finite number.');
  return +s;
}
function definition(node: Element){
  const title=read(node,'title'),field=read(node,'assoc_db_fld_name','');
  const k=num(read(node,'num_cats'));
  if(!title||!Number.isInteger(k)||k<1||k>10)reject('Name the classification and use 1–10 categories.');
  const breaks=children(one(node,'breaks'),'break').map(el=>num(text(el)));
  if(breaks.length!==k-1||breaks.some((x,j)=>j&&x<=breaks[j-1]!))reject('Check the count and order of the breaks.');
  const auto=read(node,'automatic_labels','true').toLowerCase();
  if(!['1','true','0','false'].includes(auto))reject('Check Automatic Labels.');
  const labels=['1','true'].includes(auto)?null:children(one(node,'names'),'name').map(text);
  if(labels&&(labels.length!==k||labels.some(s=>!s)))reject('Provide one label per category.');
  const scheme=read(node,'color_scheme');
  let colors: string[] | undefined;
  if(scheme==='custom'){
    colors=children(one(node,'colors'),'color').map(el=>'#'+['red','green','blue'].map(channel=>{
      const value=num(read(el,channel));
      if(!Number.isInteger(value)||value<0||value>255)reject('Expected RGB values from 0 to 255.');
      return value.toString(16).padStart(2,'0');
    }).join(''));
  }else if(Object.hasOwn(palettes,scheme)){
    const palette=palettes[scheme];
    const single=palette?.[2]?.[1];
    colors=k===1&&single?[single]:palette?.[k];
  }
  if(colors?.length!==k)reject('Check the GeoDa color scheme and color count.');
  return {field,title,breaks,colors,labels,boundary:'mixed'};
}
export function parseLegacyClassifications(xml: string){
  return readClassifications(parseProjectDocument(xml));
}
function parseProjectDocument(xml: string){
  if(typeof xml!=='string'||new TextEncoder().encode(xml).length>maxXmlBytes||
     /<!\s*(?:DOCTYPE|ENTITY)|<\?(?!xml\s)/i.test(xml))reject('Use plain GeoDa project XML up to 2 MiB, without external definitions.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.documentElement.tagName!=='project'||doc.querySelector('parsererror'))reject('Choose a GeoDa project (.gda).');
  return doc;
}
function readClassifications(doc: Document,required=true){
  const result=[];
  for(const layer of children(one(doc.documentElement,'layers'),'layer')){
    const container=one(layer,'custom_classifications',false);
    if(!container)continue;
    const name=read(layer,'layername','');
    for(const el of children(container,'classification_definition')){
      if(read(el,'type')!=='custom')continue;
      if(result.length>=256)reject('Select a project with at most 256 custom definitions.');
      result.push({name,...definition(el)});
    }
  }
  if(required&&!result.length)reject('No user-defined breaks found in this project.');
  return result;
}

const xmlText=(value: unknown)=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const tag=(key: string,value: unknown)=>'<'+key+'>'+xmlText(value)+'</'+key+'>';
export function serializeLegacyClassification(layer: string, options: ClassificationExport['options'],
  legend: ClassificationExport['legend'], range: number[]){
  return serializeLegacyProject(layer,[{options,legend,range}]);
}
function definitionXML({options:{field,definition:d},legend,range}: ClassificationExport){
  if(d.boundary!=='mixed')reject('GeoDa user-defined breaks use mixed interval boundaries.');
  const colors=d.colors.map(hex=>{
    if(!/^#[a-f0-9]{6}$/i.test(hex))reject('Use RGB colors.');
    return '<color>'+['red','green','blue'].map((key,i)=>tag(key,parseInt(hex.slice(1+2*i,3+2*i),16))).join('')+'</color>';
  });
  const labels=d.labels||legend.slice(0,d.colors.length).map(item=>item.label);
  return [
    '<classification_definition>',
    tag('title',d.title),tag('type','custom'),tag('num_cats',d.colors.length),
    tag('automatic_labels',!d.labels),tag('assoc_db_fld_name',field),
    tag('uniform_dist_min',range[0]),tag('uniform_dist_max',range[1]),
    '<breaks>'+d.breaks.map(x=>tag('break',x)).join('')+'</breaks>',
    '<names>'+labels.map(x=>tag('name',x)).join('')+'</names>',
    tag('color_scheme','custom'),'<colors>'+colors.join('')+'</colors>',
    '</classification_definition>'
  ].join('\n');
}

export function readTimeGroups(xml: string){
  const doc=parseProjectDocument(xml);
  const result=timeGroups(one(one(doc.documentElement,'layers'),'layer'));
  if(!result)return reject('No time groups found in the project.');
  return result;
}

function timeGroups(layer: Element){
  const order=one(layer,'variable_order',false);
  if(!order)return null;
  const groups=children(order,'group').map(group=>{
    const fields=Array.from(group.children).filter(el=>['var','placeholder'].includes(el.tagName)).map(el=>{
      const value=text(el);
      if((el.tagName==='placeholder')!==!value)reject('Check the time group labels and variables.');
      return value;
    });
    if(!fields.some(Boolean))reject('Keep at least one source variable per time group');
    return {name:read(group,'name'),fields};
  });
  if(!groups.length)return null;
  const labels=children(one(order,'time_ids'),'id').map(text);
  if(labels.length<2||groups.some(g=>g.fields.length!==labels.length))
    reject('Supply one variable per time period for every group.');
  return {groups,labels,index:0};
}

function variableOrder(time: ProjectTime|null,columns: string[]){
  if(!time)return '';
  const used=new Set(time.groups.flatMap(g=>g.fields));
  return '<variable_order><time_ids>'+time.labels.map(t=>tag('id',t)).join('')+'</time_ids>'+
    columns.filter(c=>!used.has(c)).map(c=>tag('var',c)).join('')+
    time.groups.map(g=>'<group>'+tag('name',g.name)+g.fields.map(f=>f?tag('var',f):'<placeholder/>').join('')+'</group>').join('')+
    '</variable_order>';
}

export function serializeLegacyProject(layer: string,items: ClassificationExport[],time: ProjectTime|null=null,columns: string[]=[]){
  if(!layer.trim()||layer.startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(layer)||layer.length>120)
    reject('Enter a local GeoJSON layer name without a path or extension.');
  if((!items.length&&!time)||items.length>32)reject('Choose 1–32 custom definitions.');
  const xml=[
    '<?xml version="1.0" encoding="utf-8"?>',
    '<project>',tag('title',layer),'<layers><layer>',
    '<datasource><type>GeoJSON</type>'+tag('path',layer+'.geojson')+'</datasource>',
    tag('layername',layer),tag('title',layer),
    variableOrder(time,columns),
    '<custom_classifications>'+items.map(definitionXML).join('\n')+'</custom_classifications>',
    '</layer></layers></project>',''
  ].join('\n');
  const doc=parseProjectDocument(xml);
  const restored=readClassifications(doc,!time);
  if(time){
    const copy=timeGroups(one(one(doc.documentElement,'layers'),'layer'));
    if(!copy||JSON.stringify(copy.labels)!==JSON.stringify(time.labels)||copy.groups.length!==time.groups.length||
      copy.groups.some((g,i)=>g.name!==time.groups[i]!.name||JSON.stringify(g.fields)!==JSON.stringify(time.groups[i]!.fields)))
      reject('Check the time group labels and variables.');
  }
  if(restored.length!==items.length)reject('Check the number of classifications.');
  for(const [index,copy] of restored.entries()){
    const {field,definition:d}=items[index]!.options;
    for(const key of ['title','breaks','labels','colors'] as const){
      if(JSON.stringify(copy[key])!==JSON.stringify(d[key]))reject('Check '+key+' for unsupported characters or extra spaces.');
    }
    if(copy.field!==field)reject('Choose a variable without leading or trailing spaces.');
  }
  return xml;
}

// Read companions only from files explicitly selected for this import. Ignore the
// directory recorded by GeoDa and never resolve paths or open remote URLs.
export async function pairLegacyProjectFiles(selectedFiles: Iterable<File>){
  const list=Array.from(selectedFiles);
  const project=list.find(f=>/\.gda$/i.test(f.name));
  const file=list.find(f=>/\.geojson$/i.test(f.name));
  const matrices=list.filter(f=>/\.(gal|gwt)$/i.test(f.name));
  if(!project||list.length!==(file?2:1)+matrices.length)reject('Select one .gda file together with its .geojson layer.');
  if(project.size>maxXmlBytes||file&&file.size>limits.maxGeoBytes)reject('Select project XML up to 2 MiB and GeoJSON up to 64 MiB.');
  const xml=new TextDecoder('utf-8',{fatal:true}).decode(await project.arrayBuffer());
  const doc=parseProjectDocument(xml);
  const layers=children(one(doc.documentElement,'layers'),'layer');
  if(layers.length!==1)reject('Choose a single-layer GeoDa project.');
  const layer=layers[0]!,source=one(layer,'datasource');
  if(read(source,'type')!=='GeoJSON')reject('Use a GeoJSON data source for this import.');
  const path=read(source,'path'),name=read(layer,'layername');
  const geoName=path.split(/[\\/]/).pop()??'';
  if(/:\/\//.test(path)||!/\.geojson$/i.test(geoName)||file&&geoName!==file.name)
    reject('The GeoJSON filename does not match the project.');
  const time=timeGroups(layer);
  const entries=one(layer,'weights_entries',false);
  const files=new Map(matrices.map(f=>[f.name,f]));
  if(files.size!==matrices.length||matrices.reduce((n,f)=>n+f.size,0)>limits.maxWeightsBytes)
    reject('Choose distinct weights files up to 256 KiB combined.');
  const weights=[],missing=file?[]:[geoName],seen=new Set<string>();
  for(const item of entries?children(entries,'weights'):[]){
    const meta=one(item,'meta_info');
    const filename=read(meta,'path').split(/[\\/]/).pop()??'';
    if(!/\.(gal|gwt)$/i.test(filename)||seen.has(filename))reject('Choose distinct GAL or GWT weights files.');
    seen.add(filename);
    const companion=files.get(filename);
    if(!companion){missing.push(filename);continue}
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await companion.arrayBuffer());
    const id=read(meta,'id_variable','');
    const header=text.trimStart().split(/[\r\n]/,1)[0]!.trim().split(/\s+/);
    if(id&&(header.length<4||header.at(-1)!==id))reject('Weights ID does not match '+filename);
    weights.push({name:read(item,'title','')||filename.slice(0,-4),kind:filename.slice(-3).toLowerCase(),
      primary:!!one(item,'default',false),text});
    files.delete(filename);
  }
  if(files.size)reject('Select only the weights files listed in this project.');
  if(weights.filter(w=>w.primary).length>1)reject('Choose a project with one default weights file.');
  const items=readClassifications(doc,false);
  if(items.length>32)reject('Choose up to 32 named classifications.');
  if(!file||missing.length)return {missing,files:list};
  return {file,name,items,time,weights};
}
