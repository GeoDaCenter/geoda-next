// Vol. I §4.6.3. Read only custom classifications. Never resolve a project
// path, network resource, layer credentials or data source from XML.
import palettes from './GeoDaPalettes98.json' with {type:'json'};
export const maxXmlBytes=2*1024*1024;
const reject=message=>{throw Error(message)};
const children=(node,name)=>Array.from(node.children).filter(el=>el.tagName===name);
function one(node,key,required=true){
  const els=children(node,key);
  if(els.length>1||required&&!els.length)reject('Expected one '+key+' in the GeoDa project.');
  return els[0];
}
function text(el){
  if(el.children.length)reject('Invalid text in '+el.tagName+'.');
  return el.textContent.trim();
}
function read(node,key,fallback){
  const el=one(node,key,fallback===undefined);
  return el?text(el):fallback;
}
function num(s){
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!Number.isFinite(+s))reject('Expected a finite number.');
  return +s;
}
function definition(node){
  const title=read(node,'title'),field=read(node,'assoc_db_fld_name','');
  const k=num(read(node,'num_cats'));
  if(!title||!Number.isInteger(k)||k<2||k>10)reject('Name the classification and use 2–10 categories.');
  const breaks=children(one(node,'breaks'),'break').map(el=>num(text(el)));
  if(breaks.length!==k-1||breaks.some((x,j)=>j&&x<=breaks[j-1]))reject('Check the count and order of the breaks.');
  const auto=read(node,'automatic_labels','true').toLowerCase();
  if(!['1','true','0','false'].includes(auto))reject('Check Automatic Labels.');
  const labels=['1','true'].includes(auto)?null:children(one(node,'names'),'name').map(text);
  if(labels&&(labels.length!==k||labels.some(s=>!s)))reject('Provide one label per category.');
  const scheme=read(node,'color_scheme');
  let colors;
  if(scheme==='custom'){
    colors=children(one(node,'colors'),'color').map(el=>'#'+['red','green','blue'].map(channel=>{
      const value=num(read(el,channel));
      if(!Number.isInteger(value)||value<0||value>255)reject('Expected RGB values from 0 to 255.');
      return value.toString(16).padStart(2,'0');
    }).join(''));
  }else if(Object.hasOwn(palettes,scheme))colors=palettes[scheme][k];
  if(colors?.length!==k)reject('Check the GeoDa color scheme and color count.');
  return {field,title,breaks,colors,labels,boundary:'mixed'};
}
export function parse98(xml){
  return definitions98(document98(xml));
}
function document98(xml){
  if(typeof xml!=='string'||new TextEncoder().encode(xml).length>maxXmlBytes||
     /<!\s*(?:DOCTYPE|ENTITY)|<\?(?!xml\s)/i.test(xml))reject('Use plain GeoDa project XML up to 2 MiB, without external definitions.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.documentElement.tagName!=='project'||doc.querySelector('parsererror'))reject('Choose a GeoDa project (.gda).');
  return doc;
}
function definitions98(doc){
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
  if(!result.length)reject('No user-defined breaks found in this project.');
  return result;
}

const xmlText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const tag=(key,value)=>'<'+key+'>'+xmlText(value)+'</'+key+'>';
export function project98(layer,options,legend,range){
  return project118(layer,[{options,legend,range}]);
}
function definitionXML({options:{field,definition:d},legend,range}){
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

export function project118(layer,items){
  if(!layer.trim()||layer.startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(layer)||layer.length>120)
    reject('Enter a local GeoJSON layer name without a path or extension.');
  if(!items.length||items.length>32)reject('Choose 1–32 custom definitions.');
  const xml=[
    '<?xml version="1.0" encoding="utf-8"?>',
    '<project>',tag('title',layer),'<layers><layer>',
    '<datasource><type>GeoJSON</type>'+tag('path',layer+'.geojson')+'</datasource>',
    tag('layername',layer),tag('title',layer),
    '<custom_classifications>'+items.map(definitionXML).join('\n')+'</custom_classifications>',
    '</layer></layers></project>',''
  ].join('\n');
  const restored=parse98(xml);
  if(restored.length!==items.length)reject('Check the number of classifications.');
  for(const [index,copy] of restored.entries()){
    const {field,definition:d}=items[index].options;
    for(const key of ['title','breaks','labels','colors']){
      if(JSON.stringify(copy[key])!==JSON.stringify(d[key]))reject('Check '+key+' for unsupported characters or extra spaces.');
    }
    if(copy.field!==field)reject('Choose a variable without leading or trailing spaces.');
  }
  return xml;
}

// Read a companion only from files explicitly chosen together. Ignore the
// directory recorded by GeoDa and never resolve paths or open remote URLs.
export async function pair102(files){
  const list=Array.from(files);
  const project=list.find(f=>/\.gda$/i.test(f.name));
  const file=list.find(f=>/\.geojson$/i.test(f.name));
  if(!project||!file||list.length!==2)reject('Select one .gda file together with its .geojson layer.');
  if(project.size>maxXmlBytes||file.size>64*1024*1024)reject('Select project XML up to 2 MiB and GeoJSON up to 64 MiB.');
  const xml=new TextDecoder('utf-8',{fatal:true}).decode(await project.arrayBuffer());
  const doc=document98(xml);
  const layers=children(one(doc.documentElement,'layers'),'layer');
  if(layers.length!==1)reject('Choose a single-layer GeoDa project.');
  const layer=layers[0],source=one(layer,'datasource');
  if(read(source,'type')!=='GeoJSON')reject('Use a GeoJSON data source for this import.');
  const path=read(source,'path'),name=read(layer,'layername');
  if(/:\/\//.test(path)||path.split(/[\\/]/).pop()!==file.name)
    reject('The GeoJSON filename does not match the project.');
  const items=definitions98(doc);
  if(items.length>32)reject('Choose up to 32 named classifications.');
  return {file,name,items};
}
