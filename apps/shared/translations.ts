// Only static UI strings belong here. Project fields, custom profiles and
// sample names pass through untouched, even if they match a dictionary key.
import {derivedMethod,derivedTitle} from './classicMaps.ts';
import maps from './maps.zh.json' with {type:'json'};
import plots from './plots.zh.json' with {type:'json'};

import es from './es.json' with {type:'json'};
import fr from './fr.json' with {type:'json'};
import pt from './pt.json' with {type:'json'};
import ru from './ru.json' with {type:'json'};
import {isLanguage,type Language} from './languages.ts';

type Translate = (label: string)=>string;
type CaptionView = {kind?: string; fields?: string[]; options?: Record<string,unknown>};
type CaptionItem = {kind: string; output?: {title?: string}; settings?: CaptionView|undefined; savedView?: CaptionView|undefined; summary?: {axisLabels?: string[]}|undefined};
const identity:Translate=label=>label;
function translator(dictionary:Record<string,string>):Translate{
  return label=>Object.hasOwn(dictionary,label)?dictionary[label]??label:label;
}
const translations:Record<Language,Translate>={
  en:identity,zh:translator({...maps,...plots}),
  es:translator(es),fr:translator(fr),pt:translator(pt),ru:translator(ru),
};
const plotZh=translations.zh;
export function plotText(code:string):Translate{
  return isLanguage(code)?translations[code]:identity;
}
// Map categories use "New" for creation. In a table it denotes the new value.
const mapZh=translator(maps);
export function mapText(code:string):Translate{
  if(code==='zh')return mapZh;
  const t=plotText(code);
  return label=>label==='New'?menuText(t,'file-new',label):Object.hasOwn(maps,label)?t(label):label;
}
function menuText(t: Translate,id: string|undefined,label: string){
  if(id?.startsWith('map-profile-')||id?.startsWith('sample-'))return label;
  if(id==='file-new'){
    const caption=t('File New');
    if(caption!=='File New')return caption;
  }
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
