import {checkedViews} from './view-state.ts';
import {parseRecord,requireValid} from './project-storage.ts';
import type {ViewArchive,WindowRecipe} from './layer-views.ts';
import {isRecord} from './guards.ts';
export {header,restrict,write,read,literal,maxFile} from './project-storage.ts';
function inactiveViews(root: Record<string,unknown>,list: unknown){
  const layers=root.layers;
  requireValid(Array.isArray(list)&&list.length<=19&&Array.isArray(layers));
  const seen=new Set([root.active]);
  return list.map((entry: unknown)=>{
    requireValid(isRecord(entry),'Invalid layer for saved windows.');
    const layer=entry.layer;
    requireValid(typeof layer==='number'&&Number.isInteger(layer)&&layer>=0&&layer<layers.length&&!seen.has(layer),
      'Invalid layer for saved windows.');
    seen.add(layer);
    const views: WindowRecipe[]=checkedViews(entry.views);
    return {layer,views};
  });
}
export function attachViews(text: string,views?: unknown){
  if(!views||Array.isArray(views)&&!views.length)return text;
  const root=parseRecord(text);
  if(Array.isArray(views))root.studyViews=checkedViews(views);
  else{
    requireValid(isRecord(views));
    root.studyViews=checkedViews(views.active);
    root.inactiveStudyViews=inactiveViews(root,views.inactive);
  }
  return JSON.stringify(root);
}
export function detachViews(text: string): {text: string;views: ViewArchive}{
  const root=parseRecord(text);
  if(!Object.hasOwn(root,'studyViews')&&!Object.hasOwn(root,'inactiveStudyViews'))return {text,views:[]};
  const active: WindowRecipe[]=checkedViews(root.studyViews);
  const views=Object.hasOwn(root,'inactiveStudyViews')?
    {active,inactive:inactiveViews(root,root.inactiveStudyViews)}:active;
  delete root.studyViews;
  delete root.inactiveStudyViews;
  return {text:JSON.stringify(root),views};
}
