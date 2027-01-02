import type {CoSettings} from './CoFields.tsx';
import type {CategoryEditorState} from './CategoryEditor.tsx';
import type {LisaLayoutPreviewScene} from './LisaLayoutPreview.tsx';
import type {AppearanceStyle} from './Appearance.tsx';
import type {CartogramMeta} from './CartogramView.tsx';
import type {WindowBaseState} from './WindowBase.tsx';
import {errorMessage} from './errorMessage.ts';
import type {SelectSlots, LegacyRecord, RunModel, RecordView} from './types.ts';
import {clusterMapNames,densityMaps,matchLegend} from './clusterViews.ts';
import {useDark,displayMap} from './Appearance.tsx';
import {LegendDock,useLegendClick} from './LegendDock.tsx';
import {plotImage,usePlotPng} from './PlotSettings.tsx';
import {LisaLayoutPreview} from './LisaLayoutPreview.tsx';
import {plotDimensions} from './ImageDimensions.tsx';
import {freezeMap,layoutImage} from './lisa-layout.ts';
import {legendBox} from './map-image.ts';
import {LegendOptions,legendLabel,ink,legendPng} from './MapLegend.tsx';
import {useDerivedGeometry,GeometryMarkers,geometryCoordinates,GeometrySettings} from './GeometryView.tsx';
import {counts,variableClasses,types,derivedTitle,type DerivedSettings,type DerivedMap} from './classicMaps.ts';
import {useMapGraph,graphMark} from './LisaConnectivity.tsx';
import {WindowFrame} from './WindowFrame.tsx';
import {CoFields,CoDialog} from './CoFields.tsx';
import {LinkedStat} from './MapWindow.tsx';
import React,{useState,useEffect,useRef,useMemo} from 'react';
import {useBrush} from './Brush.tsx';
import {containsCenter,inside} from './rectangle.ts';
import {pointPicker} from './pointPicker.ts';
import {registerLisaMap} from './lisa-image.ts';
import {MapStatus} from './MapStatus.tsx';
import {StudySelection} from './ConnectivitySave.tsx';
import {usePlotAlpha} from './PlotTransparency.tsx';
import {MapColors,useLisaPerimeter} from './LisaAppearance.tsx';
import {useMatchHeat} from './MatchHeat.tsx';
import {mapHeatStyle,mapShapeStyle} from './view-state.ts';
import {workingProjection} from './Projection.tsx';
import {PrimSettingsPanel,usePrimMap,type PrimSettings} from './PrimTree.tsx';
import {useShapeLayers} from './ShapeLayers.tsx';
import {ShapeOptions} from './LisaOptions.tsx';
import {useWindowBase} from './WindowBase.tsx';
import {useSvgNavigation} from './CartogramNavigation.tsx';
import {useLisaLayers} from './LisaLayers.tsx';
import basemapIcon from '../../assets/icons/24x24/basemap.png';
import {MapCategoryDialog} from './CategoryEditor.tsx';
import {Cartogram} from './CartogramView.tsx';
import {usePlotText} from './locale.tsx';
import {groupOf,availablePeriods,periodColumns} from './periods.ts';
import {movieLabel,movieRanks,movieDelay,cartogramHits,cutoffFrame,displayValue,movieFrame,manualFrame,nextFrame} from './statistical-maps.ts';
import {coLegend,coLimit,coField} from './colocation.ts';
import {moveCategory,transpose} from './legend-order.ts';
import {compactLegend} from './Theme.tsx';
import maps from './statistical-map-labels.json';
import geometry from './geometry-actions.json';
import {ClassBars} from './ClassFrequencyBars.tsx';
import {MapPeriod,mapPeriods} from './MapPeriods.tsx';
import {palette,selectionAlpha,observeMapAlpha,mapAlphaProfile} from './map-palette.ts';
import {PalettePicker} from './PalettePicker.tsx';
import {Choices,MapComparison,classificationTypes} from './MapComparison.tsx';

export type StatisticalMapLayout = LegacyRecord & {
  locations: [number, number][];
  areas?: string[];
  radius?: number[];
};

export type StatisticalMapStyle = LegacyRecord & {
  legend: StatisticalMapLegendItem[];
  coOrder?: number[];
  classes: number[];
  breaks: number[];
  method?: string;
  values: number[];
  cartogram?: boolean;
  editCo?: (order: number[], colors: string[]) => void;
  codes?: number[];
  unique?: boolean;
};

type StatisticalMapTools = LegacyRecord & {
  stack?: ReturnType<typeof useLisaLayers>;
  network?: ReturnType<typeof useMapGraph>;
  heat?: ReturnType<typeof useMatchHeat>;
  shapes?: ReturnType<typeof useShapeLayers>;
  tree?: ReturnType<typeof usePrimMap>;
  derived?: ReturnType<typeof useDerivedGeometry>['data'];
  centerStroke?: string;
  t: (value: string) => string;
  single?: boolean;
  status?: boolean;
  mode?: string;
  epoch: number | string;
  owner: number;
  revision?: number | string;
  appearance: AppearanceStyle | null;
  changeAppearance: React.Dispatch<React.SetStateAction<AppearanceStyle>>;
  zoom?: number;
  resizeMap?: (scale: number) => void;
  clusterSource?: string;
  star?: boolean;
  pages?: Record<string, React.ReactNode>;
  busy?: boolean | string;
  actions: React.ReactNode;
  legendWidth?: number;
  resizeLegend: (width: number, position?: number[]) => void;
  legendPosition: number[] | null;
  placeLegend: (p: number[] | null) => void;
};

type StatisticalMapBackdrop = Partial<ReturnType<typeof useWindowBase>>;

type StatisticalMapLegendItem = LegacyRecord & {
  count: number;
  label: string;
  color: string;
};

type StatisticalMapNext = AppearanceStyle & {
  colors?: string[];
  order?: number[];
};

type StatisticalMapBelowItem = LegacyRecord & {
  artwork: React.ReactNode;
};

type StatisticalMapAboveItem = LegacyRecord & {
  artwork: React.ReactNode;
};

type StatisticalMapMeta = LegacyRecord & {
  integer: string[];
  keys: string[];
  fields: string[];
};

type StatisticalMapState = CategoryEditorState &
  WindowBaseState &
  LegacyRecord & {
    savedView?: LegacyRecord & {
      fields: string[];
      options: StatisticalMapOpts &
        CoSettings &
        Parameters<typeof useWindowBase>[0]['opts'] & {
          prim?: PrimSettings;
          derived?: DerivedSettings;
          camera: number[];
          colors: string[];
          style: string;
          legendOrder: number[];
          descending: boolean;
          clusterSource: string;
          matchIds: number[];
          star: boolean;
          showSettings: boolean;
          secondary: string;
          bars: boolean;
          appearance: LegacyRecord;
          naturalBreaks: string;
          legendWidth: number;
          legendPosition: number[];
          k: number;
          sync: boolean;
          syncSecond: boolean;
          reference?: string;
          secondReference?: string;
          shape: string;
          status: boolean;
          mapGraph: LegacyRecord;
        };
    };

    activeEpsg?:number;
    facet: LegacyRecord & {method: string; k: number; prim?:boolean; derived?:DerivedMap};
    mapLayers: StatisticalMapMapLayerItem[];
    selectedSlots: number[];
    rev: number | string;
    probe: number;
    movieRevision: number | string;
    moviePlay: boolean;
    x: string;
    epoch: number | string;
    activeWeights: string;
    weightNames: string[];
    name: string;
  };

type StatisticalMapResult = LegacyRecord & {
  order: number[];
  left: LegacyRecord & {values: number[]};
};

type StatisticalMapLive = {query: RunModel; send: (value: LegacyRecord) => void; rev: number | string};

type StatisticalMapLinks = LegacyRecord & {
  onSelect: SelectSlots;
};

type StatisticalMapOpts = LegacyRecord & {
  frame: number;
  cumulative: boolean;
  loop: boolean;
  reverse: boolean;
  speed: number;
  movieSpeed: number;
};

type StatisticalMapControls = LegacyRecord & {
  group?: LegacyRecord & {fields: string[]; name: string};
  time: CategoryEditorState['theme']['time'];
  columns: string[][];
  period: number;
  choose: (value: string) => void;
  error?: string;
  onClose: () => void;
  sort: (desc: boolean) => void;
};

type StatisticalMapOutline = LegacyRecord & {
  outlines: boolean;
  points: number[][];
};

type StatisticalMapMapsAtTimeItem = LegacyRecord & {
  field: string;
};

type StatisticalMapData = StatisticalMapStyle &
  React.ComponentProps<typeof MapComparison>['result'] & {
    matches: number[];
    counts: number[];
    labels: string[];
    settings: LegacyRecord;
    left: StatisticalMapStyle;
    right: StatisticalMapStyle;
    mismatch: string;
    order: number[];
    cells: number[][][];
  };

type StatisticalMapMapLayerItem = LegacyRecord & {
  active: boolean;
  name: string;
};

type LegendSwatch = LegacyRecord & {
  color: string;
};

type StatisticalMapFacet = LegacyRecord & {
  method: string;
  k: number;
};

type StatisticalMapProfileItem = LegacyRecord & {
  title: string;
};

type StatisticalMapDefinition = LegacyRecord & {
  title: string;
};

type StatisticalMapOutput = LegacyRecord & {
  field: string;
  label: string;
  title: string;
};

type StatisticalMapProps = LegacyRecord & {
  owner: number;
  send: (message: LegacyRecord) => void;
  record: RecordView;
  state: StatisticalMapState | React.ComponentProps<typeof Cartogram>['state'];
  kind: string;
  query: RunModel;
  onClose: () => void;
};

type StatisticalMapInfo = LegacyRecord & {
  meta: CartogramMeta;
  outline: StatisticalMapOutline | null;
};


const format=(x: number)=>x==null?'No data':displayValue(x).toLocaleString('en-US',{maximumFractionDigits:6});

