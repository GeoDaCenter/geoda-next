type Pair=[number,number];
type Columns=Record<string,number[]>;
type Context=CanvasRenderingContext2D;
type Scale=ReturnType<typeof scatterAxis>;
type Color={theme:{field:string;legend:{color:string}[]};classes:number[]};
type Bubble={radii:number[];scales?:(Pair|null)[];color?:Color|null};
type Group={theme:{field:string;text?:unknown;legend:{label:string}[]}};
type Box={min:number;max:number;iqr:number;q1:number;q3:number;mean:number;median:number};
type Conditions={
  horizontal?:Group|null;vertical?:Group|null;rows:number[];cols:number[];
  horizontalDividers?:number[]|null;verticalDividers?:number[]|null;
};
type Conditional=Conditions&{peak:number;edges:number[];panels:{
  slots:number[];bins:number[][];curve?:number[]|null;box?:Box|null;
  fit?:{slope:{value:number;p:number|null};intercept:{value:number}}|null
}[]};
type Display={t?:(s:string)=>string;night?:boolean;axisDigits?:number;axisFixed?:boolean;
  axisLabels?:string[];point:string;digits?:number;displayFixed?:boolean};
export type SceneOptions=Display & {result:Bubble & Conditional & {bounds?:Pair[]};scale:number;standard:boolean;
  facet:string;hinge?:number;conditionLabels?:string[];showAxes?:boolean;line?:string;slopes?:boolean;regression?:boolean;
  bubbleScale?:{x:Scale;y:Scale}};
type Plot={ctx:Context;W:number;H:number;names:string[];
  dot:(x:number,y:number,i:number,r:number,color:string)=>void;
  label:(s:string,x:number,y:number,align:CanvasTextAlign,color:string,size:number,bold:boolean,limit:number)=>void};
type Cartesian=Plot & {opts:SceneOptions;vars:number[][];
  line:(x:number,y:number,u:number,v:number,color:string,width?:number)=>void};
type Grid=Cartesian & {ranges:Pair[];domain:(values:number[])=>Pair;
  box:(slots:number[],values:number[],limits:Pair,x:number,y:number,w:number,h:number,stats:Box&{lower:number;upper:number})=>void;
  bar:(b:{slots:number[];x:number;y:number;w:number;h:number;color:string;lo:number;hi:number})=>void};
type Cube=Plot & {valid:number[];ranges:Pair[];path:(vertices:number[][],color:string,width:number)=>void;
  opts:Display & {columns:Columns;angles:number[];zoom?:number;roll?:number;pan?:number[];projectTo?:number[];
    radius?:number;dataPoints?:boolean;result?:{bounds?:Pair[]}}};
type View={angles:number[];roll?:number;basis?:ReturnType<typeof cubeBasis>;W:number;H:number;pan?:number[];zoom?:number;length?:number};
type Brush={center:number[];size:number[]};
type Projected=[number,number,number,number];
import {cubeBasis} from './arcball.ts';
import {matrixAxis} from './matrix-layout.ts';
import {plotNumber,scatterAxis} from './plot-number.ts';
// Plot coordinates stay in CSS pixels, with source slots retained through
// depth sorting, category ordering and all subplots.
const ink='#183e61',teal='#07776f';
import {finite} from './guards.ts';
const unit=(x:number,[a,b]:Pair)=>(x-a)/(b-a);
export const shortLabel=(s:string)=>s.replace(/-?\d+\.\d{5,}(?:e[+-]?\d+)?/gi,n=>String(+Number(n).toPrecision(4)));
export const swatch=(color:Color|null|undefined,i:number,fallback:string)=>color?.theme.legend[color.classes[i]!]?.color || fallback;
export function bubbleAxes(columns:number[][],result:Bubble,standard:boolean,digits=2,fixed=false,timeLimits?:(number[]|null)[]|null){
  const [x,y]=columns.map((values,i)=>{
    if(!standard&&timeLimits?.[i])return scatterAxis([],timeLimits[i],digits,fixed);
    const [mean,sd]:Pair=standard&&result.scales?.[i]||[0,1];
    let lo=Infinity,hi=-Infinity;
    for(let j=0;j<values.length;j++)if(finite(result.radii[j])){
      lo=Math.min(lo,values[j]!);
      hi=Math.max(hi,values[j]!);
    }
    return scatterAxis([],[(lo-mean)/sd,(hi-mean)/sd],digits,fixed);
  });
  if(!x||!y)throw Error('Two bubble axes are required.');
  return {x,y};
}

