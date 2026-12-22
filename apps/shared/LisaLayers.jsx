import React,{useContext,useEffect,useMemo,useRef,useState} from 'react';
import {MapHost} from './MapWindow.jsx';
import {usePlotText} from './locale.jsx';
import add from '../../assets/icons/24x24/39.png';
import settings from '../../assets/icons/24x24/40.png';

const rgb=c=>'rgb('+c.join(',')+')';

// The project normalizes all layers to one extent. LISA has its own camera,
// so first put the overlay coordinates back into the result's map units.
function projectLayers(scene,extent){
  if(!scene||!extent)return {};
  const [left,top,width,height]=extent,[x,y,w,h]=scene.extent;
  const point=([u,v])=>[584*(x+u*w-left)/width,370*(y+v*h-top)/height].map(n=>+n.toFixed(3));
  return Object.fromEntries(Object.entries(scene.overlays).map(([id,{polygons,points,colors}])=>[id,{
    polygons:polygons.map(([slot,rings])=>[slot,rings.map(r=>'M'+r.map(point).join('L')+'Z').join('')]),
    points:points.map(([slot,u,v])=>[slot,...point([u,v])]),colors
  }]));
}

function layerModel(layer,geometry,z){
  const {colors,points,polygons}=geometry;
  const style=layer.appearance;
  const stroke=style?.visible===false?'none':rgb(style?.outline??[115,135,146]);
  const radius=(points.length<1000?3.8:1.6)/z;
  const fill=i=>rgb(style?.fill||colors[i]);
  const opacity=layer.opacity;
  const artwork=<g key={layer.id} data-lisa-layer={layer.name} pointerEvents="none" fillRule="evenodd" stroke={stroke} fillOpacity={opacity}>
    {polygons.map(([i,d],j)=><path key={j} d={d} vectorEffect="non-scaling-stroke" fill={style?.boundary?'none':fill(i)}/>)}
    {points.map(([i,x,y])=><circle key={i} cx={x} cy={y} r={radius} vectorEffect="non-scaling-stroke" fill={fill(i)}/>)}
  </g>;
  function draw(ctx){
    ctx.save();
    ctx.lineWidth=1/z;
    ctx.strokeStyle=stroke==='none'?'transparent':stroke;
    const paint=(path,i,outline)=>{
      if(!outline){
        ctx.globalAlpha=opacity;
        ctx.fillStyle=fill(i);
        ctx.fill(path,'evenodd');
      }
      ctx.globalAlpha=1;
      ctx.stroke(path);
    };
    for(const [i,d] of polygons)paint(new Path2D(d),i,style?.boundary);
    for(const [i,x,y] of points){
      const path=new Path2D();
      path.arc(x,y,radius,0,Math.PI*2);
      paint(path,i);
    }
    ctx.restore();
  }
  return {artwork,draw};
}

export function useLisaLayers({geo,split},display,z){
  const t=usePlotText();
  const layers=useContext(MapHost)?.layers;
  const [scene,receive]=useState(null);
  const live=useRef();
  live.current=display;
  const enabled=!!layers?.length&&!split;
  const fetch=enabled&&layers.length>1&&!!geo.extent;
  useEffect(()=>{
    if(!fetch)return;
    let current=true;
    live.current.run({model:'lisa_layers',action:'snapshot'}).then(value=>{
      if(current)receive(value);
    }).catch(e=>{if(current)live.current.warn(e.message)});
    return ()=>{current=false};
  },[fetch,display.epoch]);
  const extent=geo.extent?.join();
  const shapes=useMemo(()=>projectLayers(scene,geo.extent),[scene,extent]);
  const signature=enabled?JSON.stringify(layers):'';
  const stack=useMemo(()=>{
    const below=[],above=[];
    const index=layers?.findIndex(l=>l.active)??-1;
    if(!enabled||index<0)return {below,above,opacity:1};
    layers.forEach((layer,i)=>{
      if(!layer.active&&layer.visible&&shapes[layer.id]){
        (i<index?below:above).push(layerModel(layer,shapes[layer.id],z));
      }
    });
    const active=layers[index];
    return {below,above,opacity:active.visible?active.opacity:0,
      summary:layers.map(({name,visible,active,rows,opacity})=>({name,visible,active,rows,opacity})),
      ready:!fetch||!!scene};
  },[signature,shapes,z]);
  function tool(action,icon,name){
    return <button type="button" data-lisa-tool={action} aria-label={t(name)} title={t(name)} aria-haspopup="dialog"
      disabled={action==='add'&&layers.length>=20}
      onClick={()=>Promise.resolve(display.run({model:'lisa_layers',action})).catch(e=>display.warn(e.message))}>
      <img alt="" src={icon}/>
    </button>;
  }
  const buttons=enabled&&<>{tool('add',add,'Add Map Layer')}{tool('settings',settings,'Map Layer Settings')}</>;
  return {...stack,buttons};
}
