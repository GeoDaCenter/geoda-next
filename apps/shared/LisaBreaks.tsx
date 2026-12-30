import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import React,{useState} from 'react';
import {MapCategoryDialog} from './CategoryEditor.tsx';
import {usePlotText} from './locale.tsx';
import {lisaMethods,lisaBins,lisaBinsByMethod} from './view-state.ts';

type LisaBreaksMenu = LegacyRecord & {
  axis?: string;
  method?: string;
};

type LisaBreaksRecipe = LegacyRecord & {
  horizontalField?: string;
  axisDigits?: number;
};

type LisaBreaksSplit = LegacyRecord & {
  recipe: LegacyRecord & {horizontalField?: string; verticalField?: string};
  axes: (LegacyRecord & {labels: string[]; method: string; breaks: number[]; ticks: number[]})[];
  legends: Record<string, {label: string; color: string}[]>;
};

type LisaBreaksDefinition = LegacyRecord & {
  breaks: number[];
  title: string;
};


const title={h:'Horizontal Bins Breaks',v:'Vertical Bins Breaks'};
export function BreakOptions({menu,setMenu,recipe,axes,apply,profiles=[],create}: {
  menu: LisaBreaksMenu;
  setMenu: (value: LegacyRecord) => void;
  recipe: LisaBreaksRecipe;
  axes: (LegacyRecord & { text: boolean })[];
  apply: (value: LegacyRecord) => void;
  profiles?:{title:string;colors:string[];breaks:number[]}[];
  create: (value:string) => void;
}){
  const t=usePlotText();
  const {axis,method}=menu;
  const sub=(axis: string,method?: unknown)=>setMenu({...menu,page:'bins',axis,method});
  if(!axis)return <>
    {['v','h'].map(key=><button key={key} data-submenu={key} disabled={!recipe[key==='v'?'verticalField':'horizontalField']||axes[key==='v'&&recipe.horizontalField?1:0]?.text}
      onClick={()=>sub(key)}>{t(title[key as keyof typeof title])}</button>)}
    <button data-submenu="view" onClick={()=>setMenu({...menu,page:'view'})}>{t('View')}</button>
  </>;
  const choose=(m: string,k: number)=>apply({...recipe,[axis+'m']:m,[axis+'k']:k});
  const check=(m: string)=>recipe[axis+'m']===m;
  return <>
    <button data-back="" data-submenu="bins" onClick={()=>method?sub(axis):setMenu({...menu,axis:null,page:'main'})}>
      ‹　{t(method==='custom'?'Custom Breaks':method?lisaMethods[method as keyof typeof lisaMethods]:title[axis as keyof typeof title])}</button>
    {method==='custom'?<>
      <button data-new-custom="" onClick={()=>create(axis)}>{t('Create New Custom')}</button>
      {profiles.map(p=><button key={p.title} data-custom-title={p.title} aria-pressed={check('custom:'+p.title)}
        onClick={()=>choose('custom:'+p.title,p.breaks.length+1)}>{p.title}</button>)}
    </>:method?lisaBins.map(n=><button key={n} data-bin-count={n} aria-pressed={check(method)&&recipe[axis+'k']===n}
      onClick={()=>choose(method,n)}>{n}</button>):Object.entries<string>(lisaMethods).map(([m,label])=>
        <button key={m} data-break-method={m} data-submenu={lisaBinsByMethod(m)?m:undefined}
          aria-pressed={check(m)} onClick={()=>lisaBinsByMethod(m)?sub(axis,m):choose(m,m==='unique'||m==='none'?2:6)}>{t(label)}</button>)}
    {!method&&<button data-submenu="custom" onClick={()=>sub(axis,'custom')}>{t('Custom Breaks')}</button>}
  </>;
}

export function AxisEditor({axis,split,state,owner,onSelect,run,apply,close}: {
  axis: string;
  split: LisaBreaksSplit;
  state: React.ComponentProps<typeof MapCategoryDialog>['state'];
  owner: number;
  onSelect: SelectSlots;
  run: RunModel;
  apply: (value: LegacyRecord) => void;
  close: () => void;
}){
  const recipe=split.recipe;
  const field=axis==='h'?recipe.horizontalField:recipe.verticalField;
  const {method,breaks,labels,ticks}=split.axes[axis==='h'||!recipe.horizontalField?0:1];
  const values=labels?.map(Number).filter(Number.isFinite);
  const cuts=method==='unique'?values.slice(1).map((v: number,i: number)=>values[i]/2+v/2):ticks??breaks;
  return <MapCategoryDialog {...{state,owner,field:field!,close}} method={method==='unique'?'geoquantile':method}
    send={({slots,mode}: { slots: number[]; mode: string })=>onSelect(slots,mode)} query={run} target="Conditional Map"
    data={{breaks:cuts,legend:split.legends[axis]}}
    onStore={async(definition: LisaBreaksDefinition,next: LegacyRecord)=>{
      await apply({...recipe,[axis==='h'?'horizontalField':'verticalField']:next,
        [axis+'m']:'custom:'+definition.title,[axis+'k']:definition.breaks.length+1});
    }}/>;
}

export function Precision({recipe,apply,close}: { recipe: LisaBreaksRecipe; apply: (value: LegacyRecord) => void; close: () => void }){
  const t=usePlotText();
  const [digits,set]=useState(String(recipe.axisDigits??3));
  return <form role="dialog" className="lisa-popup" aria-label={t('Set Display Precision')}
    onKeyDown={e=>{if(e.key==='Escape')close()}}
    onSubmit={e=>{e.preventDefault();apply({...recipe,axisDigits:Number(digits)})}}>
    <div className="xp-row"><label>{t('Set Display Precision')} <input type="number" data-lisa-digits=""
      min={0} max={9} required value={digits} onChange={e=>set(e.target.value)}/></label>
      <button className="lisa-main" type="submit">{t('OK')}</button>
      <button type="button" onClick={close}>{t('Close')}</button>
    </div>
  </form>;
}