export function Panel({title,layout,style,keys,links,selected,values,compare,bars,method,sharedColors,tools,settingsButton,backdrop,legendOrder,changeOrder,navigation:bindNavigation,navigationOverlay}: {
  title: string;
  layout: StatisticalMapLayout;
  style: StatisticalMapStyle;
  keys: string[];
  links: { onSelect: SelectSlots; onPreview: SelectSlots; onCancel: () => void; shape?: string; };
  selected: Set<number>;
  values: number[];
  compare?: boolean;
  bars?: boolean;
  method?: string|null;
  sharedColors?: [Record<number,string>, React.Dispatch<React.SetStateAction<Record<number,string>>>];
  tools?: StatisticalMapTools;
  settingsButton?: React.ReactNode;
  backdrop?: StatisticalMapBackdrop;
  legendOrder?: number[];
  changeOrder?: (order: number[]) => void;
  navigation?: ReturnType<typeof useSvgNavigation>['bind'];
  navigationOverlay?: React.ReactNode;
}){
  const t=tools?.t??((name: string)=>name),network=tools?.network;
  const {locations,areas,radius}=layout;
  const {classes,legend}=style;
  const compact=compactLegend(legend);
  const [localOrder,reorder]=useState(()=>legend.map((_: unknown,i: number)=>i));
  const order=legendOrder??style.coOrder?.filter((i: number)=>!legend[i].hidden)??localOrder;
  const localColors=useState<Record<number,string>>({});
  const [colors,paint]=sharedColors||localColors;
  const [hover,inspect]=useState<number | string | null>(null);
  const [hovering,showHits]=useState<number[]>([]);
  const coordinateIndex=selected.size===1?selected.values().next().value??0:0;
  const points=useMemo(()=>tools?.single&&!areas?pointPicker(locations):null,[tools?.single,locations,areas]);
  function mapHits(point: number[]){
    const svg=navigation!.ref.current as SVGSVGElement;
    if(!svg||tools!.stack?.visible===false)return [];
    if(points)return points(point as [number,number],svg.getScreenCTM()?.a||1);
    const p=new DOMPoint(...point);
    return Array.from(svg.querySelectorAll<SVGPathElement>('path[data-slot]')).filter(path=>path.isPointInFill(p))
      .map(path=>Number(path.dataset.slot));
  }
  function mapHover(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(!tools?.single||!tools.status||tools.mode!=='select'||e.buttons)return;
    const svg=e.currentTarget,m=(svg as SVGGraphicsElement).getScreenCTM();
    if(!m)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    const node=e.target instanceof SVGElement&&e.target.hasAttribute('data-center-marker')?e.target.dataset.slot:undefined;
    const hits=node!=null?[+node]:points?points([p.x,p.y],m.a,true):document.elementsFromPoint(e.clientX,e.clientY)
      .filter((el): el is SVGElement=>el instanceof SVGElement && el.ownerSVGElement===svg&&el.hasAttribute('data-slot')).map(el=>Number(el.dataset.slot)).sort((a,b)=>a-b);
    if(hits.length===hovering.length&&hits.every((s,i)=>s===hovering[i]))return;
    showHits(hits);
    inspect(hits[0]??null);
    network?.inspect?.(hits.length===1?hits[0]:null);
  }
  function clickMap(point: number[],slot: unknown,mode: string){
    // A mean center can fall outside its polygon. Give the marker priority.
    const hits=(tools?.tree||tools?.derived)&&slot!=null?[Number(slot)]:mapHits(point);
    return mode==='replace'?hits.filter(i=>!selected.has(i)):hits;
  }
  React.useLayoutEffect(()=>{
    if(!tools?.single)return;
    return registerLisaMap(tools.epoch+'/'+tools.owner,'mapPick',{read({point,revision,shift}: { point: number[]; revision: string; shift: LegacyRecord }){
      if(String(tools.revision)!==revision)throw Error('Selection changed. Read again.');
      const hits=mapHits(point);
      return {keys:(shift?hits:hits.filter(i=>!selected.has(i))).map(i=>keys[i]),matched:hits.length};
    }});
  });
  const hitTest=tools?.single?containsCenter:inside;
  const {bind,overlay}=useBrush(layout,
    (box: number[])=>radius?cartogramHits(layout as {locations: [number,number][]; radius: number[]},box,links.shape):(tools?.tree?.locations??locations).flatMap((p: [number,number],i: number)=>hitTest(box,p,links.shape)?[i]:[]),
    radius||tools?.single?{...links,circleSelection:true}:links,
    radius?([x,y]: number[],slot: unknown,mode: string)=>{
      const hits=cartogramHits(layout as {locations: [number,number][]; radius: number[]},[x,y,x,y],'circle');
      return mode==='replace'?hits.filter(i=>!selected.has(i)):hits;
    }:tools?.single?clickMap:(_,slot)=>slot==null?[]:[+slot]);
  const navigation=bindNavigation?.(bind);
  const n=legend.map(()=>0);
  selected.forEach((i: number)=>n[classes[i]]++);
  // Cartogram colors are shared by circles and polygons.
  const fixed=(id: number)=>!!sharedColors&&(legend[id].label==='No data'||(!style.cartogram&&style.breaks!=null&&id>style.breaks.length));
  const fill=(id: number)=>fixed(id)?legend[id].color:colors[id]||legend[id].color;
  const [editing,setEditing]=useState<number | null>(null);
  const night=useDark();
  const visual=tools?.appearance&&displayMap(tools.appearance,night);
  const plotAlpha=usePlotAlpha();
  const profile=React.useSyncExternalStore(observeMapAlpha,mapAlphaProfile);
  const [chosenAlpha,otherAlpha]=selectionAlpha(visual,style.cartogram,profile,plotAlpha);
  const click=useLegendClick(visual?.background&&title);
  const Dock=visual?LegendDock:React.Fragment;
  const legendTheme=visual&&{field:title,legend,method:style.cartogram?style.method:method,breaks:style.breaks,
    mapStyle:{...tools.appearance,colors:legend.map((_: unknown,i: number)=>fill(i)),order}};
  const [preview,showPreview]=useState<LegacyRecord | null>(null);
  const [imageError,reportImageError]=useState('');
  const surface=useRef<SVGSVGElement>(null);
  const stack=tools?.stack;
  const mapAppearance={
    summary:{outlines:visual?.outlines,boundary:visual?.boundary,background:visual?.map_background},
    configure:({outlines,boundary,background}: { outlines?:boolean;boundary?:boolean;background?:string|null })=>tools!.changeAppearance((old: LegacyRecord)=>({
      ...old,
      ...(outlines!=null?{outlines,boundary:false}:{}),
      ...(boundary!=null?{boundary}:{}),
      ...(background?{map_background:background}:{})
    }))
  };
  const border=useLisaPerimeter(layout,mapAppearance,tools?.zoom??1,!!tools?.single&&!!areas&&!visual?.outlines);
  React.useLayoutEffect(()=>{
    const svg=navigation?.ref?.current;
    if(!svg||!tools?.resizeMap)return;
    const rect=svg.getBoundingClientRect();
    tools.resizeMap!(rect.width&&rect.height?rect.width/rect.height:620/500);
    const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
      if(width&&height)tools.resizeMap!(width/height);
    });
    observer.observe(svg);
    return ()=>observer.disconnect();
  },[navigation?.ref,tools?.resizeMap]);
  const output=style.cartogram?'Cartogram':tools?.single?'Map':null;
  function capture(){
    if(tools!.heat?.pending||tools!.heat?.error||tools!.shapes?.ready===false||backdrop?.ready===false||network?.summary?.ready===false||stack?.ready===false)throw Error('Wait for the map to finish drawing.');
    const body=freezeMap((navigation?.ref??surface).current,visual!.map_background,!!backdrop?.image);
    const rows=order.map((i: number)=>legendLabel(legendTheme!,legend[i].label,compact,visual??undefined)+' ('+legend[i].count.toLocaleString('en-US')+')');
    const colors={...visual,colors:order.map(fill),categoryOutlines:order.map(stroke)};
    const key=(transparent:boolean)=>legendBox(legendTheme!,{...colors,background:transparent?'none':visual!.background},
      rows,transparent&&backdrop?.underlay?'#17334a':ink(transparent?visual!.map_background:visual!.background),
      transparent&&!!backdrop?.underlay);
    return {body,legend:key,size:{width:1592,height:1106}};
  }
  function render(part: string,size?: {width: number; height: number; dpi: number},layout?: LegacyRecord,format='png'){
    if(part==='legend')return legendPng(legendTheme!,{...legendTheme!.mapStyle,...visual},compact);
    if(!output)throw Error('Choose a ready plot with the requested output.');
    const scene=capture();
    const dimensions=plotDimensions(scene.size,size?.width||size?.height?size:{width:scene.size.width,dpi:size?.dpi});
    return layoutImage(scene,{...layout,...dimensions},format);
  }
  usePlotPng(tools?.epoch!,tools?.owner!,!!legendTheme,render,
    (part: string,size: {width: number; height: number; dpi: number},layout?: LegacyRecord)=>render(part,size,layout,'bmp'),(part: string,size: {width: number; height: number; dpi: number},layout?: LegacyRecord)=>render(part,size,layout,'svg'));
  async function image(copy: boolean){
    reportImageError('');
    try{
      if(copy)await plotImage(true,render('plot'),tools!.epoch,output);
      else showPreview(capture());
    }catch(e){reportImageError(errorMessage(e))}
  }
  const stroke=(i: number)=>visual?.categoryOutlines?.[i]||visual?.outline!;
  const editLegend=(e: React.SyntheticEvent,i: number)=>{
    if(!visual||fixed(i))return;
    e.preventDefault();e.stopPropagation();click.cancel();setEditing(i);
  };
  const drag=useRef<number>(null);
  function swap(from: number,to: number){
    const next=transpose(order,legend.map((_: unknown,i: number)=>fill(i)),from,to);
    if(!next)return;
    if(style.editCo){
      const all=style.coOrder!.map((id:number)=>id===from?to:id===to?from:id);
      style.editCo(all,next.colors);
    }else (changeOrder??reorder)(next.order);
  }
  const source=method==='unique'&&tools?.clusterSource;
  const noise=source&&densityMaps.includes(source)&&legend[0]?.label==='0';
  const labelFor=(i: number)=>source==='match22'&&legend[i].label==='Unmatched'?t('Unmatched'):
    noise&&i===0?t('Not Clustered'):style.editCo?t(legend[i].label):legend[i].label;
  const count=source&&legend.filter((l: StatisticalMapLegendItem,i: number)=>l.count&&l.label!=='No data'&&!(noise&&i===0)).length;
  const clusterHeading=source==='match22'?t('Cluster Match Map')+' · '+title:source?t(tools.star?'DBScan* Cluster Map':clusterMapNames[source as keyof typeof clusterMapNames])+
    ' ('+count+' '+t(count===1?'cluster':'clusters')+') · '+title+' · '+t('Unique Values'):null;
  return <WindowFrame className="stat-panel" heading={clusterHeading??title+(method&&method!=='themeless'?' · '+(variableClasses.includes(method)?
    t(classificationTypes[method as keyof typeof classificationTypes].split(' · ')[0])+' · '+(style.breaks.length+1):classificationTypes[method as keyof typeof classificationTypes]?t(classificationTypes[method as keyof typeof classificationTypes]):method.slice(7)):'')}
    shortcuts={<>
      {!tools?.single&&!style.cartogram&&hover!=null&&<small className="map-hover">{typeof hover==='string'?hover:keys[hover]+' · '+(values?format(values[hover]):legend[classes[hover]].label)}</small>}
      {network?.summary?.error&&<small role="alert">{t(network.summary.error)}</small>}
      {!tools?.single&&backdrop?.controls}{settingsButton}
    </>}
    pageLabel={tools?.t} pages={tools?.single?{...tools.pages,Color:<MapColors appearance={mapAppearance} areas={!!areas}/>} :tools?.pages} locked={!!tools?.busy} actions={<>
      {tools?.actions}
      {output&&<>
        <button data-cart-copy={style.cartogram?'':undefined} data-map-copy={tools!.single?'':undefined} onClick={()=>image(true)}>{t('Copy Image to Clipboard')}</button>
        <button data-cart-image={style.cartogram?'':undefined} data-map-image={tools!.single?'':undefined} onClick={()=>image(false)}>{t('Save Image As…')}</button>
      </>}
      <button disabled={!selected.size} onClick={()=>links.onSelect([],'replace')}>{t('Clear Selection')}</button>
      <button onClick={()=>links.onSelect(keys.map((_: unknown,i: number)=>i).filter((i: number)=>!selected.has(i)),'replace')}>{t('Invert Selection')}</button>
    </>}>
    {imageError&&<small role="alert">{t(imageError)}</small>}
    {preview&&<div className="xp-root" style={{display:'contents'}}>
      <LisaLayoutPreview vector mapTitle={tools!.single} scene={preview as LisaLayoutPreviewScene} plotTitle={output} epoch={tools!.epoch} close={()=>showPreview(null)}/>
    </div>}
    {editing!=null&&legendTheme&&<LegendOptions independent allowBoundary={tools?.single&&!!areas} cartogram={style.cartogram} index={editing} theme={legendTheme} compact={compact}
      apply={(next: StatisticalMapNext | null)=>{
        const {colors,order,...appearance}=next??{};
        paint(colors?{...colors}:{});
        tools.changeAppearance(appearance);
      }} close={()=>setEditing(null)}/>}
    {bars?<ClassBars {...{title,style,method,links,selected,keys,inspect}}/>:<svg ref={surface} className={tools?.tree||tools?.derived?'shape-map':undefined} onPointerMoveCapture={tools?.single?mapHover:undefined}
      onPointerLeave={tools?.single?()=>{showHits([]);inspect(null);network?.inspect?.(null)}:undefined} data-panel={title} viewBox="0 0 620 500" aria-label={title} {...bind} {...navigation} style={{background:visual?.map_background,...bind.style,...navigation?.style}}>
      {backdrop?.underlay}
      {stack?.below.map((item: StatisticalMapBelowItem)=>item.artwork)}
      {!tools?.heat?.top&&tools?.heat?.circles}
      {!areas&&tools?.tree?.overlay}
      {stack?.visible!==false&&locations.map(([cx,cy]: number[],i: number)=>{
        const hit=selected.has(i),props=graphMark(network?.graph,i,selected,{'data-slot':i,fillOpacity:stack?(backdrop!.opacity??1)*stack.opacity:backdrop?.opacity,opacity:selected.size?(hit?chosenAlpha:otherAlpha)/255:1,'data-selected':hit,'data-class':classes[i],
          fill:fill(classes[i]),onPointerEnter:()=>{inspect(i);network?.inspect?.(i)},onPointerLeave:()=>{inspect(null);network?.inspect?.(null)},
          stroke:visual?(visual.outlines?stroke(classes[i]):'none'):areas?'#657e8a':radius?'#475d7180':'#fff',vectorEffect:tools?.single?'non-scaling-stroke':undefined,strokeWidth:(areas||radius) ? .55 : .95});
        return areas?.[i]?<path key={i} d={areas[i]} fillRule="evenodd" {...props}/>:
          <circle key={i} data-id={tools?.tree||tools?.derived?keys[i]:undefined} cx={cx} cy={cy} r={radius?radius[i]:3/(tools?.zoom??1)} {...props}/>;
      })}
      {stack?.visible!==false&&!network?.graph?.hidden&&border?.artwork}
      {areas&&tools?.tree?.overlay}
      {areas&&tools?.derived&&stack?.visible!==false&&!network?.graph?.hidden&&<GeometryMarkers data={tools.derived} {...{locations,selected}}
        stroke={tools.centerStroke} zoom={tools.zoom??1}/>}
      {tools?.heat?.top&&tools.heat.circles}{tools?.shapes?.overlay}{network?.graph?.artwork}{stack?.above.map((item: StatisticalMapAboveItem)=>item.artwork)}{overlay}{navigationOverlay}
    </svg>}
    <Dock {...(visual?{title,width:tools.legendWidth,onWidth:tools.resizeLegend,position:tools.legendPosition,onPosition:tools.placeLegend,configure:()=>{click.cancel();setEditing(0)}}:{})}>
    <div className="stat-legend" style={visual?{background:visual!.background}:undefined} aria-label={title+' legend'}>
      {order.map((i: number,j: number)=><div key={i} onContextMenu={e=>editLegend(e,i)} onDoubleClick={e=>editLegend(e,i)}
        {...(style.codes?moveCategory(drag,i,order,swap):{
          onKeyDown:(e: React.KeyboardEvent<HTMLDivElement>)=>{if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)editLegend(e,i)}
        })}>
        {compare?<span style={{display:'block',width:14,height:14,borderRadius:3,background:fill(i)}}/>:
        <input type="color" aria-label={'Change color of '+legend[i].label}
          value={fill(i).startsWith('#')?fill(i):'#647189'} style={{background:fill(i),border:visual?.outlines?'2px solid '+stroke(i):undefined,boxShadow:source==='match22'?'inset 0 0 0 1px #8495a880':undefined}}
          disabled={fixed(i)}
          onChange={e=>style.editCo?style.editCo(style.coOrder!,legend.map((item: StatisticalMapLegendItem,index: number)=>index===i?e.target.value:item.color)):
            paint({...colors,[i]:e.target.value})}/>}
        <button type="button" style={visual&&!n[i]?{background:'transparent',color:ink(visual!.background)}:undefined} data-co-key={legend[i].key} data-bin={i} data-count={legend[i].count} data-active={n[i]}
          title={labelFor(i)} disabled={!legend[i].count}
          onClick={e=>click.select(e,()=>links.onSelect(classes.flatMap((c: number,index: number)=>c===i?[index]:[]),e.shiftKey?'add':'replace'))}>
          <span>{style.unique||style.editCo||style.method?.startsWith('custom:')||method==='unique'||method?.startsWith('custom:')?labelFor(i):
            legendLabel(legendTheme??{},legend[i].label,compact,visual??undefined)}</span><b>{n[i]?n[i]+'/':''}{legend[i].count}</b>
        </button>
        {!compare&&<><button disabled={!j} aria-label="Move category up" onClick={()=>swap(i,order[j-1])}>↑</button>
        <button disabled={j===order.length-1} aria-label="Move category down" onClick={()=>swap(i,order[j+1])}>↓</button></>}
      </div>)}
    </div>
    </Dock>
    {tools?.single&&tools.status&&typeof hover!=='string'&&<MapStatus {...{keys,selected,hover,hovering,t}}
      neighbors={network?.graph?.adjacency}
      idleDetail={tools.derived&&'ID '+keys[coordinateIndex]+' · '+geometryCoordinates(tools.derived,coordinateIndex)}
      value={hover==null?'':[method==='themeless'?'':values?t(format(values[hover])):labelFor(classes[hover]),tools.tree?.coordinates(hover),tools.derived&&geometryCoordinates(tools.derived,hover)].filter(Boolean).join(' · ')}/>}
    {style.cartogram&&tools?.status&&<footer className="cart-status">
      {selected.size.toLocaleString()} / {keys.length.toLocaleString()} {t('selected')}
      {typeof hover==='number'&&Number.isInteger(hover)&&<> · #{hover+1} ({format(values[hover])}, {format(style.values[hover])})</>}
    </footer>}
  </WindowFrame>;
}

