import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel, SelectSlots} from './types.ts';
import React,{useMemo} from 'react';
import {usePlotText} from './locale.tsx';
import {paper,useDark,darkPaper} from './Appearance.tsx';
import {plotDimensions} from './ImageDimensions.tsx';
import {encodeImage} from './map-image.ts';
import {plotImage,usePlotPng} from './PlotSettings.tsx';
import {standardAxes} from './plot-options.ts';
import {classicNumber,scatterAxis} from './plot-number.ts';
import {useBrush} from './Brush.tsx';
import {containsCenter} from './rectangle.ts';

type EmbeddingPlotSvg = React.RefObject<SVGSVGElement | null>;
export type EmbeddingPlotStyle = {
  standard?: boolean;
  shape?: string;
  background?: string;
  point?: string;
  fixed?: boolean;
  axisDigits?: number;
  axisFixed?: boolean;
  showStats?: boolean;
  displayDigits?: number;
  displayFixed?: boolean;
  origin?: boolean;
  status?: boolean;
};
type EmbeddingPlotOpenWeights = React.RefObject<(() => void) | null>;
type EmbeddingPlotMetrics = {kl?: number; stress?: number; rank?: number | null; iterations?: number};

export function embeddingPng(svg: EmbeddingPlotSvg,size?: {width: number; height: number; dpi: number}){
  const el=svg.current!.cloneNode(true) as SVGSVGElement;
  const box=el.viewBox.baseVal;
  const {width,height,dpi}=size??{width:box.width*3,height:box.height*3,dpi:144};
  el.removeAttribute('style');
  el.setAttribute('width',String(width));
  el.setAttribute('height',String(height));
  return encodeImage(new XMLSerializer().serializeToString(el),{width:1,height:1},
    {width,height,dpi,show:false,x:0,y:0,scale:1},'png');
}

export function useEmbeddingPng(epoch: number|string,owner: number,ready: boolean,svg: EmbeddingPlotSvg){
  usePlotPng(epoch,owner,ready,(_: unknown,size: {width:number;height:number;dpi:number})=>embeddingPng(svg,size&&plotDimensions(svg.current!.viewBox.baseVal,size)));
}

export function embeddingMenu({t,style,update,openWeights,svg,epoch,fail,run,selected,title,enabled,resize,setPrecision}: { t: (label: string) => string; style: EmbeddingPlotStyle; update: (value: LegacyRecord) => void; openWeights: EmbeddingPlotOpenWeights; svg: EmbeddingPlotSvg; epoch: number|string; fail: (name: string) => void; run: RunModel; selected: number; title: string; enabled: boolean; resize: (value: LegacyRecord) => void; setPrecision: (name: string) => void }){
  const toggle=(key: string,label: string)=><label key={key}><input type="checkbox" data-embedding-toggle={key}
    checked={style[key as keyof EmbeddingPlotStyle]!==false} onChange={e=>update({[key]:e.target.checked})}/>{t(label)}</label>;
  const precision=(key: string,label: string)=><button type="button" key={key} data-embedding-precision={key}
    onClick={()=>setPrecision(key)}>{t(label)}…</button>;
  async function exportImage(copy: boolean,size?: {width: number; height: number; dpi: number}){
    try{
      await plotImage(copy,embeddingPng(svg,size),epoch,title);
    }catch(e){fail(errorMessage(e))}
  }
  return {
    actions:<button data-embedding-menu="" disabled={!enabled} onClick={()=>openWeights.current?.()}>{t('Create Weights')}…</button>,
    pages:{
      Data:<>{[false,true].map(flag=><button type="button" key={String(flag)} data-standardize={flag}
        aria-pressed={!!style.standard===flag} disabled={!enabled} onClick={()=>update({standard:flag})}>
        {t(flag?'View Standardized Data':'View Original Data')}</button>)}</>,
      'Selection Shape':<>{['rectangle','circle','line'].map(s=><label key={s}>
        <input type="radio" checked={(style.shape??'rectangle')===s} value={s} data-embedding-shape={s}
          onChange={()=>update({shape:s})}/>{t(s.charAt(0).toUpperCase()+s.slice(1))}</label>)}</>,
      View:<>{precision('displayDigits','Set Display Precision')}{precision('axisDigits','Set Display Precision on Axes')}
        {toggle('fixed','Fixed Aspect Ratio Mode')}{toggle('showStats','Statistics')}{toggle('origin','Axes Through Origin')}{toggle('status','Status Bar')}</>,
      Color:<>{[['point','Point Color'],['background','Background Color']].map(([key,label])=>
        <label key={key}>{t(label)}<input type="color" value={style[key as "point"|"background"]??svg.current?.dataset[key]??'#ffffff'}
          onChange={e=>update({[key]:e.target.value})}/></label>)}
        <button onClick={()=>update({point:undefined,background:undefined})}>{t('Use theme colors')}</button></>,
      'Save & Export':<>
        <button data-embedding-selection="" disabled={!selected} onClick={async()=>{
          try{await run({model:'plot_selection'})}catch(e){fail(errorMessage(e))}
        }}>{t('Save Selection')}…</button>
        <button disabled={!enabled} data-copy-plot="" onClick={()=>exportImage(true)}>{t('Copy Image To Clipboard')}</button>
        <button disabled={!enabled} data-save-plot="" onClick={()=>resize({box:svg.current!.viewBox.baseVal,save:(size: {width:number;height:number;dpi:number})=>exportImage(false,size)})}>{t('Save Image As')}…</button></>
    }
  };
}

