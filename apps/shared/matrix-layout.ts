import type {LineFit,MatrixFit,MatrixSmooth} from './modelResults.ts';
type Pair=[number,number];
type Style={night?:boolean;line?:string|undefined;point?:string|undefined;regimes?:boolean;slopes?:boolean;
  axisDigits?:number;axisFixed?:boolean;linear?:boolean;lowess?:boolean};
type MatrixAxes={ranges:Pair[];width:number;height:number;cells:{x:number;y:number;w:number;h:number;dx:Pair;dy:Pair}[]};
import {plotNumber} from './plot-number.ts';

// GeoDa SimpleAxisCanvas adds 10% on both ends and AxisScale rounds
// outward to a power of ten. Return raw extents for linked point hit tests.
export function matrixAxis([lo=NaN,hi=NaN]:number[],[mean,sd]:Pair=[0,1],intervals=4):{bounds:Pair;ticks:Pair[]}{
  const pad=(hi-lo)*.1;
  const unit=10**(Math.floor(Math.log10((hi-lo+2*pad)/sd))-1);
  if(!Number.isFinite(unit)||unit<=0)return {bounds:[lo,hi],ticks:[]};
  const a=Math.floor((lo-pad-mean)/sd/unit),b=Math.ceil((hi+pad-mean)/sd/unit);
  const step=Math.max(1,Math.floor((b-a)/intervals));
  const ticks=Array.from({length:intervals+(b-a>=step*(intervals+1)?2:1)},(_,i):Pair=>[i*step/(b-a),(a+i*step)*unit]);
  return {bounds:[mean+a*unit*sd,mean+b*unit*sd],ticks};
}

// Only cell data are uploaded to WebGPU. Slopes, fits and text are vector
// overlays, so a regime update never replaces the GPU point buffers.
export function matrixIntervals(n:number){
  return n>49?Math.min(25,Math.floor(Math.sqrt(n))):Math.max(1,Math.min(n,7));
}
export const defaults = {
  multicolor:true,
  shape:'rectangle',standard:false,regimes:false,linear:true,lowess:false,slopes:true,
  span:0.2,iterations:5,delta:0.02,axisDigits:1,axisFixed:false,
};

// Light RGB sampled in the classic matrix Color panel. Keep automatic
// choices out of the project so they track each host's appearance.
export function matrixColors({night,line,point}:Style){
  return {point:point??(night?'#81baff':'#004ff1'),line:line??(night?'#dca1ed':'#64006e')};
}
export function maxVariables(rows:number,fields:number) {
  // A point uses 32 bytes. Allow for up to 200 histogram marks per variable
  // within the portable 128 MiB binding size.
  const n=Math.max(rows,1);
  let k=Math.min(32,fields);
  while(k>2 && (n*k*(k-1)+200*k)*32 > 128*1024*1024) --k;
  return k;
}

export function stars(p:number|null) {
  return p==null||!Number.isFinite(p)?'':p<0.01?'**':p<0.05?'*':'';
}
export function coefficient(fit?:LineFit|null) {
  const slope=fit?.slope;
  if(!slope||!Number.isFinite(slope.value))return '—';
  return plotNumber(slope.value,3,false)+stars(slope.p);
}
export const selectedColor='#ca382b', otherColor='#1159a2', curveColor='#007c71';
function line(ctx:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,color:string) {
  ctx.beginPath();
  ctx.moveTo(x1,y1);
  ctx.lineTo(x2,y2);
  ctx.strokeStyle=color;
  ctx.lineWidth=1.65;
  ctx.stroke();
}

export function drawMatrix(fits:MatrixFit|null,curves:MatrixSmooth|null,settings:Style) {
  return (ctx:CanvasRenderingContext2D,{cells,ranges,width,height}:MatrixAxes)=>{
    if(!fits)return;
    ctx.save();
    ctx.textBaseline='middle';
    ctx.font='10px system-ui,sans-serif';
    ctx.fillStyle=settings.night?'#afc5d9':'#48657d';
    ranges.forEach(([lo,hi],i)=>{
      const scale=fits.scales[i];
      if(!scale)return;
      const {ticks}=matrixAxis([lo,hi],scale);
      const x=80+width*i,y=height*i+5,bottom=height*ranges.length+6;
      const skip=width<185?2:1;
      for(const [j,[f,value]] of ticks.entries()){
        const tick=plotNumber(value,settings.axisDigits,settings.axisFixed);
        const tx=x+f*(width-16),ty=y+height-8-f*(height-28);
        ctx.fillRect(tx,bottom,1,4);
        ctx.fillRect(66,ty,4,1);
        if(j%skip===0||j===ticks.length-1&&ticks.length===5){
          ctx.textAlign='center';
          ctx.fillText(tick,tx,bottom+12,(width-16)/5*skip);
        }
        ctx.textAlign='right';
        ctx.fillText(tick,61,ty,57);
      }
    });
    ctx.font='600 11px system-ui,sans-serif';
    ctx.textAlign='center';
    cells.forEach(({x,y,w,h,dx,dy},i)=>{
      const fit=fits.cells[i]?.fit;
      const X=(v:number)=>x+w*(v-dx[0])/(dx[1]-dx[0]);
      const Y=(v:number)=>y+h*(dy[1]-v)/(dy[1]-dy[0]);
      const groups:[LineFit|null|undefined,string][]=[[fit?.full,matrixColors(settings).line]];
      if(settings.regimes && fit&&fit.marked>0 && fit.marked<fit.n)
        groups.push([fit.selected,settings.night?'#ff8a8a':selectedColor],[fit.other,settings.night?'#82bfff':otherColor]);
      if(settings.slopes)groups.forEach(([model,color],j)=>{
        ctx.fillStyle=color;
        ctx.fillText(coefficient(model),x+w*(j+0.5)/groups.length,y-11,w/groups.length-3);
      });
      ctx.save();
      ctx.beginPath();
      ctx.rect(x,y,w,h);
      ctx.clip();
      if(settings.linear && fit) {
        const [mx,my,sx,sy]=fit.scale;
        for(const [model,color] of groups) {
          if(!model)continue;
          const predict=(v:number)=>my+sy*(model.intercept.value+model.slope.value*(v-mx)/sx);
          line(ctx,x,Y(predict(dx[0])),x+w,Y(predict(dx[1])),color);
        }
      }
      const points=curves?.cells[i]?.points;
      if(settings.lowess && points?.length){
        ctx.beginPath();
        for(const [a,b] of points)ctx.lineTo(X(a),Y(b));
        ctx.lineWidth=2;
        ctx.strokeStyle=settings.night?'#74d9ce':curveColor;
        ctx.stroke();
      }
      ctx.restore();
    });
    ctx.restore();
  };
}