// The classic Animation dialog controls the shared selection. It does not
// create a comparison map or require geometry for each animation step.
function Animation({meta,state,query,send,owner,record,onClose}: {
  meta: StatisticalMapMeta;
  state: StatisticalMapState;
  query: RunModel;
  send: (value: LegacyRecord) => void;
  owner: number;
  record: RecordView;
  onClose: () => void;
}){
  const opts=state.savedView?.options;
  const [field,choose]=useState(state.savedView?.fields[0]??'');
  const time=state.theme?.time,group=groupOf(time,field);
  const [lastPeriod,setPeriod]=useState(0);
  const period=group?group.fields.indexOf(field):Math.min(lastPeriod,(time?.labels.length??1)-1);
  const columns=useMemo(()=>periodColumns(meta.fields,time,period),[meta.fields,time,period]);
  const [descending,sort]=useState(opts?.descending??false);
  const [answer,receive]=useState<{settings:typeof settings; result?:StatisticalMapResult | null; error?:string}>();
  const queue=useRef(Promise.resolve()),live=useRef<{query:RunModel;record:RecordView}|null>(undefined);
  live.current={query,record};
  const settings=useMemo(()=>({model:'statmap',method:'movie',x:[field],options:{descending}}),[field,descending]);
  useEffect(()=>{
    if(!field)return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      try{
        const result=await live.current!.query(settings) as StatisticalMapResult;
        if(!stale)receive({settings,result});
      }catch(e){
        if(!stale){receive({settings,error:errorMessage(e)});live.current!.record?.(null,null)}
      }
    });
    return ()=>{stale=true};
  },[settings]);
  const current=answer?.settings===settings?answer:null;
  const selected=new Set<number>(state.selectedSlots||[]);
  const links={onSelect:(slots: number[],mode: string)=>send({owner,phase:'select',slots,mode,base:state.rev})};
  return <div className="stat-view animation" data-study="movie" data-count={selected.size} data-revision={state.rev}
      data-slots={state.probe?JSON.stringify([...selected].sort((a,b)=>a-b)):undefined}>
    <style>{css}</style>
    <Movie result={current?.result!} fields={settings.x} keys={meta.keys} rev={state.rev} showSettings
      movieRevision={state.movieRevision} startPlaying={state.moviePlay} controls={{columns,group,time,period,choose:(f: string)=>{setPeriod(period);choose(f)},sort,onClose,error:current?.error}}
      {...{links,descending,selected,opts,record}}/>
  </div>;
}

