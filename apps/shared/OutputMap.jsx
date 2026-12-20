import React,{useLayoutEffect,useState} from 'react';
import {style} from './Explore.jsx';
import {Panel as StatPanel,css as statCss} from './StatMap19.jsx';
import {MatchMap,css as matchCss} from './Neighbor28.jsx';
import {Panel,PairMap,css as lisaCss} from './Lisa26.jsx';
import {registerLisaMap} from './lisa-image.mjs';

export function OutputMap({model:m,owner,epoch,selected,onSelect,onPreview,onCancel,mapReady}){
  const links={onSelect,onPreview,onCancel};
  const [shape,setShape]=useState(m.shape??'rectangle');
  const [status,setStatus]=useState(m.status??true);
  const [colors,changeColors]=useState(m.colors);
  const [error,warn]=useState('');
  const id=epoch+'/'+owner;
  const panel={...m,caption:m.title,status,selected,shape,setShape,...links};
  useLayoutEffect(()=>{
    if(m.renderer==='lisa'&&m.paired)return registerLisaMap(id,m.type,panel);
  });
  useLayoutEffect(()=>{mapReady?.()},[owner,m]);
  if(m.renderer==='stat')return <div className="stat-view" data-compact="true">
    <style>{statCss}</style><section>
      <StatPanel {...m} selected={new Set(selected)} links={links} values={m.style.values} compare
        sharedColors={colors?[colors,changeColors]:undefined}/>
    </section>
  </div>;
  if(m.renderer==='neighbor')return <section className="xp-root nm-root">
    <style>{style+matchCss}</style><div className="nm-work">
      <MatchMap {...m} data={{keys:m.keys}} selected={selected} {...links}/>
    </div>
  </section>;
  const display=m.colors?{...m,id,epoch,status,setStatus,colors,changeColors,warn}:null;
  if(display)panel.view={...m.view,legends:{...m.view.legends,
    [m.type]:m.view.legends[m.type].map(row=>row.i<0?row:{...row,color:colors[m.type][row.i]})}};
  return <div className="xp-root lisa-root">
    <style>{style+lisaCss}</style>
    {error&&<p role="alert">{error}</p>}
    <div className="lisa-work">
      {m.paired?<PairMap type={m.type} panel={panel}/>:<Panel {...panel} display={display}/>}
    </div>
  </div>;
}
