import {usePlotText} from './locale.jsx';
import React,{useMemo,useState,useEffect,useRef} from 'react';
import {Histograms108} from './Histograms108.jsx';
import {LinkRange} from './WeightLab35.jsx';
import {useBrush,useMapBrush} from './Brush.jsx';

export function histogram(rows,intervals=0){
  const groups=new Map();
  rows.forEach((a,i)=>{
    if(!groups.has(a.length))groups.set(a.length,[]);
    groups.get(a.length).push(i);
  });
  const degrees=[...groups.keys()].sort((a,b)=>a-b);
  const lo=degrees[0],hi=degrees.at(-1);
  // Retain interior empty bins. A single very high-degree row should
  // not force thousands of empty SVG rectangles into the document.
  // Group complete degrees. Never split a tie across two bins.
  const n=Math.min(intervals,hi-lo+1);
  const bins=n?Array.from({length:n},(_,i)=>{
    const a=lo+Math.floor(i*(hi-lo+1)/n);
    const b=lo+Math.floor((i+1)*(hi-lo+1)/n)-1;
    const label=a===b?a:a+'–'+b;
    if(a!==b)groups.set(label,degrees.filter(d=>d>=a&&d<=b).flatMap(d=>groups.get(d)));
    return label;
  }):hi-lo<=120?Array.from({length:hi-lo+1},(_,i)=>i+lo):degrees;
  const max=Math.max(1,...bins.map(n=>groups.get(n)?.length||0));
  const step=510/bins.length;
  return bins.map((degree,i)=>{
    const slots=groups.get(degree)||[];
    const h=235*slots.length/max;
    return {degree,slots,x:36+step*i,y:274-h,w:step,h};
  });
}

