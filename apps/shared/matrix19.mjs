// Only cell data are uploaded to WebGPU. Slopes, fits and text are vector
// overlays, so a regime update never replaces the GPU point buffers.
export function matrixIntervals(n){
  return n>49?Math.min(25,Math.floor(Math.sqrt(n))):Math.max(1,Math.min(n,7));
}
export const defaults = {
  multicolor:true,
  shape:'rectangle',standard:false,regimes:false,linear:true,lowess:false,slopes:true,
  span:0.2,iterations:5,delta:0.02,axisDigits:1,line:'#7d328e',point:'#427bc6',
};

export function maxVariables(rows,fields) {
  // A point uses 32 bytes. Allow for up to 200 histogram marks per variable
  // within the portable 128 MiB binding size.
  const n=Math.max(rows,1);
  let k=Math.min(32,fields);
  while(k>2 && (n*k*(k-1)+200*k)*32 > 128*1024*1024) --k;
  return k;
}

export function stars(p) {
  return !Number.isFinite(p)?'':p<0.01?'**':p<0.05?'*':'';
}
export function coefficient(fit) {
  const slope=fit?.slope;
  if(!Number.isFinite(slope?.value))return '—';
  return Number(slope.value.toPrecision(4)).toString()+stars(slope.p);
}
export const selectedColor='#ca382b', otherColor='#1159a2', curveColor='#007c71';
function line(ctx,x1,y1,x2,y2,color) {
  ctx.beginPath();
  ctx.moveTo(x1,y1);
  ctx.lineTo(x2,y2);
  ctx.strokeStyle=color;
  ctx.lineWidth=1.65;
  ctx.stroke();
}

export function drawMatrix(fits,curves,settings) {
  return (ctx,{cells,ranges,width,height})=>{
    if(!fits)return;
    ctx.save();
    ctx.textBaseline='middle';
    ctx.font='10px system-ui,sans-serif';
    ctx.fillStyle='#48657d';
    ranges.forEach(([lo,hi],i)=>{
      const scale=fits.scales[i];
      if(!scale)return;
      const tick=v=>((v-scale[0])/scale[1]).toFixed(settings.axisDigits);
      const x=97+width*i,y=30+height*i;
      ctx.textAlign='left';
      ctx.fillText(tick(lo),x+5,40+height*ranges.length,width/2-9);
      ctx.textAlign='right';
      ctx.fillText(tick(hi),x+width-8,40+height*ranges.length,width/2-9);
      ctx.fillText(tick(lo),86,y+height-12,70);
      ctx.fillText(tick(hi),86,y+20,70);
    });
    ctx.font='600 11px system-ui,sans-serif';
    ctx.textAlign='center';
    cells.forEach(({x,y,w,h,dx,dy},i)=>{
      const {fit}=fits.cells[i];
      const X=v=>x+w*(v-dx[0])/(dx[1]-dx[0]);
      const Y=v=>y+h*(dy[1]-v)/(dy[1]-dy[0]);
      const groups=[[fit?.full,settings.line]];
      if(settings.regimes && fit?.marked>0 && fit.marked<fit.n)
        groups.push([fit.selected,selectedColor],[fit.other,otherColor]);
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
          const predict=v=>my+sy*(model.intercept.value+model.slope.value*(v-mx)/sx);
          line(ctx,x,Y(predict(dx[0])),x+w,Y(predict(dx[1])),color);
        }
      }
      const points=curves?.cells[i]?.points;
      if(settings.lowess && points?.length){
        ctx.beginPath();
        for(const [a,b] of points)ctx.lineTo(X(a),Y(b));
        ctx.lineWidth=2;
        ctx.strokeStyle=curveColor;
        ctx.stroke();
      }
      ctx.restore();
    });
    ctx.restore();
  };
}