// A display transform only. Keep raw fitted axes for weights, maps and table writes.
export function embeddingDisplay(coords: number[][]){
  const [x,y]=standardAxes([coords.map((p)=>p[0]),coords.map((p)=>p[1])],coords.map((_: unknown,i)=>i));
  return coords.map(([a,b]: number[])=>[x(a),y(b)]);
}

export function embeddingAxes(coords: number[][],{axisDigits=2,axisFixed=false}){
  return [0,1].map(j=>scatterAxis(coords.map((p)=>p[j]),null,axisDigits,axisFixed));
}

function scale({minimum,maximum,ticks,labels}: { minimum: number; maximum: number; ticks: number[]; labels: string[] },start: number,end: number){
  const at=(v: number)=>start+(v-minimum)/(maximum-minimum)*(end-start);
  return {at,ticks,labels,zero:minimum<=0&&maximum>=0?at(0):null};
}

// Keep screen coordinates and hit testing together. All fitted axes and
// exported weights use the unprojected data, even for a rotated 3D view.
export function EmbeddingPlot({svg,style,axisLabels,axes,fields,metrics,coords,keys,pointColors,selected,onSelect,onPreview,onCancel}: {
  svg?: React.RefObject<SVGSVGElement | null>;
  style: EmbeddingPlotStyle;
  axisLabels?: string[] | null;
  axes: number[];
  fields: string[];
  metrics: EmbeddingPlotMetrics;
  coords: number[][];
  keys: string[];
  pointColors?: string[] | null;
  selected: Set<number>;
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
}){
  const t=usePlotText(),night=useDark(),bg=style.background??paper(night);
  const dark=darkPaper(bg),ink=dark?'#dce8f2':'#17354d',point=style.point??(dark?'#87c6ff':'#2354ce');
  const sne=metrics.kl!=null;
  const labels=axisLabels??axes.map(k=>'V'+(k+1)+(sne?'tsne':''));
  const right=style.fixed===false?690:480;
  const {x,y,positions}=useMemo(()=>{
    const [a,b]=embeddingAxes(coords,style);
    const x=scale(a,60,right),y=scale(b,438,18);
    return {x,y,positions:coords.map((p: number[])=>[x.at(p[0]),y.at(p[1])])};
  },[coords,right,style.axisDigits,style.axisFixed]);
  const shape=style.shape??'rectangle';
  const brush=useBrush(positions,(box: number[])=>positions.flatMap((p: number[],i: number)=>containsCenter(box,p,shape)?[i]:[]),
    {onSelect,onPreview,onCancel,shape},([x,y]: number[],slot?: string)=>{
      if(slot!=null)return [+slot];
      let d=25,best=null;
      positions.forEach(([a,b]: number[],i: number)=>{const r=(a-x)**2+(b-y)**2;if(r<d){best=i;d=r}});
      return best==null?[]:[best];
    });
  const status=React.useRef<HTMLSpanElement>(null);
  function hover(event: React.PointerEvent<HTMLElement | SVGElement>){
    if(!status.current)return;
    const matches=[];
    if(!event.buttons&&event.type==='pointermove'){
      const matrix=(event.currentTarget as SVGGraphicsElement).getScreenCTM();
      if(!matrix)return;
      const {x,y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      for(let i=0;i<positions.length&&matches.length<4;i++){
        const [a,b]=positions[i];
        if((x-a)**2+(y-b)**2<=25)matches.push(t('Observation')+' '+(i+1)+' = ('+
          coords[i].map((v: number)=>Number(v.toPrecision(6))).join(', ')+')');
      }
    }
    const next=matches.join(', ');
    if(status.current.textContent!==next)status.current.textContent=next;
  }
  React.useLayoutEffect(()=>{if(status.current)status.current.textContent=''},[positions]);
  const show=style.showStats!==false;
  const lines=[];
  if(show){
    let line='';
    for(const field of fields){
      if(line&&line.length+field.length>68){lines.push(line);line=''}
      line+=(line?', ':'')+field;
    }
    if(line)lines.push(line);
  }
  const w=right+30,h=show?508+lines.length*14:486,mid=(right+60)/2;
  const metric=(v?: number|null)=>classicNumber(v??NaN,style.displayDigits??3,style.displayFixed);
  return <><svg ref={svg} data-scatter="" data-embedding-plot="" data-standard={!!style.standard} data-point={point} data-background={bg}
    viewBox={'0 0 '+w+' '+h} {...brush.bind}
    onPointerMove={e=>{brush.bind.onPointerMove(e);hover(e)}} onPointerLeave={hover} style={{...brush.bind.style,width:'100%',height:'clamp(335px,calc(100vh - 218px),760px)',maxHeight:'none'}} fill={ink} fontSize={11}
    fontFamily="system-ui, sans-serif" textAnchor="middle" aria-label={labels.join(' × ')}>
    <rect width={w} height={h} fill={bg}/>
    <path d={'M60 18V438H'+right} stroke={ink} fill="none"/>
    {style.origin!==false&&<g stroke={ink} strokeDasharray="6 5" opacity=".55" data-origin="">
      {x.zero!==null&&<path d={'M'+x.zero+' 18V438'}/>}
      {y.zero!==null&&<path d={'M60 '+y.zero+'H'+right}/>}
    </g>}
    {x.ticks.map((v: number,i: number)=><text data-embedding-tick="x" key={i} x={x.at(v)} y="455">{x.labels[i]}</text>)}
    {y.ticks.map((v: number,i: number)=><text data-embedding-tick="y" key={i} transform={'translate(48 '+y.at(v)+') rotate(-90)'}>{y.labels[i]}</text>)}
    <text x={mid} y="477">{labels[0]}</text><text transform="translate(16 228) rotate(-90)">{labels[1]}</text>
    {positions.map(([x,y]: number[],i: number)=><circle key={i} data-slot={i} data-coordinate={coords[i].join(',')}
      cx={x} cy={y} r={coords.length>1500?1.4:2.4}
      fill="none" pointerEvents="all" stroke={pointColors?.[i]??point} strokeWidth={1.2}
      opacity={selected.size&&!selected.has(i) ? .22 : 1}>
      <title>{keys[i]} · {coords[i].map(metric).join(', ')}</title></circle>)}
    {brush.overlay}
    {show&&<g data-fit-stats="">
      <text x={mid} y="495">{t(sne?'Final cost':'stress value')}　{metric(sne?metrics.kl:metrics.stress)}　{t('rank correlation')}　{metric(metrics.rank)}
        {metrics.iterations!=null?'　'+t('Iterations')+' '+metrics.iterations:''}</text>
      {lines.map((line,i)=><text key={i} x={mid} y={511+14*i}>{line}</text>)}
    </g>}
  </svg>
  {style.status!==false&&<div data-embedding-status={selected.size} role="status"
    style={{borderTop:'1px solid #829bad66',minHeight:23,padding:'4px 7px',fontSize:12}}>
    {selected.size>0&&<>{t('Selected')} = {selected.size}　</>}
    <span data-embedding-hover="" ref={status}/>
  </div>}</>;
}