function Movie({result,keys,links,fields,descending,selected,rev,opts,record,showSettings,movieRevision,startPlaying,controls}: {
  result: StatisticalMapResult | null;
  keys: string[];
  links: StatisticalMapLinks;
  fields: string[];
  descending: boolean;
  selected: Set<number>;
  rev: number|string;
  opts?:StatisticalMapOpts;
  record: RecordView;
  showSettings: boolean;
  movieRevision: number|string;
  startPlaying?: boolean;
  controls?: StatisticalMapControls;
}){
  const field=fields[0];
  const t=usePlotText();
  const {time,group,period}=controls||{};
  const orderGroup=React.useId();
  // Restoring a paused cursor must leave the project's actual selection intact.
  // Only a live command with a matching revision or a user gesture can brush.
  const [position,seek]=useState<{rank:number; base?:typeof movieRevision; manual?:boolean}>(()=>({rank:opts?.frame??0,base:movieRevision}));
  const [cumulative,accumulate]=useState(opts?.cumulative??true);
  const [playing,play]=useState(!!startPlaying&&movieRevision===rev),[loop,repeat]=useState(opts?.loop??true);
  const [reverse,flip]=useState(opts?.reverse??false);
  const [timing,rate]=useState(()=>opts?.speed?{speed:opts.speed}:{movieSpeed:opts?.movieSpeed??33});
  const delay=timing.speed?1000/timing.speed:movieDelay(timing.movieSpeed??33);
  const speed=timing.movieSpeed??Math.round(100-100*Math.sqrt((delay-50)/950));
  const [cutoff,typeCutoff]=useState('');
  const {order,left}=result||{},count=order?.length||0;
  const frame=Math.min(position?.rank??0,count);
  const request=useMemo(()=>order?movieFrame(order,frame,cumulative):null,
    [order,position,frame,cumulative]);
  const ranks=useMemo(()=>result?movieRanks(result,frame,descending):null,[result,frame,descending]);
  const shown=request&&request.length===selected.size&&request.every((i: number)=>selected.has(i));
  const last=useRef<number[]>(null),pending=useRef<number|string>(null);
  useEffect(()=>{
    // One request per revision. A rapid drag keeps only the latest rank
    // while the shared selection is still applying the previous one.
    if(!request||pending.current===rev)return;
    if(!position.manual&&position.base!==rev){
      if(playing&&!shown)play(false);
      return;
    }
    if(last.current!==request){
      last.current=request;
      if(!shown){
        pending.current=rev;
        links.onSelect(request,'replace');
      }
    }else if(!shown&&playing){
      // A brush in another view takes precedence over the movie timer.
      play(false);
    }
  },[request,shown,rev,links,playing]);
  const show=(rank: number)=>seek({rank,manual:true});
  useEffect(()=>{
    if(!result||(!shown&&position.base!==undefined&&position.base===rev))return;
    const slot=result.order[frame-1];
    record?.(fields,{frame,cumulative,loop,reverse,...timing,descending,showSettings},
      {count,linked:!!shown,playing,selectedCount:selected.size,delayMs:delay,
        ...(group?{group:group.name,period,periodLabel:time!.labels[period!],
          availablePeriods:availablePeriods(group)}:{}),
        ...(count?{minimum:left!.values[order![descending?count-1:0]],maximum:left!.values[order![descending?0:count-1]]}:{}),
        ...(frame?{observation:slot+1,key:keys[slot],value:left!.values[slot],rankRange:ranks,valueLabel:movieLabel(left!.values[slot]),displayValue:displayValue(left!.values[slot])}:{})});
  },[result,ranks,position,frame,cumulative,loop,reverse,timing,descending,showSettings,shown,playing,rev,group,period,time]);
  useEffect(()=>{
    if(!playing||!shown)return;
    const next=nextFrame(frame,count,reverse,loop);
    if(next===null){play(false);return;}
    const timer=setTimeout(()=>show(next),delay);
    return ()=>clearTimeout(timer);
  },[playing,request,shown,frame,count,delay,loop,reverse]);
  if(!order&&!controls)return null;
  const slot=order?.[frame-1]!;
  const change=(action: () => void)=>{
    play(false);
    typeCutoff('');
    if(frame)show(frame);
    action();
  };
  function step(back: boolean){
    play(false);
    show(manualFrame(frame,count,back));
  }
  return <div className="movie-tools">
    {controls&&<div className="animation-field">
      <label>{t('Variable')}
        <select data-stat-field="0" autoFocus value={field} onChange={e=>change(()=>controls.choose(e.target.value))}>
          <option value="" disabled>{t('Select a variable')}</option>
          {controls.columns.map(([f,label])=><option key={f} value={f}>{label}</option>)}
        </select>
      </label>
      {!!time?.groups.length&&<label>{t('Time')}
        <select id="movie-period" disabled={!group} value={period}
          onChange={e=>{
            const next=group?.fields[+e.target.value];
            if(next)change(()=>controls.choose(next));
          }}>
          {time.labels.map((v: string,i: number)=><option value={i} key={i} disabled={!!group&&!group.fields[i]}>
            {group&&!group.fields[i]?v+' · '+t('<placeholder>'):v}
          </option>)}
        </select>
      </label>}
    </div>}
    <form className="movie-seek" onSubmit={e=>{
      e.preventDefault();
      play(false);
      if(result)show(cutoffFrame(result,(e.currentTarget.elements.namedItem("cutoff") as HTMLInputElement).valueAsNumber,descending));
    }}>
      <label htmlFor="movie-cutoff">{controls?t('Cutoff'):field} {descending?'≥':'≤'}</label>
      <input disabled={!count} id="movie-cutoff" name="cutoff" type="number" step="any" required value={cutoff}
        placeholder={t('Cutoff')} title={t('Include ties at six displayed decimals')}
        onChange={e=>typeCutoff(e.target.value)}/>
      <button type="submit" disabled={!count||!cutoff}>{t('Go')}</button>
    </form>
    <output data-frame={frame} data-linked={!!shown} data-record={frame?slot+1:''}
      data-key={frame?keys[slot]:''} data-value={frame?left!.values[slot]:''}>
      {frame?<>{controls&&<span>{t('Rank')} </span>}{frame} / {count}
          {controls&&ranks&&ranks[0]!==ranks[1]&&<span data-tied-ranks="" title={t('Include ties at six displayed decimals')}> ({t('Tied ranks')} {ranks.join('–')})</span>}
          {' · '+t('Observation')+' '+(slot+1)+' · ID '+keys[slot]+' · '}
          {controls?t('Value')+' '+movieLabel(left!.values[slot]):format(left!.values[slot])}</>:
        count?t('Ready')+' · '+count+' '+t('records'):controls?.error?<span role="alert">{controls.error}</span>:
        field?t('Loading…'):t('Observation')+' —     '+t('Value')+' —'}
    </output>
    <div className="animation-range">
      <input disabled={!count} aria-label={t('Observation')} id="movie-frame" type="range" min={0} max={count} value={frame}
        onChange={e=>{play(false);show(+e.target.value);}}/>
      <small className="movie-range">
        <span>{t(descending?'Max':'Min')} {order?movieLabel(left!.values[order![0]]):'—'}</span>
        <span>{t(descending?'Min':'Max')} {order?movieLabel(left!.values[order![count-1]]):'—'}</span>
      </small>
    </div>
    <div className="stat-row">
      <button disabled={!count} id="movie-back" aria-label={t('Step backward')} onClick={()=>step(true)}>◀◀</button>
      <button disabled={!count} id="movie-play" aria-pressed={playing} onClick={()=>{
        // A Play click takes a manual step (including rank zero). Only
        // subsequent timer ticks advance directly between observations.
        if(!playing)show(manualFrame(frame,count,reverse));
        play(!playing);
      }}>{t(playing?'Pause':'Play')}</button>
      <button disabled={!count} id="movie-next" aria-label={t('Step forward')} onClick={()=>step(false)}>▶▶</button>
    </div>
    <label className="animation-speed">{t('Speed')} · {speed} ({Math.round(delay)} {t('ms')})
      <input id="movie-speed" data-delay={delay} aria-label={t('Speed')} type="range" min={0} max={100} value={speed}
        onChange={e=>rate({movieSpeed:+e.target.value})}/>
    </label>
    <div className="movie-modes">
      <label><input id="movie-loop" type="checkbox" checked={loop} onChange={e=>repeat(e.target.checked)}/> {t('Loop')}</label>
      <label><input id="movie-reverse" type="checkbox" checked={reverse} onChange={e=>flip(e.target.checked)}/> {t('Reverse')}</label>
      <label><input id="movie-cumulative" type="checkbox" checked={cumulative} onChange={e=>{accumulate(e.target.checked);if(frame)show(frame);}}/> {t('Cumulative')}</label>
    </div>
    {controls&&<div className="animation-order" role="radiogroup" aria-label={t('Order')}>
      {[false,true].map(d=><label key={String(d)}><input type="radio" name={orderGroup} checked={descending===d}
        value={d?'desc':'asc'} onChange={()=>change(()=>controls.sort(d))}/>{t(d?'Descending order':'Ascending order')}</label>)}
    </div>}
    <button disabled={!count} id="movie-reset" onClick={()=>{play(false);show(0);}}>{t('Reset')}</button>
    {controls&&<button className="animation-close" onClick={controls.onClose}>{t('Close')}</button>}
  </div>;
}

