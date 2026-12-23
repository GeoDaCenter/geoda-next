import {usePlotText} from './locale.jsx';
import React,{useMemo,useState,useEffect,useRef} from 'react';
import {ink} from './Map33.jsx';
import {useHistogramExport} from './DegreeImage.jsx';
import {MapViewport} from './MapViewport.jsx';
import {LegendDock} from './LegendDock.jsx';
import {widths} from './LisaConnectivity.jsx';
import {Histograms108} from './Histograms108.jsx';
import {LinkRange} from './WeightLab35.jsx';
import {useBrush,useMapBrush} from './Brush.jsx';

// ColorBrewer Paired in the order used for GeoDa's connectivity histogram.
const paired=['#a6cee3','#1f78b4','#b2df8a','#33a02c','#fb9a99','#e31a1c',
  '#fdbf6f','#ff7f00','#cab2d6','#6a3d9a','#ffff99','#b15928'];
const tick=v=>v.toLocaleString('en-US',{maximumFractionDigits:4});

function histogram(rows,bins){
  const byDegree=new Map();
  rows.forEach((row,i)=>{
    if(!byDegree.has(row.length))byDegree.set(row.length,[]);
    byDegree.get(row.length).push(i);
  });
  const max=Math.max(1,...bins.map(b=>b.count));
  const step=493/bins.length;
  return bins.map(({from,to,count},i)=>{
    const slots=[];
    for(let d=Math.ceil(from);d<to;d++)for(const slot of byDegree.get(d)||[])slots.push(slot);
    const h=235*count/max;
    return {degree:from,slots,x:53+step*i,y:274-h,w:step,h,color:paired[i%paired.length]};
  });
}

function Histogram(props){
  const {query,result,intervals}=props;
  const [data,set]=useState(null);
  const t=usePlotText();
  useEffect(()=>{
    let active=true;
    // Previews and side-by-side comparisons may not be installed weights.
    query({action:'connectivity',degrees:result.matrix.neighbors.map(row=>row.length),intervals})
      .then(summary=>{if(active)set({result,intervals,summary})})
      .catch(e=>{if(active)set({result,intervals,error:e.message})});
    return ()=>{active=false};
  },[result,intervals]);
  if(data?.result!==result||data.intervals!==intervals)return <small>{t('Reading weights…')}</small>;
  if(data.error)return <div role="alert">{t(data.error)}</div>;
  return <HistogramPlot {...props} summary={data.summary}/>;
}

function BinStats({summary,entry}){
  const t=usePlotText();
  const measures=[
    ['From',b=>tick(b.from)],['To',b=>tick(b.to)],['#obs',b=>b.count],
    ['% of total',b=>b.percent.toFixed(3)],['SD from mean',b=>b.sdFromMean.toFixed(3)]];
  return <div className="wm-bin-stats" data-sample-sd={summary.sampleSd}>
    <table aria-label={t('Interval statistics')}><tbody>
      {measures.map(([key,format])=><tr key={key} data-measure={key}>
        <th scope="row">{t(key)}</th>
        {summary.bins.map(b=><td key={b.from}>{format(b)}</td>)}
      </tr>)}
    </tbody></table>
    {entry&&<div>{t('Min')} {entry.min} · {t('Max')} {entry.max} · {t('Median')} {tick(entry.median)} · {t('#obs')} {entry.n}</div>}
    <div>{t('Mean')} {summary.mean.toFixed(5)} · {t('Sample standard deviation')} {summary.sampleSd.toFixed(5)}</div>
  </div>;
}

