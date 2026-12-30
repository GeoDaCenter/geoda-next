import type {CanvasImageRef, PlotExport} from './CanvasImage.tsx';
import type {MapLegendTheme} from './MapLegend.tsx';
import type {MapLegendHex} from './MapLegend.tsx';
import type {LegacyRecord, StudyData, SelectSlots} from './types.ts';
import {plotDimensions} from './ImageDimensions.tsx';
import {periodLabel} from './periods.ts';
import {encodeImage,legendBox} from './map-image.ts';
import {ink,legendLabel} from './MapLegend.tsx';
import React,{useId,useLayoutEffect,useRef} from 'react';
import {brushCenter,useMapBrush} from './Brush.tsx';
import {usePlotText} from './locale.tsx';
import {conditionTicks,shortLabel,swatch} from './multivariate-scenes.ts';

type ConditionalMapResult = import('./MultivariatePlots.tsx').MultivariatePlotsResult;

type ConditionalMapGeometryItem = import('./types.ts').StudyGeometry;

type ConditionalMapLayout = ReturnType<typeof conditionalPaths>;

type ConditionalMapOptions = LegacyRecord & {
  digits: number;
  displayFixed: boolean;
  background: string;
  boundary: boolean;
  outlines: boolean;
};


type ConditionalMapSpec = LegacyRecord & {
  theme: LegacyRecord & {legend: ConditionalMapLegendItem[]; field: string};
  style: LegacyRecord & {background: MapLegendHex;colors:string[]};
};

type ConditionalMapTheme = LegacyRecord & {
  method: string;
  field: string;
};

type ConditionalMapLegendItem = LegacyRecord & {
  label: string;
  count: number;
};

type ConditionalMapOut = LegacyRecord & {
  width: number;
  height: number;
};


