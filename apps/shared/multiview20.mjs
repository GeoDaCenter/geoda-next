import {matrixAxis} from './matrix19.mjs';
import {plotNumber} from './plot-number.mjs';
// Plot coordinates stay in CSS pixels, with source slots retained through
// depth sorting, category ordering and all subplots.
const ink='#183e61',teal='#07776f';
const finite=Number.isFinite;
const unit=(x,[a,b])=>(x-a)/(b-a);
export const shortLabel=s=>s.replace(/-?\d+\.\d{5,}(?:e[+-]?\d+)?/gi,n=>String(+Number(n).toPrecision(4)));
export const swatch=(color,i,fallback)=>color?.theme.legend[color.classes[i]]?.color || fallback;
export function bubbleScene({dot,ctx,line,label,valid,vars,names,W,H,opts,domain}){
  const {result,scale,point,t=s=>s,night}=opts;
  const [a,b]=vars,ink=night?'#deebf7':'#183e61';
  const [sx,sy]=[a,b].map((v,i)=>opts.standard&&result.scales?.[i]||[0,1]);
  const X=matrixAxis(domain(valid.map(i=>a[i])),sx,5),Y=matrixAxis(domain(valid.map(i=>b[i])),sy,5);
  const dx=X.bounds,dy=Y.bounds;
  const x=75,y=23,w=W-105,h=H-74;
  const px=f=>x+w*f,py=f=>y+h*(1-f);
  const fmt=n=>plotNumber(n,opts.axisDigits??1,opts.axisFixed??false);
  line(x,y,x,y+h,ink);line(x,y+h,x+w,y+h,ink);
  for(const [f,v] of X.ticks){
    line(px(f),y+h,px(f),y+h+5,ink);
    label(fmt(v),px(f),y+h+15,'center',ink,11,false,w/X.ticks.length);
  }
  for(const [f,v] of Y.ticks){
    line(x-5,py(f),x,py(f),ink);
    label(fmt(v),x-9,py(f),'right',ink,11,false,47);
  }
  if(opts.origin!==false){
    ctx.setLineDash?.([5,4]);
    const zero=night?'#99afbf':'#80868d';
    if(dx[0]<sx[0]&&sx[0]<dx[1]){
      const u=px(unit(sx[0],dx));line(u,y,u,y+h,zero);
    }
    if(dy[0]<sy[0]&&sy[0]<dy[1]){
      const u=py(unit(sy[0],dy));line(x,u,x+w,u,zero);
    }
    ctx.setLineDash?.([]);
  }
  label(names[0],x+w/2,y+h+36,'center',ink,12,true,w);
  if(ctx.rotate){
    ctx.save();ctx.translate(11,y+h/2);ctx.rotate(-Math.PI/2);
    label(names[1],0,0,'center',ink,12,true,h);ctx.restore();
  }
  const slots=valid.slice().sort((i,j)=>result.radii[j]-result.radii[i]);
  for(const i of slots) if(finite(result.radii[i]))
    dot(px(unit(a[i],dx)),py(unit(b[i],dy)),i,result.radii[i]*scale,swatch(result.color,i,point));
  return {caption:t('Bubble Size')+' · '+(names[2]||t('Constant'))+'　'+t('Bubble Color')+' · '+(result.color?.theme.field||t('Themeless')),
    axes:{x,y,w,h,dx,dy}};
}