function HistogramPlot({paper,result,summary,selected,onSelect,onPreview,onCancel,axes,barColor,context,stats}){
  const t=usePlotText();
  const bars=useMemo(()=>histogram(result.matrix.neighbors,summary.bins),[result,summary]);
  const peak=Math.max(...summary.bins.map(b=>b.count));
  const stride=Math.max(1,Math.ceil(peak/5));
  const active=new Set(selected);
  const [hover,point]=useState(null);
  const bin=summary.bins[hover];
  const color=paper&&ink(paper.background);
  useHistogramExport(paper?.chart,paper?.epoch,paper?.owner,!!paper);
  const brush=useBrush(bars,([a,b,c,d])=>bars.flatMap(({x,y,w,slots})=>a<=x+w&&c>=x&&d>=y&&b<=274?slots:[]),
    {onSelect,onPreview,onCancel},(_,slot)=>bars[slot]?.slots||[]);
  return <><svg {...brush.bind} className="wm-chart" ref={paper?.chart} fill={color||undefined} color={color||undefined}
      style={paper?{background:paper.background,color}:undefined} viewBox="0 0 564 325" aria-label={t("Connectivity Histogram")}
      onContextMenu={e=>{brush.bind.onContextMenu(e);context(result)}}>
    {paper&&<rect width="100%" height="100%" fill={paper.background} pointerEvents="none"/>}
    {!!result.isolates?.length&&<text data-neighborless={result.isolates.length}
      x={282} y={17} textAnchor="middle" fontWeight="600" fill="currentColor">
      {t('Warning')} · {result.isolates.length} {t('without neighbors')}
    </text>}
    {axes&&<>
      <text transform="translate(13 157) rotate(-90)" textAnchor="middle">{t('Frequency')}</text>
      <line x1={47} x2={47} y1={39} y2={274} stroke="currentColor"/>
      {Array.from({length:Math.floor(peak/stride)+1},(_,i)=>{
        const y=274-235*i*stride/peak;
        return <g key={i}><text x={39} y={y+4} textAnchor="end">{i*stride}</text>
          <line x1={43} x2={47} y1={y} y2={y} stroke="currentColor"/></g>;
      })}
      <line x1={53} x2={546} y1={278} y2={278} stroke="currentColor"/>
    </>}
    {bars.map(({degree,x,y,w,h,slots,color},i)=>{
      const count=slots.filter(i=>active.has(i)).length;
      const fill=barColor||color;
      return <g key={degree} data-degree={degree} data-n={slots.length} data-selected={count}>
        <rect data-slot={i} tabIndex={slots.length?0:undefined} role={slots.length?'button':undefined}
          onPointerEnter={()=>point(i)} onFocus={()=>point(i)} onPointerLeave={()=>point(null)} onBlur={()=>point(null)}
          aria-label={tick(degree)+' '+t('neighbors')+', '+count+' '+t('selected of')+' '+slots.length}
          onKeyDown={e=>{
            if(e.key!==' '&&e.key!=='Enter')return;
            e.preventDefault();
            onSelect(slots,e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace');
          }} x={x} y={y} width={w} height={h} fill={fill} opacity={active.size?0.2:1}>
          <title>{tick(degree)} {t('neighbors')} · {count} {t('selected of')} {slots.length}</title>
        </rect>
        {count>0&&<rect pointerEvents="none" x={x} y={274-h*count/slots.length}
          width={w} height={h*count/slots.length} fill={fill}/>}
        {w>20&&<text x={x+w/2} y={y-6} textAnchor="middle">{count?count+'/':''}{slots.length}</text>}
        {axes&&i%Math.max(1,Math.ceil((Number.isInteger(degree)?26:53)/w))===0&&<text x={x+w/2} y={293} textAnchor="middle">{tick(degree)}</text>}
      </g>;
    })}
    {axes&&<text x={282} y={317} textAnchor="middle">{t('Number of neighbors')}</text>}
    {brush.overlay}
  </svg>{stats&&<BinStats summary={summary} entry={paper&&result.entry.summary}/>}
    {paper?.status&&<div data-bin-status="" className="wm-status" style={{order:1}}>
      {bin?<>{t('Bin')} {hover+1} · {t('Range')} [{tick(bin.from)}, {tick(bin.to)}) · {t('#obs')} {bin.count} · {bin.percent.toFixed(1)}%
        {' · '}{bars[hover].slots.filter(i=>active.has(i)).length} {t('selected')} · {t('SD from mean')} {bin.sdFromMean.toFixed(3)}</>:
        <>{result.ids.length} {t('observations')} · {active.size} {t('selected')}</>}
    </div>}</>;
}

// Geographic geometry is stored in WGS84. Preserve the longitude/latitude
// ratio at the layer midpoint and compute area-weighted centers with holes.
export function layout(geometry,mercator=false){
  let shapes=geometry.map(g=>g?.type==='MultiPolygon'?g.coordinates:g?.type==='Point'?[[[g.coordinates]]]:[]);
  const rad=Math.PI/180;
  if(mercator){
    mercator=shapes.some(s=>s.length)&&shapes.every(s=>s.every(part=>part.every(ring=>
      ring.every(([x,y])=>Math.abs(x)<=180&&Math.abs(y)<=85.05112878))));
    if(mercator)shapes=shapes.map(s=>s.map(part=>part.map(ring=>
      ring.map(([x,y])=>[x*rad,Math.asinh(Math.tan(y*rad))]))));
  }
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(const shape of shapes)for(const part of shape)for(const ring of part)for(const [x,y]of ring){
    l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
  }
  const ratio=mercator?1:Math.cos((t+b)*Math.PI/360);
  const fallback=mercator?1e-6:1;
  const scale=Math.min(550/((r-l||fallback)*ratio),345/(t-b||fallback));
  const point=([x,y])=>[292+(x-(l+r)/2)*scale*ratio,185-(y-(b+t)/2)*scale];
  const rounded=p=>p.map(x=>+x.toFixed(2));
  const centers=[];
  const paths=shapes.map((shape,i)=>{
    if(!shape.length){centers[i]=null;return ''}
    let x=0,y=0,total=0,path='';
    for(const part of shape)part.forEach((ring,index)=>{
      const p=ring.map(point);
      let a=0,cx=0,cy=0;
      for(let j=1;j<p.length;j++){
        const [u,v]=p[j-1],[s,t]=p[j];
        const z=u*t-v*s;
        a+=z;cx+=(u+s)*z;cy+=(v+t)*z;
      }
      if(a){
        const mass=index===0?Math.abs(a):-Math.abs(a);
        x+=mass*cx/(3*a);y+=mass*cy/(3*a);total+=mass;
      }
      if(p.length>1)path+='M'+p.map(rounded).join('L')+'Z';
    });
    const center=rounded(total?[x/total,y/total]:point(shape[0][0][0]));
    centers[i]=center;
    return path||'M'+(center[0]-3)+','+center[1]+'a3,3 0 1,0 6,0a3,3 0 1,0 -6,0Z';
  });
  // Side-by-side panels can fit tall regions more closely without changing
  // the projected coordinates used for linked brushing or PNG export.
  const width=Math.min(584,Math.max(40,(r-l)*ratio*scale+24));
  const height=Math.min(370,Math.max(40,(t-b)*scale+24));
  const bounds=Number.isFinite(width+height)?[292-width/2,185-height/2,width,height]:[0,0,584,370];
  const extent=mercator?[(l+r)/2-292/scale,-(b+t)/2-185/scale,584/scale,370/scale]:null;
  return {centers,paths,bounds,...(extent&&{extent})};
}

function ConnectionMap(props){
  const {data,selected,onSelect,navigation}=props;
  const geo=useMemo(()=>layout(data.geometry,true),[data.geometry]);
  return <MapViewport {...navigation} {...{geo,selected,onSelect}} keys={data.keys}>
    {viewport=><MapView {...props} viewport={viewport} geo={geo}/>}
  </MapViewport>;
}

function MapView({geo,viewport,legend,result,data,graph:previewGraph,display,selected,onSelect,onPreview,onCancel}){
  const graph=display?.showGraph??previewGraph;
  const showNeighbors=display?.showNeighbors??true;
  const {centers,paths}=useMemo(()=>geo??layout(data.geometry),[data.geometry,geo]);
  const {nav,base,stack,redraw}=viewport??{};
  const canvas=useRef();
  const t=usePlotText();
  const {matrix:{neighbors:rows},ids,colors}=result;
  const [focus,setFocus]=useState(null);
  const [minimum,setMinimum]=useState('');
  const knn=graph&&result.entry.kind==='distance'&&result.entry.params.method==='knn'&&!!result.matrix.values;
  const marked=useMemo(()=>{
    if(!knn||minimum==='')return '';
    const list=[];
    rows.forEach((row,i)=>row.forEach((j,p)=>{
      if(i!==j&&centers[i]&&centers[j]&&result.matrix.values[i][p]>=+minimum)
        list.push('M'+centers[i]+'L'+centers[j]);
    }));
    return list.join('');
  },[knn,minimum,result,centers,rows]);
  const held=useRef(false);
  const [line,setEdge]=useState('#151f29'),[weight,setWidth]=useState('1');
  const [neighbor,setFill]=useState('#ffbd59'),[border,setOutline]=useState('#8f5512');
  const [hidden,setHide]=useState(false),[opacity,setOpacity]=useState(85);
  const edge=display?.edgeColor??line,width=display?widths[display.thickness]:weight;
  const hide=display?.hideMap??hidden,fill=display?.neighborFill??neighbor,outline=display?'#101820':border;
  const chosen=display?.selectedFill??'#f3621c';
  const [zoom,setZoom]=useState(1);
  const [hover,setHover]=useState(!graph);
  const brush=useMapBrush(centers,{onSelect,onPreview,onCancel});
  const active=new Set(focus===null?selected:[focus]);
  const around=new Set();
  for(const i of active)for(const j of rows[i]||[])if(!active.has(j))around.add(j);
  const lines=useMemo(()=>{
    if(!graph)return '';
    const links=[];
    rows.forEach((row,i)=>{
      if(!centers[i])return;
      for(const j of row)if((!result.entry.summary.symmetric||i<j)&&i!==j&&centers[j])links.push('M'+centers[i]+'L'+centers[j]);
    });
    return links.join('');
  },[rows,graph,centers,result]);
  useEffect(()=>()=>{if(held.current)onCancel()},[]);
  function leave(){
    setFocus(null);
    if(held.current){held.current=false;onCancel()}
  }
  function over(e){
    if(!hover||!showNeighbors||e.buttons)return;
    const i=e.target.dataset.slot;
    if(i==null){leave();return}
    if(+i===focus)return;
    setFocus(+i);held.current=true;onPreview([+i],'replace');
  }
  useEffect(()=>{if(!showNeighbors)leave()},[showNeighbors]);
  if(!centers.some(Boolean))return <p role="alert">{t('This view requires point or polygon geometry.')}</p>;
  return <>
    {!display&&<div className="wm-tools">
      <label><input type="checkbox" checked={hover} onChange={e=>{leave();setHover(e.target.checked)}}/>{t('Hover')}</label>
      <label title={t('Change Fill Color of Neighbors')}>{t('Neighbors')}<input type="color" value={fill} onChange={e=>setFill(e.target.value)}/></label>
      <label title={t('Change Outline Color of Neighbors')}>{t('Outline')}<input type="color" value={outline} onChange={e=>setOutline(e.target.value)}/></label>
      {graph&&<>
        <label>{t('Edges')}<input type="color" value={edge} onChange={e=>setEdge(e.target.value)}/></label>
        <select aria-label="Edge thickness" value={width} onChange={e=>setWidth(e.target.value)}>
          <option value=".5">{t('Light')}</option><option value="1">{t('Normal')}</option><option value="2">{t('Strong')}</option>
        </select>
        <label><input type="checkbox" checked={hide} onChange={e=>setHide(e.target.checked)}/>{t('Hide Map')}</label>
        <label>{t('Fill')}<input aria-label="Fill Opacity" type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(+e.target.value)}/></label>
      </>}
      <button disabled={zoom<=1} aria-label="Zoom out" onClick={()=>setZoom(Math.max(1,zoom/1.4))}>−</button>
      <button disabled={zoom>=8} aria-label="Zoom in" onClick={()=>setZoom(zoom*1.4)}>+</button>
    </div>}
    {knn&&<LinkRange {...{result,minimum,setMinimum,onSelect}}/>}
    <div className={display?'wm-geo':undefined} style={display?undefined:{display:'contents'}} ref={canvas}>
    {display&&<LegendDock {...legend} title={t('Map')+' – '+data.name}
      configure={()=>canvas.current.closest('.wm22').querySelector('[data-lisa-trigger]')?.click()}>
      <div className="wm-key"><i/>({ids.length})</div>
    </LegendDock>}
    <div className="wm-viewport" ref={base?.canvas}>
      <svg key={redraw} {...brush.bind} viewBox="0 0 584 370" width={zoom*100+'%'} height={zoom*100+'%'} aria-label={t(previewGraph?'Connectivity Graph':'Connectivity Map')}
        onPointerMove={e=>{brush.bind.onPointerMove(e);over(e)}} onPointerLeave={leave}
        onPointerDown={e=>{
          // Commit a hover through the existing preview transaction. Cancel
          // followed by an immediate click would reuse the pre-cancel revision.
          if(e.button===0){setFocus(null);held.current=false}else leave();
          brush.bind.onPointerDown(e)
        }} {...nav?.bind}>
        {base?.layer}
        {stack?.below.map(v=>v.artwork)}
        {stack?.visible!==false&&!hide&&paths.map((d,i)=>d&&<path key={i} data-slot={i} d={d} fillRule="evenodd"
          data-related={showNeighbors&&around.has(i)} strokeWidth={(showNeighbors&&around.has(i))||active.has(i) ? .86 : .44}
          stroke={active.has(i)&&display?display.selectedOutline:showNeighbors&&around.has(i)?outline:display?'#24683b':'#728996'}
          opacity={display&&active.size&&!active.has(i)&&!(showNeighbors&&around.has(i))?.3:1}
          fillOpacity={display?(base.opacity??1)*stack.opacity:active.has(i)||around.has(i)?1:opacity/100}
          vectorEffect="non-scaling-stroke"
          fill={active.has(i)?chosen:showNeighbors&&around.has(i)?fill:colors?.[i]?'rgb('+colors[i]+')':display?'#359f56':'#e2edf2'}>
          <title>{ids[i]} · {rows[i].length} {t('neighbors')}</title></path>)}
        {graph&&stack?.visible!==false&&<>
          <path data-connectivity-edges="" vectorEffect="non-scaling-stroke" d={lines} fill="none" stroke={edge} strokeWidth={+width} pointerEvents="none"/>
          {marked&&<path data-links35="" d={marked} fill="none" stroke="#0072d4" strokeWidth="2.4" pointerEvents="none"/>}
          {centers.map((p,i)=>p&&<circle key={i} data-slot={i} data-related={showNeighbors&&around.has(i)} cx={p[0]} cy={p[1]}
            stroke={display&&active.has(i)?display.selectedOutline:undefined}
            r={active.has(i)?4:showNeighbors&&around.has(i)?3:display?1:2} fill={active.has(i)?chosen:showNeighbors&&around.has(i)?fill:edge}>
            <title>{ids[i]} · {rows[i].length} {t('neighbors')}</title></circle>)}
        </>}
        {stack?.above.map(v=>v.artwork)}
        {nav&&nav.mode!=='select'?nav.overlay:brush.overlay}
      </svg>
    </div>
    </div>
    <div className="wm-status" data-neighbor-count={around.size}>
      {active.size===1?ids[[...active][0]]:active.size+' '+t('selected')} · {around.size} {t('neighbors')}
      {around.size>0&&' · '+[...around].map(i=>ids[i]).join(', ')}
    </div>
  </>;
}
export function Connectivity22(props){
  const Map=props.display?ConnectionMap:MapView;
  return props.view==='histogram'?<Histograms108 {...props} Chart={Histogram}/>:<Map {...props} graph={props.view==='graph'}/>;
}
