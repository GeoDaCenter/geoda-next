import React,{useSyncExternalStore} from 'react';
import {ClassicIcon} from './ClassicIcon.tsx';
import {usePlotText} from './locale.tsx';
import {ToolbarArt} from './ToolbarArt.tsx';
import icon1 from '../../assets/icons/32x32/01.png';
import icon2 from '../../assets/icons/32x32/02.png';
import icon3 from '../../assets/icons/32x32/03.png';
import icon4 from '../../assets/icons/32x32/04.png';
import icon41 from '../../assets/icons/32x32/41.png';
import icon5 from '../../assets/icons/32x32/05.png';
import icon9 from '../../assets/icons/32x32/09.png';
import icon10 from '../../assets/icons/32x32/10.png';
import icon11 from '../../assets/icons/32x32/11.png';
import icon12 from '../../assets/icons/32x32/12.png';
import icon13 from '../../assets/icons/32x32/13.png';
import icon14 from '../../assets/icons/32x32/14.png';
import icon15 from '../../assets/icons/32x32/15.png';
import icon16 from '../../assets/icons/32x32/16.png';
import icon17 from '../../assets/icons/32x32/17.png';
import icon18 from '../../assets/icons/32x32/18.png';
import icon19 from '../../assets/icons/32x32/19.png';
import icon20 from '../../assets/icons/32x32/20.png';
import icon38 from '../../assets/icons/32x32/38.png';
import icon21 from '../../assets/icons/32x32/21.png';
import icon22 from '../../assets/icons/32x32/22.png';
import icon23 from '../../assets/icons/32x32/23.png';
import icon25 from '../../assets/icons/32x32/25.png';
import icon26 from '../../assets/icons/32x32/26.png';
import icon27 from '../../assets/icons/32x32/27.png';

// Display order from the original GeoDa main toolbar, kept on both hosts.
// The tests use an independent XRC export and hashes of the actual images.
export const icons: [string,string,string,boolean?,boolean?][]=[
  ['OPEN','Open',icon1],
  ['CLOSE','Close',icon2],
  ['SAVE','Save',icon3],
  ['TABLE','Table',icon4,true],
  ['tools-menu','Tools',icon41,false,true],
  ['weights22','Weights Manager',icon5],
  ['MAP','Maps and Rates',icon9,true,true],
  ['cartogram','Cartogram',icon10],
  ['movie','Map Movie',icon11],
  ['categories','Category Editor',icon12,true],
  ['HISTOGRAM','Histogram',icon13,true],
  ['box','Box Plot',icon14],
  ['SCATTER','Scatter Plot',icon15],
  ['matrix','Scatter Plot Matrix',icon16],
  ['bubble','Bubble Chart',icon17],
  ['3d','3D Scatter Plot',icon18],
  ['pcp','Parallel Coordinate Plot',icon19],
  ['conditional','Conditional Plot',icon20,false,true],
  ['clusters','Clusters',icon38,true,true],
  ['moran-menu','Moran Scatter Plot',icon21,true,true],
  ['pair-menu','Spatial Correlogram',icon22,false,true],
  ['lisa-menu','Cluster Maps',icon23,false,true],
  ['time','Time',icon25,true],
  ['averages','Averages Chart',icon26],
  ['regression','Regression',icon27,true],
];

const key='geoda-next.toolbar-icons.v1';
const event='geoda-toolbar-icons';

export const defaultIcons='classic-hd';
const choices={'classic-hd':'Classic HD',classic:'Original PNG',modern:'Modern'};
function read(){
  try{
    const saved=localStorage.getItem(key);
    if(saved && Object.hasOwn(choices,saved))return saved;
  }catch{}
  return defaultIcons;
}
function subscribe(listener: (...args: any[]) => any){
  const sync=(e: Event)=>{if(e.type===event||e instanceof StorageEvent&&(e.key===key||e.key===null))listener()};
  window.addEventListener(event,sync);
  window.addEventListener('storage',sync);
  return ()=>{
    window.removeEventListener(event,sync);
    window.removeEventListener('storage',sync);
  };
}
export function useToolbarIcons(){
  return useSyncExternalStore(subscribe,read);
}
export function saveToolbarIcons(style: string){
  if(!Object.hasOwn(choices,style))throw Error('Choose a toolbar icon style.');
  if(style===read())return;
  try{
    if(style!==defaultIcons)localStorage.setItem(key,style);
    else localStorage.removeItem(key);
  }catch{throw Error('Toolbar icons could not be saved in this profile.')}
  window.dispatchEvent(new Event(event));
}
export function ToolbarIcon({id,bitmap,style,size=26}: {
  id: string;
  bitmap: any;
  style: any;
  size?: number;
}){
  if(style==='classic-hd')return <ClassicIcon id={id} size={size}/>;
  return style==='modern'?<ToolbarArt id={id} size={size}/>:
    <img width={size} height={size} src={bitmap} alt="" draggable={false}/>;
}
const examples=['OPEN','MAP','HISTOGRAM','SCATTER'].map(id=>icons.find(t=>t[0]===id)!);
export function ToolbarAppearance({value,change}: { value: any; change: (...args: any[]) => any }){
  const t=usePlotText();
  return <fieldset className="toolbar-choices">
    <legend>{t('Main toolbar icons')}</legend>
    {Object.keys(choices).map(style=><label key={style}>
      <input type="radio" name="toolbar-icons" checked={style===value} value={style} onChange={()=>change(style)}/>
      {t(choices[style as keyof typeof choices])}
      <span>{examples.map(([id,,bitmap])=><ToolbarIcon id={id} bitmap={bitmap} style={style} key={id} size={20}/>)}</span>
    </label>)}
  </fieldset>;
}