function Tool({record,openSource,kind,state,owner,send,query,onClose,meta,outline}: {
  record: RecordView;
  openSource: (name: string) => void;
  kind: string;
  state: StatisticalMapState;
  owner: number;
  send: (value:LegacyRecord)=>void;
  query: RunModel;
  onClose: () => void;
  meta: StatisticalMapMeta;
  outline: StatisticalMapOutline;
}){
  const t=usePlotText();
  const single=kind==='mapView',movie=kind==='movie',match=kind==='colocation',compare=kind==='compare';
  const columns=match?meta.integer:meta.fields;
  const [sources,choose]=useState(()=>{
    if(state.savedView?.fields.every((f: string)=>columns.includes(f)))return state.savedView!.fields;
    if(single)return [columns.includes(state.x)?state.x:columns[0]||''];
    if(match)return [];
    const initial=['pop','popdens'];
    return initial.map((f,i)=>columns.includes(f)?f:columns[i]||columns[0]||'');
  });
  const opts=state.savedView?.options;
  const clusterSource=opts?.clusterSource&&sources[0]===state.savedView!.fields[0]?opts.clusterSource:undefined;
  const matchIds=clusterSource==='match22'?opts!.matchIds:undefined;
  const star=clusterSource==='dbscan30'&&opts?.star===true;
  const [choosing,setChoosing]=useState(single&&state.facet?.method!=='themeless'&&!state.savedView?.fields.every((f: string)=>columns.includes(f)));
  const [colors,paint]=useState<Record<number,string>>(opts?.colors||{});
  const [setup,setupCo]=useState(match&&!state.savedView);
  const [prim,configurePrim]=useState<PrimSettings|undefined>(()=>opts?.prim??(single&&state.facet?.prim?
    {epsg:workingProjection(state.name,state.activeEpsg),root:0,center:'centroid'}:undefined));
  const [derived,configureDerived]=useState<DerivedSettings|undefined>(()=>opts?.derived??(single&&state.facet?.derived?
    {...state.facet.derived,epsg:workingProjection(state.name,state.activeEpsg),showLayers:true}:undefined));
  const preview=useDerivedGeometry(derived,meta.keys,state.epoch,query);
  const [showSettings,toggleSettings]=useState(opts?.showSettings??(movie||!!prim||!!derived));
  const [co,configureCo]=useState<CoSettings|null>(()=>match?(opts||{coScheme:'unique',coOrder:[],coColors:[],excludeCodes:[]}):null);
  const [secondary,setSecond]=useState(opts?.secondary||''),[bars,showBars]=useState(opts?.bars??false);
  const [descending,desc]=useState(opts?.descending??false),[style,shade]=useState(opts?.style||(single?state.facet?.method||'geoquantile':'box15'));
  const [appearance,changeAppearance]=useState<AppearanceStyle>(opts?.appearance||{});
  // Existing .gda windows without a solver used exact Jenks.
  const [natural,chooseNatural]=useState(opts?.naturalBreaks??(opts?.style==='geojenks'?'exact':'classic'));
  const naturalBreaks=single&&style==='geojenks'?natural:undefined;
  const [legendWidth,setLegendWidth]=useState<number|undefined>(opts?.legendWidth);
  function resizeLegend(width: number,position?: number[]){
    setLegendWidth(width||undefined);
    if(position)placeLegend(position);
  }
  const [legendPosition,placeLegend]=useState<number[]|null>(opts?.legendPosition??null);
  const [legendOrder,setLegendOrder]=useState<number[]|undefined>(opts?.legendOrder);
  const [creating,create]=useState(false);
  const [savingCodes,saveCodes]=useState(false);
  const [categories,setCategories]=useState(opts?.k??state.facet?.k??5);
  const k=single&&variableClasses.includes(style)?categories:undefined;
  function classify(method: string,n=5,solver=naturalBreaks??'classic'){
    if(method==='geojenks')chooseNatural(solver);
    saveCodes(false);setLegendOrder(undefined);setCategories(n);paint({});shade(method);
    changeAppearance((prev: LegacyRecord)=>({...prev,categoryOutlines:undefined}));
    if(['unique','themeless'].includes(method)||method.startsWith('custom:'))change('reference',undefined);
  }
  const time=single||compare?state.theme?.time:undefined;
  const profiles=state.theme?.profiles;
  const [periods,configure]=useState(()=>({sync:opts?.sync??false,syncSecond:opts?.syncSecond??false,
    reference:opts?.reference,secondReference:opts?.secondReference}));
  const change=(key: string,value: string | boolean | undefined)=>configure(p=>({...p,[key]:value}));
  const mapsAtTime=mapPeriods(sources,time,{...periods,style,secondary},profiles);
  const x=mapsAtTime.map((p: StatisticalMapMapsAtTimeItem)=>p.field);
  function select(i: number,field: string){
    const {syncKey,referenceKey,group}=mapsAtTime[i];
    if(!group?.fields.includes(field)){
      paint({});setLegendOrder(undefined);
      changeAppearance((prev: LegacyRecord)=>({...prev,categoryOutlines:undefined}));
      change(referenceKey,undefined);
    }
    change(syncKey,false);
    choose(sources.map((v: string,j: number)=>j===i?field:v));
  }
  const settingsKey=JSON.stringify({model:'statmap',method:kind,x,options:{descending,style,k,
    ...(naturalBreaks==='classic'?{naturalSeed:123456789}:{}),
    ...(match?{excludeCodes:co!.excludeCodes}:{}),
    ...(compare&&secondary?{secondStyle:secondary}:{}),
    ...((compare||single)?{reference:mapsAtTime[0]?.reference,profile:mapsAtTime[0]?.profile,
      secondReference:mapsAtTime[1]?.reference,secondProfile:mapsAtTime[1]?.profile}:{})}});
  // A brush publishes a new theme object. Keep requests stable until a field,
  // a classification or the resolved time period changes.
  const settings=useMemo(()=>JSON.parse(settingsKey),[settingsKey]);
  const [data,display]=useState<StatisticalMapData | null>(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const live=useRef<StatisticalMapLive | null>(undefined),queue=useRef(Promise.resolve());
  live.current={query,send,rev:state.rev};
  const [shape,setShape]=useState(opts?.shape??'rectangle');
  const [shapeStyle,setShapeStyle]=useState(()=>mapShapeStyle(
    opts??(prim?{spanningTree:true,treeColor:'#354c89'}:undefined)
  ) as Parameters<typeof useShapeLayers>[0]['display']);
  const [status,showStatus]=useState(opts?.status??true);
  const [saveSelection,promptSelection]=useState(false);
  const [camera,moveCamera]=useState(opts?.camera??[.5,.5,1]);
  const [ratio,resizeMap]=useState<number | null>(null);
  const [refresh,redraw]=useState(0);
  const [heatStyle,setHeatStyle]=useState(()=>(mapHeatStyle(single?opts:undefined)??mapHeatStyle()) as Parameters<typeof useMatchHeat>[0]['display']);
  const hasLayers=!!state.mapLayers?.some(l=>!l.active&&l.epsg);
  const mapOutline=useMemo(()=>preview.outlines?{...preview.outlines.geographic,
    outlines:preview.outlines.geographic.outlines??outline.outlines}:outline,[preview.outlines,outline]);
  const geographicOverlays=shapeStyle.spanningTree||shapeStyle.meanCenters||shapeStyle.centroids||shapeStyle.thiessen||heatStyle.heatMap;
  const backdrop=useWindowBase({single,outline:mapOutline,workingOutline:preview.outlines?.working,opts,state,queue,live,refresh,
    camera:single?camera:null,ratio,overlays:single&&(derived?hasLayers&&derived.showLayers||geographicOverlays:state.mapLayers?.length>1)});
  const stack=useLisaLayers({geo:derived&&!derived.showLayers?{}:backdrop.layout,split:!single},{epoch:state.epoch,run:query,warn:fail},camera[2],620,500);
  const shapes=useShapeLayers({epoch:state.epoch,geo:backdrop.layout,enabled:single,zoom:camera[2],
    data:{keys:meta.keys,pointsOnly:!outline.outlines,name:state.mapLayers?.find((l: StatisticalMapMapLayerItem)=>l.active)?.name??'Map'},
    run:derived?preview.run:query,display:shapeStyle!,setDisplay:setShapeStyle,prim,derived:preview.data});
  const selected=new Set<number>(state.selectedSlots||[]);
  const tree=usePrimMap(shapes.primData,'projection' in backdrop.layout?backdrop.layout.projection:undefined,
    camera[2],selected,shapeStyle.treeColor,shapeStyle.treeWidth);
  function readField(field: string){
    const read=queue.current.then(()=>live.current!.query({model:'statmap',method:'mapView',x:[field],options:{style:'geoequal',k:2}}));
    queue.current=read.then(()=>{},()=>{});
    return read.then(result=>result.values as number[]);
  }
  const heat=useMatchHeat({data:{keys:meta.keys,fields:columns,readField,points:outline.points,epoch:state.epoch},
    geo:backdrop.layout,result:single&&data?{card:data.classes}:null,display:heatStyle,setDisplay:setHeatStyle,shapes,
    swatch:(i: number)=>colors[i]||data!.legend[i].color});
  const network=useMapGraph({saved:opts?.mapGraph,run:query,epoch:state.epoch,activeWeights:state.activeWeights,
    weightNames:state.weightNames,centers:'locations' in backdrop.layout?backdrop.layout.locations:undefined,selected:state.selectedSlots||[]});
  const graphKey=JSON.stringify(network.summary);
  const codes=useMemo(()=>single&&!(matchIds&&style==='unique')&&style!=='themeless'&&data && data.settings===settings?
    data.classes.map((c: number,i: number)=>data.values[i]==null?null:c+1):null,[data,settings]);
  useEffect(()=>{
    if((compare||single&&backdrop.ready)&&!choosing&&data && data.settings===settings)record?.(x,{...backdrop.options,secondary,bars,descending,style,k,colors,showSettings,appearance,
      ...(single?{...shapeStyle,...heatStyle,prim,derived,camera,shape,status,mapGraph:network.settings,naturalBreaks,legendWidth,legendPosition,legendOrder,clusterSource,star,matchIds}:{}),
      sync:mapsAtTime[0].synced,syncSecond:mapsAtTime[1]?.synced,
      reference:mapsAtTime[0].reference,secondReference:mapsAtTime[1]?.reference},
      {...(single?{shapesReady:(!derived||!!preview.data)&&shapes.ready&&!heat.pending&&!heat.error,shapeError:preview.error||shapes.error||heat.error,
        ...(heatStyle!.heatMap?{heatBandwidth:heat.bandwidth,heatUnit:heatStyle!.heatUnit}:{})}:{}),mapGraph:network.summary,background:backdrop.summary,naturalBreaks,naturalSeed:settings.options.naturalSeed,outputs:codes&&meta.keys.length<=1000?{keys:meta.keys,values:codes}:undefined,maps:(single?[data]:[data.left,data.right]).map((p,i)=>({breaks:p.breaks,counts:p.legend.map((l: StatisticalMapLegendItem)=>l.count),
        ...((i&&secondary||style)==='unique'?{labels:p.legend.map((l: StatisticalMapLegendItem)=>l.label)}:{})}))});
  },[settings,data,bars,colors,appearance,legendWidth,legendPosition,legendOrder,choosing,periods,showSettings,backdrop.summary,network.settings,graphKey,camera,shape,status,prim,derived,preview.data,preview.error,shapeStyle,shapes.ready,shapes.error,heatStyle,heat.bandwidth,heat.pending,heat.error]);
  const coloc=useMemo(()=>match&&data && data.settings===settings?coLegend(data,co!):null,[match,data,settings,co]);
  useEffect(()=>{
    if(!match)return;
    if(!coloc){
      record?.(null,null);
      return;
    }
    const {order,legend}=coloc;
    record?.(x,{...co,showSettings,mapGraph:network.settings},{mapGraph:network.summary,legend:order.map((i: number)=>legend[i]),othersCode:data!.mismatch,
      matches:data!.matches.map((count: number,i: number)=>({code:Number(data!.labels[i]),count})),
      outputs:meta.keys.length<=coLimit?{keys:meta.keys,values:data!.codes}:undefined});
  },[coloc,settings,showSettings,error,network.settings,graphKey]);
  function editCo(order: number[],colors: string[]){
    configureCo({...co!,coOrder:order.map((i: number)=>coloc!.legend[i].key),coColors:order.map((i: number)=>colors[i])});
  }
  const active=useRef(false);
  function emit(phase: string,slots: number[]=[],mode='replace'){
    live.current!.send({owner,phase,slots,mode,base:live.current!.rev});
    active.current=['start','preview'].includes(phase);
  }
  const links={
    shape:single?shape:'rectangle',
    onPreview:(s: number[],m: string)=>emit(active.current?'preview':'start',s,m),
    onSelect:(s: number[],m: string)=>emit(active.current?'finish':'select',s,m),
    onCancel:()=>{if(active.current)emit('cancel');}
  };
  // Serialize rapid changes: desktop allows one outstanding study per window.
  useEffect(()=>{
    let stale=false;
    display(null);fail('');
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      if(choosing||match&&x.length<2)return;
      if((!(single&&style==='themeless')&&x.some((v: string)=>!v))||match&&new Set(x).size!==x.length){fail('Select two or more distinct integer fields.');return;}
      try{
        const next=await live.current!.query(settings) as StatisticalMapData;
        if(settings.options.naturalSeed!=null&&next.breaks.length){
          const ramp=palette('sequential',next.breaks.length+1);
          next.legend=next.legend.map((item: StatisticalMapLegendItem,i: number)=>ramp[i]?{...item,color:ramp[i]}:item);
        }
        if(match&&!next.matches.length)throw Error('No common categories. Choose other variables.');
        if(!stale)display({...(matchIds&&style==='unique'?matchLegend(next,matchIds):next),settings});
      }catch(e){if(!stale){fail(t(errorMessage(e)));if(matchIds)toggleSettings(true)}}
    });
    return ()=>{stale=true;links.onCancel();};
  },[settings,choosing]);
  const layout=backdrop.layout as StatisticalMapLayout;
  const nav=useSvgNavigation(camera,moveCamera,layout,
    ()=>links.onSelect(meta.keys.flatMap((_: unknown,i: number)=>selected.has(i)?[]:[i]),'replace'),
    ()=>redraw(n=>n+1),620,500,'Map tools',true,{layers:stack.buttons,
      basemap:<button type="button" data-map-basemap="" aria-label={t('Base Map')} title={t('Base Map')}
        aria-pressed={backdrop.options?.basemap!=='none'} aria-haspopup="dialog" onClick={backdrop.open}>
        <img src={basemapIcon} alt=""/>
      </button>});
  const fields=['Variable','Compare with'];
  async function saveMatch(field: string){
    if(!coloc||busy)throw Error('Check map options.');
    wait(true);
    try{await query({model:'save_colocation',keys:meta.keys,fields:[{field,values:data!.codes}]})}
    finally{wait(false)}
  }
  const ramp=single&&data&&data.breaks.length<10?data.legend.slice(0,data.breaks.length+1).map((l: LegendSwatch,i: number)=>colors[i]||l.color):[];
  const panels=match?(coloc?[{...data!,legend:coloc.legend,coOrder:coloc.order,editCo}]:[]):
    data?(single?[data]:[data.left,data.right]):[];
  const compact=choosing||(!error&&!!data&&!showSettings);
  const sidebar=useRef<HTMLElement>(null);
  function edit(selector: string){
    toggleSettings(true);
    requestAnimationFrame(()=>sidebar.current?.querySelector<HTMLElement>(selector)?.focus());
  }
  const settingsButton=<button type="button" className="map-settings" aria-expanded={!compact}
    onClick={()=>toggleSettings(compact)}>{compact?(movie?'Map Movie':compare?'Comparison' :t('Map settings')):t('Hide settings')}</button>;
  const tools={t,single,...(single?{stack,shapes,derived:preview.data,centerStroke:derived?.method==='mean'?shapeStyle.meanBorder:undefined,tree:shapes.primData?tree:undefined,heat,status,mode:nav.mode,revision:state.rev,resizeMap,zoom:camera[2]}:{}),...(single||match?{network,pages:{Connectivity:network.page,
    ...(single?{...shapes.pages,'Heat Map':heat.menu,'Selection Shape':<ShapeOptions {...{shape,setShape}}/>}:{})}}:{}),epoch:state.epoch,owner,clusterSource,star,busy,changeAppearance,legendWidth,resizeLegend,legendPosition,placeLegend,appearance:single?{outlines:true,outline:'#657e8a',...appearance}:null,actions:<>
    <button onClick={()=>edit('select,button')}>{movie?'Map Movie':compare?'Comparison':t('Variables')}…</button>
    {single&&<details><summary>{t('Change Current Map Type')}</summary>
      {types.map(type=>'children' in type&&type.children?<details key={type.id}><summary>{t(type.label)}</summary>
        {type.children.map(({id,label,facet}: { id: string; label: string; facet: StatisticalMapFacet })=><button key={id} data-change={id}
          onClick={()=>classify(facet.method,facet.k)}>{t(label)}</button>)}</details>:
        <button key={type.id} onClick={()=>classify(type.facet!.method)}>{t(type.label)}</button>)}
      <details><summary>{t('Custom Breaks')}</summary>
        <button onClick={()=>create(true)}>{t('Create New Custom…')}</button>
        {profiles?.map((p: StatisticalMapProfileItem)=><button key={p.title} onClick={()=>classify('custom:'+p.title)}>{p.title}</button>)}
      </details>
      <button onClick={()=>edit('[aria-label="Map type"]')}>{t('Map settings…')}</button>
    </details>}
    {naturalBreaks&&<label><input type="checkbox" data-natural-classic="" checked={natural==='classic'}
      onChange={e=>classify(style,k,e.target.checked?'classic':'exact')}/>{t('Use classic natural breaks')}</label>}
    {single&&<button data-map-status-toggle="" aria-pressed={status} onClick={()=>showStatus(!status)}>{t('Show Status Bar')}</button>}
    {single&&<button data-map-selection="" onClick={()=>promptSelection(true)}>{t('Save Selection')}</button>}
    {single&&<button disabled={!codes} onClick={()=>saveCodes(true)}>{t('Save Categories…')}</button>}
    {ramp.length>=2&&<button onClick={()=>edit('[data-edit-palette] button')}>{t('Color and Palette…')}</button>}
    {match&&<>
      <button onClick={()=>edit('#co-scheme')}>{t('Set up Co-locations…')}</button>
      <button data-co-results="" disabled={!coloc} onClick={()=>saveCodes(true)}>{t('Save Results…')}</button>
      {openSource&&<details>
        <summary>{t('Open Unique Values Map')}</summary>
        {x.map((f: string)=><button key={f} data-co-source={f} onClick={()=>openSource(f)}>{f}</button>)}
      </details>}
    </>}
    <hr/>
  </>};
  if(setup)return <div className="stat-view" data-study="colocation" data-compact="true">
    <style>{css}</style>
    <CoDialog run={query} integer={columns} close={applied=>applied?setupCo(false):onClose()}
      open={(fields: string[],options: LegacyRecord)=>{configureCo(options as CoSettings);choose(fields)}}/>
  </div>;
  return <div className={derived?'stat-view geometry-view':'stat-view'} data-compact={compact} data-study={kind} data-count={selected.size} data-revision={state.rev}>
    <style>{css}</style>
    {creating&&data&&<MapCategoryDialog {...{state,query,owner,send,data}} field={x[0]} method={style} target="Map"
      close={()=>create(false)} onStore={(definition: StatisticalMapDefinition,field: string)=>{
        create(false);select(0,field);classify('custom:'+definition.title);
      }}/>}
    {savingCodes&&coloc&&<SaveCodes match close={()=>saveCodes(false)} save={saveMatch}/>}
    {savingCodes&&codes&&<SaveCodes close={()=>saveCodes(false)} save={(field: string)=>query({model:'save_map_classes',
      keys:meta.keys,fields:[{field,values:codes}]})}/>}
    {single&&shapes.dialog}
    {single&&heat.dialog}
    {single&&heat.error&&<div className="map-shape-error" role="alert">{heat.error}</div>}
    {single&&shapes.error&&<div className="map-shape-error" role="alert">{shapes.error}</div>}
    {saveSelection&&<StudySelection state={state} run={query} close={()=>promptSelection(false)}/>}
    {single&&backdrop.prompt}
    {backdrop.connection&&<div className="stat-connect">{backdrop.connection}</div>}
    <section data-map-breaks={data&&(compare||single)?JSON.stringify(panels.map(p=>p.breaks)):undefined}>
      {single&&!choosing&&panels.length>0&&nav.toolbar}
      {choosing?<form className="map-fields" onSubmit={e=>{e.preventDefault();setChoosing(false)}}>
      <h2>Variable Settings</h2>
      <strong>{style.startsWith('custom:')?style.slice(7):types.find(t=>t.id==='map-'+style)?.label}{k?' · '+k:''}</strong>
      <label htmlFor="map145-variable">First Variable (X)</label>
      <select id="map145-variable" aria-label="Map variable" size={12} autoFocus value={x[0]} onChange={e=>select(0,e.target.value)}
        onDoubleClick={()=>setChoosing(false)}>{columns.map((field: string)=><option key={field}>{field}</option>)}</select>
      <MapPeriod period={mapsAtTime[0]} index={0} time={time} change={change} select={f=>select(0,f)}/>
      <button type="submit" className="primary" disabled={!x[0]}>OK</button> <button type="button" onClick={onClose}>Cancel</button>
    </form>:derived&&!preview.data?<span role={preview.error?'alert':'status'}>{preview.error||'Calculating geometry…'}</span>:panels.length?panels.map((p,i)=>i===1&&!(compare&&bars)?
      <LinkedStat key="second" role="second" title={mapsAtTime[i].label} keys={meta.keys} layout={layout as StatisticalMapLayout}
        style={p} method={compare?(secondary||style):null}/>:<Panel key={i+JSON.stringify(settings)+bars+refresh}
      navigation={single?nav.bind:undefined} navigationOverlay={single?nav.overlay:undefined} bars={compare&&i===1&&bars} sharedColors={single?[colors,paint]:undefined} method={compare||single?(i&&secondary||style):null} title={match?x.join(' ∩ '):style==='themeless'?(derived?t(derivedTitle(derived.method)):prim&&shapeStyle.spanningTree?t(geometry.tree.label):'Themeless Map'):mapsAtTime[i].label}
      legendOrder={single&&legendOrder?.length===p.legend.length?legendOrder:undefined}
      changeOrder={single?setLegendOrder:undefined}
      backdrop={backdrop} tools={i===0?tools:undefined} settingsButton={i===0&&settingsButton} style={p} compare={compare} values={p.values} {...{layout,selected,links}} keys={meta.keys}/>):
      <span role="status">{t(match&&x.length<2?'Select at least two integer variables.':error?'Check map options.':'Preparing map…')}</span>}</section>
    <aside ref={sidebar} hidden={compact}>
      <h2>{t(single?'Map settings':match?'Co-location Settings':maps[kind as keyof typeof maps])}</h2><small>{state.name} · {selected.size} {t('selected')}</small>
      <fieldset disabled={busy}>
        {!match&&!choosing&&x.map((value: string,i)=><React.Fragment key={i}>
          <label>{fields[i]||'Variable '+(i+1)}
            <select data-stat-field={i} value={value} onChange={e=>select(i,e.target.value)}>
              {columns.map((c: string)=><option key={c}>{c}</option>)}
            </select>
          </label>
          <MapPeriod period={mapsAtTime[i]} index={i} time={time} change={change} select={f=>select(i,f)}/>
        </React.Fragment>)}
        {single&&<label>Map type<select aria-label="Map type" value={style} onChange={e=>classify(e.target.value)}>
          <Choices profiles={profiles} single/>
        </select></label>}
        {naturalBreaks&&<label>{t('Natural breaks algorithm')}
          <select value={natural} onChange={e=>classify(style,k,e.target.value)}>
            <option value="classic">{t('Classic GeoDa')}</option>
            <option value="exact">{t('Exact Jenks')}</option>
          </select></label>}
        {k&&<label>Categories<select aria-label="Categories" value={k} onChange={e=>classify(style,+e.target.value)}>
          {counts.map(n=><option key={n}>{n}</option>)}
        </select></label>}
        {ramp.length>=2&&<div data-edit-palette="">Palette
          <PalettePicker embedded colors={ramp} onChange={next=>paint({...next})}/>
        </div>}
        {derived&&<GeometrySettings settings={derived} configure={configureDerived} preview={preview} name={state.name}
          epoch={state.epoch} hasLayers={hasLayers} select={slots=>links.onSelect(slots,'replace')}/>}
        {prim&&<PrimSettingsPanel settings={prim} configure={configurePrim} tree={tree} selected={state.selectedSlots||[]}
          select={slots=>links.onSelect(slots,'replace')} layer={state.name} visible={shapeStyle.spanningTree}
          style={patch=>setShapeStyle(prev=>({...prev,...patch}))}/>}
        {compare&&data&&<MapComparison result={data} onSelect={links.onSelect} {...{x,profiles,selected,style,shade,secondary,setSecond,bars,showBars}}/>}
        {match&&<>
          <CoFields {...{columns,x,co:co!,configureCo,data,coloc,editCo}} choose={next=>{display(null);choose(next)}}/>
          <button className="primary" disabled={!coloc} id="colocation-save" onClick={()=>saveCodes(true)}>{t('Save Results…')}</button>
        </>}
        {movie&&<><label>Order<select id="movie-order" value={descending?'desc':'asc'} onChange={e=>desc(e.target.value==='desc')}>
          <option value="asc">Ascending</option><option value="desc">Descending</option>
        </select></label>
        <Movie result={data && data.settings===settings?data:null} keys={meta.keys} fields={x} rev={state.rev} movieRevision={state.movieRevision}
          {...{links,descending,selected,opts,record,showSettings}}/></>}
        {error&&<div role="alert">{error}</div>}
        <button onClick={onClose}>{t('Close')}</button>
      </fieldset>
    </aside>
  </div>;
}