// Keep the same geographic extent and category thresholds in every cell.
export function conditionalPaths(geometry: ConditionalMapGeometryItem[],result: ConditionalMapResult){
  const {panels,cols,rows}=result;
  const cell=340,h=245,pad=18;
  const X=(j: number)=>66+j*cell,Y=(i: number)=>10+i*h;
  const extent=[Infinity,Infinity,-Infinity,-Infinity];
  const rings=geometry.map((g: ConditionalMapGeometryItem)=>g?.type==='MultiPolygon'?g.coordinates.flat():g?.type==='Point'?[[g.coordinates]]:[]);
  for(const parts of rings)for(const ring of parts)for(const [x,y] of ring){
    extent[0]=Math.min(x,extent[0]);extent[1]=Math.min(y,extent[1]);
    extent[2]=Math.max(x,extent[2]);extent[3]=Math.max(y,extent[3]);
  }
  const [w,s,e,n]=extent;
  const aspect=Math.cos((s+n)*Math.PI/360);
  const scale=Math.min((cell-2*pad)/((e-w||1)*aspect),(h-2*pad)/(n-s||1));
  function path(i: number,x0: number,y0: number){
    const x=(v: number)=>+(x0+(v-(e+w)/2)*aspect*scale).toFixed(2);
    const y=(v: number)=>+(y0-(v-(n+s)/2)*scale).toFixed(2);
    if(geometry[i]?.type==='Point'){
      const [a,b]=geometry[i].coordinates;
      return 'M'+(x(a)-2)+','+y(b)+'L'+x(a)+','+(y(b)+2)+'L'+(x(a)+2)+','+y(b)+'L'+x(a)+','+(y(b)-2)+'Z';
    }
    return rings[i].map((r: number[][])=>'M'+r.map(([a,b]: number[])=>x(a)+','+y(b)).join('L')+'Z').join('');
  }
  // Draw one reusable geographic context. Only the colored foreground
  // paths participate in hit testing and linked brushing.
  const background=geometry.map((_: unknown,i)=>path(i,cell/2,h/2)).join('');
  const paths=Array(geometry.length).fill('');
  panels.forEach(({slots}: { slots: number[] },j: number)=>{
    const x0=X(j%cols.length)+cell/2,y0=Y(Math.floor(j/cols.length))+h/2;
    for(const i of slots)paths[i]=path(i,x0,y0);
  });
  const centers=paths.map(d=>d?brushCenter(d):null);
  return {background,paths,centers,cell,h,X,Y,width:X(cols.length)+12,height:Y(rows.length)+62};
}
export function ConditionalMap({time,layout,data,result,selected,onSelect,onPreview,onCancel,shape,options,exportPlot,spec,point}: {
  time: LegacyRecord;
  layout: ConditionalMapLayout;
  data: StudyData;
  result: ConditionalMapResult;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  shape: string;
  options: ConditionalMapOptions;
  exportPlot: CanvasImageRef;
  spec: ConditionalMapSpec;
  point: string;
}){
  const t=usePlotText();
  function title({theme:{method,field}}: { theme: ConditionalMapTheme }){
    const label=({geoquantile:'Quantile',geoequal:'Equal Intervals',geojenks:'Natural Breaks',
      unique:'Unique Values',box15:'Hinge=1.5',box30:'Hinge=3.0',percentile:'Percentile',stddev:'Standard Deviation'} as Record<string, string>)[method];
    return (label?t(label):method.replace(/^custom:/,''))+': '+periodLabel(time,field);
  }
  const ref=useRef<SVGSVGElement>(null);
  const paper=options.background;
  const fg=ink(paper);
  const {panels,cols,rows,horizontal,vertical,color}=result;
  const base=useId();
  const {background,paths,centers,cell,h,X,Y,width,height}=layout;
  const brush=useMapBrush(centers,{onSelect,onPreview,onCancel,shape,circleSelection:true});
  useLayoutEffect(()=>{
    if(!exportPlot)return;
    function capture(){
      const node=ref.current!.cloneNode(true);
      (node as HTMLElement).style.removeProperty('min-width');(node as HTMLElement).style.removeProperty('min-height');
      (node as HTMLElement).setAttribute('width',String(width));(node as HTMLElement).setAttribute('height',String(height));
      (node as HTMLElement).querySelectorAll('title,[data-brush]').forEach((el)=>el.remove());
      return new XMLSerializer().serializeToString(node);
    }
    exportPlot.current=(()=>{
      const xml=capture(),{theme,style}=spec;
      const legend=legendBox({...theme,field:periodLabel(time,theme.field)},style,theme.legend.map((c: ConditionalMapLegendItem)=>legendLabel(theme as MapLegendTheme,c.label,shortLabel,style)+' ('+c.count+')'),ink(style.background));
      const w=width+legend.width,h=Math.max(height,legend.height);
      const body='<rect width="100%" height="100%" fill="'+paper+'"/><g transform="scale(2)">'+legend.body+
        '<g transform="translate('+legend.width+' 0)">'+xml+'</g></g>';
      return encodeImage(body,legend,{width:w*2,height:h*2,dpi:144,show:false,x:0,y:0,scale:1},'png');
    }) as PlotExport;
    exportPlot.current.layout=(field: string)=>{
      const xml=capture(),{theme,style}=spec;
      const labels=theme.legend.map((c: ConditionalMapLegendItem)=>(c.label?legendLabel(theme as MapLegendTheme,c.label,shortLabel,style)+' ':'')+'('+c.count+')');
      const legend=(transparent: boolean)=>legendBox({...theme,field},
        {...style,background:transparent?'none':style.background},labels,ink(transparent?paper:style.background));
      const size=plotDimensions({width,height},{width:Math.min(1592,Math.floor(5000*width/height))});
      const body=(out: ConditionalMapOut)=>'<rect width="100%" height="100%" fill="'+paper+'"/><g transform="scale('+
        out.width/width+' '+out.height/height+')">'+xml+'</g>';
      return {size,body,legend};
    };
    return ()=>{exportPlot.current=null};
  },[exportPlot,spec,width,height,paper]);
  const active=new Set(selected);
  if(!paths.some(Boolean))return <p role="alert">{t('Select a layer with coordinates or polygons.')}</p>;
  return <div style={{flex:1,minWidth:0,minHeight:120,overflow:'auto'}}>
    <svg ref={ref} {...brush.bind} style={{...brush.bind.style,color:fg,background:paper,minWidth:width*.62,minHeight:height*.62}} data-micromap="" width="100%" height="100%" viewBox={'0 0 '+width+' '+height}>
      <defs><path id={base} d={background} fill="#e2e5e8" stroke="#fff" strokeWidth=".38" fillRule="evenodd"/></defs>
      <g fill={fg} fontSize="17" textAnchor="middle">
        {horizontal&&<text fontWeight="600" x={X(cols.length/2)} y={height-13}>{title(horizontal)}</text>}
        {vertical&&<text fontWeight="600" transform={'translate(20 '+Y(rows.length/2)+') rotate(-90)'}>{title(vertical)}</text>}
        {conditionTicks(result,'horizontal',options).map(({label,at}: { label: string; at: number })=>
          <text key={'h'+at} data-horizontal={at} x={X(at)} y={height-37}>{label}</text>)}
        {conditionTicks(result,'vertical',options).map(({label,at}: { label: string; at: number })=>
          <text key={'v'+at} data-vertical={at} transform={'translate(45 '+Y(at)+') rotate(-90)'}>{label}</text>)}
        {panels.map(({slots}: { slots: number[] },j: number)=>{
          const x=X(j%cols.length),y=Y(Math.floor(j/cols.length));
          return <g key={j}><rect x={x} y={y} width={cell} height={h} fill={paper} stroke="none"/>
            {options.boundary&&<use href={'#'+base} x={x} y={y} pointerEvents="none" opacity=".36"/>}
            <text fontSize="14" x={x+7} y={y+18} textAnchor="start">n = {slots.length}</text></g>;
        })}
      </g>
      {paths.map((d: string,i: number)=>d&&<path key={i} data-slot={i} d={d} fillRule="evenodd" stroke={options.outlines?"#fff":"none"} strokeWidth=".38"
        data-selected={active.has(i)} opacity={active.size&&!active.has(i)?.18:1}
        fill={swatch(color,i,point)}>
        <title>{data.keys[i]+' · '+data.columns[spec.theme.field][i]}</title>
      </path>)}
      {brush.overlay}
    </svg>
  </div>;
}