export function conditionalScene({opts,W,H,vars,names,ranges,domain,dot,label,frame,line,box,histogram}){
  const {facet,hinge,result}=opts;
  const {panels,cols,rows,horizontal,vertical}=result;
  const w=(W-116)/cols.length,h=(H-74)/rows.length;
  const center=100+(W-116)/2;
  label(horizontal?.theme.field||'',center,14,'center',ink,12,true,W-128);
  if(vertical)label(vertical.theme.field,90,35,'right',ink,12,true,80);
  cols.forEach((k,j)=>label(shortLabel(horizontal?.theme.legend[k].label||''),100+w*(j+.5),34,'center',ink,11,false,w-6));
  const stats=panels.map(({box})=>box&&({...box,lower:box.q1-hinge*box.iqr,upper:box.q3+hinge*box.iqr}));
  const dy=domain(stats.flatMap(s=>s?[s.min,s.max,s.lower,s.upper]:[]));
  panels.forEach(({slots,fit,curve},index)=>{
    const row=Math.floor(index/cols.length),col=index%cols.length;
    const x=100+col*w,y=48+row*h;
    if(vertical&&col===0)label(shortLabel(vertical.theme.legend[rows[row]].label),90,y+h/2,'right',ink,11,false,82);
    frame(x,y,w-6,h-6);
    const slope=fit?.slope?.value,p=fit?.slope?.p;
    const stars=p==null?'':p<.01?'**':p<.05?'*':'';
    label('n = '+slots.length+(finite(slope)?' · β '+(+slope.toPrecision(3))+stars:''),
      x+7,y+11,'left',ink,10,false,w-15);
    if(facet==='box') box(slots,vars[0],dy,x+5,y+10,w-16,h-26,stats[index]);
    else if(facet==='histogram') histogram(slots,vars[0],ranges[0],x+5,y+22,w-16,h-33);
    else {
      const X=v=>x+8+(w-22)*unit(v,ranges[0]),Y=v=>y+20+(h-34)*(1-unit(v,ranges[1]));
      if (fit && opts.regression!==false) {
        let [lo,hi]=ranges[0];
        if(slope!==0){
          const ends=ranges[1].map(v=>(v-fit.intercept.value)/slope).sort((a,b)=>a-b);
          lo=Math.max(lo,ends[0]);hi=Math.min(hi,ends[1]);
        }
        if(hi>=lo) line(X(lo),Y(fit.intercept.value+slope*lo),X(hi),Y(fit.intercept.value+slope*hi),teal,1.8);
      }
      if(curve?.length>1){
        const points=slots.map((slot,i)=>[vars[0][slot],curve[i]]).sort((a,b)=>a[0]-b[0]);
        // Each subplot has a shared data domain but a different viewport.
        // Clip at both Y limits so a local fit never bleeds into another row.
        const [min,max]=ranges[1];
        for(let i=1;i<points.length;i++){
          const [a,b]=points[i-1],[c,d]=points[i];
          if(a===c||!finite(b)||!finite(d)||Math.max(b,d)<min||Math.min(b,d)>max)continue;
          const p=Math.max(min,Math.min(max,b)),q=Math.max(min,Math.min(max,d));
          const start=p===b?a:a+(c-a)*(p-b)/(d-b);
          const end=q===d?c:a+(c-a)*(q-b)/(d-b);
          line(X(start),Y(p),X(end),Y(q),'#9c356c',2);
        }
      }
      for(const i of slots) dot(X(vars[0][i]),Y(vars[1][i]),i,2.7,opts.point);
    }
  });
  label(facet==='scatter'?names[1]+' × '+names[0]:names[0],center,H-12,'center',ink,11,true);
  return facet==='scatter'?(panels.some(p=>p.curve)?'LOWESS in purple · ':'')+'Common scales · * p < 0.05 · ** p < 0.01':facet==='box'?'Common vertical scale · green dot = mean · line = median':'Shared intervals · separate counts';
}