export function bubbleOrigin(ctx:Context,{x,y,w,h,dx,dy,night}:{x:number;y:number;w:number;h:number;dx:Pair;dy:Pair;night?:boolean}){
  ctx.save();
  ctx.strokeStyle=night?'#b5c9d9':'#747474';
  ctx.lineWidth=1;
  ctx.setLineDash([8,6]);
  ctx.beginPath();
  if(dx[0]<0&&0<dx[1]){
    const u=x+w*unit(0,dx);
    ctx.moveTo(u,y);ctx.lineTo(u,y+h);
  }
  if(dy[0]<0&&0<dy[1]){
    const u=y+h*(1-unit(0,dy));
    ctx.moveTo(x,u);ctx.lineTo(x+w,u);
  }
  ctx.stroke();
  ctx.restore();
}

export function bubbleScene({dot,ctx,line,label,valid,vars,names,W,H,opts}:Cartesian&{valid:number[]}){
  const {result,scale,point,t=s=>s,night}=opts;
  const [a,b]=vars,ink=night?'#deebf7':'#183e61';
  if(!a||!b)throw Error('Two bubble variables are required.');
  const scaleFor=(i:number):Pair=>opts.standard&&result.scales?.[i]||[0,1];
  const [mx,sx]=scaleFor(0),[my,sy]=scaleFor(1);
  const {x:X,y:Y}=opts.bubbleScale??bubbleAxes([a,b],result,opts.standard,opts.axisDigits,opts.axisFixed);
  const dx:Pair=[X.minimum,X.maximum],dy:Pair=[Y.minimum,Y.maximum];
  const w=Math.max(1,Math.min(W-111,H-83)),h=w,x=75+(W-111-w)/2,y=30+(H-83-h)/2;
  const px=(v:number)=>x+w*unit(v,dx),py=(v:number)=>y+h*(1-unit(v,dy));
  line(x,y,x,y+h,ink);line(x,y+h,x+w,y+h,ink);
  X.ticks.forEach((v,i)=>{
    line(px(v),y+h,px(v),y+h+5,ink);
    label(X.labels[i]!,px(v),y+h+15,'center',ink,11,false,w/X.ticks.length);
  });
  Y.ticks.forEach((v,i)=>{
    line(x-5,py(v),x,py(v),ink);
    label(Y.labels[i]!,x-9,py(v),'right',ink,11,false,47);
  });
  label(opts.axisLabels?.[0]??names[0]!,x+w/2,y+h+36,'center',ink,12,true,w);
  if(typeof ctx.rotate==='function'){
    ctx.save();ctx.translate(x-64,y+h/2);ctx.rotate(-Math.PI/2);
    label(opts.axisLabels?.[1]??names[1]!,0,0,'center',ink,12,true,h);ctx.restore();
  }
  const slots=valid.slice().sort((i,j)=>result.radii[j]!-result.radii[i]!);
  for(const i of slots) if(finite(result.radii[i]))
    dot(px((a[i]!-mx)/sx),py((b[i]!-my)/sy),i,result.radii[i]!*scale,swatch(result.color,i,point));
  return {caption:t('Bubble Size')+' · '+(opts.axisLabels?.[2]||names[2]||t('Constant'))+'　'+t('Bubble Color')+' · '+(result.color?opts.axisLabels?.[3]??result.color.theme.field:t('Themeless')),
    axes:{x,y,w,h,dx,dy,night}};
}

// Numeric labels sit on cell boundaries. Unique values belong at cell centers.
// Both the map SVG and the plot canvas consume the same Rust axis metadata.
export function conditionTicks(result:Conditions,axis:'horizontal'|'vertical',{digits=3,displayFixed=false}:{digits?:number;displayFixed?:boolean}={}){
  const group=result[axis];
  if(!group)return [];
  const vertical=axis==='vertical',levels=vertical?result.rows:result.cols;
  const cuts=vertical?result.verticalDividers:result.horizontalDividers;
  if(!cuts)return levels.map((i,j)=>({at:j+.5,label:group.theme.text?group.theme.legend[i]!.label:shortLabel(group.theme.legend[i]!.label)}));
  return cuts.flatMap((value,i)=>{
    if(!Number.isFinite(value))return [];
    const label=!displayFixed&&Number.isInteger(value)?String(value):value.toFixed(digits);
    return [{at:vertical?levels.length-i-1:i+1,label}];
  });
}

