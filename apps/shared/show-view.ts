import {classicSpec} from './classicRegression.ts';
import {methods,analysisSpec} from './analysisViews.ts';
import {populationFloor,partitions,partitionSpec} from './clusterViews.ts';
import {filterParams,lisaPartition} from './local-inference.ts';
import {conditionalRequest,multiRequest} from './plot-options.ts';
import {mapLayout} from './geometry-layout.ts';
import {quantileKinds,joinKinds,matchPlan,localMaps,viewState,multiKinds,conditionalNames} from './view-state.ts';
import {palette} from './map-palette.ts';
import {cartStyle} from './cartogram.ts';
import {coLegend} from './colocation.ts';
import {cutoffFrame,manualFrame} from './statistical-maps.ts';
import {regionKinds,regionSpec} from './regionalViews.ts';
import {moranKinds,moranSpec,scatterOnly} from './moranViews.ts';
import {pairSlider,pairKinds,pairSpec} from './pairViews.ts';
import {analyses} from './workspace-tools.ts';
import {buildView} from './build-view.ts';
import {record,type Run,type Context,type StudyWindow,type Row,waitFor,checkNetwork} from './workspace-host.ts';
import type {WindowRecipe} from './layer-views.ts';
import type {ViewInput,ViewOptions} from './build-view.ts';
import {oneOf,finite} from './guards.ts';
export async function showView(context:Context,args:ViewInput,prior?:StudyWindow){
  const {host,initial,query,windows,current}=context;
  const {epoch,theme}=initial;
  const read=async<T extends object=Row>(spec:Row)=>record<T>(await host.query(epoch,spec),String(spec.model));
  let recipe=args;
  if(args.boundPercent!==undefined){
    const field=args.boundField??prior?.options.boundField;
    if(!['azp','maxp'].includes(args.kind??prior?.kind??'')||initial.rows>1000||
        !(args.boundPercent>0&&args.boundPercent<=100)||args.bound!==undefined||args.minRegionSize!==undefined||
        !field||!initial.theme.columns.includes(field))
      throw Error('Choose a positive AZP or max-p boundPercent and a bound field without bound or minRegionSize.');
    const values=[];
    for(let offset=0;offset<initial.rows;offset+=200){
      const page=await query({fields:[field],offset,limit:200});
      values.push(...page.rows.map(row=>row.values[0]));
    }
    const {boundPercent,...rest}=args;
    if(values.length!==initial.rows||!values.every(finite)||values.some(v=>v<0))
      throw Error('Use nonnegative, complete values with a positive finite total.');
    const bound=populationFloor(values,boundPercent);
    if(!finite(bound)||bound<=0)
      throw Error('Use nonnegative, complete values with a positive finite total.');
    recipe={...rest,bound,minRegionSize:1};
  }
  let distanceBounds;
  if(args.distancePosition!==undefined){
    const {distancePosition, ...rest}=recipe;
    if(!pairKinds.includes(rest.kind??prior?.kind??'')||rest.half!==undefined||rest.cutoff!==undefined)
      throw Error('Use distancePosition only on a distance plot without half or cutoff.');
    const {options}=buildView({...rest,half:false,cutoff:0},prior,initial);
    distanceBounds=await read<Parameters<typeof pairSlider>[1]>({model:'weights22',options:{action:'distance',
      params:{metric:options.metric,fields:options.coordinates}}});
    current();
    const slider=pairSlider(initial.rows,distanceBounds,{diagonal:!!options.diagonal,position:args.distancePosition});
    if(!slider||slider.cutoff<=0)throw Error('Choose a larger distance position.');
    recipe={...rest,half:false,cutoff:slider.cutoff};
  }
  if(args.isolatePolicy!==undefined){
    if(!moranKinds.includes(recipe.kind??prior?.kind??''))throw Error('Use isolatePolicy with a global Moran plot.');
    const {isolatePolicy,...rest}=recipe;
    recipe=rest;
  }
  const requested=buildView(recipe,prior,initial);
  const standalone=scatterOnly(requested);
  const validated=standalone?viewState(standalone.kind,standalone.fields,standalone.options):requested;
  if(!validated)throw Error('Invalid view.');
  const next:WindowRecipe&{options:ViewOptions}=validated;
  // Validate expensive or fallible computations before replacing a working
  // window. A rejected recipe leaves the previous display intact.
  const network=next.options.mapGraph;
  if(network)await checkNetwork(context,network);
  if(oneOf(next.kind,['mapView','compare'])){
    for(const [i,field] of next.fields.entries()){
      const style=i&&next.options.secondary||next.options.style;
      if(style!=='unique')continue;
      const unique=await read<{breaks:number[]}>({model:'statmap',method:'mapView',x:[field],options:{style}});
      current();
      if(args.preset)next.options.colors={...palette(args.preset,unique.breaks.length+1)};
    }
  }
  if(next.kind==='cartogram'){
    const {cartColors,cartOrder,linkedMap}=next.options;
    const first=await read<{color:{legend:unknown[]}}>({model:'statmap',method:'cartogram',x:next.fields,options:{...cartStyle(next.options as Parameters<typeof cartStyle>[0],theme.profiles),iterations:1}});
    current();
    if([cartColors,cartOrder].some(a=>a?.length&&a.length!==first.color.legend.length))
      throw Error('Match the current Circle Color legend length');
    if(linkedMap){
      await host.query(epoch,{model:'statmap',method:'outlines'});
      current();
    }
  }
  if(next.kind==='colocation'){
    const {excludeCodes}=next.options;
    const data=await read<Parameters<typeof coLegend>[0]&{matches:unknown[]}>({model:'statmap',method:'colocation',x:next.fields,options:{excludeCodes}});
    current();
    if(!data.matches.length)throw Error('No common categories. Choose other variables.');
    coLegend(data,next.options as Parameters<typeof coLegend>[1],true);
  }
  let movieRevision;
  if(next.kind==='movie'){
    const {descending}=next.options;
    const result=await read<Parameters<typeof cutoffFrame>[0]>({model:'statmap',method:'movie',x:next.fields,options:{descending}});
    current();
    if(args.cutoff!==undefined)next.options.frame=cutoffFrame(result,args.cutoff,!!descending);
    const action=args.movieAction;
    if(action){
      if(!prior)throw Error('Refresh the movie window');
      const live=windows().find(w=>w.id===prior.id);
      if(!live?.ready||typeof live.options?.frame!=='number'||live.version!==prior.version)throw Error('Refresh the movie window');
      const {frame,reverse}=live.options;
      next.options.frame=action==='pause'?frame:action==='reset'?0:
        manualFrame(frame,result.order.length,action==='stepBack'||action==='play'&&!!reverse);
    }
    if(next.options.frame!=null&&next.options.frame>result.order.length)throw Error('Movie frame exceeds non-missing observations');
    if(args.revision!==undefined){
      movieRevision=(await query({})).revision;
      if(movieRevision!==args.revision)throw Error('Stale selection revision. Refresh geoda_workspace_state.');
    }
  }
  if(multiKinds.includes(next.kind)){
    // Visibility is a saved preference. Only request a graph when one exists.
    const options=next.kind==='3d'&&!initial.project?.activeWeights&&!initial.hasAnalysis
      ?{...next.options,neighbors:false}:next.options;
    await host.query(epoch,multiRequest(next.kind,next.fields,options as Parameters<typeof multiRequest>[2],theme.profiles||[]));
    current();
  }
  if(next.kind==='conditional'){
    await host.query(epoch,conditionalRequest(conditionalNames(next),next.options as Parameters<typeof conditionalRequest>[1],theme.profiles||[]));
    current();
  }
  if(next.kind==='HISTOGRAM'&&!theme.columns.includes(next.fields[0]!)){
    await host.query(epoch,{model:'distribution',options:{method:'unique',field:next.fields[0]}});
    current();
  }
  if(next.kind==='matrix'){
    const {standard,lowess,span,iterations,delta}=next.options;
    const request=(options:Row)=>host.query(epoch,{model:'matrix',x:next.fields,options});
    await request({operation:'fit',standard,selected:[]});
    current();
    if(lowess)await request({operation:'smooth',span,iterations,delta});
    current();
  }
  let lisaRun:Run|undefined;
  if(next.kind==='regression'){
    const spec=classicSpec(next as Parameters<typeof classicSpec>[0]);
    const signature=JSON.stringify([epoch,spec]),cached=prior&&host.lisaRun(prior.id);
    const fit=record<{isolateSlots?:number[]}>(cached?.signature===signature?cached.result.fit:await host.query(epoch,spec));
    current();
    lisaRun={signature,result:{fit}};
  }
  if(pairKinds.includes(next.kind)){
    const spec=pairSpec(next);
    const signature=JSON.stringify([epoch,spec]),cached=prior&&host.lisaRun(prior.id);
    const fit=record<{isolateSlots?:number[]}>(cached?.signature===signature?cached.result.fit:await host.query(epoch,spec));
    current();
    lisaRun={signature,result:{fit:distanceBounds?{...fit,distanceBounds}:fit}};
  }
  if(moranKinds.includes(next.kind)){
    const spec=moranSpec(next,initial.selectedSlots??[],true);
    const signature=JSON.stringify([epoch,spec]),cached=prior&&host.lisaRun(prior.id);
    const fit=record<{isolateSlots?:number[]}>(cached?.signature===signature?cached.result.fit:await host.query(epoch,spec));
    current();
    if(args.isolatePolicy==='reject'&&fit.isolateSlots?.length)
      throw Error('Moran scatter plot excludes '+fit.isolateSlots.length+' isolates. Use isolatePolicy exclude to continue.');
    // Native selection indices may only become available after the first
    // study subscribes. Check the mask again when the renderer mounts.
    lisaRun={signature,result:{fit:{...fit,selectionMask:spec.options.params.selected.join()}}};
  }
  if(methods.includes(next.kind)){
    const fit=await host.query(epoch,analysisSpec(next));
    current();
    lisaRun={result:{fit}};
  }
  if(analyses.includes(next.kind)){
    const {kind,fields:x,options:o}=next;
    const {k,treeOrientation,hierarchyPage,shape,background,...options}=o;
    const spec=regionKinds.includes(kind)?regionSpec(next):partitions.includes(kind)?partitionSpec(next as Parameters<typeof partitionSpec>[0]):kind==='ward'?{model:'ward',x,k,options}:
      {model:'cluster_tool',method:'density30',x,options:{
        method:kind==='heat30'?'heat':kind==='hdbscan30'?'hdbscan':o.method,
        distance:o.distance,transform:o.transform,
        ...(o.radius!==''&&o.radius!=null?{radius:o.radius}:{}),
        ...Object.fromEntries(['minPts','minSize','allowSingle','selection','alpha','legacyScores','tieOrder','epsg','coreField']
          .filter(k=>o[k]!=null).map(k=>[k,o[k]])),...(o.source==='mds'?{mds:true}:{})}};
    const fit=await host.query(epoch,spec);
    current();
    if(regionKinds.includes(kind)||partitions.includes(kind)||kind==='ward'||kind==='dbscan30'||kind==='hdbscan30')lisaRun={result:{fit}};
  }
  if(oneOf(next.kind,['mapView','neighborMatch'])&&next.options.heatMap&&initial.rows>10000)throw Error('Heat Map supports up to 10000 points.');
  if(next.kind==='mapView'){
    const {meanCenters,centroids,spanningTree,thiessen,heatMap,appearance,basemap}=next.options;
    if(initial.rows>50000&&(meanCenters||centroids||spanningTree)||initial.rows>4096&&thiessen)
      throw Error('Too many records for this geometry overlay.');
    if(thiessen||heatMap||appearance?.boundary||basemap==='maplibre'){
      const outline=await read<Parameters<typeof mapLayout>[0]>({model:'statmap',method:'outlines'});
      current();
      if(!outline.outlines&&appearance?.boundary)throw Error('Show Map Boundary requires polygons.');
      if(outline.outlines&&(thiessen||heatMap))throw Error('Heat Map and Thiessen Polygons require points.');
      if(basemap==='maplibre'){
        const extent=mapLayout(outline,true).extent,t=Math.PI/8;
        if(!extent||extent.length!==4)throw Error('Invalid map extent');
        const [x,y,w,h]=extent as [number,number,number,number];
        if(x< -t||x+w>t||y< -4*t||y+h> -t)throw Error('Invalid extent for the offline Western Europe tiles');
      }
    }
  }
  if(oneOf(next.kind,['mapView','neighborMatch'])){
    if(next.options.heatMap&&next.options.coreField){
      for(let offset=0;offset<initial.rows;offset+=200){
        const {rows}=await query({fields:[next.options.coreField],offset,limit:200});
        if(rows.some(({values:[v]})=>!finite(v)||v<0))throw Error('Select a complete, nonnegative core distance variable.');
      }
    }
  }
  // Preflight the Rust calculation once. Send that result to the renderer,
  // never to a saved project. Display edits reuse the permutation sample.
  if(next.kind==='neighborMatch'){
    const plan=matchPlan(next.fields,next.options);
    const previous=prior&&host.lisaRun(prior.id);
    const signature=JSON.stringify([epoch,plan.match]),comparison=JSON.stringify([epoch,plan.geary]);
    async function compute(action:string,params:Row){
      const result=await host.query(epoch,{model:'weights22',options:{action,name:'',params}});
      current();
      return result;
    }
    const match=previous?.signature===signature?previous.result.match:await compute('neighborMatch',plan.match);
    if(next.options.matchKeys?.length){
      const keys=new Set(record<{keys:string[]}>(match).keys);
      if(next.options.matchKeys.some(k=>!keys.has(k)))throw Error('Unknown row in reference selection');
    }
    const geary=!plan.geary?null:previous?.comparison===comparison?previous.result.geary:await compute('lisa',plan.geary);
    let tree;
    if(next.options.heatMap||next.options.thiessen){
      tree=previous?.result.tree??await host.query(epoch,{model:'geometry',method:'tree',options:{epsg:4326,precise:true,trace:true}});
      current();
      if(record(tree).areas)throw Error('Heat Map and Thiessen Polygons require points.');
    }
    lisaRun={signature,comparison,result:{match,geary,tree}};
  }
  if(localMaps.includes(next.kind)){
    const {weights,seed,ranges,permutations,threshold}=next.options;
    const params:Row={kind:next.kind,fields:next.fields,seed,ranges,permutations};
    if(quantileKinds.includes(next.kind)){
      params.quantiles=next.options.quantiles;
      params.noColocation=next.options.noColocation;
    }
    if(joinKinds.includes(next.kind))params.upperTail=next.options.upperTail;
    if(oneOf(next.kind,['getis','getisStar']))params.standard=next.options.rowStandardized;
    if(next.kind==='medianLocal')params.medianAxes=next.options.separateMedians?'separate':'legacy';
    if(weights==='@knn'){
      const {neighborCount:k,metric,epsg}=next.options;
      params.knn={k,metric,epsg};
    }
    const cached=prior&&host.lisaRun(prior.id);
    const run=(action:string,params:Row)=>host.query(epoch,{model:'weights22',options:{action,name:weights==='@knn'?'':weights,params}});
    async function calculate(args:Row,previous?:Run|null):Promise<Run&{signature:string}>{
      const signature=JSON.stringify([epoch,weights,args]);
      if(threshold===undefined)throw Error('Missing LISA threshold.');
      const result=record<Parameters<typeof filterParams>[0]&{inference:Row}>(previous?.signature===signature?previous.result:await run('lisa',{...args,alpha:threshold}));
      current();
      if(result.inference.alpha!==threshold){
        const inference=await run('lisaFilter',filterParams(result,threshold));
        current();
        return {signature,result:{...result,inference}};
      }
      return {signature,result};
    }
    const {signature,result}=await calculate(params,cached);
    const {compareKind,compareField,medianAxes,compareStandard}=next.options;
    const reverse=compareKind==='reverse';
    const paired=compareKind?await calculate({...params,kind:reverse?'localBi':compareKind,
      fields:reverse?next.fields.slice().reverse():[compareField,next.options.compareSecond].filter(Boolean),
      medianAxes,standard:compareStandard},cached?.paired):null;
    const partition=await lisaPartition(next.options as Parameters<typeof lisaPartition>[0],spec=>read(spec),theme.profiles,theme.columns);
    current();
    lisaRun={signature,paired,result:{...result,partition,paired:paired?.result}};
  }
  const target=host.show(next,prior?.id,args.online===true,lisaRun,movieRevision,args.movieAction==='play');
  const view=await waitFor(()=>{
    const v=windows().find(v=>v.id===target.id);
    if(!v?.ready||v.version!==target.version)return;
    if(network&&v.summary?.mapGraph?.error)throw Error(v.summary.mapGraph.error);
    return (!network||v.summary?.mapGraph?.ready)&&v;
  });
  if(movieRevision!==undefined&&!view.summary?.linked)
    throw Error('Selection changed during movie seek. Refresh geoda_workspace_state.');
  return {epoch,view};
}
