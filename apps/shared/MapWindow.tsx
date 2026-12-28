import type {ModelResult} from './types.ts';
import React,{createContext,useContext,useLayoutEffect} from 'react';

import {usePlotText} from './locale.tsx';

export const MapHost=createContext<ModelResult | null>(null);

// Publish only on a change in map content. The window receives brushes
// directly from the layer, so pointer motion never republishes geometry.
export function MapWindow({role,model,track}: { role: string; model: ModelResult; track: any }){
  const host=useContext(MapHost),t=usePlotText();
  const closed=host?.closed?.includes(role);
  useLayoutEffect(()=>{
    if(!closed)host?.publish(role,model);
  },[role,closed,...track]);
  useLayoutEffect(()=>()=>host?.publish(role,null),[role]);
  if(!closed)return null;
  return <button type="button" className="reopen-map" style={{alignSelf:'flex-start',margin:6}}
    onClick={()=>host?.publish(role,model,true)}>{t('Reopen')} {model.title}</button>;
}

export function LinkedStat({role,title,keys,layout,style,method,colors}: {
  role: any;
  title: any;
  keys: any;
  layout: any;
  style: any;
  method?: any;
  colors?: any;
}){
  return <MapWindow role={role} model={{renderer:'stat',title,keys,layout,style,method,colors}}
    track={[title,style,method,colors]}/>;
}

export function LinkedLisa({role,type,sync,syncSecond,syncFields,correction,saveInfo,variables,caption,geo,keys,result,view,shape,boxValues,paired,display,split}: {
  role: any;
  type: any;
  sync?: any;
  syncSecond?: any;
  syncFields?: any;
  correction?: any;
  saveInfo?: any;
  variables?: any;
  caption: any;
  geo?: any;
  keys?: any;
  result?: any;
  view: any;
  shape?: any;
  boxValues?: any;
  paired?: any;
  display?: any;
  split?: any;
}){
  return <MapWindow role={role} model={{renderer:'lisa',periodIssue:display?.periodIssue,type,sync,syncSecond,syncFields,correction,saveInfo,variables,title:caption,keys,geo,result,view,shape,boxValues,paired,split,
      colors:display?.colors,status:display?.status,graphSpec:display?.graphSpec,weightsLabel:display?.weightsLabel}}
    track={[JSON.stringify(display?.periodIssue),caption,type,geo,result,view[type],sync,syncSecond,syncFields,correction,shape,display?.colors,display?.status,split,variables]}/>;
}
