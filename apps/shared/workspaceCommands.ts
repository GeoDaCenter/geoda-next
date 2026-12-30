import {joinResult,mergeResult,stackResult} from './preview-response.ts';
type FieldFormat=Parameters<typeof dbfRange>[0]&{digits?:number|null|undefined;style?:string|undefined};
type Catalog={tables:{name:string;rows:number;spatial:boolean;columns:{name:string;type:string}[]}[]};
type LayerPreview={name:string;rows:number;preview:{keys:string[];label:string;group:unknown;value:unknown;extra?:unknown[]}[]};
import {pcaReportFile} from './pca-report.ts';
import {details as projectDetails,projectName} from './project-files.ts';
import {parseCRS as parseExportCRS} from './export-crs.ts';
import {dbfRange,validSeparators,displayValue} from './variable-format.ts';
import httpPolicy from './http-timeout.json' with {type:'json'};
import {sourceEndpoint} from './source-request.ts';
import {saveColumns} from './classicRegression.ts';
import {methods,rateKinds} from './analysisViews.ts';
import {clusterMapKinds,clusterKinds,clusterPage} from './clusterViews.ts';
import {histogramClick} from './histogramClick.ts';
import {gridProblem} from './shape-input.ts';
import {embeddingRequest} from './embeddingWeights.ts';
import {weightsCommand} from './weightsCommand.ts';
import {timeGaps,prepareTime,fileContent} from './time-export.ts';
import {lisaPeriods} from './periods.ts';
import {inferenceAction} from './local-inference.ts';
import {shapePreset,shapeFields,tableFormats} from './geometry-outputs.ts';
import {gwt,mapLayout} from './geometry-layout.ts';
import {cubeFields,quantileKinds,joinKinds,localMaps,viewFields,viewState,styles,multiKinds,onlineThemes} from './view-state.ts';
import {categoryScene,svg as imageSvg} from './map-image.ts';
import {categoryHistogram,request as categoryRequest,seed as seedCategory,fresh as categoryDraft,referencePeriods,equalRange} from './category-draft.ts';
import {calculatorSpec,saveRates} from './rateCalculations.ts';
import {containsCenter,bounds as orderedBounds} from './rectangle.ts';
import {circleBrush,circleLayout,cartogramHits} from './statistical-maps.ts';
import {outlineOptions} from './map-frame.ts';
import {coLimit,coField} from './colocation.ts';
import {reviewText,textEdit} from './recode.ts';
import {seriesEdit,seriesReview} from './replacement.ts';
import {operations,dates,groupedCalculation} from './calculator-operations.ts';
import {selectionEdit} from './SelectionForm.ts';
import {outputNames} from './dbf-fields.ts';
import {mergePreview,include as mergeFields} from './merge-plan.ts';
import {toolPreview} from './table-preview.ts';
import {availablePeriods,groupOf,periodDelay,playbackStep} from './periods.ts';
import {indicatorFields,validationReportFile} from './indicatorViews.ts';
import {compareTreeCuts,counterpartTree} from './tree-comparison.ts';
import {treeKinds,writeTree} from './regionalViews.ts';
import {scatterStyle,moranColumns,moranKinds,moranSpec} from './moranViews.ts';
import {pairCsv,pairKinds} from './pairViews.ts';
import samples from './samples.json' with {type:'json'};
import {classicSamples,practiceSamples} from './sample-menu.ts';
import {layeredFiles,workspaceTools} from './workspace-tools.ts';
import {checkInput} from './command-schema.ts';
import {mapStyles,patchGraph} from './build-view.ts';
import {synced} from './workspace-windows.ts';
import {type WorkspaceHost,type EmptyHost,type Row,type Page,type StudyWindow,checkNetwork,record,waitFor} from './workspace-host.ts';
import type {WorkspaceArgs} from './workspace-tools.ts';
import {showView} from './show-view.ts';
export {describeWindow,recordWindow} from './workspace-windows.ts';
export {checkInput};
export {buildView} from './build-view.ts';
export {workspaceTools,selectionAlphaSchema} from './workspace-tools.ts';
import {oneOf,isInteger} from './guards.ts';
async function gridReference(args:WorkspaceArgs<'geoda_create_grid'>,host:EmptyHost|WorkspaceHost,empty:boolean){
  const {epoch,name,referenceLayer:layer,rows=2,columns=2,saveAs:format,createProject}=args;
  if(args.bounds||args.epsg||!name.trim()||name.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(name+layer))
    throw Error('Choose a reference layer and a grid name without paths or explicit bounds.');
  const problem=gridProblem(rows,columns,null);
  if(problem)throw Error(problem);
  const preset={reference:{layer,rows,columns},filename:name.trim(),format,createProject};
  if(empty&&'emptyGrid' in host)await host.emptyGrid(preset);
  else if('tableTool' in host)await host.tableTool({type:'grid-reference',...preset});
  return {epoch,referenceLayer:layer,rows:rows*columns,awaitingInput:true};
}
export async function workspaceCommand(command:string,input:unknown,bridge:WorkspaceHost|EmptyHost):Promise<unknown>{
  const [name,args]=checkInput(workspaceTools,command,input);
  const initial=bridge.state();
  if(initial&&'empty' in initial){
    const host=bridge as EmptyHost;
    if(name==='geoda_workspace_state'){
      if(args.revision!=null)throw Error('No selection in an empty workspace.');
      if(args.epoch!==undefined&&args.epoch!=='empty')throw Error('Stale workspace epoch. The project is closed.');
      return {empty:true,epoch:'empty',windows:[],layers:[],samples:Object.keys(classicSamples),practiceSamples:Object.keys(practiceSamples)};
    }
    if(name==='geoda_create_grid'){
      const {epoch,bounds,epsg,rows=2,columns=2,name:filename,saveAs:format,createProject}=args;
      if(epoch==='empty'&&args.referenceLayer)return gridReference(args,host,true);
      if(epoch!=='empty'||!bounds||!epsg||!format)throw Error('Provide bounds, EPSG and saveAs in the empty workspace.');
      if(!filename.trim()||filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename))throw Error('Choose a file name without a path.');
      parseExportCRS(String(epsg));
      const problem=gridProblem(rows,columns,bounds,epsg);
      if(problem)throw Error(problem);
      await host.emptyGrid({shape:{kind:'grid',rows,columns,epsg,bounds},filename:filename.trim(),format,createProject});
      return {epoch,format,rows:rows*columns,awaitingInput:true};
    }
    if(name==='geoda_connect_source'){
      const {source,address,version='2.0.0',layer}=args;
      const timeout=args.timeoutSeconds;
      if(timeout!==undefined&&(!oneOf(source,['geojson','wfs'])||!isInteger(timeout)||timeout<0||timeout>httpPolicy.maxSeconds))
        throw Error('Invalid web source timeout');
      const metadata=source==='database'&&args.driver==='postgis'&&oneOf(layer,['geometry_columns','spatial_ref_sys']);
      const folder=source==='file'&&layeredFiles.includes(args.format??'');
      if((args.driver&&source!=='database')||(args.format&&source!=='file')||(address&&!oneOf(source,['wfs','geojson']))||
         (args.version&&source!=='wfs')||(layer&&!folder&&!metadata&&!(source==='wfs'&&address)))throw Error('Check data source parameters');
      if(address)sourceEndpoint({address,version,...(layer!==undefined&&{layer}),action:source==='geojson'?'geojson':layer?'features':'catalog'});
      await host.connectSource({...args});
      return {source,...(args.showSamples!==undefined&&{showSamples:args.showSamples}),...(timeout!==undefined&&{timeoutSeconds:timeout}),...(args.driver&&{driver:args.driver}),...(args.format&&{format:args.format}),opened:true,awaitingInput:true};
    }
    if(name==='geoda_open_sample'&&Object.hasOwn(samples,args.name)){
      const epoch=await host.openSample(args.name);
      return {epoch,name:args.name};
    }
    throw Error('Open a listed sample or a project first');
  }
  if(name==='geoda_open_sample'||name==='geoda_connect_source')throw Error('Close the current project first');
  if(!initial||args.epoch!==undefined&&initial.epoch!==args.epoch)throw Error('Stale workspace epoch. Refresh geoda_workspace_state.');
  const host=bridge as WorkspaceHost;
  const {epoch,theme}=initial;
  const current=()=>{
    const s=host.state();
    if(!s||s.epoch!==epoch)throw Error('Workspace changed during '+name+' from '+epoch+' to '+(s?s.epoch:'busy'));
    return s;
  };
  const model=async<T extends object=Row>(spec:Row)=>record<T>(await host.query(epoch,spec),String(spec.model));
  const image=async<T extends object=Row>(spec:Row)=>record<T>(await host.lisaMap(spec),'map');
  const windows=(layout?:boolean)=>{current();return host.windows(layout)};
  const query=async(params:Row,version=epoch):Promise<Page>=>{
    const r=await host.query(version,{model:'workspace',...params});
    const now=host.state();
    if(!now||now.epoch!==version)throw Error('Workspace changed during '+name+' read from '+version+' to '+(now?now.epoch:'busy'));
    return {epoch:version,...record<Row>(r)} as Page;
  };
  if(name==='geoda_workspace_state'){
    if(args.revision!=null&&!args.epoch)throw Error('Supply epoch with a selection revision.');
    const {rows,fields,offset,...stats}=await query({});
    const s=current();
    // Brushing changes the selection without advancing the layer epoch.
    // Never attach fresh windows to row keys read before a new brush.
    if(args.revision!=null&&String(stats.revision)!==args.revision)
      throw Error('Stale selection revision for epoch '+epoch+': expected '+args.revision+', read '+stats.revision);
    if(s.rev!=null&&String(stats.revision)!==String(s.rev))
      throw Error('Selection changed during workspace read for epoch '+epoch+' from '+stats.revision+' to '+s.rev);
    const layers=s.project?.layers?.map(({name,active,rows,visible,selected},index)=>({
      index,name,active,rows,visible,selectedCount:active?stats.selectedCount:selected,layerId:epoch+'@'+(s.project.viewIds?.[index]??index)}));
    return {...stats,windows:windows(args.layout).map(w=>w.summary?.revision!=null&&String(w.summary.revision)!==String(stats.revision)
      ?{...w,ready:false,summary:undefined}:w),layers,weightNames:s.project?.weightNames??[],activeWeights:s.project?.activeWeights??null,time:s.theme.time||null,mapStyles:['themeless',...mapStyles(s.theme)],
      undo:s.project?.tableUndo?.label,redo:s.project?.tableRedo?.label};
  }
  if(name==='geoda_custom_breaks'){
    const {action,title,period,source,k=5}=args;
    if((args.image&&action!=='preview')||(args.background&&!args.image))throw Error('Use image and background only for preview images.');
    const selecting=action==='select';
    if(selecting?args.revision===undefined||!args.mode||!args.categories:('revision' in args||'mode' in args||'categories' in args))
      throw Error('Supply categories, revision and mode only with select');
    const group=groupOf(initial.theme.time,args.field);
    const field=period===undefined?args.field:group?.fields[period];
    if(!field)throw Error('Choose an existing period for a grouped variable');
    if(args.allPeriods&&(!group||source!=='geoequal'))throw Error('Choose Equal Intervals for a grouped variable.');
    if(args.naturalBreaks!=null&&source!=='geojenks')throw Error('Use naturalBreaks with geojenks');
    const naturalBreaks=source==='geojenks'?args.naturalBreaks??'classic':undefined;
    let definition,derivation;
    if(source){
      if(['breaks','colors','labels','boundary'].some(key=>key in args))
        throw Error('Use a classification source or fixed breaks, not both');
      const draft={...categoryDraft(initial.theme,'new'),title,field,k,source,...(naturalBreaks&&{naturalBreaks})};
      const options:Row=categoryRequest(draft);
      if(args.allPeriods)options.periods=referencePeriods(group!);
      if(naturalBreaks)derivation={naturalBreaks,naturalSeed:options.naturalSeed};
      const result=await model<Parameters<typeof seedCategory>[1]>({model:'category_preview',options});
      current();
      const seeded=seedCategory(draft,result);
      if(args.allPeriods){
        if(!result.periodRange)throw Error('Missing period range.');
        derivation={periodRange:result.periodRange};
        Object.assign(seeded,equalRange(seeded,result.periodRange.map(String)));
      }
      definition=categoryRequest(seeded).definition;
    }else{
      const {breaks,colors,labels,boundary='mixed'}=args;
      if(!breaks||!colors||colors.length!==breaks.length+1||args.k!==undefined)
        throw Error('Supply a source and optional k or fixed breaks and one color per category');
      definition={title,breaks,colors,labels,boundary};
    }
    if(!definition)throw Error('Missing classification.');
    const {colors}=definition;
    const style='custom:'+title;
    const preview=await model<{keys:string[];classes:number[];range:number[];
      theme:{legend:{color:string;count:number}[]}}>({model:'category_preview',
      options:{method:style,k:colors.length,field,definition}});
    current();
    if(action==='create'){
      await host.categories(epoch,{action:'store',definition});
      current();
    }
    const histogram=categoryHistogram(preview.theme.legend,preview.range,definition.breaks);
    let selection;
    if(args.image){
      const counts=histogram.counts.map(()=>0);
      const selected=new Set();
      let revision;
      for(let offset=0;offset<initial.rows;offset+=200){
        const page=await query({selectedOnly:true,offset,limit:200});
        if(offset&&page.revision!==revision)throw Error('Selection changed during preview.');
        revision=page.revision;
        for(const row of page.rows)selected.add(row.key);
        if(selected.size>=page.selectedCount)break;
      }
      preview.keys.forEach((key,i)=>{
        const c=preview.classes[i];
        if(selected.has(key)&&c!==undefined&&c>=0&&c<counts.length)counts[c]!++;
      });
      const {width,height,body}=categoryScene(histogram,preview.theme.legend,counts,field,args.background);
      selection={revision,selectedCounts:counts,svg:imageSvg(width,height,body,300)};
    }
    if(selecting&&args.categories){
      const classes=new Set(args.categories.map(n=>n-1));
      if(classes.size!==args.categories.length||args.categories.some(n=>n>histogram.counts.length))
        throw Error('Choose distinct numeric categories from this preview');
      const keys=preview.keys.filter((_,i)=>classes.has(preview.classes[i]!));
      await host.select(epoch,{base:args.revision,mode:args.mode,keys});
      const {revision,selectedCount}=await query({});
      selection={revision,selectedCount,matched:keys.length};
    }
    return {epoch,field,style,definition,histogram,...selection,...derivation,...(group?{group:group.name,period:group.fields.indexOf(field),
      availablePeriods:availablePeriods(group)}:{}),created:action==='create',legend:preview.theme.legend};
  }
  if(name==='geoda_weights')return weightsCommand(args,host,current);
  type GroupArgs={op?:string;field?:string;resultGroup?:string;confirm?:string;offset?:number;limit?:number;weightId?:string};
  const calculateGroup=async(args:GroupArgs,options:Parameters<typeof groupedCalculation>[2])=>{
      const {resultGroup,field,confirm,offset=0,limit=100}=args;
      const time=initial.theme.time,group=time?.groups.find(g=>g.name===resultGroup);
      if(!group||field||args.weightId!=null||options.integer!=null||confirm!=null&&
        (confirm!==resultGroup||args.limit!=null||args.offset!=null))throw Error('Choose one existing time group and confirm it only when writing all periods.');
      const spec=groupedCalculation(time,group,options);
      const {targets}=spec;
      const result=await model<Parameters<typeof seriesReview>[2]>({model:'calculator',options:spec});
      current();
      const {keys,columns}=result;
      if(keys.length!==initial.rows)throw Error('Incomplete calculation');
      const review=seriesReview(group,time,result);
      const info={op:args.op??options.op,resultGroup,fields:targets,labels:time.labels.filter((_,i)=>group.fields[i]),
        total:keys.length,changed:review.changed,integerFields:columns.filter(c=>c.integer).map(c=>c.field),seed:options.seed};
      if(confirm==null)return {epoch,...info,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({
        key,values:columns.map(c=>c.values[offset+i]),before:columns.map(c=>c.before[offset+i])}))};
      if(JSON.stringify(current().theme.time?.groups)!==JSON.stringify(time.groups))throw Error('Time groups changed. Refresh the preview.');
      const next=await host.edit(epoch,seriesEdit(keys,columns,review,confirm));
      if(!next||next===epoch)throw Error('No table change confirmed');
      return {epoch:next,...info};
  }
  if(name==='geoda_rate_calculate'){
    const {kind:op,fields:[x,y],rateScale:scale,weightsName:name}=args;
    if(initial.rows>1000||x===y||![x,y].every(f=>initial.theme.columns.includes(f)||
      args.resultGroup&&initial.theme.time?.groups.some(g=>g.name===f)))
      throw Error('Use two distinct numeric fields with up to 1000 rows');
    if(name&&!oneOf(op,['spatialrate','spatialeb']))throw Error('Only spatial rates use weights');
    if(!name?.trim()&&oneOf(op,['spatialrate','spatialeb']))throw Error('Choose spatial weights');
    if(oneOf(op,['risk','ebstandard'])&&scale!=null&&scale!==1)throw Error('This method has no scale factor');
    if(args.field&&('offset' in args||'limit' in args))throw Error('Save all rows without paging');
    if(args.resultGroup!=null||args.confirm!=null)return calculateGroup(args,{op,x,y,scale,name});
    const {keys,values}=await model<{keys:string[];values:(number|null)[]}>(calculatorSpec({op,x,y,scale,name}));
    current();
    if(keys.length!==initial.rows)throw Error('Incomplete rate results');
    const {fields}=saveRates(args.field??'preview',keys,values,true);
    if(!args.field){
      const {offset=0,limit=50}=args;
      return {epoch,total:keys.length,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({key,value:values[offset+i]}))};
    }
    const {columns}=await query({});
    const field=fields[0]!.field;
    if(columns.some(c=>c.toLowerCase()===field.toLowerCase()))throw Error('Choose a new field name');
    const next=await host.edit(epoch,{keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,rows:keys.length};
  }
  if(name==='geoda_spatial_lag'){
    const {x,standard,median,diagonal,binary,field,weightId,offset=0,limit=100}=args;
    const weights=args.weightsName??initial.project?.activeWeights;
    if(median&&(diagonal||standard||binary))throw Error('Median excludes the diagonal and does not use weight values');
    if(field&&weightId!=null||field&&(args.offset!=null||args.limit!=null))throw Error('Save a full column or inspect a preview.');
    if(args.resultGroup!=null||args.confirm!=null)return calculateGroup(args,{op:'lag',x,name:weights,standard,median,diagonal,binary});
    const spec=calculatorSpec({op:'lag',x,name:weights,standard,median,diagonal,binary});
    if(weightId!=null){
      const detail=await model<{terms:unknown[]}>({...spec,options:{...spec.options,action:'lagdetail',weightId}});
      current();
      const {terms,...info}=detail;
      return {epoch,weights,...info,total:terms.length,offset,terms:terms.slice(offset,offset+limit)};
    }
    const {keys,values}=await model<{keys:string[];values:(number|null)[]}>(spec);
    current();
    if(keys.length!==initial.rows||keys.length!==values.length)throw Error('Incomplete spatial lag');
    if(!field)return {epoch,weights,total:keys.length,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({key,value:values[i+offset]}))};
    const next=await host.edit(epoch,{variable:{action:'add',name:field,format:{kind:'number'},position:'first',initial:{keys,values}}});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,weights,field,total:keys.length,missing:values.filter(v=>v==null).length};
  }
  if(name==='geoda_calculator'){
    const {epoch,field,resultGroup,confirm,offset=0,limit=100,...inputs}=args;
    const options:Parameters<typeof groupedCalculation>[2]={...inputs};
    if(field&&(args.offset!=null||args.limit!=null))throw Error('Page only a preview');
    const pair=Object.hasOwn(operations.bivariate,options.op);
    if(pair){
      if((options.y==null)===(options.b==null))throw Error('Supply y or b');
      options.y??=options.b!;
      delete options.b;
    }
    if(pair||Object.hasOwn(operations.univariate,options.op)){
      if((options.x==null)===(options.a==null))throw Error('Supply x or a');
      options.x??=options.a!;
      delete options.a;
      options.method=options.op;
      options.op=pair?'bivariate':'univariate';
    }
    const random=options.op==='normal'||options.op==='uniform';
    if(!random&&(options.stream!=null||options.integer!=null))throw Error('Choose a random operation first.');
    if(options.op==='normal'){
      options.mean??=0;
      options.deviation??=1;
    }
    if(resultGroup!=null||confirm!=null)return calculateGroup(args,options);
    const {keys,values}=await model<{keys:string[];values:(number|null)[]}>({model:'calculator',options});
    current();
    if(keys.length!==initial.rows||values.length!==keys.length)throw Error('Incomplete calculation');
    const calendar=args.op==='date';
    const missing=calendar?values.filter(v=>v==null).length:0;
    const summary={op:args.op,total:keys.length,...random?{stream:options.stream??'classic',integer:!!options.integer}:{},...calendar?{part:options.part,missing}:{},...options.seed!=null?{seed:options.seed}:{}};
    if(!field)return {epoch,...summary,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({key,value:values[i+offset]}))};
    if(calendar&&missing===keys.length)throw Error('No dates recognized. Check the variable and input format.');
    const next=await host.edit(epoch,{variable:{action:'add',name:field,format:{kind:calendar||options.integer?'integer':'number'},position:'first',initial:{keys,values}}});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,...summary};
  }
  if(name==='geoda_selection_save'){
    const pinned=args.connectivityId===undefined?null:windows().find(v=>v.id===args.connectivityId);
    if(args.connectivityId!==undefined&&(args.neighborWeights!==undefined||pinned?.kind!=='weights22'||!pinned.ready||typeof pinned.options?.weightsName!=='string'||!pinned.options.weightsName))
      throw Error('Choose a single ready connectivity window or active weights.');
    const matrix=pinned?.options?.weightsName;
    const neighborWeights=typeof matrix==='string'?{matrix}:args.neighborWeights;
    const variable=selectionEdit({...args,...(neighborWeights!==undefined&&{neighborWeights})});
    const preview=neighborWeights===undefined?null:await query({model:'weights22',
      options:{action:'selectionCount',name:neighborWeights,base:args.revision}});
    if(pinned&&!windows().some(v=>v.id===pinned.id&&v.ready&&v.version===pinned.version&&v.options?.weightsName===matrix))
      throw Error('Connectivity window changed. Read again.');
    const next=await host.edit(epoch,{variable});
    if(!next||next===epoch)throw Error('No table change confirmed');
    const {columns,revision,selectedCount,rowCount}=await query({},next);
    const index=columns.indexOf(args.field);
    if(index<0)throw Error('Field unavailable after edit');
    const included=preview?.included??selectedCount;
    const written=(args.selected===undefined?0:included)+(args.unselected===undefined?0:rowCount-included);
    return {epoch:next,field:args.field,index,revision,selectedCount,written,...preview&&{included}};
  }
  if(name==='geoda_spatial_select'&&args.id!=null){
    const view=windows().find(w=>w.id===args.id);
    if(view?.kind!=='mapView'||!view.ready)throw Error('Choose a ready independent map.');
    const [x,y,u,v]=args.bounds;
    if(x===u&&y===v){
      const {keys,matched}=await image<{keys:string[];matched:number}>({id:view.id,map:'mapPick',revision:args.revision,point:[x*620,y*500],shift:args.shift});
      if(!windows().some(w=>w.id===view.id&&w.ready&&w.version===view.version))throw Error('Map changed. Read again.');
      await host.select(epoch,{base:args.revision,mode:args.shift?'toggle':'replace',keys});
      const {revision,selectedCount,selectedKeys}=await query({});
      return {epoch,id:args.id,matched,revision,selectedCount,selectedKeys};
    }
    const a=[x*620,y*500],b=[u*620,v*500];
    const region=args.shape==='rectangle'?orderedBounds(a,b):[...a,...b];
    const {keys}=await model<{keys:string[]}>({model:'statmap',method:'metadata'});
    const outline=await model<Parameters<typeof mapLayout>[0]>({model:'statmap',method:'outlines'});
    const projected=(view.options?.basemap??'none')!=='none'||initial.project.layers.length>1;
    const {locations}=mapLayout(outline,projected);
    if(locations.length!==keys.length||!windows().some(w=>w.id===view.id&&w.ready&&w.version===view.version))
      throw Error('Map changed. Read again.');
    const hits=keys.filter((_,i)=>containsCenter(region,locations[i]!,args.shape));
    await host.select(epoch,{base:args.revision,mode:args.shift?'add':'replace',keys:hits});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,id:args.id,matched:hits.length,revision,selectedCount,selectedKeys};
  }
  if(name==='geoda_selection_tool'||name==='geoda_spatial_select'){
    const {epoch,revision:base,...input}=args;
    const options=name==='geoda_selection_tool'?input:{
      mode:'spatial',shape:args.shape,bounds:args.bounds,operation:args.shift?'add':'replace'
    };
    const summary=record(await host.selectionFilter({epoch,base,options}));
    const {revision,selectedCount,selectedKeys}=await query({});
    if(revision!==summary.revision||selectedCount!==summary.total)throw Error('Selection changed. Refresh geoda_workspace_state.');
    return {epoch,...summary,selectedCount,selectedKeys};
  }
  if(name==='geoda_selection'){
    const {revision:base,mode,keys}=args;
    if(new Set(keys).size!==keys.length)throw Error('Use distinct row keys');
    await host.select(epoch,{base,mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys};
  }
  if(name==='geoda_basemap_settings'){
    const p=initial.project;
    if(!p.layers.some(l=>l.epsg))throw Error('Choose a spatial layer.');
    if(args.mode==='transparency'&&!(p.background&&p.coverage))throw Error('Choose a basemap first.');
    await host.basemapSettings(args.mode==='transparency');
    return {epoch,opened:true};
  }
  if(name==='geoda_layer_settings'){
    await host.layerSettings();
    return {epoch,opened:true};
  }
  if(name==='geoda_layer_add'){
    if(initial.project.layers.length>=20)throw Error('Up to 20 layers.');
    const {name:sample,format,layer}=args;
    if((sample&&format)||(layer&&!layeredFiles.includes(format??'')))throw Error('Choose a sample or a file format with an optional supported layer');
    const entry=format?{source:'file',format,...(layer&&{layer})}:{};
    const next=await host.addMapLayer(sample,entry);
    if(!sample)return {epoch,...entry,awaitingInput:true};
    const state=host.state();
    if(!next||!state||state.epoch!==next||state.project.layers.length!==initial.project.layers.length+1)
      throw Error('Layer stack changed. Refresh geoda_workspace_state.');
    return {epoch:next,layers:state.project.layers.map(({name,rows,active},index)=>({name,rows,active,index}))};
  }
  if(name==='geoda_layer_activate'){
    const {index,layerId}=args;
    const layer=initial.project?.layers?.[index];
    if(!layer||layerId!==epoch+'@'+(initial.project.viewIds?.[index]??index))
      throw Error('Stale layer. Refresh geoda_workspace_state.');
    const expected=layer.name;
    const activated=async(version:string)=>{
      const result={epoch:version,index,name:expected};
      if(!args.snapshot)return result;
      const s=host.state();
      if(s?.epoch!==version)throw Error('Target layer changed before snapshot');
      const workspace=record<{layers:{active:boolean;name:string}[]}>(await workspaceCommand('geoda_workspace_state',{epoch:version},host));
      if(workspace.epoch!==version||!workspace.layers?.[index]?.active||
         workspace.layers[index].name!==expected||host.state()?.epoch!==version)
        throw Error('Target layer changed during snapshot');
      return {...result,workspace};
    }
    if(layer.active)return activated(epoch);
    const next=await host.edit(epoch,{action:'activate',index,value:null});
    const after=host.state();
    const active=after?.project?.layers?.[index];
    if(!next||next===epoch||after?.epoch!==next||!active?.active||active.name!==expected)
      throw Error('Workspace changed. Refresh geoda_workspace_state.');
    return activated(next);
  }
  if(name==='geoda_project_info'){
    const info=await host.query(epoch,{model:'project_info',sourceBounds:true});
    current();
    return {epoch,...projectDetails(info,host.projectFiles?.())};
  }
  if(name==='geoda_save_project'){
    const filename=projectName(args.filename??host.projectFiles?.().projectFile??'Project');
    if(!filename)throw Error('Enter a project name without a path.');
    await host.promptProject(filename);
    return {epoch,filename,awaitingInput:true};
  }
  if(name==='geoda_save_as'){
    const {selectedOnly=false,createProject=false,filename,coordinates=false,epsg}=args;
    const {records,sourceEpsg,selected}=await model<{records:number;sourceEpsg:number;selected:number}>({model:'project_info'});
    current();
    const format=args.format??(sourceEpsg?'geojson':'csv');
    if(selectedOnly&&!selected)throw Error('Please select features first.');
    if(filename!==undefined&&(!filename.trim()||filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename)||new TextEncoder().encode(filename).length>200))
      throw Error('Choose a file name without a path, up to 200 bytes.');
    if(!sourceEpsg&&(!tableFormats.includes(format)||epsg!=null)||coordinates&&(!sourceEpsg||format!=='csv'))
      throw Error('Choose a compatible export format.');
    if(epsg!=null){
      if(!coordinates&&!oneOf(format,['postgis','shp','gpkg','gml','arrow','parquet','sqlite','tab','mif','gdb']))throw Error('This format does not accept an EPSG code.');
      parseExportCRS(String(epsg));
    }
    if(args.csvt!==undefined&&(format!=='csv'||typeof args.csvt!=='boolean'))throw Error('Only CSV accepts a boolean csvt option.');
    if(args.dbfAliases){
      if(!oneOf(format,['shp','dbf']))throw Error('Only DBF or Shapefile accepts dbfAliases');
      outputNames((await query({})).columns,args.dbfAliases);
    }
    await host.tableTool({type:'save-as',...args,format,selectedOnly});
    return {epoch,format,selectedOnly,rows:selectedOnly?selected:records,createProject,awaitingInput:true};
  }
  if(name==='geoda_table_show'){
    if(args.separators){
      const {decimal,thousands}=args.separators;
      if((decimal===undefined)!==(thousands===undefined))throw Error('Choose both separators.');
      const preset=decimal!==undefined&&thousands!==undefined?{decimal,thousands}:null;
      if(preset&&!validSeparators(preset))throw Error('Choose different decimal and thousands separators.');
      await host.tableTool({type:'separators',preset});
      current();
      return {epoch,awaitingInput:true,preview:preset?displayValue(1234.56,{style:'plain',digits:2},preset):null};
    }
    const visible=await host.showTable();
    current();
    if(!visible)throw Error('Table did not open');
    return {epoch,visible};
  }
  if(name==='geoda_geometry'){
    const {method,offset=0,limit=50,saveAs,filename,createProject}=args;
    const write=['xField','yField','duplicateField'].some(k=>k in args);
    if(method==='tree'?(write||saveAs||initial.rows>4096):'idField' in args)
      throw Error('Only tree accepts idField. Read up to 4096 sites without writing fields.');
    if((write||saveAs)&&('offset' in args||'limit' in args)||write&&saveAs||!saveAs&&(filename||createProject!==undefined))
      throw Error('Choose one geometry operation: read, write columns, or export.');
    const result=await model<Omit<Parameters<typeof gwt>[0],'edges'>&{keys:string[];duplicates:number[];rings?:number[][][];
      edges:[number,number,number][]}>({model:'geometry',method,options:{epsg:4326,precise:true}});
    current();
    const {points,keys,duplicates,rings}=result;
    if(keys.length!==initial.rows||points.length!==keys.length)throw Error('Incomplete geometry');
    if(method==='tree'){
      const identifiers=result.identifiers.map(([id])=>id);
      const edges=result.edges.slice(offset,offset+limit);
      const rows=edges.map(([a,b,distance])=>({from:keys[a],to:keys[b],distance}));
      const page:Row={epoch,method,epsg:4326,identifiers,total:result.edges.length,offset,rows};
      if(args.idField){
        const layer=initial.project.layers.find(l=>l.active)?.name??'Layer';
        const lines=gwt(result,layer,args.idField).split('\n');
        page.gwt=(offset?'':lines[0]+'\n')+lines.slice(1+2*offset,1+2*(offset+rows.length)).map(s=>s+'\n').join('');
      }
      return page;
    }
    if(saveAs){
      await host.tableTool(shapePreset(epoch,{method,filename,format:saveAs,createProject}));
      return {epoch,format:saveAs,awaitingInput:true};
    }
    if(write){
      const edit=shapeFields(result,args);
      const next=await host.edit(epoch,edit);
      if(!next||next===epoch)throw Error('No table change confirmed');
      return {epoch:next,fields:edit.fields.map(f=>f.field),rows:keys.length};
    }
    return {epoch,method,epsg:4326,total:keys.length,offset,rows:keys.slice(offset,offset+limit).map((key,j)=>{
      const i=offset+j;
      return {key,x:points[i]![0],y:points[i]![1],...(rings&&{ring:rings[i],duplicateOf:duplicates[i]})};
    })};
  }
  if(name==='geoda_create_grid'||name==='geoda_points_from_table'){
    const {name:layer,epsg}=args;
    const layers=current().project.layers;
    if(!layer.trim()||!args.saveAs&&layers.some(l=>l.name.toLowerCase()===layer.trim().toLowerCase()))throw Error('Choose a new layer name');
    let shape;
    if(name==='geoda_create_grid'){
      const {rows=2,columns=2,bounds}=args;
      if(args.referenceLayer)return gridReference(args,host,false);
      const index=layers.findIndex(l=>l.active);
      if(bounds?epsg==null:epsg!=null||!layers[index]?.epsg)throw Error('Specify both bounds and EPSG or use a spatial layer');
      const crs=epsg??layers[index]!.epsg;
      const problem=gridProblem(rows,columns,bounds??null,crs);
      if(problem)throw Error(problem);
      shape={kind:'grid',rows,columns,epsg:crs,...(bounds?{bounds}:{layer:index})};
    }else{
      const {x,y,skipMissing=false}=args;
      if(x===y)throw Error('Choose distinct X and Y fields');
      shape={kind:'points',x,y,epsg:epsg??4326,skip_missing:skipMissing};
    }
    if(args.saveAs){
      if(layer.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(layer))throw Error('Choose a file name without a path.');
      parseExportCRS(String(shape.epsg));
      if(name==='geoda_points_from_table'){
        const {x,y}=args;
        const {numeric}=await query({});
        if(![x,y].every(f=>numeric.includes(f)))throw Error('Choose numeric coordinates.');
      }
      await host.tableTool({type:'save-as',epoch,filename:layer.trim(),shape,format:args.saveAs,createProject:args.createProject});
      return {epoch,format:args.saveAs,awaitingInput:true};
    }
    if(args.createProject)throw Error('Use saveAs to create a project file.');
    const next=await host.edit(epoch,{name:layer.trim(),shape});
    if(!next||next===epoch)throw Error('No layer change confirmed');
    const s=host.state();
    if(s?.epoch!==next)throw Error('Workspace changed after creating the layer');
    return {epoch:next,layer:s.project.layers.find(l=>l.active)?.name,rows:s.rows};
  }
  if(name==='geoda_table_rename'||name==='geoda_table_add'){
    let variable;
    if(name==='geoda_table_rename'){
      if(args.field===args.name)throw Error('Choose a different name');
      const {format}=await model({model:'field_info',field:args.field});
      current();
      if(!format)throw Error('Field format unavailable');
      variable={action:'set',field:args.field,name:args.name,format};
    }else{
      const {kind='number',initial=({number:'0',integer:'0',text:'',date:'2000-01-01',time:'00:00:00',datetime:'2000-01-01 00:00:00'})[kind]??'0',before,digits}=args;
      if(digits!=null&&kind!=='number')throw Error('Decimals require a real variable');
      variable={action:'add',name:args.name,initial,position:before?{before}:'first',format:{kind,digits}};
    }
    const next=await host.edit(epoch,{variable});
    if(!next||next===epoch)throw Error('No table change confirmed');
    const result=await query({},next);
    if(!result.columns.includes(args.name))throw Error('Field unavailable after edit');
    return {epoch:next,field:args.name,index:result.columns.indexOf(args.name),count:result.columns.length};
  }
  if(name==='geoda_table_read'){
    const {epoch:unused,...q}=args;
    if(q.key!==undefined&&(q.offset!==undefined||q.limit!==undefined||q.selectedOnly!==undefined))
      throw Error('Choose a key or a page');
    return query({limit:20,...q});
  }
  if(name==='geoda_table_aggregate'){
    const {epoch:unused,saveAs,filename,...options}=args;
    if(saveAs&&(options.limit||options.offset!==undefined)||!saveAs&&filename!==undefined)
      throw Error('Choose a page or save all groups.');
    if(filename!==undefined&&(!filename.trim()||filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename)||new TextEncoder().encode(filename).length>200))
      throw Error('Choose a file name without a path, up to 200 bytes.');
    const result=record(await host.aggregate(epoch,saveAs?{...options,limit:1}:options));
    current();
    if(saveAs){
      const {aggregate,group,fields=[]}=options;
      const groupTable={aggregate,group,column:fields[0],additional:fields.slice(1)};
      await host.tableTool({type:'save-as',epoch,filename:filename?.trim()||'Aggregate',format:saveAs,groupTable});
      return {epoch,format:saveAs,total:result.total,awaitingInput:true};
    }
    return {epoch,...result};
  }
  if(name==='geoda_dissolve'){
    const {group,aggregate,fields=[],output='Dissolve',apply=false}=args;
    if((aggregate==='count')!==(fields.length===0)||group!==undefined&&fields.includes(group))
      throw Error('Choose a group and distinct measures, or Count without measures.');
    const {saveAs,epsg}=args;
    if(apply&&saveAs||epsg&&!oneOf(saveAs,['postgis','shp','gpkg','gml','arrow','parquet','sqlite','tab','mif','gdb']))
      throw Error('Choose one destination and a compatible export format.');
    if(epsg)parseExportCRS(String(epsg));
    const dissolve={group,aggregate,column:fields[0],additional:fields.slice(1)};
    const result=record<LayerPreview>(await host.dissolve(epoch,{...dissolve,name:output,original:true}));
    current();
    const preview=toolPreview(result,initial.rows);
    const sample=result.preview.slice(0,10).map(({keys,label,group,value,extra})=>({
      group,geometry:label,count:keys.length,keys:keys.slice(0,100),truncated:keys.length>100,
      values:aggregate==='count'?[]:[value,...(extra??[])]
    }));
    if(saveAs){
      await host.tableTool({type:'save-as',epoch,filename:output,dissolve,format:saveAs,epsg});
      return {epoch,format:saveAs,total:result.rows,awaitingInput:true};
    }
    if(apply&&!preview.apply)throw Error('No edit available.');
    const next=apply?await host.edit(epoch,preview.apply!):epoch;
    if(apply&&(!next||next===epoch))throw Error('No layer confirmed.');
    return {epoch:next,applied:apply,output:result.name,total:result.rows,fields,sample};
  }
  if((name==='geoda_spatial_join'||name==='geoda_table_merge')&&(args.source||args.layer)){
    if(args.layer&&!oneOf(args.source,['sqlite','gpkg','kml']))throw Error('Choose a local data source for a layer name.');
    if(Object.keys(args).some(k=>!oneOf(k,['epoch','source','layer'])))throw Error('Connect a data source before choosing fields.');
    const source={source:args.source,...(args.layer?{layer:args.layer}:{})};
    await host.tableTool({type:name==='geoda_spatial_join'?'join-source':'merge-source',...source});
    return {epoch,...source,awaitingInput:true};
  }
  if(name==='geoda_spatial_join'){
    const {table,mode='count',fields,operations,targets,idField,apply=false}=args;
    const mixed=mode==='mixed',assign=mode==='assign';
    const predicate=args.predicate??(assign?'within':'contains');
    if(!table||table==='geoda'||(mixed?(!fields||fields.length!==operations?.length):fields||operations)||
      (!assign&&idField)||(targets&&targets.length!==(fields?.length??1)))
      throw Error('Check join layer, variables, operations and target fields.');
    const result=record(await host.join(epoch,{table,predicate,aggregate:mode,review:true,
      ...(mixed?{metrics:fields!.map((column,i)=>({column,aggregate:operations![i],field:targets?.[i]??'SJ_'+(i+1)}))}:
        {field:targets?.[0]??(assign?'SA':'SC'),...(assign?(idField?{column:idField}:{recordOrder:true}):{})})}));
    current();
    const {keys,sourceKeys,coverage,fields:outputs}=joinResult(result);
    const index=new Map(keys.map((key,i)=>[key,i]));
    toolPreview({...result,...outputs[0]},initial.rows);
    const sample=sourceKeys.slice(0,10).map(key=>({key,values:outputs.map(f=>f.values[index.get(key)!])}));
    const unmatched=coverage?.unmatched.length??outputs[0]!.values.filter(v=>v===-1).length;
    const next=apply?await host.edit(epoch,{keys,fields:outputs}):epoch;
    if(apply&&(!next||next===epoch))throw Error('No join confirmed.');
    return {epoch:next,applied:apply,total:keys.length,fields:outputs.map(f=>f.field),...coverage,unmatched,sample};
  }
  if(name==='geoda_table_merge'){
    const {table,mode,currentKey,importKey,fields,targets,stackName,overwrite=false,apply=false}=args;
    if(!table){
      if(Object.keys(args).some(k=>k!=='epoch'))throw Error('Choose an import table.');
      const {tables}=record<Catalog>(await host.merge(epoch));
      current();
      return {epoch,tables:tables.map(({name,rows,spatial,columns})=>({name,rows,spatial,columns:columns
        .filter(c=>!c.type.startsWith('GEOMETRY')&&!/^__geoda_ids?$/i.test(c.name)).map(c=>c.name)}))};
    }
    const stack=stackName!=null;
    if(!mode||!fields?.length||targets&&fields.length!==targets.length||
       (mode==='key'?!currentKey||!importKey:currentKey!=null||importKey!=null)||overwrite&&!stack)
      throw Error('Check merge method, keys and output fields.');
    const {saveAs,epsg}=args;
    if(saveAs&&(!stack||apply||!stackName.trim()||/^[.]|[\x00-\x1f\x7f/\\:]/.test(stackName.trim()))||
       epsg&&!oneOf(saveAs,['postgis','shp','gpkg','gml','arrow','parquet','sqlite','tab','mif','gdb']))
      throw Error('Choose one destination and a compatible export format.');
    if(epsg)parseExportCRS(String(epsg));
    let output=fields.map((column,i)=>({column,field:targets?.[i]??column}));
    if(args.autoRename){
      if(stack||targets||new Set(fields).size!==fields.length)throw Error('Use autoRename only for distinct merge columns without targets.');
      const {tables}=record<Catalog>(await host.merge(epoch));
      current();
      const main=tables.find(t=>t.name==='geoda');
      if(!main)throw Error('Choose an active table.');
      output=mergeFields(main,{fields:[]},fields);
    }
    const plan={table,mode,currentKey,importKey,stack,name:stackName,overwrite,fields:output};
    const result=record(await host.merge(epoch,plan));
    current();
    if(stack){
      const summary=stackResult(result.stack);
      if(summary.tableOnly&&(apply||epsg!=null||saveAs&&!tableFormats.includes(saveAs)))
        throw Error('Save a table Stack separately without a coordinate system.');
      const preview=toolPreview(result,initial.rows);
      if(saveAs){
        await host.tableTool({type:'save-as',epoch,filename:result.name,stackPlan:plan,stackRows:preview.count,format:saveAs,epsg});
        return {epoch,format:saveAs,total:preview.count,awaitingInput:true,...record(result.stack)};
      }
      const sample=record<LayerPreview>(result).preview.slice(0,10).map(r=>({keys:r.keys,values:[r.value,...(r.extra??[])]}));
      if(apply&&!preview.apply)throw Error('No edit available.');
      const next=apply?await host.edit(epoch,preview.apply!):epoch;
      if(apply&&(!next||next===epoch))throw Error('No merge confirmed.');
      return {epoch:next,applied:apply,total:preview.count,fields:summary.metrics,sample,name:result.name,...record(result.stack)};
    }
    const merged=mergeResult(result);
    const preview=mergePreview(merged,initial.rows);
    const {matched,unmatched,unused}=merged;
    const sample=merged.keys.slice(0,10).map((key,i)=>({keys:[key],matched:merged.matchedRows[i],values:merged.fields.map(f=>f.values[i])}));
    const next=apply?await host.edit(epoch,preview.apply):epoch;
    if(apply&&(!next||next===epoch))throw Error('No merge confirmed.');
    return {epoch:next,applied:apply,total:preview.count,fields:merged.fields.map(f=>f.field),matched,unmatched,unused,sample};
  }
  if(name==='geoda_table_encode'){
    const {field,from,encoding,confirm}=args;
    const column=await model<Parameters<typeof reviewText>[0]>({model:'text_column',x:[field]});
    current();
    if(column.keys.length!==initial.rows)throw Error('Incomplete text column.');
    const preview=reviewText(column,from,encoding);
    if(confirm==null)return {epoch,field,from,encoding,...preview.summary};
    const next=await host.edit(epoch,{variable:textEdit(preview,field,confirm)});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,from,encoding,changed:preview.summary.changed};
  }
  if(name==='geoda_table_properties'){
    const {field,digits,style,automatic=false}=args;
    const {format,missing}=await model<{format:FieldFormat;missing:number}>({model:'field_info',field});
    current();
    const group=groupOf(theme.time,field);
    const info={field,missing,group:group?.name,time:group&&theme.time.labels[group.fields.indexOf(field)]};
    const describe=(epoch:string,format:FieldFormat)=>({epoch,...info,format,dbfRange:dbfRange(format),
      ...(format.kind==='number'?{effectiveDigits:format.digits??host.tableDigits?.()}:{})});
    const {dbfWidth,dbfDecimals,resetDbf}=args;
    const dbfEdit=dbfWidth!=null||dbfDecimals!=null;
    const display=automatic||digits!=null||style;
    if(!display&&!dbfEdit&&!resetDbf)return describe(epoch,format);
    if(dbfEdit&&resetDbf)throw Error('Check DBF field width and decimal places.');
    if(display&&((automatic&&digits!=null)||!oneOf(format.kind,['number','integer'])||
       (format.kind!=='number'&&(automatic||digits!=null))))throw Error('Check numeric display settings.');
    const update={...format,style:style??format.style,digits:automatic?null:digits??format.digits};
    if(resetDbf)delete update.dbf;
    if(dbfEdit)update.dbf={width:dbfWidth??format.dbf?.width??(format.kind==='number'?24:0),
      decimals:dbfDecimals??format.dbf?.decimals??(format.kind==='number'?15:0)};
    if(update.style===format.style&&update.digits===format.digits&&
       update.dbf?.width===format.dbf?.width&&update.dbf?.decimals===format.dbf?.decimals)return describe(epoch,format);
    const next=await host.edit(epoch,{variable:{action:'set',field,name:field,format:update}});
    if(!next||next===epoch)throw Error('No formatting change confirmed');
    return describe(next,update);
  }
  if(name==='geoda_table_type'){
    const {field,target,pattern,patterns,action}=args;
    if((pattern||patterns)&&!oneOf(target,['date','time','datetime']))throw Error('Invalid pattern for '+target);
    const options={field,format:{kind:target},...(pattern&&{pattern}),...(patterns&&{patterns})};
    const preview=await model<{from:{kind:string};problems:{key:string}[]}>({model:'conversion_preview',options});
    current();
    const convertible=oneOf(target,['number','integer']);
    const dependencies=windows().filter(v=>v.fields&&viewFields({fields:v.fields,kind:v.kind,options:v.options??{}}).includes(field)).map(v=>v.id);
    const group=groupOf(theme.time,field)?.name;
    if(action==='preview')return {epoch,...preview,dependencies,group};
    if(preview.from.kind===target)throw Error('The field already has this type');
    if(preview.invalid)throw Error('Invalid values in '+preview.invalid+' records. First key '+preview.problems[0]?.key);
    if(!convertible&&(dependencies.length||group))throw Error('Check linked windows and time groups before conversion');
    const next=await host.edit(epoch,{variable:{action:'set',name:field,...options}});
    if(!next||next===epoch)throw Error('No type change confirmed');
    return {epoch:next,field,from:preview.from,to:preview.to,valid:preview.valid,missing:preview.missing};
  }
  if(name==='geoda_table_preview'){
    const preview=await host.preview(args);
    current();
    return preview;
  }
  if(name==='geoda_table_cell'||name==='geoda_table_history'){
    const {field,key,input,missing,action}=args as Partial<WorkspaceArgs<'geoda_table_cell'>&WorkspaceArgs<'geoda_table_history'>>;
    const cell=name==='geoda_table_cell';
    if(cell&&((input!==undefined)===!!missing))throw Error('Provide input or missing=true');
    const edit=cell?{variable:{action:'cell',field,key,input:missing?null:input}}:{history:action};
    const next=await host.edit(epoch,edit);
    if(!next||next===epoch)throw Error('No table change confirmed');
    return cell?query({fields:[field],key},next):{epoch:next,action};
  }
  if(name==='geoda_time_step'){
    const {frames=1,reverse=false,loop=true,speed=33}=args;
    const delay=periodDelay(speed),visited=[];
    if((frames-1)*delay>8000)throw Error('Use fewer frames or increase the playback speed');
    let time=theme.time,actual;
    if(!time)throw Error('Create a time group before playback');
    for(let i=0;i<frames;i++){
      if(i)await new Promise(resolve=>setTimeout(resolve,delay));
      if(JSON.stringify(current().theme.time)!==JSON.stringify(time))throw Error('Time changed during playback');
      const {target,stop}=playbackStep(time.index,time.labels.length,reverse,loop,i===0);
      if(target==null)break;
      time=(await host.time(epoch,{action:'seek',index:target})).time;
      visited.push(time.index);
      actual=await waitFor(()=>{
        const list=windows();
        return list.every(v=>synced(v,time))&&list;
      });
      if(stop)break;
    }
    return {epoch,time,visited,delay,windows:actual??windows()};
  }
  if(name==='geoda_time_table'){
    if(args.format){
      if('offset' in args||'limit' in args||!theme.time)throw Error('Choose a complete grouped time table for file output.');
      if(args.format==='postgis'){
        if(!theme.time.groups?.length||!host.timeExport())throw Error('Open a grouped time table first.');
        return {epoch,format:args.format,dialog:'timeEditor',requiresConfirmation:true,missingPeriods:timeGaps(theme.time)};
      }
      const {revision}=await query({});
      const size=3*1024*1024;
      const file=await prepareTime(spec=>model(spec),async params=>record(await host.encodeTime(epoch,params)),
        args.format,theme.time,revision,initial.project?.activeWeights,size);
      current();
      if(!file.bytes)throw Error('Missing encoded file.');
      const base64=fileContent(file.bytes);
      return {epoch,revision,format:args.format,extension:file.extension,rows:file.total,base64,missingPeriods:timeGaps(theme.time)};
    }
    const {offset=0,limit=25}=args;
    const page=await model<{time:Parameters<typeof timeGaps>[0];end:number;total:number;rows:unknown[]}>({model:'time_page',start:offset,limit});
    current();
    if(!page||page.end!==offset+page.rows.length||page.end>page.total)throw Error('Invalid space-time page');
    return {epoch,offset,...page,missingPeriods:timeGaps(page.time)};
  }
  if(name==='geoda_time_period'||name==='geoda_time_group'||name==='geoda_time_seek'){
    const t=theme.time;
    let edit;
    if(name==='geoda_time_period'){
      const {operation,label,fields,index,labels,name:group}=args;
      const required={add:['label','fields'],remove:['index'],rename:['labels'],ungroup:['name']}[operation];
      if(!t||required.some(k=>!Object.hasOwn(args,k))||Object.keys(args).some(k=>!['epoch','operation',...required].includes(k)))
        throw Error('Choose an existing time group and valid arguments for '+operation);
      if(operation==='rename')edit={action:'define',before:t,labels,groups:t.groups};
      else if(operation==='ungroup'){
        const groups=t.groups.filter(g=>g.name!==group);
        if(groups.length===t.groups.length)throw Error('Choose an existing group');
        edit={action:'define',before:t,labels:groups.length?t.labels:[],groups};
      }else edit={action:'period',before:t,change:operation==='add'?{operation,label,fields}:{operation,index}};
    }else if(name==='geoda_time_group'){
      const {fields,labels,name:group,replace}=args;
      if(fields.length!==labels.length||t&&JSON.stringify(t.labels)!==JSON.stringify(labels))
        throw Error('Time periods must match the labels of every group');
      const groups=t?.groups.slice()||[],index=groups.findIndex(g=>g.name===group);
      if((index>=0)!==!!replace)throw Error('Use replace=true only for an existing group');
      groups[index<0?groups.length:index]={name:group,fields};
      edit={action:'define',before:t,groups,labels};
    }else{
      if(!t||args.index>=t.labels.length)throw Error('Choose an existing time period');
      edit={action:'seek',index:args.index};
    }
    const result=await host.time(epoch,edit);
    const time=result.time;
    if(name==='geoda_time_seek'&&args.showPlayer){
      if(!host.showPlayer())throw Error('Open a grouped time table first.');
      await waitFor(()=>{
        const list=windows();
        return ['timeEditor','timePlayer'].every(kind=>list.some(w=>w.kind===kind));
      });
    }
    // A same-period seek doesn't emit a time change. Respect any manually
    // chosen lagged pair until the next step, including after a group rename.
    if(time?.index===t?.index)return {epoch,time,windows:windows()};
    const actual=await waitFor(()=>{
      const list=windows();
      return list.every(v=>synced(v,time))&&list;
    });
    return {epoch,time,windows:actual};
  }
  const list=windows();
  const context={initial,host,current,query,windows};
  if(name==='geoda_view_open'){
    if(list.filter(v=>v.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
    return showView(context,args);
  }
  const found=list.find(v=>v.id===args.id);
  if(name==='geoda_view_update'&&args.windowAction!==undefined){
    if(!found||Object.keys(args).some(k=>!oneOf(k,['epoch','id','windowAction'])))
      throw Error('Choose an open window and send windowAction separately from analysis settings.');
    host.windowAction(found.id,args.windowAction);
    const minimized=args.windowAction==='minimize';
    const view=await waitFor(()=>windows(true).find(w=>w.id===found.id&&w.minimized===minimized));
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&found?.kind==='mapOutput'&&found.role==='outline'){
    const {epoch:unused,id,...patch}=args;
    const visual:Record<string,string>={displayDigits:'precision',scientific:'scientific',legendBackground:'background',
      background:'map_background',outlines:'outlines',selectionAlpha:'selectionAlpha'};
    const allowed=['camera','shape','legendWidth','legendPosition','dockLegend','cartColors',...Object.keys(visual)];
    if(!found.ready||!found.options||!Object.keys(patch).length||Object.keys(patch).some(k=>!allowed.includes(k)))
      throw Error('Choose display settings for a ready cartogram companion map.');
    if(patch.dockLegend!=null&&(!patch.dockLegend||patch.legendPosition))throw Error('Use dockLegend=true or legendPosition');
    const config:Row&{appearance:Row}={...found.options,appearance:{...found.options.appearance as Row}};
    for(const key of Object.keys(patch)){
      if(Object.hasOwn(visual,key))config.appearance[visual[key]!]=patch[key as keyof typeof patch];
      else if(key==='dockLegend')delete config.legendPosition;
      else if(key==='cartColors'&&patch.cartColors){
        if(patch.cartColors.length&&patch.cartColors.length!==found.summary?.legend?.length)throw Error('Use one color per class or an empty list.');
        if(patch.cartColors.length)config.colors=patch.cartColors;
        else delete config.colors;
      }else config[key]=patch[key as keyof typeof patch];
    }
    const frame=outlineOptions(config);
    if(!frame)throw Error('Invalid linked map camera or legend.');
    host.outlineDisplay(id,found.version,frame);
    const view=await waitFor(()=>{
      const w=windows().find(w=>w.id===id);
      if(!w||w.version>found.version+1)throw Error('Cartogram companion map changed.');
      return w.ready&&w.version===found.version+1&&w;
    });
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&found?.kind==='mapOutput'&&found.role==='localScatter'){
    const {id,epoch:unused,...changes}=args;
    const style=scatterStyle(changes);
    if(!found.ready||!found.plotKind||!style||!Object.keys(style).length)
      throw Error('Choose display settings for a ready linked Moran scatter plot.');
    host.scatterDisplay(id,found.version,style);
    const view=await waitFor(()=>{
      const w=windows().find(w=>w.id===id);
      if(!w||w.version>found.version+1)throw Error('Linked Moran scatter plot changed.');
      return w.ready&&w.version===found.version+1&&w;
    });
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&found?.kind==='mapOutput'&&found.role==='referenceRate'){
    const {id,mapGraph,epoch:unused,...rest}=args;
    if(!found.ready||Object.keys(rest).length)throw Error('Use only mapGraph on a ready reference rate map.');
    const graph=patchGraph(found.options?.mapGraph,mapGraph);
    if(graph)await checkNetwork(context,graph);
    const latest=windows().find(w=>w.id===id);
    if(!latest?.ready||latest.version!==found.version||
       JSON.stringify(latest.options)!==JSON.stringify(found.options))throw Error('Reference rate map changed.');
    host.referenceGraph(id,found.version,graph);
    const view=await waitFor(()=>{
      const w=windows().find(w=>w.id===id);
      if(!w||w.version>found.version+1)throw Error('Reference rate map changed.');
      if(!w.ready||w.version===found.version)return false;
      if(w.summary?.mapGraph?.error)throw Error(w.summary?.mapGraph.error);
      return (!graph||w.summary?.mapGraph?.ready)&&w;
    });
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&found?.kind==='mapOutput'&&oneOf(found.role,['conditionalLisa','significance'])){
    const {epoch:unused,id,...changes}=args;
    if(!found.ready||!found.summary)throw Error('Choose a ready LISA map.');
    let action:Row=changes;
    const summary=found.summary;
    if(found.role==='conditionalLisa'){
      const recipe=record(summary.recipe,'axis settings');
      const allowed=['axisDigits',...(recipe.horizontalField?['hm','hk','syncX']:[]),...(recipe.verticalField?['vm','vk','syncY']:[])];
      if(!Object.keys(changes).length||Object.keys(changes).some(k=>!allowed.includes(k)))throw Error('Choose a visible axis and its break settings.');
      const conditional:Row={...recipe,...changes};
      const next=lisaPeriods(theme.time,null,null,conditional);
      if(changes.syncX)conditional.horizontalField=next.horizontalField;
      if(changes.syncY)conditional.verticalField=next.verticalField;
      action={conditional};
    }else if(Object.hasOwn(changes,'syncFields')){
      if(!summary.syncFields||!changes.syncFields||changes.syncFields.length!==found.fields?.length||Object.keys(changes).length!==1)
        throw Error('Set one time flag per field on a time-enabled multivariate map.');
    }else if(Object.hasOwn(changes,'sync')||Object.hasOwn(changes,'syncSecond')){
      const key=Object.hasOwn(changes,'sync')?'sync':'syncSecond';
      if(typeof found.summary[key]!=='boolean'||typeof changes[key]!=='boolean'||Object.keys(changes).length!==1)
        throw Error('Choose one time-enabled variable on a significance map.');
    }else if(!inferenceAction(action))throw Error('Choose threshold with optional correction or permutations with optional seed and ranges.');
    const updated=await host.infer(id,found.version,action);
    current();
    if(!updated)throw Error('Check the source analysis window and try again.');
    if(updated==='unchanged')return {epoch,view:found};
    const view=await waitFor(()=>{
      const child=windows().find(w=>w.id===id);
      if(changes.sync===true||changes.syncSecond===true||changes.syncFields?.some((v,i)=>v&&!summary.syncFields?.[i])){
        const next=lisaPeriods(theme.time,list.find(w=>w.id===found.sourceId)?.kind??null,found.fields??null,{...found.summary,...changes});
        if(next.fields.some((f,i)=>f!==child?.fields?.[i]))return false;
      }
      return child?.ready&&child.version>found.version&&child;
    });
    return {epoch,view};
  }
  if(name==='geoda_tsne_control'){
    if(found?.kind!=='tsne')throw Error('Choose an open t-SNE window.');
    if(args.action==='report'){
      const out=found.ready?host.analysisRows(found.id):undefined;
      if(!out?.iterationLog)throw Error('Wait for the t-SNE calculation to finish.');
      const {iterations,kl}=found.summary??{};
      return {epoch,id:found.id,iterations,kl,trace:out.trace,text:out.iterationLog};
    }
    const progress=await model({model:'cluster_tool',method:'tsne',job:{id:found.id,action:args.action}});
    current();
    return {epoch,id:found.id,...progress};
  }
  if(name==='geoda_connectivity'){
    if(!initial.project?.activeWeights)throw Error('Activate a matrix before opening connectivity');
    if(args.id&&found?.kind!=='weights22')throw Error('Choose an open Weights Manager');
    if(!found&&list.filter(v=>v.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
    const {id,epoch:unused,...settings}=args;
    const weightsName=settings.weightsName??found?.options?.weightsName??initial.project.activeWeights;
    if(typeof weightsName!=='string'||!initial.project.weightNames?.includes(weightsName))throw Error('Choose an available weights matrix.');
    const connectivity=settings.connectivity??found?.options?.connectivity??'histogram';
    const same=found?.options?.connectivity===connectivity;
    const config={...(same&&found.options),...settings,weightsName,connectivity};
    if(connectivity==='histogram'&&['camera','basemap','online','labels','rivers','monochrome','transparency','legendWidth','legendPosition','dockLegend'].some(k=>k in settings))
      throw Error('Choose a connectivity map or graph.');
    if(settings.dockLegend&&settings.legendPosition)throw Error('Choose a legend position or dock the legend.');
    if(settings.dockLegend)delete config.legendPosition;
    if(Object.hasOwn(onlineThemes,settings.basemap??'')!==(settings.online===true))throw Error('Online styles require online=true.');
    if(['labels','rivers','monochrome','transparency'].some(k=>k in settings)&&(!config.basemap||config.basemap==='none'))
      throw Error('Choose a basemap first.');
    if(settings.display){
      const display=config.display={...(same&&found?.options?.display as Row),...settings.display};
      if(settings.display.showGraph===false&&settings.display.hideMap===undefined)display.hideMap=false;
    }
    const view=viewState('weights22',[],config,found?.rect);
    if(!view)throw Error('Check intervals or display options. Hide Map requires Show Graph.');
    const histogram=view.options.connectivity==='histogram'?await model({model:'weights22',
      options:{action:'connectivity',name:weightsName,intervals:view.options.intervals}}):null;
    current();
    const target=host.show(view,id,settings.online===true);
    const ready=await waitFor(()=>windows().find(w=>w.id===target.id&&w.version===target.version&&w.ready));
    return {epoch,view:ready,...(histogram&&{histogram})};
  }
  if(!found||name!=='geoda_view_close'&&!found.fields)throw Error('Window closed or not configured');
  const prior=found as StudyWindow;
  type Circle={x:number;y:number;radius:number};
  const analysis=<T extends object>()=>host.analysisRows(prior.id) as (T&Row&{keys:string[]})|undefined;
  const members=<T extends object>(id=prior.id)=>host.clusterMembers(id) as (T&Row&{keys:string[]})|undefined;
  type Clusters=NonNullable<Parameters<typeof clusterPage>[0]>;
  if(name==='geoda_view_update')return showView(context,args,prior);
  const referenceRows=oneOf(name,['geoda_analysis_rows','geoda_rate_save','geoda_class_select'])&&prior?.kind==='mapOutput'&&prior.role==='referenceRate';
  const linkedLisa=prior?.kind==='mapOutput'&&prior.role==='significance'&&prior.summary;
  const lisaSource=linkedLisa?list.find(w=>w.id===prior.sourceId):prior;
  const targetMap=prior?.kind!=='mapOutput'&&'map' in args&&args.map==='significance'&&prior
    ?list.find(w=>w.sourceId===prior.id&&w.role==='significance')??prior:prior;
  if(name==='geoda_lisa_navigate'){
    const match=args.map==='matches';
    if(match&&(args.connectivity||args.appearance))throw Error('Set match styles on the source window.');
    const allowed=match?prior.kind==='neighborMatch'||prior.kind==='mapOutput'&&prior.map==='matches':
      prior.kind==='mapOutput'?linkedLisa&&prior.map===args.map:
      localMaps.includes(prior.kind)&&prior.options[args.map]&&!prior.options.compareKind;
    if(!prior.ready||!targetMap.ready||!allowed)
      throw Error('Choose a ready LISA map.');
    const camera=args.camera;
    if(camera&&(camera[0]>2||camera[1]>2||camera[2]<1))throw Error('Invalid map camera.');
    const read=()=>image<{appearance?:Row;connectivity?:Row;camera:number[];style?:Row}>({id:targetMap.id,map:args.map,navigate:true});
    const {epoch:unused,id,map,camera:requested,online,connectivity,appearance,...settings}=args;
    if(appearance?.outlines&&appearance.boundary)throw Error('Choose outlines or boundary.');
    const style=Object.keys(settings).length?settings:undefined;
    if(Object.hasOwn(onlineThemes,style?.basemap??'')!==(online===true))throw Error('Online styles require online=true.');
    if(style&&(!style.basemap||style.basemap==='none'&&Object.keys(style).length>1))throw Error('Choose a basemap first.');
    if(connectivity?.hideMap&&!(connectivity.showGraph??(await read()).connectivity?.showGraph))
      throw Error('Enable Show Graph before hiding the map.');
    if(camera||style||connectivity||appearance)await host.lisaMap({id:targetMap.id,map:args.map,navigate:true,camera,style,connectivity,appearance});
    let actual=await read();
    const pending=()=>appearance&&Object.entries(appearance).some(([k,v])=>actual.appearance?.[k]!==v)||
      connectivity&&!actual.connectivity?.error&&(!actual.connectivity?.ready||
      Object.entries(connectivity).some(([k,v])=>actual.connectivity?.[k]!==v))||camera&&actual.camera.join()!==camera.join()||style&&(
      Object.entries(style).some(([k,v])=>actual.style?.[k]!==v)||actual.background==='loading');
    for(let i=0;pending();i++){
      if(i>=200)throw Error('Map did not confirm the requested camera or basemap.');
      await new Promise(resolve=>setTimeout(resolve,20));
      actual=await read();
    }
    if(connectivity&&actual.connectivity?.error)throw Error(String(actual.connectivity.error));
    if(!windows().some(v=>v.id===targetMap.id&&v.version===targetMap.version&&v.ready))throw Error('Stale local map');
    return {epoch,id:targetMap.id,map:args.map,...actual};
  }
  if(name==='geoda_lisa_select'){
    if(!prior.ready||!lisaSource?.ready||!lisaSource.options||!localMaps.includes(lisaSource.kind)||lisaSource.options.compareKind||
       !(lisaSource.options.cluster||lisaSource.options.significance))throw Error('Choose a visible local analysis map.');
    const map=linkedLisa||!lisaSource.options.cluster?'significance':'cluster';
    const {keys}=await image<{keys:string[]}>({id:lisaSource.id,map,output:'rows',scope:args.scope,selectScope:true});
    if(!windows().some(v=>v.id===prior.id&&v.ready&&v.version===prior.version))throw Error('Stale local map');
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,id:prior.id,scope:args.scope,matched:keys.length,revision,selectedCount,selectedKeys};
  }
  const linkedPlot=prior?.kind==='mapOutput'&&prior.role==='localScatter'&&moranKinds.includes(prior.plotKind??'');
  const plotRead=linkedPlot&&oneOf(name,['geoda_plot_image','geoda_moran_results']);
  const outlineClass=prior?.kind==='mapOutput'&&prior.role==='outline'&&name==='geoda_class_select';
  if(!outlineClass&&!referenceRows&&!plotRead&&!(name==='geoda_lisa_save'&&linkedLisa&&prior.ready&&lisaSource?.ready)&&prior?.kind==='mapOutput'&&name!=='geoda_view_close'&&name!=='geoda_lisa_map')
    throw Error('Use the source window to change the analysis.');
  if(name==='geoda_plot_image'){
    const part=args.part??'plot';
    const degrees=prior.kind==='weights22'&&prior.options.weightsName&&prior.options.connectivity==='histogram';
    const matrixBmp=prior.kind==='matrix'&&args.format==='bmp';
    const conditionalPlot=part==='plot'&&prior.kind==='conditional';
    const mapPanel=oneOf(prior.kind,['mapView','cartogram']);
    const hasLayout=conditionalPlot&&prior.options.facet==='map'||part==='plot'&&(mapPanel||oneOf(prior.kind,['bubble','pcp']));
    if(args.layout&&!hasLayout)throw Error('Choose an independent map, cartogram, bubble, parallel coordinate plot or conditional map for layout.');
    const layoutFormat=(conditionalPlot||hasLayout)&&args.format==='bmp'||mapPanel&&part==='plot'&&args.format==='svg';
    if(!degrees&&!matrixBmp&&!layoutFormat&&args.format&&args.format!=='png')throw Error('Choose a mapView, cartogram or connectivity histogram for SVG or BMP, or a matrix, bubble, conditional or parallel coordinate plot for BMP.');
    const mapLegend=part==='legend'&&mapPanel;
    const canvasPlot=oneOf(prior.kind,['HISTOGRAM','box','SCATTER']);
    if(!prior.ready||!canvasPlot&&!degrees&&!mapLegend&&!hasLayout&&!['matrix','conditional','mds','tsne',...pairKinds,...moranKinds,...multiKinds].includes(linkedPlot?prior.plotKind!:prior.kind)||
      part==='legend'&&!mapLegend&&!oneOf(prior.kind,['bubble','pcp','conditional']))throw Error('Choose a ready plot with the requested output.');
    const {width,height,dpi}=args;
    const resize=width!=null||height!=null||dpi!=null;
    if(resize&&(!canvasPlot&&!degrees&&!hasLayout&&!['mds','tsne',...pairKinds].includes(prior.kind)||width!=null&&height!=null))
      throw Error('Specify one side of an independent map, cartogram, histogram, box, scatter, bubble, parallel coordinate, conditional map, distance, MDS or t-SNE plot.');
    const detail=await image({id:prior.id,map:'plot',part,...(args.layout&&{layout:args.layout}),...((degrees||matrixBmp||layoutFormat)&&{format:args.format}),...(resize?{size:{width,height,dpi}}:{})});
    current();
    if(!windows().some(v=>v.id===prior.id&&v.ready&&v.version===prior.version))throw Error('Plot changed. Read again.');
    return {epoch,id:prior.id,kind:prior.kind,part,...detail};
  }
  if(name==='geoda_matrix_cells'){
    if(!prior.ready||prior.kind!=='matrix')throw Error('Choose a fitted scatter matrix');
    const {revision}=await query({});
    if(prior.options.regimes&&String(prior.summary?.revision)!==String(revision))throw Error('Wait for selection results');
    const out=analysis<{pairs:unknown[]}>();
    if(!out?.pairs||JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('Matrix settings changed');
    const {offset=0,limit=50}=args;
    return {epoch,revision,fields:prior.fields,axisLabels:prior.summary?.axisLabels??prior.fields,standard:prior.options.standard,total:out.pairs.length,offset,cells:out.pairs.slice(offset,offset+limit)};
  }
  const cartLayout=(circles:Circle[])=>circleLayout({locations:circles.map(c=>[c.x,c.y]),radius:circles.map(c=>c.radius)});
  if(name==='geoda_conditional_map_select'){
    if(prior.kind!=='conditional'||prior.options?.facet!=='map'||!prior.ready)throw Error('Choose a ready conditional map.');
    const out=analysis<{centers:number[][]}>();
    if(!out?.centers||out.keys.length!==initial.rows||out.centers.length!==initial.rows)
      throw Error('Use a ready conditional map with up to 1000 rows.');
    const {bounds,shape}=args;
    const box=shape==='rectangle'?orderedBounds(bounds.slice(0,2),bounds.slice(2)):bounds;
    const keys=out.keys.filter((_,i)=>containsCenter(box,out.centers[i]!,shape));
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_bubble_select'){
    if(prior.kind!=='bubble'||!prior.ready)throw Error('Choose a fitted bubble chart.');
    const out=analysis<{bubbles:Circle[]}>();
    if(!out?.bubbles||out.keys.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
    const touches=circleBrush(args.bounds,args.shape);
    const keys=out.keys.filter((_,i)=>{
      const c=out.bubbles[i];
      return c&&touches(c.x,c.y,c.radius);
    });
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_cartogram_select'){
    if(prior.kind!=='cartogram'||!prior.ready)throw Error('Choose a fitted cartogram.');
    const out=analysis<{circles:Circle[]}>();
    if(!out?.circles||out.keys.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
    const keys=cartogramHits(cartLayout(out.circles),args.bounds,args.shape).map(i=>out.keys[i]);
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_cube_select'){
    if(prior.kind!=='3d'||!prior.ready||!prior.options.brushSize)throw Error('Choose a 3D plot with an active selection box');
    const {brushCenter:center,brushSize:size}=prior.options;
    const {keys}=await model<{keys:string[]}>({model:'multivariate',method:'3d',x:prior.fields,options:{brush:{center,size}}});
    if(JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('3D box changed');
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_class_select'){
    if(!prior.ready||(!outlineClass&&!referenceRows&&!rateKinds.includes(prior.kind)&&!oneOf(prior.kind,['cartogram','box','HISTOGRAM','bubble','pcp','conditional'])))
      throw Error('Choose a classified plot or rate map');
    const out=analysis<{categories:number[];categoryCount:number}>();
    if(!out?.categories||out.keys.length!==initial.rows)throw Error('Use a classified result with up to 1000 rows');
    const categories=new Set(args.categories);
    if(categories.size!==args.categories.length||args.categories.some(i=>i>out.categoryCount))
      throw Error('Use distinct categories from this window');
    const keys=out.keys.filter((_,i)=>categories.has(out.categories[i]!));
    let hit:{items:string[];mode:string}={items:keys,mode:args.mode};
    if(args.mode==='click'||args.mode==='shiftClick'){
      if(prior.kind!=='HISTOGRAM'||categories.size!==1||!keys.length)throw Error('Click one non-empty histogram bin');
      const selected=[];
      // The workspace summary only includes the first 200 selected keys.
      for(let offset=0;offset<initial.rows;offset+=200){
        const page=await query({selectedOnly:true,offset,limit:200});
        if(page.revision!==args.revision)throw Error('Stale selection revision. Refresh geoda_workspace_state.');
        selected.push(...page.rows.map(row=>row.key));
        if(selected.length>=page.selectedCount)break;
      }
      hit=histogramClick(keys,selected,args.mode==='shiftClick');
    }
    await host.select(epoch,{base:args.revision,mode:hit.mode,keys:hit.items});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_embedding_weights'){
    if(!oneOf(prior.kind,['mds','tsne'])||!prior.ready)throw Error('Choose a fitted MDS or t-SNE window.');
    const out=analysis<{axes:number[][];embedding?:{keys:string[];points:number[][]}}>();
    const snapshot=out?.embedding??(out?.axes&&{keys:out.keys,points:out.keys.map((_,i)=>out.axes!.map(col=>col[i]!))});
    if(!snapshot||snapshot.keys.length!==initial.rows)throw Error('Use a fitted embedding with up to 5000 rows.');
    const source=prior.kind==='mds'?'MDS':'t-SNE '+prior.summary?.captureIteration;
    const request=embeddingRequest({...snapshot,source},args);
    if(args.action==='create'){
      if(!args.name?.trim())throw Error('Name the new weights matrix.');
      await host.weights(epoch,{action:'create',...request});
      current();
      return {epoch,active:request.name,source,dimensions:snapshot.points[0]!.length};
    }
    const {entry}=await model({model:'weights22',options:{action:'preview',...request}});
    current();
    return {epoch,entry,source};
  }
  if(name==='geoda_pca_report'||name==='geoda_validation_report'){
    const validation=name==='geoda_validation_report';
    if(prior.kind!==(validation?'validity22':'pca')||!prior.ready)
      throw Error(validation?'Choose a fitted Validation window':'Choose a fitted PCA window');
    const reports=analysis<{reports:string[]}>()?.reports;
    const run=args.run??1;
    if(!reports?.[run-1])throw Error(validation?'This validation report is unavailable':'This PCA report is unavailable');
    if(args.all){
      if(args.run!=null)throw Error('Specify either all or a single run.');
      return {epoch,id:prior.id,total:reports.length,all:true,text:validation?validationReportFile(reports):pcaReportFile(reports)};
    }
    return {epoch,id:prior.id,total:reports.length,run,text:reports[run-1]};
  }
  if(name==='geoda_pca_save'||name==='geoda_embedding_save'){
    const pca=name==='geoda_pca_save';
    if((pca?prior.kind!=='pca':!oneOf(prior.kind,['mds','tsne']))||!prior.ready)throw Error('Choose a fitted '+(pca?'PCA':'MDS or t-SNE'));
    const count=pca?prior.fields.length:prior.kind==='tsne'?2:prior.options.dimensions;
    const {indices,reverse=[]}=args,fields=args.fields.map(s=>s.trim());
    if(indices.length!==fields.length||indices.some(k=>count==null||k>count)||new Set(indices).size!==indices.length||
        reverse.some(k=>!indices.includes(k))||new Set(reverse).size!==reverse.length)
      throw Error('Choose distinct component numbers and one field name per component');
    const {columns}=await query({});
    const used=new Set(columns.map(s=>s.toLowerCase()));
    for(const field of fields){
      if(!field||used.has(field.toLowerCase()))throw Error('Choose distinct new field names');
      used.add(field.toLowerCase());
    }
    if(JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('Analysis settings changed');
    const {solver,transform}=prior.options;
    let edit;
    if(pca)edit={components:fields,x:prior.fields,options:{solver,transform,componentIndices:indices,...(reverse.length?{reverseComponents:reverse}:{})}};
    else{
      const out=analysis<{axes:number[][]}>();
      if(!out?.axes||out.keys.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
      edit={keys:out.keys,fields:indices.map((k,i)=>({field:fields[i],values:out.axes[k-1]!.map(v=>reverse.includes(k)?-v:v)}))};
    }
    const destination=pca?undefined:{kind:prior.kind,open3d:args.open3d,owner:Number(prior.id.slice(epoch.length+1)),
      iteration:prior.summary?.captureIteration,indices,reverse};
    const next=await host.edit(epoch,edit,destination);
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,indices,fields,rows:initial.rows,
      ...(!pca&&args.open3d?{plotFields:cubeFields(indices,fields)}:{})};
  }
  if(name==='geoda_rate_save'){
    if(!prior.ready||(!referenceRows&&!rateKinds.includes(prior.kind)))throw Error('Choose a ready rate map');
    const out=analysis<{categories:number[];values:(number|null)[]}>();
    if(!out?.categories||out.keys.length!==initial.rows)throw Error('Use a rate map with up to 1000 rows');
    const fields=[];
    if(args.field)fields.push(...saveRates(args.field,out.keys,out.values).fields);
    if(args.categoryField)fields.push(...saveRates(args.categoryField,out.keys,out.categories).fields);
    if(args.rawField){
      if(!oneOf(prior.kind,['spatialrate','eb','spatialeb']))throw Error('Choose a smoothed rate map');
      const [x,y]=prior.fields;
      if(!x||!y)throw Error('Missing rate fields.');
      const raw=await model<{keys:string[];values:(number|null)[]}>(calculatorSpec({op:'rate',x,y,scale:Number(prior.options.scale??1)}));
      current();
      if(JSON.stringify(raw.keys)!==JSON.stringify(out.keys))throw Error('Mismatched source keys');
      fields.push(...saveRates(args.rawField,raw.keys,raw.values).fields);
    }
    const names=fields.map(f=>f.field.toLowerCase());
    if(!names.length||new Set(names).size!==names.length)throw Error('Provide distinct new fields');
    const {columns}=await query({});
    if(columns.some(c=>names.includes(c.toLowerCase())))throw Error('Choose a new field name');
    const snapshot=windows().find(w=>w.id===prior.id);
    if(!snapshot?.ready||JSON.stringify(snapshot)!==JSON.stringify(prior))
      throw Error('Map settings changed. Refresh geoda_workspace_state.');
    const next=await host.edit(epoch,{keys:out.keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,fields:fields.map(f=>f.field),rows:out.keys.length};
  }
  if(name==='geoda_colocation_save'||name==='geoda_cartogram_save'||name==='geoda_view_save_categories'){
    const target=name==='geoda_cartogram_save'?'cartogram':name==='geoda_view_save_categories'?(oneOf(prior.kind,['bubble','pcp'])||prior.kind==='conditional'&&prior.options.facet==='map'?prior.kind:'mapView'):'colocation';
    if(prior.kind!==target||!prior.ready||prior.options?.style==='themeless'||prior.options?.clusterSource==='match22')
      throw Error('Choose a configured '+target+' with categories');
    const field=(args.field??(target==='colocation'?coField:'')).trim();
    const {columns}=await query({});
    if(!field||columns.some(c=>c.toLowerCase()===field.toLowerCase()))throw Error('Choose a new field name');
    const snapshot=windows().find(w=>w.id===prior.id);
    if(!snapshot?.ready||snapshot.version!==prior.version||
        JSON.stringify([snapshot.fields,snapshot.options])!==JSON.stringify([prior.fields,prior.options]))
      throw Error('Map settings changed. Refresh geoda_workspace_state.');
    const out=analysis<{values:number[]}>();
    if(!out?.values||out.keys.length!==initial.rows||out.values.length!==initial.rows)throw Error('Use a result with up to '+(target==='colocation'?coLimit:1000)+' rows');
    const next=await host.edit(epoch,{keys:out.keys,fields:[{field,values:out.values}]});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,rows:out.keys.length,...(target==='colocation'?{othersCode:prior.summary?.othersCode}:{})};
  }
  if(name==='geoda_analysis_rows'){
    const conditionalMap=prior.kind==='conditional'&&prior.options?.facet==='map';
    if(!prior.ready||(!conditionalMap&&!referenceRows&&!oneOf(prior.kind,['box','HISTOGRAM','SCATTER','bubble','pcp'])&&prior.kind!=='cartogram'&&prior.kind!=='colocation'&&!methods.includes(prior.kind))||clusterKinds.includes(prior.kind))throw Error('Choose a fitted analysis');
    const out=analysis<{values:number[];categories:number[];coordinates:number[][];displayCoordinates?:number[][];circles:Circle[];centers:number[][];bubbles:Circle[]}>();
    const maxRows=prior.kind==='colocation'?coLimit:1000;
    if(!out?.keys||(args.offset??0)>maxRows)throw Error('Use a fitted result with up to '+maxRows+' rows');
    const {offset=0,limit=100}=args;
    if(conditionalMap){
      if(!out.centers)throw Error('Wait for the conditional map to finish.');
      const rows=out.keys.slice(offset,offset+limit).map((key,i)=>({key,canvasCenter:out.centers[offset+i],
        cell:out.categories[offset+i],category:out.values?.[offset+i]??null}));
      return {epoch,id:prior.id,total:out.keys.length,offset,rows};
    }
    if(out.bubbles){
      const rows=out.keys.slice(offset,offset+limit).map((key,i)=>({key,canvasCircle:out.bubbles[offset+i],
        value:out.values?.[offset+i]??null,category:out.categories?.[offset+i]??null}));
      return {epoch,id:prior.id,total:out.keys.length,offset,rows};
    }
    const layout=out.circles&&cartLayout(out.circles);
    const rows=out.keys.slice(offset,offset+limit).map((key,i)=>({key,...(out.coordinates?
      {coordinates:out.coordinates[offset+i],...(out.displayCoordinates?{displayCoordinates:out.displayCoordinates[offset+i]}:{})}:{value:out.values[offset+i],...(out.categories?{category:out.categories[offset+i]}:{}),...(layout&&out.circles?{circle:out.circles[offset+i],
        canvasCircle:{x:layout.locations[offset+i]![0],y:layout.locations[offset+i]![1],radius:layout.radius[offset+i]}}:{})})}));
    return {epoch,id:prior.id,total:out.keys.length,offset,rows};
  }
  if(name==='geoda_cluster_tree'){
    if(!prior.ready||!treeKinds.includes(prior.kind))throw Error('Choose a fitted regional tree');
    const out=members<Clusters&{tree:Parameters<typeof writeTree>[2]}>();
    if(!out?.tree)throw Error('Choose a fitted tree with up to 1000 rows');
    const complete=args.completeTree??prior.options.completeTree;
    const gwt=writeTree(out.keys,out.labels,out.tree,!!complete);
    const result:Row={epoch,id:prior.id,complete,edges:(gwt.trim().split('\n').length-1)/2,gwt};
    if(args.compareCuts){
      const o=prior.options;
      if(prior.kind!=='redcap'||(o.bound??0)>0||(o.minSize??0)>1||!o.k||o.k>20||!o.linkage||out.keys.length>512)
        throw Error('Compare unconstrained REDCAP trees with up to 20 regions and 512 rows');
      const spec=counterpartTree({...o,linkage:o.linkage},prior.fields);
      const other=await model<Parameters<typeof compareTreeCuts>[1]&{metrics:{betweenRatio:number}}>(spec);
      current();
      const cuts=compareTreeCuts({edges:out.tree.edges,values:out.labels,k:o.k},other);
      const ids=(pairs:[number,number][])=>pairs.map(([i,j])=>[out.keys[i],out.keys[j]]);
      result.comparison={method:spec.options.method,ratio:other.metrics.betweenRatio,
        common:ids(cuts.common),redcap:ids(cuts.red),alternative:ids(cuts.alternative)};
    }
    return result;
  }
  if(name==='geoda_pair_rows'){
    if(!prior.ready||!pairKinds.includes(prior.kind))throw Error('Choose a fitted distance plot');
    const {offset=0,limit=100}=args;
    type PairData=Parameters<typeof pairCsv>[0];
    const data=members<Extract<PairData,{pairs:number[][]}>&{pairs:[number,number,number,number][];bins?:number[][]}>();
    const bins=prior.summary as (PairData&{bins:unknown[]})|undefined;
    if(args.format){
      const scatter=prior.kind==='distanceScatter';
      if(args.bin!==undefined||(!scatter&&(args.offset!==undefined||args.limit!==undefined)))
        throw Error('CSV takes no bin. Only scatter CSV accepts offset and limit.');
      if(scatter?!data?.pairs:!bins?.bins)throw Error('Wait for distance results');
      const total=scatter?data!.pairs.length:bins!.bins.length;
      const csv=pairCsv(scatter?data!:bins!,args.format,offset,limit);
      return {epoch,id:prior.id,offset,total,csv};
    }
    if(prior.kind==='distanceScatter'){
      if(args.bin!==undefined||!data?.pairs)throw Error('Read distance scatter pairs without a bin');
      const rows=data.pairs.slice(offset,offset+limit).map(([a,b,d,v])=>({
        source:data.keys[a!],target:data.keys[b!],geographicDistance:d,variableDistance:v
      }));
      return {epoch,id:prior.id,offset,total:data.pairs.length,rows};
    }
    const slots=args.bin&&data?.bins?.[args.bin-1];
    if(!slots)throw Error('Choose a bin in this correlogram');
    return {epoch,id:prior.id,offset,total:slots.length,keys:slots.slice(offset,offset+limit).map(i=>data!.keys[i])};
  }
  if(name==='geoda_lisa_save'){
    const source=lisaSource;
    if(!source?.fields)throw Error('Choose a fitted local analysis');
    const match=source.kind==='neighborMatch';
    if(!source.ready||(!match&&!localMaps.includes(source.kind)))throw Error('Choose a fitted local analysis');
    if(match?Object.keys(args).some(k=>!oneOf(k,['id','epoch','cardinalityField','probabilityField'])):args.cardinalityField||args.probabilityField)
      throw Error('Use cardinalityField and probabilityField only for Neighbor Match');
    const fit=members<{columns:(number|null)[][];focal:number[]}>(source.id);
    if(!fit||fit.keys.length!==initial.rows||!fit.columns)throw Error('Refresh this analysis before saving results');
    const used=new Set((await query({})).columns.map(v=>v.toLowerCase()));
    const fields=[];
    if(args.derivedField!==undefined&&!oneOf(source.kind,['diffLocal','ebLocal']))throw Error('Choose a differential or EB analysis');
    const join=joinKinds.includes(source.kind);
    if(join?args.clusterField!==undefined:args.neighborField!==undefined||args.focalOnly!==undefined)
      throw Error('Use neighborField and focalOnly only with Join Count, clusterField only with cluster statistics');
    if(args.focalOnly&&fit.focal?.length!==fit.keys.length)throw Error('Refresh the focal group before saving');
    const names:('cardinalityField'|'probabilityField'|'indexField'|'neighborField'|'significanceField'|'clusterField'|'derivedField')[]=match?['cardinalityField','probabilityField']:join?['indexField','neighborField','significanceField']:['indexField','clusterField','significanceField','derivedField'];
    if(args.indicatorFields&&(!quantileKinds.includes(source.kind)||args.indicatorFields.length!==source.fields.length))
      throw Error('Choose one indicator name per selected quantile');
    const outputNames=[...names.map(key=>args[key]),...(args.indicatorFields||[])];
    for(const [i,name] of outputNames.entries()){
      if(name===undefined)continue;
      const field=name.trim(),values=fit.columns[i];
      if(!field||used.has(field.toLowerCase())||!values||values.length!==fit.keys.length)throw Error('Choose distinct new fields for available local results');
      used.add(field.toLowerCase());
      fields.push({field,values:args.focalOnly&&i<3?values.map((v,j)=>fit.focal[j]===1?v:null):values});
    }
    if(!fields.length)throw Error('Choose at least one output column');
    if(JSON.stringify(windows().find(v=>v.id===source.id))!==JSON.stringify(source)||
       linkedLisa&&!windows().some(v=>v.id===prior.id&&v.ready&&v.version===prior.version))throw Error('Local analysis changed');
    const next=await host.edit(epoch,{keys:fit.keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,fields:fields.map(x=>x.field),rows:fit.keys.length};
  }
  if(name==='geoda_moran_results'){
    if(!prior.ready||!moranKinds.includes(linkedPlot?prior.plotKind!:prior.kind))throw Error('Choose a fitted Moran scatter plot');
    if(args.outputs&&!args.fields)throw Error('Moran outputs require field names');
    if(args.analytical){
      const kind=linkedPlot?prior.plotKind!:prior.kind;
      if(kind!=='moran'||args.fields)throw Error('Use a univariate window without output fields');
      const spec=moranSpec({kind,fields:prior.fields,options:prior.options});
      Object.assign(spec.options.params,{analytical:true});
      const report=await host.query(epoch,spec);
      current();
      return {epoch,id:prior.id,report};
    }
    const fit=members<Parameters<typeof moranColumns>[0]&{quadrant:number[];isolateSlots:number[]}>();
    if(!fit||fit.keys.length!==initial.rows)throw Error('Use a fitted window with up to 5000 rows');
    const {keys,z,lag,quadrant,derived}=fit;
    const isolates=new Set(fit.isolateSlots);
    if(args.fields){
      const fields=moranColumns(fit,args.fields,args.outputs,(await query({})).columns);
      const names=fields.map(f=>f.field);
      if(JSON.stringify(windows().find(v=>v.id===prior.id))!==JSON.stringify(prior))throw Error('Moran settings changed');
      const next=await host.edit(epoch,{keys,fields});
      if(!next||next===epoch)throw Error('No table change confirmed');
      return {epoch:next,fields:names,rows:keys.length};
    }
    const {offset=0,limit=100}=args;
    return {epoch,id:prior.id,offset,total:keys.length,rows:keys.slice(offset,offset+limit).map((key,j)=>{
      const i=j+offset;
      return {key,z:z[i],lag:lag[i],quadrant:quadrant[i],isolate:isolates.has(i),...(derived?{derived:derived[i]}:{})};
    })};
  }
  if(name==='geoda_cluster_save'){
    if(!prior.ready||!clusterKinds.includes(prior.kind))throw Error('Choose a fitted cluster window');
    const columnsByField={field:'labels',coreField:'core',membershipField:'membership',outlierField:'outlier'} as const;
    const targets=(Object.keys(columnsByField) as (keyof typeof columnsByField)[]).flatMap(key=>{
      const name=args[key];
      return name==null?[]:[{field:name.trim(),source:columnsByField[key]}];
    });
    if(!targets.length||prior.kind!=='hdbscan30'&&targets.some(t=>t.source!=='labels'))throw Error('Choose a label field or HDBSCAN measures');
    const {columns}=await query({}),used=new Set(columns.map(c=>c.toLowerCase()));
    for(const {field} of targets){
      if(!field||used.has(field.toLowerCase()))throw Error('Choose a new cluster field');
      used.add(field.toLowerCase());
    }
    if(JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('Cluster settings changed');
    const out=members<Clusters>();
    if(!out||out.keys.length!==initial.rows||out.labels.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
    const fields=targets.map(({field,source})=>({field,values:prior.kind==='match22'?out.targetIds:out[source]}));
    if(fields.some(f=>f.values?.length!==initial.rows))throw Error('Incomplete HDBSCAN measures');
    if(args.openMap&&oneOf(prior.kind,['azp','maxp'])&&new Set(out.labels).size>64)
      throw Error('Unique Values supports up to 64 categories. Save the field without a map.');
    if(args.openMap&&!args.field)throw Error('Choose a cluster label field to open a map');
    if(args.openMap&&!clusterMapKinds.includes(prior.kind))throw Error('This result does not support a unique values cluster map');
    if(args.openMap&&oneOf(prior.kind,['scmeans','makespatial'])&&prior.options.sourceClusters)
      throw Error('Show the contiguous result before opening its map.');
    const resultView=args.openMap?{kind:'clusterMap',method:prior.kind,field:fields[0]!.field,
      ...(prior.kind==='match22'?{matchIds:prior.summary?.targetIds}:prior.kind==='ward'?{k:prior.options.k}:prior.kind==='dbscan30'?{star:prior.options.method==='star'}:{})}:undefined;
    const next=await host.edit(epoch,{keys:out.keys,fields},resultView);
    if(!next||next===epoch)throw Error('No table change confirmed');
    const saved={epoch:next,field:args.field?.trim(),fields:fields.map(f=>f.field),rows:initial.rows};
    if(!resultView)return saved;
    // The field is committed even if the renderer closes before it acknowledges the new epoch.
    try{
      const map=await waitFor(()=>host.state()?.epoch===next&&host.windows().find(w=>
        w.kind==='mapView'&&w.ready&&w.fields?.[0]===resultView.field&&w.options?.style==='unique'));
      return {...saved,mapId:map.id};
    }catch{return {...saved,mapId:null,warning:'Field saved. Check geoda_workspace_state for the map.'}}
  }
  if(name==='geoda_cluster_rows'){
    if(!prior.ready||!clusterKinds.includes(prior.kind))throw Error('Choose a fitted cluster window');
    if(args.all&&!args.report)throw Error('Use all with report=true.');
    if(args.report){
      const output=analysis<{densityReports:string[];partitionReport:string}>();
      const reports=output?.densityReports;
      const text=reports?(args.all?reports.join('\n------\n'):reports[0]):output?.partitionReport;
      if(!text||args.all&&!reports||(['category','offset','limit','finalist'] as const).some(k=>args[k]!=null))
        throw Error('Choose a fitted cluster report without row filters. Only density reports support all=true.');
      return {epoch,id:prior.id,text};
    }
    return {epoch,id:prior.id,...clusterPage(members<Clusters>(),args)};
  }
  if(name==='geoda_regression_save'||name==='geoda_regression_rows'){
    if(!prior.ready||prior.kind!=='regression'||!prior.options.classic)throw Error('Run a classic regression first');
    const out=analysis<Parameters<typeof saveColumns>[0]&{reports?:string[]}>();
    if(!out||out.keys.length!==initial.rows)throw Error('Run the regression again');
    const {keys,fitted,residuals,pred_error}=out;
    if(name==='geoda_regression_rows'){
      const {offset=0,limit=100,run}=args;
      const reports=out.reports??[];
      if(run&&!reports[run-1])throw Error('This regression report is unavailable');
      const reportText=run?reports[run-1]:args.report?reports.join('\n'):undefined;
      return {epoch,id:prior.id,total:keys.length,offset,reportCount:reports.length,reportText,rows:keys.slice(offset,offset+limit).map((key,j)=>{
        const i=offset+j;
        return {key,fitted:fitted[i],residual:residuals[i],...(out.model==='ols'?{}:{predictionError:pred_error[i]})};
      })};
    }
    const {epoch:unused,id,...names}=args;
    const fields=saveColumns(out,names,(await query({})).columns);
    if(JSON.stringify(windows().find(v=>v.id===prior.id))!==JSON.stringify(prior))throw Error('Regression changed');
    const next=await host.edit(epoch,{keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,fields:fields.map(x=>x.field),rows:keys.length};
  }
  if(name==='geoda_averages_panel'){
    if(prior.kind!=='averages'||!prior.ready||String(prior.summary?.revision)!==args.revision||
       (await query({})).revision!==args.revision)throw Error('Refresh the Averages Chart and selection revision');
    if(args.format&&('offset' in args||'limit' in args))throw Error('Choose a page or a complete file.');
    const panel=await image({...args,map:'averages'});
    if((await query({})).revision!==args.revision||!windows().some(w=>w.id===args.id&&w.version===prior.version&&w.ready))
      throw Error('Selection or chart changed while reading the panel');
    return {epoch,id:prior.id,...panel};
  }
  if(name==='geoda_neighbor_match'){
    if(prior.kind!=='neighborMatch'||!prior.ready)throw Error('Open a Neighbor Match map first');
    if(args.key!==undefined&&['group','cardinality','page'].some(k=>k in args))throw Error('Use a single key without row filters');
    const detail=await image({...args,map:'neighbors'});
    current();
    if(!windows().some(v=>v.id===prior.id&&v.version===prior.version&&v.ready))throw Error('Stale Neighbor Match window');
    return {epoch,id:prior.id,...detail};
  }
  if(name==='geoda_lisa_map'){
    if((args.layout||oneOf(args.output,['bmp','svg']))&&(args.output==='rows'||args.map==='comparison'))
      throw Error('Choose a single map image.');
    if(args.component!==undefined&&!args.links||args.links&&(args.map!=='cluster'||args.output!=='rows'||args.scope!==undefined))
      throw Error('Connected groups require cluster rows and links, without scope');
    const paired=args.map==='comparison';
    if(!paired&&(args.rightCategory!==undefined||args.overlap!==undefined)||paired&&(args.cell!==undefined||args.scope!==undefined))
      throw Error('Invalid filters for this map');
    const match=args.map==='matches';
    if(match&&args.output==='rows')throw Error('Use geoda_neighbor_match for rows.');
    if(!prior.ready||(prior.kind==='mapOutput'?prior.map!==args.map||args.scope&&(!linkedLisa||!lisaSource?.ready)||args.links||args.cell!==undefined&&prior.role!=='conditionalLisa':
        match?prior.kind!=='neighborMatch':!localMaps.includes(prior.kind)||(prior.options.compareKind?!paired:paired||!prior.options[args.map])))
      throw Error('Invalid or hidden Local Moran map');
    const detail=await image({...args,id:args.scope?lisaSource!.id:targetMap.id});
    current();
    if(!windows().some(v=>v.id===prior.id&&v.version===prior.version))
      throw Error('Stale Local Moran window');
    return {epoch,id:prior.id,map:args.map,...detail};
  }
  if(name==='geoda_view_close'){
    host.close(prior.id);
    await waitFor(()=>!windows().some(v=>v.id===args.id));
    return {epoch,closed:args.id};
  }
  throw Error('Unknown workspace command.');
}
