// Only static UI strings belong here. Project fields, custom profiles and
// sample names pass through untouched, even if they match a dictionary key.
import {derivedMethod,derivedTitle} from './classicMaps.ts';
import maps from './maps.zh.json' with {type:'json'};
import plots from './plots.zh.json' with {type:'json'};

type Translate = (label: string)=>string;
type CaptionView = {kind?: string; fields?: string[]; options?: Record<string,unknown>};
type CaptionItem = {kind: string; output?: {title?: string}; settings?: CaptionView|undefined; savedView?: CaptionView|undefined; summary?: {axisLabels?: string[]}|undefined};
function plotZh(label: string){
  if(Object.hasOwn(plots,label))return plots[label as keyof typeof plots];
  return Object.hasOwn(maps,label)?maps[label as keyof typeof maps]:label;
}
function menuText(t: Translate,id: string|undefined,label: string){
  if(id?.startsWith('map-profile-')||id?.startsWith('sample-'))return label;
  if(id==='file-new'&&t===plotZh)return t('File New');
  return t(label);
}
// Output captions are composed by the originating analysis. Translate only
// static labels here so fields named "Map" or "Time" remain identifiable.
function studyTitle(item: CaptionItem,labels: Record<string,string>,t: Translate){
  if(item.output?.title)return item.output.title;
  const view=item.settings??item.savedView;
  const kind=view?.kind??item.kind;
  const fields=view?.fields;
  const method=derivedMethod({kind,savedView:{options:view?.options??{}}});
  if(kind==='mapView'&&(view?.options?.prim||method)){
    const title=t(method?derivedTitle(method):labels.tree??'Minimum Spanning Tree');
    return view?.options?.style==='themeless'||!fields?.length?title:title+' · '+fields[0];
  }
  const name=kind==='mapView'?'Map':kind==='movie'&&fields?.length!==2?'Animation':labels[kind]??kind;
  if(kind==='weights22'){
    const {weightsName,connectivity}=view?.options??{};
    const type=connectivity==='map'||connectivity==='graph'||connectivity==='histogram'?{map:'Connectivity Map',graph:'Connectivity Graph',histogram:'Connectivity Histogram'}[connectivity]:undefined;
    return weightsName&&type?t(type)+' · '+weightsName:t(name);
  }
  const axes=['mds','tsne'].includes(kind)&&item.summary?.axisLabels;
  const caption=(axes||fields||[]).join(' × ')||(view?.options?.source==='points'?t('Point coordinates'):'');
  return caption?t(name)+' · '+caption:t(name);
}
export {plotZh,menuText,studyTitle};