export function conditionalScene({opts,W,H,vars,names,ranges,domain,dot,label,line,box,ctx,bar}:Grid){
  const {facet,hinge=1.5,result,t=s=>s,night}=opts;
  const {panels,cols,rows,horizontal,vertical,peak,edges}=result;
  const ink=night?'#deebf7':'#183e61';
  const w=(W-99)/cols.length,h=(H-62)/rows.length;
  const fmt=(v:number)=>plotNumber(v,opts.axisDigits??1,opts.axisFixed??false);
  const number=(v:number)=>plotNumber(v,opts.digits??3,opts.displayFixed??true);
  const left=opts.conditionLabels?.[0]??horizontal?.theme.field,side=opts.conditionLabels?.[1]??vertical?.theme.field;
  const axis=opts.axisLabels??names;
  const xTitle=[left,facet==='scatter'?axis[0]:null].filter(Boolean).join(' · ');
  label(xTitle,84+(W-99)/2,H-10,'center',ink,12,true,W-90);
  if(side)label(side,79,13,'right',ink,12,true,76);
  label(facet==='scatter'?axis[1]!:axis[0]!,84,13,'left',ink,12,true,W-90);
  for(const tick of conditionTicks(result,'horizontal',opts))
    label(tick.label,84+w*tick.at,H-29,'center',ink,11,false,w-6);
  for(const tick of conditionTicks(result,'vertical',opts))
    label(tick.label,77,21+h*tick.at,'right',ink,11,false,72);
  const stats=panels.map(({box})=>box&&({...box,lower:box.q1-hinge*box.iqr,upper:box.q3+hinge*box.iqr}));
  const dy=domain(stats.flatMap(s=>s?[s.min,s.max,s.lower,s.upper]:[]));
  const scatter=facet==='scatter',hist=facet==='histogram';
  const Xaxis=scatter?matrixAxis(ranges[0]!):null;
  const Yaxis=scatter?matrixAxis(ranges[1]!):null;
  const dx=Xaxis?.bounds??ranges[0]!,yr:Pair=Yaxis?.bounds??(hist?[0,Math.max(peak,1)]:dy);
  panels.forEach(({slots,fit,curve,bins},index)=>{
    const row=Math.floor(index/cols.length),col=index%cols.length;
    const x=84+col*w,y=21+row*h;
    const slope=fit?.slope?.value,p=fit?.slope?.p;
    const stars=p==null?'':p<.01?'**':p<.05?'*':'';
    const axes=opts.showAxes!==false;
    const l=x+(axes?32:6),top=y+(scatter?14:6);
    const width=Math.max(4,w-(l-x)-12),height=Math.max(4,h-(top-y)-(axes?22:8));
    const X=(v:number)=>l+width*unit(v,dx),Y=(v:number)=>top+height*(1-unit(v,yr));
    if(axes){
      line(l,top,l,top+height,ink);
      if(facet!=='box')line(l,top+height,l+width,top+height,ink);
      const ticks:Pair[]=Yaxis?Yaxis.ticks.filter((_,i)=>!(i%2)):[0,.5,1].map(f=>[f,yr[0]+f*(yr[1]-yr[0])]);
      for(const [f,v] of ticks){
        if(hist&&!Number.isInteger(v))continue;
        const u=top+height*(1-f);
        line(l-3,u,l,u,ink);
        label(fmt(v),l-5,u,'right',ink,10,false,29);
      }
      if(facet!=='box'){
        const marks:Pair[]=Xaxis?Xaxis.ticks.filter((_,i)=>!(i%2)):[[0,edges[0]!],[1,edges.at(-1)!]];
        for(const [f,v] of marks){
          const u=l+width*f;
          line(u,top+height,u,top+height+3,ink);
          label(fmt(v),u,top+height+11,'center',ink,10,false,Math.max(6,width/3));
        }
      }
    }
    if(facet==='box')box(slots,vars[0]!,dy,l,top,width,height,stats[index]!);
    else if(hist)bins.forEach((ids,k)=>{
      if(!ids.length)return;
      const a=Y(ids.length);
      bar({slots:ids,x:l+k*width/bins.length,y:a,w:Math.max(.4,width/bins.length-1),h:top+height-a,
        color:opts.point,lo:edges[k]!,hi:edges[k+1]!});
    });
    else {
      if(finite(slope)&&opts.slopes!==false)
        label(number(slope)+stars,l+width/2,y+6,'center',ink,11,true,width);
      if(fit&&finite(slope)&&opts.regression!==false){
        let [lo,hi]=dx;
        if(slope!==0){
          const ends=yr.map(v=>(v-fit.intercept.value)/slope).sort((a,b)=>a-b);
          lo=Math.max(lo,ends[0]!);hi=Math.min(hi,ends[1]!);
        }
        if(hi>=lo)line(X(lo),Y(fit.intercept.value+slope*lo),X(hi),Y(fit.intercept.value+slope*hi),opts.line??teal,1.6);
      }
      if(curve&&curve.length>1){
        const points=slots.map((slot,i):Pair=>[vars[0]![slot]!,curve[i]!]).sort((a,b)=>a[0]-b[0]);
        // Each subplot has a shared data domain but a different viewport.
        // Clip at both Y limits so a local fit never bleeds into another row.
        const [min,max]=yr;
        for(let i=1;i<points.length;i++){
          const [a,b]=points[i-1]!,[c,d]=points[i]!;
          if(a===c||!finite(b)||!finite(d)||Math.max(b,d)<min||Math.min(b,d)>max)continue;
          const p=Math.max(min,Math.min(max,b)),q=Math.max(min,Math.min(max,d));
          const start=p===b?a:a+(c-a)*(p-b)/(d-b);
          const end=q===d?c:a+(c-a)*(q-b)/(d-b);
          line(X(start),Y(p),X(end),Y(q),night?'#eda3ff':'#9c356c',2);
        }
      }
      for(const i of slots) dot(X(vars[0]![i]!),Y(vars[1]![i]!),i,2.7,opts.point);
    }
  });
  return scatter?(panels.some(p=>p.curve)?t('LOWESS in purple')+' · ':'')+t('Common scales · * p < 0.05 · ** p < 0.01'):
    facet==='box'?t('Common vertical scale · green dot = mean · line = median'):t('Shared intervals and frequency scale');
}

