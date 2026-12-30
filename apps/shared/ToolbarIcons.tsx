import React,{useSyncExternalStore} from 'react';
import {ClassicIcon} from './ClassicIcon.tsx';
import {usePlotText} from './locale.tsx';
import {ToolbarArt} from './ToolbarArt.tsx';
import openIcon from '../../assets/icons/32x32/open.png';
import closeIcon from '../../assets/icons/32x32/close.png';
import saveIcon from '../../assets/icons/32x32/save.png';
import tableIcon from '../../assets/icons/32x32/table.png';
import toolsIcon from '../../assets/icons/32x32/tools.png';
import weightsIcon from '../../assets/icons/32x32/weights.png';
import mapsIcon from '../../assets/icons/32x32/maps.png';
import cartogramIcon from '../../assets/icons/32x32/cartogram.png';
import mapMovieIcon from '../../assets/icons/32x32/map-movie.png';
import categoryEditorIcon from '../../assets/icons/32x32/category-editor.png';
import histogramIcon from '../../assets/icons/32x32/histogram.png';
import boxPlotIcon from '../../assets/icons/32x32/box-plot.png';
import scatterPlotIcon from '../../assets/icons/32x32/scatter-plot.png';
import scatterPlotMatrixIcon from '../../assets/icons/32x32/scatter-plot-matrix.png';
import bubbleChartIcon from '../../assets/icons/32x32/bubble-chart.png';
import scatterPlot3dIcon from '../../assets/icons/32x32/scatter-plot-3d.png';
import parallelCoordinatesIcon from '../../assets/icons/32x32/parallel-coordinates.png';
import conditionalPlotIcon from '../../assets/icons/32x32/conditional-plot.png';
import clustersIcon from '../../assets/icons/32x32/clusters.png';
import moranScatterPlotIcon from '../../assets/icons/32x32/moran-scatter-plot.png';
import correlogramIcon from '../../assets/icons/32x32/correlogram.png';
import clusterMapsIcon from '../../assets/icons/32x32/cluster-maps.png';
import timeIcon from '../../assets/icons/32x32/time.png';
import averagesChartIcon from '../../assets/icons/32x32/averages-chart.png';
import regressionIcon from '../../assets/icons/32x32/regression.png';

// Display order from the original GeoDa main toolbar, kept on both hosts.
// The tests use an independent XRC export and hashes of the actual images.
export const icons: [string,string,string,boolean?,boolean?][]=[
  ['OPEN','Open',openIcon],
  ['CLOSE','Close',closeIcon],
  ['SAVE','Save',saveIcon],
  ['TABLE','Table',tableIcon,true],
  ['tools-menu','Tools',toolsIcon,false,true],
  ['weights22','Weights Manager',weightsIcon],
  ['MAP','Maps and Rates',mapsIcon,true,true],
  ['cartogram','Cartogram',cartogramIcon],
  ['movie','Map Movie',mapMovieIcon],
  ['categories','Category Editor',categoryEditorIcon,true],
  ['HISTOGRAM','Histogram',histogramIcon,true],
  ['box','Box Plot',boxPlotIcon],
  ['SCATTER','Scatter Plot',scatterPlotIcon],
  ['matrix','Scatter Plot Matrix',scatterPlotMatrixIcon],
  ['bubble','Bubble Chart',bubbleChartIcon],
  ['3d','3D Scatter Plot',scatterPlot3dIcon],
  ['pcp','Parallel Coordinate Plot',parallelCoordinatesIcon],
  ['conditional','Conditional Plot',conditionalPlotIcon,false,true],
  ['clusters','Clusters',clustersIcon,true,true],
  ['moran-menu','Moran Scatter Plot',moranScatterPlotIcon,true,true],
  ['pair-menu','Spatial Correlogram',correlogramIcon,false,true],
  ['lisa-menu','Cluster Maps',clusterMapsIcon,false,true],
  ['time','Time',timeIcon,true],
  ['averages','Averages Chart',averagesChartIcon],
  ['regression','Regression',regressionIcon,true],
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
function subscribe(listener: () => void){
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
  bitmap: string;
  style: string;
  size?: number;
}){
  if(style==='classic-hd')return <ClassicIcon id={id} size={size}/>;
  return style==='modern'?<ToolbarArt id={id} size={size}/>:
    <img width={size} height={size} src={bitmap} alt="" draggable={false}/>;
}
const examples=['OPEN','MAP','HISTOGRAM','SCATTER'].map(id=>icons.find(t=>t[0]===id)!);
export function ToolbarAppearance({value,change}: { value: string; change: (name: string) => void }){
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