export function SaveCodes({save,close,match=false,output}: {
  save: (field: string) => void;
  close: () => void;
  match?: boolean;
  output?: StatisticalMapOutput;
}){
  const choice=match?'Coloc Indices':output?.label;
  const t=usePlotText(),[include,check]=useState(true);
  const title=output?.title??t(match?'Save Results: Co-locations':'Save Categories');
  const ref=useRef<HTMLDialogElement>(null);
  const [field,setField]=useState(output?.field??(match?coField:'CATEGORIES')),[error,fail]=useState(''),[busy,wait]=useState(false);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog ref={ref} aria-label={title} data-save-codes="" onCancel={e=>busy?e.preventDefault():close()}>
    <style>{`
dialog[data-save-codes]{padding:18px;border:1px solid #b8cad8;border-radius:10px;width:min(330px,78vw);color:inherit}
dialog[data-save-codes]::backdrop{background:#142f4938}
dialog[data-save-codes] form{display:grid;gap:14px}
dialog[data-save-codes] h3{margin:0}
dialog[data-save-codes] footer{display:flex;justify-content:flex-end;gap:8px}
dialog[data-save-codes] form{padding:0;border:0;background:transparent}
dialog[data-save-codes] input[type=checkbox]{width:auto;min-height:0;margin:0}
`}</style>
    <form onSubmit={async e=>{
      e.preventDefault();
      if(busy||!include||!field.trim())return;
      wait(true);
      try{await save(field.trim());close()}catch(err){fail(t(errorMessage(err)));wait(false)}
    }}>
      <h3>{title}</h3>
      {choice&&<label><input type="checkbox" checked={include} disabled={busy}
        onChange={e=>check(e.target.checked)}/> {t(choice)}</label>}
      <label>{t(choice?'Variable Name':'New variable name')}
        <input autoFocus disabled={busy||!include} value={field} onChange={e=>{setField(e.target.value);fail('')}}/>
      </label>
      {!choice&&<p>{t('Categories start at 1. Missing values stay empty.')}</p>}
      {error&&<p role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={busy} onClick={close}>{t(choice?'Close':'Cancel')}</button>
        <button className="primary" type="submit" disabled={busy||!include||!field.trim()}>{t('OK')}</button>
      </footer>
    </form>
  </dialog>;
}

export function StatMap(props: StatisticalMapProps){
  const [info,load]=useState<StatisticalMapInfo | null>(null),[error,fail]=useState('');
  const {kind,query}=props;
  const animation=kind==='movie'&&props.state.savedView?.fields.length!==2;
  useEffect(()=>{
    let stale=false;
    async function open(){
      const request=(method: string)=>query({model:'statmap',method});
      const meta=await request('metadata') as CartogramMeta;
      if(stale)return;
      const outline=kind==='cartogram'||animation?null:await request('outlines') as StatisticalMapOutline;
      if(!stale)load({meta,outline});
    }
    open().catch(e=>{if(!stale)fail(e.message);});
    return ()=>{stale=true;};
  },[kind,props.state.epoch,animation]);
  if(error)return <div role="alert">{error} <button onClick={props.onClose}>Close</button></div>;
  if(info&&animation)return <Animation {...props as Omit<React.ComponentProps<typeof Animation>,'meta'>} meta={info.meta}/>;
  if(info&&kind==='cartogram')return <Cartogram {...props as Omit<React.ComponentProps<typeof Cartogram>,'meta'|'Panel'|'sharedStyle'>} meta={info.meta} Panel={Panel} sharedStyle={css}/>;
  return info?<Tool {...props as React.ComponentProps<typeof Tool>} {...info} outline={info.outline!}/>:<p role="status">Loading map variables…</p>;
}

export const css=`
.stat-view{height:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(228px,24%);background:#f6f9fc;color:#163551;font:13px system-ui;font-variant-numeric:tabular-nums}
.stat-view .derived-settings fieldset{margin:0;border-top:1px solid #889aaa55;padding-top:12px;gap:10px}
.stat-view .derived-settings legend{font-weight:650;padding-right:8px}
.stat-view .derived-settings .projection-picker{min-width:0}
.stat-view .prim-settings{display:grid;gap:10px;border-top:1px solid #889aaa55;padding-top:12px;min-width:0}
.stat-view .prim-settings .projection-picker{min-width:0}
.stat-view .prim-settings input[type=color]{height:31px;padding:2px}
.stat-view .prim-settings button{flex:1}
.stat-view .map-period{margin-top:-4px;display:grid;gap:8px;padding:10px;background:#e7f0f5;border-radius:6px}
.stat-view .map-period label{min-width:0;overflow-wrap:anywhere}
.stat-view .map-fields{margin:auto;background:white;border-radius:10px;padding:18px;width:min(340px,90%)}
.stat-view .map-fields select{margin:12px 0}
.stat-view .map-fields option{padding:4px}
.stat-view section{display:flex;gap:1px;background:#d6e1eb;min-height:0}
.stat-panel{display:grid;grid-template-rows:auto minmax(0,1fr) auto;flex:1;min-width:0;background:white}
.stat-view[data-study=mapView] .stat-panel:has(>.map-status){grid-template-rows:auto minmax(0,1fr) auto}
.stat-view[data-study=mapView] .map-status{grid-column:1/-1;grid-row:3;display:flex;align-items:center;gap:14px;padding:5px 10px;border-top:1px solid #889aaa55;font-size:12px;white-space:nowrap;overflow:hidden}
.map-status>span{flex:none}
.map-status .pan-tip{margin-left:auto;font-size:11px}
.stat-view[data-study=mapView] .map-status{container-type:inline-size}
@container (max-width:390px){.map-status .pan-tip{display:none}}
.map-status>[data-map-hover]{flex:1;overflow:hidden;text-overflow:ellipsis}
.stat-panel .map-hover{overflow:hidden;text-overflow:ellipsis;max-width:30%}
.stat-panel svg{width:100%;height:100%;cursor:crosshair}
.stat-view button,.stat-view select,.stat-view input:not([type=checkbox],[type=color],[type=range]){border-radius:6px;font:inherit;color:inherit;background:white;border:1px solid #b8cad8;padding:6px 8px;cursor:pointer}
.stat-view input,.stat-view select{box-sizing:border-box;min-width:0;max-width:100%;accent-color:#006f72}
.stat-view button:enabled:hover{background:#e5f3f3;color:#005a60}
.stat-view button:disabled{opacity:.48;cursor:default}
.stat-view input:not([type=checkbox]),.stat-view select{display:block;margin-top:4px;width:100%}
.stat-view aside{padding:14px;border-left:1px solid #d6e1eb;overflow:auto}
.stat-view h2{font-size:17px;margin:0 0 4px}
.stat-view p{font-size:14px;margin:0;font-weight:650}
.stat-view [role=alert]{color:#912f1e}
.stat-view small{font-size:12px;color:#4c6881;line-height:1.5}
.stat-view fieldset,.movie-tools{min-width:0;border:none;padding:0;display:grid;gap:12px;align-content:start;margin:14px 0 0}
.movie-range,.movie-modes{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap}
.movie-range{margin-top:3px}
.movie-seek{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;align-items:end}
.movie-seek label{grid-column:1/-1;font-weight:600;overflow-wrap:anywhere}
.stat-view .movie-seek input[type=number]{box-sizing:border-box;min-width:0;margin:0;padding:5px;border:1px solid #bccfda;border-radius:5px}
.movie-modes label{display:flex;align-items:center;gap:2px;cursor:pointer}
.movie-tools{border-top:1px solid #d6e1eb;margin:0;padding-top:14px}
.stat-view output{padding:9px;color:#005e60;background:#ddf1f0;border-radius:5px;font-weight:600}
.stat-row{display:flex;gap:6px}
.stat-row>*{flex:1}
.stat-view #movie-play,.stat-view .primary{background:#006a70;color:white}
.stat-view.animation{display:block;box-sizing:border-box;background:white;overflow:auto;padding:16px 18px;container-type:inline-size}
.animation .movie-tools{display:grid;grid-template-columns:1fr auto auto;grid-template-areas:
 "variable variable variable" "readout readout readout" "range range range" "transport speed speed"
 "modes modes modes" "order order order" "cutoff reset close";
 align-items:center;gap:9px 10px;padding:0;border:0}
.animation-field{grid-area:variable;display:flex;align-items:center;gap:14px;font-weight:600}
.animation-field label{display:flex;align-items:center;gap:8px;min-width:0}
.animation-field label:first-child{flex:1}
.animation .animation-field select{flex:1;min-width:0;margin:0}
.animation output{grid-area:readout;line-height:1.4;font-variant-numeric:tabular-nums;text-align:center;overflow-wrap:anywhere;white-space:pre-wrap}
.animation .animation-range{grid-area:range}
.animation .stat-row{grid-area:transport}
.animation .animation-speed{grid-area:speed}
.animation .movie-modes{grid-area:modes}
.animation-order{grid-area:order;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px}
.animation-order label{display:flex;align-items:center;gap:5px}
.stat-view.animation input[type=radio]{width:auto;margin:0;padding:0}
.animation .movie-seek{grid-area:cutoff;display:flex;align-items:center;min-width:0}
.animation .movie-seek label{max-width:42%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.animation .movie-seek input{flex:1}
.animation #movie-reset{grid-area:reset}
.animation-close{grid-area:close}
@container (max-width:400px){
 .animation .movie-tools{grid-template-columns:1fr 1fr;grid-template-areas:
 "variable variable" "readout readout" "range range" "transport transport" "speed speed"
 "modes modes" "order order" "cutoff cutoff" "reset close"}
}
.stat-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));padding:9px;gap:5px;overflow:auto;max-height:152px;border-top:1px solid #dae3eb}
.stat-legend>div{display:flex;gap:2px;align-items:center;min-width:0}
.stat-legend button{border:none;font-size:12px;padding:3px;white-space:nowrap}
.stat-legend button[data-bin]{display:flex;gap:6px;justify-content:space-between;flex:1;min-width:0}
.stat-legend button[data-bin] span{overflow:hidden;text-overflow:ellipsis}
.stat-legend button[data-active]:not([data-active="0"]){background:#ffead8;color:#944216}
.stat-legend button:disabled{opacity:.34}
.stat-legend input[type=color]{height:16px;width:16px;flex:none;margin:0;border:0;border-radius:3px;cursor:pointer;padding:0}
.stat-legend input[type=color]::-webkit-color-swatch-wrapper{opacity:0}
.stat-view:is([data-study=mapView],[data-study=colocation],[data-study=cartogram]){container:singlemap / inline-size;position:relative}
.stat-view[data-compact=true]{grid-template-columns:minmax(0,1fr)}
.stat-view[data-study=mapView] .nm-save{margin:0;display:grid;gap:12px}
.stat-view[data-study=mapView] .nm-save label{display:flex;align-items:center;gap:8px;justify-content:space-between}
.stat-view[data-study=mapView] .nm-save input[type=text]{min-width:0;width:130px}
.stat-view[data-study=mapView] .xp-row{display:flex;gap:8px;justify-content:end}
.stat-view[data-study=mapView] .map-shape-error{position:absolute;z-index:4;bottom:25px;left:10px;padding:6px;background:Canvas;color:CanvasText}
.stat-view[data-study=mapView]>section{flex-direction:column;min-width:0}
.stat-view[data-study=mapView] .stat-panel{min-height:0}
.stat-view[data-study=mapView] .cart-tools{display:flex;gap:3px;padding:3px 7px;background:#f7fafc;flex:none;overflow-x:auto}
.stat-view[data-study=mapView] .cart-tools button{display:grid;place-items:center;padding:2px;border:1px solid transparent;background:transparent}
.stat-view[data-study=mapView] .cart-tools img{width:22px;height:22px}
.stat-view[data-study=mapView] .cart-tools button:is(:nth-child(2),:nth-child(4),:nth-child(8)){margin-right:7px}
.stat-view[data-study=mapView] .cart-tools button[aria-pressed=true]{border-color:#52918d;background:#ddf3ef}
.stat-view .stat-connect{position:absolute;bottom:0;left:0;max-width:100%;background:white;z-index:1}
.stat-view:has(.stat-connect){padding-bottom:26px;box-sizing:border-box}
.stat-view button.map-settings{font-size:12px;padding:4px 8px}
@container singlemap (width < 580px){
  .stat-view aside{position:absolute;right:0;top:55px;bottom:0;width:min(242px,86%);background:#f6f9fc;
    box-shadow:-4px 6px 15px #1635511a}
  .stat-view .map-fields{z-index:1}
  .stat-view:has(.map-fields) aside{display:none}
  .stat-panel header{padding:8px}
}
.stat-view[data-study=colocation] .lisa-actions summary{cursor:pointer;padding:7px 10px}
.stat-view[data-study=colocation] [data-co-source]{padding-left:24px}
.stat-view[data-study=colocation][data-compact=false]{grid-template-columns:minmax(0,1fr) auto}
@container singlemap (min-width:580px){
  .stat-view[data-study=colocation] aside{box-sizing:border-box;width:clamp(254px,30cqw,315px)}
}
.stat-view[data-study=colocation] fieldset{gap:9px;margin-top:10px}
.stat-view[data-study=colocation] .variable-picker{margin:0}
.stat-view[data-study=colocation] .vp-list{max-height:clamp(110px,20vh,180px)}

.stat-view:is([data-study=mapView],[data-study=colocation],[data-study=cartogram]) .stat-legend>div:not(:hover,:focus-within) button[aria-label^="Move category"]{position:absolute;clip-path:inset(100%);pointer-events:none}
@container singlemap (min-width: 900px) {
  .stat-panel{grid-template-columns:clamp(162px,21cqw,222px) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
  .stat-panel header{grid-column:1/-1;border-bottom:1px solid #dae3eb}
  .stat-panel svg{grid-column:2;grid-row:2}
  .stat-panel .stat-legend{grid-column:1;grid-row:2;align-content:start;max-height:none;border-top:none;
    grid-template-columns:minmax(0,1fr);border-right:1px solid #dae3eb;padding:14px 10px;gap:6px}
  .stat-panel .stat-legend button[data-bin] span{white-space:normal;text-align:left;overflow-wrap:anywhere}
}
`;