// Test an actual line segment, including unselected segments whose
// bounding boxes overlap a circle or a slanted line.
export function strokeHit(u:number,v:number,a:number,b:number,x:number,y:number,xx:number,yy:number,circle:boolean){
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
export function cubePoint(columns:Columns,names:string[],slot:number,ranges:Pair[]){
  return names.map((field,j)=>finite(columns[field]![slot]!)?unit(columns[field]![slot]!,ranges[j]!)-.5:NaN);
}
export function cubeBounds(columns:Columns,names:string[]):Pair[]{
  return names.map(f=>{
    let a=Infinity,b=-Infinity;
    for(const x of columns[f]!) if(finite(x)){a=Math.min(a,x);b=Math.max(b,x);}
    return a===b?[a-1,b+1]:[a,b];
  });
}
export function cubeSelection(columns:Columns,names:string[],ranges:Pair[],{center,size}:Brush){
  const slots=[];
  for(let i=0;i<columns[names[0]!]!.length;i++){
    const p=cubePoint(columns,names,i,ranges);
    if(p.every((v,j)=>Math.abs(v-center[j]!)<=size[j]!/2+1e-12))slots.push(i);
  }
  return slots;
}
export function cubeLength(W:number,H:number,zoom=1){
  // A unit cube viewed from 1.5 units has a 2:1 front/back ratio.
  return Math.max(1,Math.min(W-36,H-36))*(2/3)*zoom;
}
// Fit the projected corners at 100% zoom. A rotated corner may be closer
// to the eye than the original front face. Keep the pivot at the center.
export function cubeFrame(W:number,H:number,angles:number[],roll=0,zoom=1,pan=[0,0]){
  const basis=cubeBasis(angles,roll);
  const frame={angles,roll,basis,W,H,zoom,length:1,pan:[0,0]};
  let fit=cubeLength(W,H);
  for(let i=0;i<8;i++){
    const corner=[1,2,4].map(bit=>(i&bit)?.5:-.5);
    const [x,y]=project(corner,frame);
    fit=Math.min(fit,Math.max(1,W-36)/(2*Math.abs(x-W/2)),Math.max(1,H-36)/(2*Math.abs(y-H/2)));
  }
  frame.length=fit*zoom;
  // Translate after fitting so panning cannot change the apparent scale.
  frame.pan=pan;
  return frame;
}
export function project([x=NaN,y=NaN,z=NaN]:number[],{angles,roll=0,basis=cubeBasis(angles,roll),W,H,pan=[0,0],zoom=1,length=cubeLength(W,H,zoom)}:View):Projected{
  const [a,b,c]=basis;
  const u=x*a[0]+y*a[1]+z*a[2],v=x*b[0]+y*b[1]+z*b[2];
  const depth=x*c[0]+y*c[1]+z*c[2];
  const scale=1.5/(1.5-depth);
  return [W*(.5+pan[0]!)+length*u*scale,H*(.5+pan[1]!)-length*v*scale,depth,scale];
}
function edges(center:number[],size:number[],segment:(a:number[],b:number[],i:number,mask:number)=>void){
  for(let j=0;j<3;j++)for(let mask=0;mask<8;mask++){
    if(mask&(1<<j))continue;
    const from=center.map((v,k)=>v+size[k]!*(mask&(1<<k)?.5:-.5));
    const to=from.slice();to[j]!+=size[j]!;segment(from,to,j,mask);
  }
}
export function cubeScene({opts,W,H,valid,dot,path,label,ranges,names,ctx}:Cube){
  const {columns,angles,zoom=1,projectTo=[],radius=3,point='#ffffff',night=true,t=s=>s}=opts;
  const roll=opts.roll??0;
  const axes={...cubeFrame(W,H,angles,roll,zoom,opts.pan),ranges:opts.result?.bounds??ranges};
  const view=(p:number[])=>project(p,axes);
  const hues=night?['#ff40ff','#21ea55','#32eafa']:['#ac00ac','#12813f','#047a99'];
  edges([0,0,0],[1,1,1],(from,to,j,mask)=>{
    path([view(from),view(to)],mask?(night?'#dadada':'#516373'):hues[j]!,mask?1:1.8);
    if(!mask){
      const [u,v]=view(to);
      label('XYZ'[j]!,Math.max(10,Math.min(W-10,u+(u>W/2?12:-12))),
        Math.max(10,Math.min(H-10,v-10)),'center',hues[j]!,13,true,22);
    }
  });
  const xyz:[number,...Projected][]=[];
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
  return {axes,caption:t('Perspective')+' · '+t('Azimuth')+' '+Math.round(angles[0]!)+'° · '+t('Elevation')+' '+Math.round(angles[1]!)+'° · '+t('Roll')+' '+Math.round(roll)+'° · '+Math.round(zoom*100)+'%'};
}
// Rust supplies the active graph in dataset slot order. Count only drawable
// endpoints, keeping selected slots distinct from their unselected neighbors.
export function cubeLinks(columns:Columns,names:string[],selected:number[],graph:number[][]|null|undefined,connections:boolean){
  const adjacent=new Set<number>(),lines:Pair[]=[];
  if(graph&&selected.length){
    const active=new Set(selected),valid=(i:number)=>names.every(f=>finite(columns[f]![i]));
    for(const i of active){
      if(!valid(i))continue;
      for(const j of graph[i]??[]){
        if(i===j||!valid(j))continue;
        if(!active.has(j))adjacent.add(j);
        if(connections)lines.push([i,j]);
      }
    }
  }
  return {adjacent,lines};
}
export function cubeOverlay(ctx:Context,axes:ReturnType<typeof cubeFrame>&{ranges:Pair[]},options:{
  names:string[];columns:Columns;box:Brush|null;links:ReturnType<typeof cubeLinks>;lineWidth:number;lineColor:string;radius:number
}){
  const {names,columns,box,links,lineWidth,lineColor,radius}=options;
  const view=(p:number[])=>project(p,axes);
  const slot=(i:number)=>view(cubePoint(columns,names,i,axes.ranges));
  const line=(a:number[],b:number[],color:string,width:number)=>{
    ctx.beginPath();ctx.moveTo(a[0]!,a[1]!);ctx.lineTo(b[0]!,b[1]!);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  if(links?.lines.length){
    ctx.save();
    ctx.globalAlpha=.9;
    // The line layer sits above WebGPU. Trim the ends so the highlighted
    // spheres still occlude their own incident lines as in the depth buffer.
    for(const [i,j] of links.lines){
      const a=slot(i),b=slot(j),dx=b[0]-a[0],dy=b[1]-a[1],distance=Math.hypot(dx,dy);
      const size=radius*axes.zoom,ra=size*a[3],rb=size*b[3];
      if(distance<=ra+rb)continue;
      const along=(d:number)=>[a[0]+dx*d/distance,a[1]+dy*d/distance];
      line(along(ra),along(distance-rb),lineColor,lineWidth);
    }
    ctx.restore();
  }
  if(box)edges(box.center,box.size,(a,b)=>line(view(a),view(b),'#c93340',1.6));
}