function Histogram({result,selected,onSelect,onPreview,onCancel,axes,barColor,intervals,context}){
  const t=usePlotText();
  const bars=useMemo(()=>histogram(result.matrix.neighbors,intervals),[result,intervals]);
  const active=new Set(selected);
  const brush=useBrush(bars,([a,b,c,d])=>bars.flatMap(({x,y,w,slots})=>a<=x+w&&c>=x&&d>=y&&b<=274?slots:[]),
    {onSelect,onPreview,onCancel},(_,slot)=>bars[slot]?.slots||[]);
  return <svg {...brush.bind} className="wm-chart" viewBox="0 0 564 325" aria-label="Connectivity Histogram"
      onContextMenu={e=>{brush.bind.onContextMenu(e);context(result)}}>
    {axes&&<><text x={34} y={18}>{t('Frequency')}</text>
    <line x1={35} x2={548} y1={274} y2={274} stroke="#557287"/></>}
    {bars.map(({degree,x,y,w,h,slots},i)=>{
      const count=slots.filter(i=>active.has(i)).length;
      const gap=Math.min(w*.1,2);
      return <g key={degree} data-degree={degree} data-n={slots.length} data-selected={count}>
        <rect data-slot={i} tabIndex={slots.length?0:undefined} role={slots.length?'button':undefined}
          aria-label={degree+' neighbors, '+count+' selected of '+slots.length}
          onKeyDown={e=>{
            if(e.key!==' '&&e.key!=='Enter')return;
            e.preventDefault();
            onSelect(slots,e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace');
          }} x={x+gap} y={y} width={w-gap*2} height={h} fill={barColor}>
          <title>{degree} {t('neighbors')} · {count} {t('selected of')} {slots.length}</title>
        </rect>
        {count>0&&<rect pointerEvents="none" x={x+gap} y={274-h*count/slots.length}
          width={w-gap*2} height={h*count/slots.length} fill="#f4651c"/>}
        {w>20&&<text x={x+w/2} y={y-6} textAnchor="middle">{count?count+'/':''}{slots.length}</text>}
        {axes&&i%Math.max(1,Math.ceil((intervals?51:26)/w))===0&&<text x={x+w/2} y={291} textAnchor="middle">{degree}</text>}
      </g>;
    })}
    {axes&&<text x={282} y={317} textAnchor="middle">{t('Number of neighbors')}</text>}
    {brush.overlay}
  </svg>;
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

function MapView({result,data,graph,selected,onSelect,onPreview,onCancel}){
  const {centers,paths}=useMemo(()=>layout(data.geometry),[data.geometry]);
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
  const [edge,setEdge]=useState('#151f29'),[width,setWidth]=useState('1');
  const [fill,setFill]=useState('#ffbd59'),[outline,setOutline]=useState('#8f5512');
  const [hide,setHide]=useState(false),[opacity,setOpacity]=useState(85);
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
    if(!hover||e.buttons)return;
    const i=e.target.dataset.slot;
    if(i==null){leave();return}
    if(+i===focus)return;
    setFocus(+i);held.current=true;onPreview([+i],'replace');
  }
  if(!centers.some(Boolean))return <p role="alert">This view requires point or polygon geometry.</p>;
  return <>
    <div className="wm-tools">
      <label><input type="checkbox" checked={hover} onChange={e=>{leave();setHover(e.target.checked)}}/>{t('Hover')}</label>
      <label title="Change Fill Color of Neighbors">Neighbors<input type="color" value={fill} onChange={e=>setFill(e.target.value)}/></label>
      <label title="Change Outline Color of Neighbors">{t('Outline')}<input type="color" value={outline} onChange={e=>setOutline(e.target.value)}/></label>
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
    </div>
    {knn&&<LinkRange {...{result,minimum,setMinimum,onSelect}}/>}
    <div className="wm-viewport">
      <svg {...brush.bind} viewBox="0 0 584 370" width={zoom*100+'%'} height={zoom*100+'%'} aria-label={graph?'Connectivity Graph':'Connectivity Map'}
        onPointerMove={e=>{brush.bind.onPointerMove(e);over(e)}} onPointerLeave={leave}
        onPointerDown={e=>{
          // Commit a hover through the existing preview transaction. Cancel
          // followed by an immediate click would reuse the pre-cancel revision.
          if(e.button===0){setFocus(null);held.current=false}else leave();
          brush.bind.onPointerDown(e)
        }}>
        {!hide&&paths.map((d,i)=>d&&<path key={i} data-slot={i} d={d} fillRule="evenodd"
          data-related={around.has(i)} strokeWidth={around.has(i)||active.has(i) ? .86 : .44}
          stroke={around.has(i)?outline:'#728996'}
          fillOpacity={active.has(i)||around.has(i)?1:opacity/100}
          fill={active.has(i)?'#f3621c':around.has(i)?fill:colors?.[i]?'rgb('+colors[i]+')':'#e2edf2'}>
          <title>{ids[i]} · {rows[i].length} {t('neighbors')}</title></path>)}
        {graph&&<>
          <path d={lines} fill="none" stroke={edge} strokeWidth={+width} pointerEvents="none"/>
          {marked&&<path data-links35="" d={marked} fill="none" stroke="#0072d4" strokeWidth="2.4" pointerEvents="none"/>}
          {centers.map((p,i)=>p&&<circle key={i} data-slot={i} data-related={around.has(i)} cx={p[0]} cy={p[1]}
            r={active.has(i)?4:around.has(i)?3:2} fill={active.has(i)?'#f3621c':around.has(i)?fill:edge}>
            <title>{ids[i]} · {rows[i].length} {t('neighbors')}</title></circle>)}
        </>}
        {brush.overlay}
      </svg>
    </div>
    <div className="wm-status" data-neighbor-count={around.size}>
      {active.size===1?ids[[...active][0]]:active.size+' '+t('selected')} · {around.size} {t('neighbors')}
      {around.size>0&&' · '+[...around].map(i=>ids[i]).join(', ')}
    </div>
  </>;
}
export function Connectivity22(props){
  return props.view==='histogram'?<Histograms108 {...props} Chart={Histogram}/>:<MapView {...props} graph={props.view==='graph'}/>;
}