// Test an actual line segment, including unselected segments whose
// bounding boxes overlap a circle or a slanted line.
export function strokeHit(u,v,a,b,x,y,xx,yy,circle){
  const dx=a-u,dy=b-v,sx=xx-x,sy=yy-y;
  if(circle){
    const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
    return (u+t*dx-x)**2+(v+t*dy-y)**2<=sx*sx+sy*sy;
  }
  const divisor=dx*sy-dy*sx;
  const cross=(x-u)*dy-(y-v)*dx;
  if(!divisor)return !cross&&Math.max(u,a)>=Math.min(x,xx)&&Math.max(x,xx)>=Math.min(u,a)
    &&Math.max(v,b)>=Math.min(y,yy)&&Math.max(y,yy)>=Math.min(v,b);
  const s=cross/divisor,t=((x-u)*sy-(y-v)*sx)/divisor;
  return s>=0&&s<=1&&t>=0&&t<=1;
}
export function cubePoint(columns,names,slot,ranges){
  return names.map((field,j)=>finite(columns[field][slot])?unit(columns[field][slot],ranges[j])-.5:NaN);
}
export function cubeBounds(columns,names){
  return names.map(f=>{
    let a=Infinity,b=-Infinity;
    for(const x of columns[f]) if(finite(x)){a=Math.min(a,x);b=Math.max(b,x);}
    return a===b?[a-1,b+1]:[a,b];
  });
}
export function cubeSelection(columns,names,ranges,{center,size}){
  const slots=[];
  for(let i=0;i<columns[names[0]].length;i++){
    const p=cubePoint(columns,names,i,ranges);
    if(p.every((v,j)=>Math.abs(v-center[j])<=size[j]/2+1e-12))slots.push(i);
  }
  return slots;
}
export function cubeLength(W,H,zoom=1){
  // A unit cube viewed from 1.5 units has a 2:1 front/back ratio.
  return Math.max(1,Math.min(W-36,H-36))*(2/3)*zoom;
}
export function project([x,y,z],{angles,W,H,zoom=1}){
  const [yaw,pitch]=angles.map(a=>a*Math.PI/180);
  const u=x*Math.cos(yaw)-z*Math.sin(yaw),v=x*Math.sin(yaw)+z*Math.cos(yaw);
  const depth=v*Math.cos(pitch)-y*Math.sin(pitch);
  const scale=1.5/(1.5-depth);
  const length=cubeLength(W,H,zoom);
  return [W/2+length*u*scale,H/2-length*(v*Math.sin(pitch)+y*Math.cos(pitch))*scale,depth,scale];
}
function edges(center,size,segment){
  for(let j=0;j<3;j++)for(let mask=0;mask<8;mask++){
    if(mask&(1<<j))continue;
    const from=center.map((v,k)=>v+size[k]*(mask&(1<<k)?.5:-.5));
    const to=from.slice();to[j]+=size[j];segment(from,to,j,mask);
  }
}
export function cubeScene({opts,W,H,valid,dot,path,label,ranges,names,ctx}){
  const {columns,angles,zoom=1,projectTo=[],radius=3,point='#ffffff',night=true,t=s=>s}=opts;
  const axes={angles,W,H,zoom,ranges:opts.result?.bounds??ranges};
  const view=p=>project(p,axes);
  const hues=night?['#ff40ff','#21ea55','#32eafa']:['#ac00ac','#12813f','#047a99'];
  edges([0,0,0],[1,1,1],(from,to,j,mask)=>{
    path([view(from),view(to)],mask?(night?'#dadada':'#516373'):hues[j],mask?1:1.8);
    if(!mask){
      const [u,v]=view(to);
      label('XYZ'[j],Math.max(10,Math.min(W-10,u+(u>W/2?12:-12))),
        Math.max(10,Math.min(H-10,v-10)),'center',hues[j],13,true,22);
    }
  });
  const xyz=[];
  for(const i of valid){
    const p=cubePoint(columns,names,i,axes.ranges);
    for(const axis of projectTo){
      const projected=p.slice(); projected[axis]=-.5;
      const [x,y,,k]=view(projected);
      ctx.beginPath();ctx.arc(x,y,Math.max(1,radius*.6*k*zoom),0,2*Math.PI);
      ctx.fillStyle=point+'99';ctx.fill();
    }
    if(opts.dataPoints!==false)xyz.push([i,...view(p)]);
  }
  xyz.sort((u,v)=>u[3]-v[3]);
  for(const [i,x,y,z,scale] of xyz)dot(x,y,i,radius*scale*zoom,point);
  return {axes,caption:t('Perspective')+' · '+t('Azimuth')+' '+angles[0]+'° · '+t('Elevation')+' '+angles[1]+'° · '+Math.round(zoom*100)+'%'};
}
export function cubeOverlay(ctx,axes,options){
  const {names,columns,box,selected,neighbors,connections,lineWidth,lineColor}=options;
  const view=p=>project(p,axes);
  const slot=i=>view(cubePoint(columns,names,i,axes.ranges));
  const line=(a,b,color,width)=>{
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  if(neighbors){
    const active=new Set(selected),seen=new Set();
    for(const i of selected)for(const j of neighbors[i]||[]){
      const from=slot(i),to=slot(j);
      if(![...from,...to].every(finite))continue;
      if(connections)line(from,to,lineColor,lineWidth);
      if(!active.has(j)&&!seen.has(j)){
        seen.add(j);ctx.beginPath();ctx.arc(to[0],to[1],6,0,2*Math.PI);
        ctx.strokeStyle=teal;ctx.lineWidth=2;ctx.stroke();
      }
    }
  }
  if(box)edges(box.center,box.size,(a,b)=>line(view(a),view(b),'#c93340',1.6));
}
