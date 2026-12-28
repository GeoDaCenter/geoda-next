// Data-only allowlist for a portable set of independently linked windows.
// Never replay commands or external resources from a project file.
const {classicOptions}=require('./classicRegression.cjs');
const {checkedRegression}=require('./regression-view.cjs');
const {methods:studies,rateKinds,analysisOptions:studyOptions,autoAnalysis}=require('./analysisViews.cjs');
const {validMatchIds,densityMaps,clusterSwatch,clusterMapKinds,partitions,partitionOptions,automaticPartition}=require('./clusterViews.cjs');
const {connectivityDisplay,normalizeMapGraph}=require('./graph-display.cjs');
const {mapCamera,legendLayout,mapAppearance}=require('./map-frame.cjs');
const {displayHint}=require('./screen-rect.cjs');
const {placements}=require('./map-windows.cjs');
const onlineThemes=require('./baseStyles.json');
const baseSources=['none','earth','atlas','maplibre',...Object.keys(onlineThemes)];
const themes=require('./category18.json');
const facets=require('./conditional.json');
const localFields={lisa26:1,medianLocal:1,diffLocal:2,ebLocal:2,gearyLocal:1,getis:1,getisStar:1,localBi:2,gearyMulti:-1,joinLocal:1,joinBi:2,joinCo:-1,quantileLocal:1,quantileMulti:-1};
const localMaps=Object.keys(localFields);
const timedLisaKinds=['localBi','lisa26','gearyLocal','getis','getisStar'];
const {cartOptions}=require('./cartogram.cjs');
const {coOptions,schemes,coLimit}=require('./colocation.cjs');
const {regionKinds,regionOptions,regionAuto}=require('./regionalViews.cjs');
const {moranKinds,moranOptions,validGeography}=require('./moranViews.cjs');
const {pairKinds,pairOptions}=require('./pairViews.cjs');
const counts={...Object.fromEntries(pairKinds.map(k=>[k,-1])),...Object.fromEntries(moranKinds.map(k=>[k,-1])),...Object.fromEntries(regionKinds.map(k=>[k,null])),...Object.fromEntries(studies.map(k=>[k,-1])),regression:-1,neighborMatch:-1,bubble:-1,pcp:-1,'3d':3,matrix:-1,conditional:-1,SCATTER:2,HISTOGRAM:1,box:1,averages:-1,compare:2,cartogram:2,colocation:-1,movie:-1,mapView:1,weights22:-1,kmeans:null,kmedians:null,ward:null,dbscan30:null,hdbscan30:null,heat30:null,...localFields};
const styles=['','unique','box15','box30','quartiles','geoquantile','sextiles','octiles','geoequal','geojenks','stddev','percentile'];
// Restore only typed inputs to the local algorithms, never serialized
// results, arbitrary model names, output field writes or executable actions.
function analysisOptions(kind,fields,o){
  if(regionKinds.includes(kind))return regionOptions(kind,fields,o);
  if(partitions.includes(kind))return partitionOptions(kind,fields,o);
  const ward=kind==='ward',heat=kind==='heat30',hdb=kind==='hdbscan30';
  if(fields.length>128||new Set(fields).size!==fields.length)return null;
  if(!['zscore','mad','raw','range','adjust','demean'].includes(o.transform)||
     !['euclidean','manhattan'].includes(o.distance))return null;
  const settings={transform:o.transform,distance:o.distance};
  const bool=keys=>{for(const k of keys)if(typeof o[k]==='boolean')settings[k]=o[k]};
  if(ward){
    if(!fields.length||!Number.isInteger(o.k)||o.k<2||o.k>20||
       !['ward','single','complete','average'].includes(o.linkage)||
       !['source','size'].includes(o.order)||(o.linkage==='ward'&&o.distance!=='euclidean'))return null;
    bool(['explain','legacy_ward','dissimilarity']);
    if(['right','top'].includes(o.treeOrientation))settings.treeOrientation=o.treeOrientation;
    if(['tree','summary','map'].includes(o.hierarchyPage))settings.hierarchyPage=o.hierarchyPage;
    if(['rectangle','circle','line'].includes(o.shape))settings.shape=o.shape;
    if(typeof o.background==='string'&&/^#[0-9a-f]{6}$/i.test(o.background))settings.background=o.background;
    return {...settings,linkage:o.linkage,order:o.order,k:o.k};
  }
  if(!['fields','points'].includes(o.source)&&!(hdb&&o.source==='mds'&&fields.length>=2))return null;
  if((o.source==='points')!==!fields.length)return null;
  if(!hdb&&o.radius!==''&&(!Number.isFinite(o.radius)||o.radius<0))return null;
  settings.source=o.source;
  if(!hdb)settings.radius=o.radius;
  if(o.source==='points'&&o.epsg!=null){
    if(!Number.isInteger(o.epsg)||!(o.epsg===3857||o.epsg>=32601&&o.epsg<=32660||o.epsg>=32701&&o.epsg<=32760))return null;
    settings.epsg=o.epsg;
  }
  if(!heat){
    if(!hdb&&!['dbscan','star'].includes(o.method))return null;
    for(const key of ['minPts','minSize']){
      if(!Number.isSafeInteger(o[key])||o[key]<1||o[key]>2_000_000)return null;
      settings[key]=o[key];
    }
    if(hdb){
      if(o.minSize<2||!['leaf','eom'].includes(o.selection)||
         !Number.isFinite(o.alpha)||o.alpha<.0001||o.alpha>100)return null;
      Object.assign(settings,{selection:o.selection,alpha:o.alpha});
      bool(['allowSingle','legacyScores']);
      if(o.tieOrder!==undefined){
        if(!['current','classic'].includes(o.tieOrder))return null;
        settings.tieOrder=o.tieOrder;
      }
      if(o.mapSpace!==undefined){
        if(!['input','geography'].includes(o.mapSpace))return null;
        settings.mapSpace=o.layer==='core'?'input':o.mapSpace;
      }
      if(['cluster','membership','outlier','core'].includes(o.layer))settings.layer=o.layer;
      if(['rectangle','circle','line'].includes(o.shape))settings.shape=o.shape;
      if(typeof o.background==='string'&&/^#[0-9a-f]{6}$/i.test(o.background))settings.background=o.background;
      if(['all','tree','condensed','summary','map','inspect'].includes(o.panel))settings.panel=o.panel;
      if(o.heatRadius!=null){
        if(!Number.isFinite(o.heatRadius)||o.heatRadius<0)return null;
        settings.heatRadius=o.heatRadius;
      }
    }else{
      bool(['roles','graph']);
      if(['input','geography'].includes(o.mapSpace))settings.mapSpace=o.mapSpace;
      if(['summary','map','inspect'].includes(o.panel)||o.panel==='tree'&&o.method==='star')settings.panel=o.panel;
      if(['rectangle','circle','line'].includes(o.shape))settings.shape=o.shape;
      if(typeof o.background==='string'&&/^#[0-9a-f]{6}$/i.test(o.background))settings.background=o.background;
      return {...settings,method:o.method};
    }
  }
  bool(['single','show','top']);
  for(const k of hdb?['coreField']:['group','coreField'])if(typeof o[k]==='string'&&o[k].length<=1024)settings[k]=o[k];
  for(const k of ['color','stroke'])if(typeof o[k]==='string'&&/^#[0-9a-f]{6}$/i.test(o[k]))settings[k]=o[k];
  if(Number.isFinite(o.opacity)&&o.opacity>=0&&o.opacity<=1)settings.opacity=o.opacity;
  return settings;
}
const {indicatorFields,mapIndicator}=require('./indicatorViews.cjs');
const relatedFields=['initialField','upperField','indicator','boundField','colorField','group','coreField','reference','secondReference','horizontalField','verticalField','compareField','compareSecond'];
function viewFields(v){
  return [...new Set([...v.fields,...(pairKinds.includes(v.kind)?v.options.coordinates:[]),...(['validity22','match22'].includes(v.kind)?indicatorFields(v.options):[]),...relatedFields.map(k=>v.options?.[k])].filter(Boolean))];
}
function conditionalAxes({hm,vm}){
  return ['hm','vm'].filter(key=>({hm,vm})[key]!=='none');
}
function canRestoreFields(view,data){
  const axes=view.kind==='conditional'?conditionalAxes(view.options):[];
  if(view.kind==='HISTOGRAM'&&view.options.method==='unique')return view.fields.every(f=>
    Object.hasOwn(data.columns,f)||Object.hasOwn(data.textConditions??{},f));
  return view.fields.every((f,i)=>Object.hasOwn(data.columns,f)||
    i<axes.length&&view.options[axes[i]]==='unique'&&Object.hasOwn(data.textConditions??{},f));
}
// Cap replay by both features and links. Permutation comparisons keep their original ceiling.
function matchBudget(o,n){
  return n<=4096&&o.neighborCount<n&&n*o.neighborCount<=1000000&&(n<=1000||!o.matchPermutations);
}
// Single-field Animation loads one Rust permutation and values, without a pair of maps.
const movieLimit=50000;
function autoRestore(view,data){
  const rowLimit=view?.kind==='colocation'?coLimit:view?.kind==='movie'&&view.fields.length===1?movieLimit:1000;
  return !!view&&regionAuto(view,data.keys.length)&&automaticPartition(view,data.keys.length)&&(!studies.includes(view.kind)||autoAnalysis(view.kind,view.options,data.keys.length))&&(view.kind==='neighborMatch'?matchBudget(view.options,data.keys.length):data.keys.length<=rowLimit)&&view.fields.length<=(view.kind==='pcp'?pcpLimit:32)&&
    canRestoreFields(view,data)&&viewFields(view).every(f=>view.fields.includes(f)||Object.hasOwn(data.columns,f)||
      localMaps.includes(view.kind)&&Object.hasOwn(data.textConditions??{},f)&&
        (view.options.horizontalField===f&&view.options.hm==='unique'||view.options.verticalField===f&&view.options.vm==='unique')||
      view.kind==='validity22'&&data.fields?.includes(f));
}
// Conditional fields follow the original dialog: active cell variables,
// then X and (for scatter only) Y. Disabled conditions never block edits.
function conditionalFields(names,{hm,vm,facet}){
  return [...(hm==='none'?[]:[names[2]]),...(vm==='none'?[]:[names[3]]),
    ...names.slice(0,facet==='scatter'?2:1)];
}
// Stable dialog roles for compact recipes that omit disabled conditions.
function conditionalRoles(o){
  return conditionalFields([2,3,0,1],o);
}
function conditionalNames({fields,options:{hm,vm}}){
  let i=0;
  const h=hm!=='none'?fields[i++]:null,v=vm!=='none'?fields[i++]:null;
  const x=fields[i],y=fields[i+1]||x;
  return [x,y,h||x,v||y];
}
function classification(options,o,key,n,cut,allowNone){
  const method=o[key];
  if(typeof method!=='string'||!(Object.hasOwn(themes,method)||method==='none'&&allowNone||
     method==='inline'||/^custom:.{1,128}$/.test(method)))return false;
  if(!Number.isInteger(o[n])||o[n]<2||o[n]>10)return false;
  options[key]=method;
  options[n]=o[n];
  if(method==='inline'){
    const a=o[cut];
    if(!Array.isArray(a)||a.length<1||a.length>9||!a.every((v,i)=>Number.isFinite(v)&&(!i||v>a[i-1])))return false;
    options[cut]=a.slice();
  }
  return true;
}
function conditionalOptions(fields,o){
  if(!Object.hasOwn(facets,o.facet)||typeof o.facet!=='string')return null;
  const count=Number(o.hm!=='none')+Number(o.vm!=='none');
  if(!count||fields.length!==count+(o.facet==='scatter'?2:1))return null;
  const options={facet:o.facet};
  if('syncFields' in o){
    if(!Array.isArray(o.syncFields)||o.syncFields.length!==fields.length||o.syncFields.some(v=>typeof v!=='boolean'))return null;
    options.syncFields=o.syncFields.slice();
  }
  if(o.intervals!==undefined){
    if(!Number.isInteger(o.intervals)||o.intervals<1||o.intervals>200)return null;
    options.intervals=o.intervals;
  }
  if(o.legendBackground!==undefined){
    if(typeof o.legendBackground!=='string'||!/^#[0-9a-f]{6}$/i.test(o.legendBackground))return null;
    options.legendBackground=o.legendBackground;
  }
  if(o.displayDigits!==undefined&&Number.isInteger(o.displayDigits)&&o.displayDigits>=0&&o.displayDigits<=9)
    options.displayDigits=o.displayDigits;
  for(const [key,n,cut] of [['hm','hk','hCuts'],['vm','vk','vCuts'],['theme','k','colorCuts']]){
    if(!classification(options,o,key,n,cut,true))return null;
  }
  if(o.smoother!=null){
    const {span,iterations,delta}=o.smoother;
    if(!Number.isFinite(span)||span<.01||span>1||!Number.isInteger(iterations)||iterations<0||iterations>10||
       !Number.isFinite(delta)||delta<.01||delta>1)return null;
    options.smoother={span,iterations,delta};
  }
  return options;
}
// Share one boundary axis so a page change never loses a line segment.
const pcpLimit=512,pcpStride=31;
function axisPages(length){return Math.max(1,Math.ceil((length-1)/pcpStride));}
function axisRange(length,page){
  const total=axisPages(length);
  const start=(Math.min(page,total)-1)*pcpStride;
  return {start,end:Math.min(length,start+pcpStride+1),total};
}
const multiKinds=['pcp','bubble','3d'];
const inRange=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
const triple=(v,lo,hi)=>Array.isArray(v)&&v.length===3&&v.every(t=>inRange(t,lo,hi));
function multiOptions(kind,fields,o){
  const settings={};
  if('syncFields' in o){
    if(!Array.isArray(o.syncFields)||o.syncFields.length!==(kind==='bubble'?4:fields.length)||o.syncFields.some(v=>typeof v!=='boolean'))return null;
    settings.syncFields=o.syncFields.slice();
  }
  const flags=kind==='bubble'?['timeScaleX','timeScaleY','axisFixed','standard','origin','outlines','scientific']:kind==='pcp'?['standard','showAxes','showStats','displayFixed','scientific']:kind==='3d'?['rotate','distances','neighbors','connections','dataPoints']:[];
  for(const key of [...flags,'status']){
    if(key in o){
      if(typeof o[key]!=='boolean')return null;
      settings[key]=o[key];
    }
  }
  const controls=kind==='bubble'?[['opacity',0,1],['scale',.05,2],['axisDigits',0,9],['displayDigits',0,9]]:kind==='pcp'?[['digits',0,6],['displayDigits',0,9]]:
    [['zoom',.35,3],['roll',-180,180],['quality',1,3],['radius',1,12],['lineWidth',.5,5]];
  for(const [key,lo,hi] of controls){
    if(!(key in o))continue;
    if(!inRange(o[key],lo,hi)||(['digits','quality','axisDigits','displayDigits'].includes(key)&&!Number.isInteger(o[key])))return null;
    settings[key]=o[key];
  }
  if(kind==='3d'){
    if(o.pan!==undefined){
      if(!Array.isArray(o.pan)||o.pan.length!==2||!o.pan.every(v=>inRange(v,-1,1)))return null;
      settings.pan=o.pan.slice();
    }
    if(o.angles!==undefined){
      const a=o.angles;
      if(!Array.isArray(a)||a.length!==2||!inRange(a[0],-360,360)||!inRange(a[1],-90,90))return null;
      settings.angles=a.slice();
    }
    if(o.projectTo!==undefined){
      const a=o.projectTo;
      if(!Array.isArray(a)||a.length>3||new Set(a).size!==a.length||!a.every(i=>[0,1,2].includes(i)))return null;
      settings.projectTo=a.slice();
    }
    if(o.brushCenter!==undefined||o.brushSize!==undefined){
      if(!triple(o.brushCenter,-.5,.5)||!triple(o.brushSize,.0001,1))return null;
      settings.brushCenter=o.brushCenter.slice();
      settings.brushSize=o.brushSize.slice();
    }
  }else{
    if(kind==='bubble'?fields.length<2||fields.length>3:
      fields.length<2||fields.length>pcpLimit||new Set(fields).size!==fields.length)return null;
    if(kind==='pcp'&&o.axisPage!==undefined){
      if(!Number.isInteger(o.axisPage)||o.axisPage<1||o.axisPage>axisPages(fields.length))return null;
      if(fields.length>pcpStride+1)settings.axisPage=o.axisPage;
    }
    const color=o.colorField??(kind==='bubble'&&fields[2]||fields[0]);
    if(!color||typeof color!=='string'||color.length>1024)return null;
    settings.colorField=color;
    if(!classification(settings,{theme:kind==='bubble'?'stddev':'none',k:6,...o},'theme','k','colorCuts',true))return null;
  }
  for(const key of kind==='3d'?['point','lineColor','background','highlight']:['bubble','pcp'].includes(kind)?['point','background','legendBackground']:['point']){
    if(o[key]===undefined)continue;
    if(typeof o[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(o[key]))return null;
    settings[key]=o[key];
  }
  if(o.shape!==undefined){
    if(!['rectangle','circle','line'].includes(o.shape))return null;
    settings.shape=o.shape;
  }
  return settings;
}
// GeoDa I, Fig. 16.2. The first entry in each legend is not significant.
// Significance colors are ordered from the first displayed band to the last.
const lisaComparisons={lisa26:'Local Moran',diffLocal:'Differential Local Moran',ebLocal:'EB Local Moran',medianLocal:'Median Local Moran',gearyLocal:'Local Geary',getis:'Local G',getisStar:'Local G*'};
const lisaMethods={none:'Themeless',geoquantile:'Quantile',percentile:'Percentile',box15:'Box Map (Hinge = 1.5)',
  box30:'Box Map (Hinge = 3.0)',stddev:'Standard Deviation',unique:'Unique Values',geojenks:'Natural Breaks',geoequal:'Equal Intervals'};
const lisaBins=[2,3,4,5,6,7,8,9,10];
const lisaBinsByMethod=method=>['geoquantile','geojenks','geoequal'].includes(method);
const lisaDefaults={
  weights:'',seed:123456789,ranges:6,permutations:999,threshold:.05,correction:'alpha',
  cluster:true,significance:true,scatter:false,shape:'rectangle',status:true,
  clusterColors:['#eeeeee','#ff0000','#0000ff','#9999ff','#ff9999'],
  significanceColors:['#eeeeee','#59ff59','#00bf00','#007800','#005000','#003600','#002600']
};
const uniDefaults={...lisaDefaults,significance:false};
const biDefaults={...uniDefaults,clusterColors:schemes.lisa.colors};
const localMoranKinds=['lisa26','medianLocal','diffLocal','ebLocal'];
const gearyDefaults={...uniDefaults,clusterColors:schemes.geary.colors,
  significanceColors:['#f0f0f0','#4bff50','#06c40b','#037406','#014603','#003202','#002600']};
const multiDefaults={...gearyDefaults,clusterColors:[...schemes.multiGeary.colors,schemes.geary.colors[4]]};
const getisDefaults={...gearyDefaults,clusterColors:schemes.localG.colors,rowStandardized:true};
const quantileKinds=['quantileLocal','quantileMulti'];
const joinKinds=['joinLocal','joinBi','joinCo',...quantileKinds];
function quantileOptions(kind,fields,{quantiles,noColocation=false}){
  const single=kind==='quantileLocal';
  if(!Array.isArray(quantiles)||quantiles.length!==fields.length||fields.length<(single?1:2)||fields.length>32||
    typeof noColocation!=='boolean'||(noColocation&&fields.length!==2))return null;
  const recipes=new Set(),used=new Set(['jc','nn','pp_val']),bins=[];
  for(const [i,item] of quantiles.entries()){
    const {k,at,field=single?'QT':'QT'+(i+1)}=item||{};
    const key=JSON.stringify([fields[i],k,at]);
    if(!Number.isInteger(k)||k<2||k>100||!Number.isInteger(at)||at<1||at>k||recipes.has(key)||
      typeof field!=='string'||!field.trim()||field.length>64||used.has(field.trim().toLowerCase()))return null;
    used.add(field.trim().toLowerCase());recipes.add(key);
    bins.push({k,at,field:field.trim()});
  }
  return {quantiles:bins,noColocation};
}
// Carry only a validated recipe across the indicator edit, never a write instruction.
function cubeFields(indices,fields){
  return [1,2,3].map(axis=>fields[indices.indexOf(axis)]);
}

function resultViews(snapshot,view,fields){
  // The host marks the source window, even for identical side-by-side fits.
  // Derive captions from the actual write, never a second set of field names.
  if(view.kind==='mds'||view.kind==='tsne'){
    const {indices,reverse=[]}=view;
    if(!Array.isArray(indices)||!indices.length||indices.length!==fields?.length||
      new Set(indices).size!==indices.length||!Array.isArray(reverse)||
      reverse.some(i=>!indices.includes(i)))throw Error('Invalid embedding outputs');
    const saved=snapshot.map(v=>{
      if(!v.resumeTarget)return v;
      const sne=view.kind==='tsne';
      const count=sne?2:v.options.dimensions;
      const frame=sne?v.options.captureIteration:undefined;
      if(v.kind!==view.kind||indices.some(i=>!Number.isInteger(i)||i<1||i>count)||
        sne&&(!frame||view.iteration!==frame))throw Error('Embedding window changed');
      const prior=sne&&frame!==v.options.axisIteration?null:v.options.axisNames;
      const axisNames=prior?.slice()??Array(count).fill('');
      indices.forEach((k,i)=>{axisNames[k-1]=(reverse.includes(k)?'−':'')+fields[i].field});
      return {...v,options:{...v.options,axisNames,...(sne?{axisIteration:frame}:{})}};
    });
    if(view.open3d){
      if(view.kind!=='mds'||indices.length!==3||!snapshot.some(v=>v.resumeTarget))
        throw Error('Save all three MDS coordinates to open a 3D plot.');
      // The column write can be reordered or sign-flipped. The linked cube
      // uses the actual saved columns in V1, V2, V3 order, with no second flip.
      saved.push({kind:'3d',fields:cubeFields(indices,fields.map(f=>f.field)),options:{}});
    }
    return checkedViews(saved);
  }
  if(view.kind==='clusterMap'){
    const density=densityMaps.includes(view.method);
    const limit=['skater','redcap','azp','maxp','makespatial','validity22'].includes(view.method)?64:20;
    const values=fields?.find(f=>f.field===view.field)?.values;
    if(view.method==='match22'){
      const ids=view.matchIds;
      if(fields?.length!==1||!view.field||!validMatchIds(ids)||!Array.isArray(values)||
          !values.some(v=>v!==null)||values.some(v=>v!==null&&!ids.includes(v)))throw Error('Invalid cluster match output');
      return checkedViews([...snapshot,{kind:'mapView',fields:[view.field],
        options:{style:'unique',clusterSource:view.method,matchIds:ids}}]);
    }
    if(!clusterMapKinds.includes(view.method)||!view.field||fields?.length>(view.method==='hdbscan30'?6:1)||
        !Array.isArray(values)||!values.length||values.some(v=>!Number.isInteger(v)||(density?v<0:v<1||v>limit)))
      throw Error('Invalid cluster map output');
    const labels=[...new Set(values)].sort((a,b)=>a-b);
    if(density){
      if(labels.at(-1)===0)throw Error('No clusters found. Adjust the parameters and run again.');
      if(labels.length>64)throw Error('Unique Values supports up to 64 categories including noise.');
    }
    if(view.method==='ward'&&(!Number.isInteger(view.k)||view.k<2||labels.length!==view.k||
        labels.some((value,i)=>value!==i+1)))throw Error('Saved labels do not match the dendrogram cut.');
    const colors=Object.fromEntries(labels.flatMap((v,i)=>{
      const color=clusterSwatch(density?i:v-1);
      return color?[[i,color]]:[];
    }));
    return checkedViews([...snapshot,{kind:'mapView',fields:[view.field],
      options:{style:'unique',colors,clusterSource:view.method,star:view.star}}]);
  }
  if(view.kind==='neighborMatch')return checkedViews([...snapshot,view]);
  if(!quantileKinds.includes(view.kind))throw Error('Expected a local result window');
  const [next]=checkedViews([view]);
  if(fields.length!==next.options.quantiles.length||fields.some((f,i)=>f.field!==next.options.quantiles[i].field))
    throw Error('Indicator fields do not match the selected quantiles');
  return checkedViews([...snapshot,next]);
}
const joinDefaults={...gearyDefaults,significance:true,cluster:false,clusterColors:schemes.joinCount.colors,upperTail:false};
function lisaStyle(kind){
  if(joinKinds.includes(kind))return joinDefaults;
  if(kind==='getis'||kind==='getisStar')return getisDefaults;
  if(kind==='localBi')return biDefaults;
  if(kind==='gearyLocal')return gearyDefaults;
  if(kind==='gearyMulti')return multiDefaults;
  return localMoranKinds.includes(kind)?uniDefaults:lisaDefaults;
}
const matchDisplay={background:'#ffffff',outlines:true,heatMap:false,heatAuto:true,heatRadius:0,heatUnit:'deg',coreField:'',heatTop:false,
  heatColor:'#286fb9',heatSingle:false,heatOpacity:20/255,heatOutline:false,heatStroke:'#52718d',
  meanCenters:false,meanBorder:'#ffffff',centroids:false,spanningTree:false,thiessen:false,treeWidth:'normal',treeColor:'#276f98',
  connections:true,neighbors:false,hideMap:false,lineColor:'#e31a1c',edgeWidth:'normal',
  highlight:'#162f45',selectedFill:'#ffc363',selectedOpacity:0,neighborColor:'#ffc363',shape:'rectangle',status:true};
const heatKeys=Object.keys(matchDisplay).filter(k=>k.startsWith('heat')||k==='coreField');
function mapHeatStyle(input={}){
  const o=Object.fromEntries(heatKeys.map(k=>[k,Object.hasOwn(input,k)?input[k]:matchDisplay[k]]));
  if(!['heatMap','heatAuto','heatTop','heatSingle','heatOutline'].every(k=>typeof o[k]==='boolean')||
    !inRange(o.heatOpacity,0,1)||!Number.isFinite(o.heatRadius)||o.heatRadius<0||
    typeof o.coreField!=='string'||o.coreField.length>1024||!['m','km','deg'].includes(o.heatUnit)||
    o.heatAuto&&(o.heatUnit!=='deg'||o.coreField!=='')||
    !['heatColor','heatStroke'].every(k=>typeof o[k]==='string'&&/^#[0-9a-f]{6}$/i.test(o[k])))return null;
  return o;
}
function mapShapeStyle(o={}){
  const keys=['meanCenters','centroids','spanningTree','thiessen'];
  const settings=Object.fromEntries([...keys,'treeWidth','treeColor','meanBorder'].map(k=>[k,o[k]??matchDisplay[k]]));
  if(keys.some(k=>typeof settings[k]!=='boolean')||!['light','normal','strong'].includes(settings.treeWidth)||
    !['treeColor','meanBorder'].every(k=>typeof settings[k]==='string'&&/^#[0-9a-f]{6}$/i.test(settings[k])))return null;
  return settings;
}
const matchDefaults={...matchDisplay,neighborCount:6,metric:'euclidean',epsg:4326,distance:'euclidean',matchTransform:'standardize',
  threshold:.001,matchPanel:'cardinality',matchPermutations:0,bonferroni:false,seed:lisaDefaults.seed,ranges:lisaDefaults.ranges};
const matchPanels=['cardinality','graphs','selection','field','gearyMulti'];
const matchOperators={eq:'=',le:'≤',ge:'≥',lt:'<',gt:'>'};
function matchOptions(fields,input){
  const o=Object.fromEntries(Object.entries(matchDefaults).map(([k,d])=>[k,Object.hasOwn(input,k)?input[k]:d]));
  // The first preview only had a Geary comparison.
  if(!['outlines','connections','neighbors','hideMap','status','meanCenters','centroids','spanningTree','thiessen'].every(k=>typeof o[k]==='boolean')||!mapHeatStyle(o)||
     !Number.isInteger(o.selectedOpacity)||o.selectedOpacity<0||o.selectedOpacity>100||
     !['background','treeColor','meanBorder','lineColor','highlight','selectedFill','neighborColor'].every(k=>typeof o[k]==='string'&&/^#[0-9a-f]{6}$/i.test(o[k]))||
     !['light','normal','strong'].includes(o.treeWidth)||!['light','normal','strong'].includes(o.edgeWidth)||!['rectangle','circle','line'].includes(o.shape))return null;
  if(o.matchPanel==='compare')o.matchPanel='gearyMulti';
  if(o.matchPanel==='selection'){
    const keys=input.matchKeys??[];
    if(!Array.isArray(keys)||keys.length>1000||new Set(keys).size!==keys.length||
      keys.some(k=>typeof k!=='string'||!k.length||k.length>1024))return null;
    o.matchKeys=keys.slice();
  }
  if(o.matchPanel==='field'){
    const {compareField,matchOperator='eq',matchValue=1}=input;
    if(typeof compareField!=='string'||!compareField||compareField.length>1024||
       typeof matchOperator!=='string'||!Object.hasOwn(matchOperators,matchOperator)||!Number.isFinite(matchValue))return null;
    Object.assign(o,{compareField,matchOperator,matchValue});
  }
  if(!validGeography(o)||!fields.length||fields.length>32||new Set(fields).size!==fields.length||
     !['euclidean','manhattan'].includes(o.distance)||!['raw','demean','standardize','mad','rangesd','range'].includes(o.matchTransform)||
     !inRange(o.threshold,0,1)||!matchPanels.includes(o.matchPanel)||
     ![0,999,9999,99999].includes(o.matchPermutations)||typeof o.bonferroni!=='boolean'||
     !Number.isSafeInteger(o.seed)||o.seed<0||!Number.isInteger(o.ranges)||o.ranges<1||o.ranges>256)return null;
  if(o.matchPermutations&&(o.matchPanel!=='gearyMulti'||fields.length<2||o.distance!=='euclidean'||o.matchTransform!=='standardize'))return null;
  return o;
}
function matchPlan(fields,o){
  const geographic={k:o.neighborCount,metric:o.metric,epsg:o.epsg};
  return {match:{fields,geographic,distance:o.distance,transform:o.matchTransform},
    geary:o.matchPermutations?{fields,kind:'gearyMulti',knn:geographic,alpha:.01,permutations:o.matchPermutations,seed:o.seed,ranges:o.ranges}:null};
}
function lisaOptions(input,kind,field){
  const defaults=lisaStyle(kind);
  const o=Object.fromEntries(Object.entries(defaults).map(([k,d])=>[k,Object.hasOwn(input,k)?input[k]:d]));
  if(['gearyLocal','getis','getisStar'].includes(kind)&&o.scatter)return null;
  if(joinKinds.includes(kind)&&(o.cluster||o.scatter||!o.significance||typeof o.upperTail!=='boolean'||(input.compareKind&&input.compareKind!=='none')))return null;
  if('rowStandardized' in o&&typeof o.rowStandardized!=='boolean')return null;
  if(kind==='medianLocal'){
    o.separateMedians=input.separateMedians??false;
    if(typeof o.separateMedians!=='boolean')return null;
  }
  if(typeof o.weights!=='string'||o.weights.length>1024||
    !Number.isSafeInteger(o.seed)||o.seed<0||!Number.isInteger(o.ranges)||o.ranges<1||o.ranges>256||
    !Number.isInteger(o.permutations)||o.permutations<9||o.permutations>99999||
    !Number.isFinite(o.threshold)||o.threshold<=0||o.threshold>1||
    !['alpha','fdr','bonferroni'].includes(o.correction)||!['rectangle','circle','line'].includes(o.shape)||
    !['cluster','significance','scatter','status'].every(k=>typeof o[k]==='boolean')||
    !(o.cluster||o.significance||o.scatter))return null;
  for(const [field,m,k] of [['horizontalField','hm','hk'],['verticalField','vm','vk']]){
    const name=input[field]===undefined?'':input[field];
    if(typeof name!=='string'||name.length>1024)return null;
    if(!name){
      if(m in input||k in input)return null;
      continue;
    }
    const method=input[m]===undefined?'geoquantile':input[m],bins=input[k]===undefined?3:input[k];
    if(typeof method!=='string'||!(Object.hasOwn(lisaMethods,method)||/^custom:.{1,128}$/.test(method))||!Number.isInteger(bins)||!lisaBins.includes(bins))return null;
    o[field]=name;o[m]=method;
    o[k]=lisaBinsByMethod(method)||method.startsWith('custom:')?bins:['none','unique'].includes(method)?2:6;
  }
  if('axisDigits' in input){
    if(!(o.horizontalField||o.verticalField)||!Number.isInteger(input.axisDigits)||input.axisDigits<0||input.axisDigits>9)return null;
    o.axisDigits=input.axisDigits;
  }
  for(const [key,allowed] of [['sync',timedLisaKinds.includes(kind)],['syncSecond',kind==='localBi'],['syncX',o.horizontalField],['syncY',o.verticalField]]){
    if(key in input){
      if(typeof input[key]!=='boolean'||!allowed)return null;
      o[key]=input[key];
    }
  }
  if('conditionalWindow' in input){
    if(typeof input.conditionalWindow!=='boolean'||!(o.horizontalField||o.verticalField)||joinKinds.includes(kind))return null;
    if(input.conditionalWindow)o.conditionalWindow=true;
  }
  const {compareKind='none',compareField=field,compareMap='cluster',medianAxes='legacy',compareStandard=true}=input;
  const getis=['getis','getisStar'].includes(compareKind);
  if(['diffLocal','ebLocal'].includes(compareKind)){
    const {compareSecond}=input;
    if(typeof compareSecond!=='string'||!compareSecond||compareSecond.length>1024||compareSecond===compareField)return null;
    o.compareSecond=compareSecond;
  }else if('compareSecond' in input)return null;
  if(compareKind==='reverse'){
    if(kind!=='localBi'||'compareField' in input||!['cluster','significance'].includes(compareMap))return null;
    Object.assign(o,{compareKind,compareMap});
  }else if(compareKind!=='none'){
    if(typeof compareKind!=='string'||!Object.hasOwn(lisaComparisons,compareKind)||
      typeof compareField!=='string'||!compareField||compareField.length>1024||
      (kind==='lisa26'&&compareKind==='lisa26'&&compareField===field)||!['cluster','significance'].includes(compareMap)||
      !['legacy','separate'].includes(medianAxes)||typeof compareStandard!=='boolean')return null;
    Object.assign(o,{compareKind,compareField,compareMap});
    if(getis)o.compareStandard=compareStandard;
    if(compareKind==='medianLocal')o.medianAxes=medianAxes;
  }else if('compareField' in input||'compareMap' in input)return null;
  if(!getis&&'compareStandard' in input||compareKind!=='medianLocal'&&'medianAxes' in input)return null;
  if(o.weights==='@knn'){
    const {neighborCount,metric,epsg}=input;
    if(!validGeography(input))return null;
    Object.assign(o,{neighborCount,metric,epsg});
  }
  for(const k of ['clusterColors','significanceColors']){
    if(!Array.isArray(o[k])||o[k].length!==defaults[k].length||
      !o[k].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))return null;
    o[k]=o[k].slice();
  }
  return o;
}
function viewState(kind,fields,options={},rect){
  if(typeof kind!=='string'||!Object.hasOwn(counts,kind)||!Array.isArray(fields)||(counts[kind]>0&&fields.length!==counts[kind])||
     fields.some(f=>typeof f!=='string'||!f||f.length>1024)||!options||typeof options!=='object')return null;
  const view={kind,fields,options:counts[kind]===null?analysisOptions(kind,fields,options):{}};
  if(kind==='cartogram')view.options=cartOptions(options);
  if(kind==='colocation')view.options=coOptions(fields,options);
  if(kind==='averages'){
    const {meanGroups=['selected','unselected'],periods=[0,0],seriesName='',fixed=true,
      valueRange=[],axisDigits=2,axisFixed=false,showSettings=true}=options;
    if(!fields.length||fields.length>4096||new Set(fields).size!==fields.length||
       typeof seriesName!=='string'||seriesName.length>1024||(fields.length>2&&!seriesName)||
       !Array.isArray(meanGroups)||meanGroups.length!==2||
       !meanGroups.every(g=>['selected','unselected','all'].includes(g))||
       (meanGroups.includes('all')&&!meanGroups.every(g=>g==='all'))||
       !Array.isArray(periods)||periods.length!==2||!periods.every(i=>Number.isInteger(i)&&i>=0&&i<fields.length)||
       typeof fixed!=='boolean'||typeof axisFixed!=='boolean'||typeof showSettings!=='boolean'||!Number.isInteger(axisDigits)||axisDigits<0||axisDigits>6||
       !Array.isArray(valueRange)||valueRange.length!==0&&
          (valueRange.length!==2||!valueRange.every(Number.isFinite)||valueRange[0]>=valueRange[1]))return null;
    view.options={meanGroups,periods,seriesName,fixed,valueRange,axisDigits,axisFixed,showSettings};
  }
  if(kind==='movie'){
    if(fields.length!==1&&fields.length!==2)return null;
    const {frame=0,speed,movieSpeed,cumulative=true,descending=false,loop=true,reverse=false,showSettings=true}=options;
    if(!Number.isSafeInteger(frame)||frame<0||(speed!==undefined&&(movieSpeed!==undefined||!Number.isInteger(speed)||speed<1||speed>10))||
        (movieSpeed!==undefined&&(!Number.isInteger(movieSpeed)||movieSpeed<0||movieSpeed>100))||
        [cumulative,descending,loop,reverse,showSettings].some(v=>typeof v!=='boolean'))return null;
    // Save a paused cursor. Never serialize a pending selection or playback.
    view.options={frame,...(speed===undefined?{movieSpeed:movieSpeed??33}:{speed}),cumulative,descending,loop,reverse,showSettings};
  }
  if(kind==='regression')view.options=options.classic===true?classicOptions(fields,options):checkedRegression(fields,options);
  if(studies.includes(kind))view.options=studyOptions(kind,fields,options);
  if(kind==='weights22'){
    const {connectivity='histogram',axes=true,statistics=false,intervals=0,barColor,weightsName}=options;
    if(weightsName!==undefined&&(typeof weightsName!=='string'||!weightsName.trim()||weightsName.length>256))return null;
    if(fields.length||!['histogram','map','graph'].includes(connectivity)||typeof axes!=='boolean'||
      typeof statistics!=='boolean'||barColor!==undefined&&(typeof barColor!=='string'||!/^#[0-9a-f]{6}$/i.test(barColor))||
      !Number.isInteger(intervals)||intervals<0||intervals>120)return null;
    const display=weightsName&&connectivity!=='histogram'?connectivityDisplay(connectivity,options.display):undefined;
    if(display===null||options.display!==undefined&&!display)return null;
    const paper=weightsName&&connectivity==='histogram';
    if(options.status!=null&&(!paper||typeof options.status!=='boolean')||
       options.background!=null&&(!paper||typeof options.background!=='string'||!/^#[0-9a-f]{6}$/i.test(options.background)))return null;
    view.options={connectivity,axes,statistics,intervals,
      ...(paper&&{status:options.status??true,background:options.background??'#ffffff'}),...(barColor&&{barColor}),...(weightsName&&{weightsName}),...(display&&{display})};
  }
  if(pairKinds.includes(kind))view.options=pairOptions(kind,fields,options);
  if(moranKinds.includes(kind))view.options=moranOptions(kind,fields,options);
  if(kind==='neighborMatch')view.options=matchOptions(fields,options);
  if(kind==='joinCo'&&(fields.length<2||fields.length>32))return null;
  if((kind==='matrix'||kind==='gearyMulti')&&(fields.length<2||fields.length>32||new Set(fields).size!==fields.length))return null;
  if(localMaps.includes(kind)){
    if(kind!=='quantileMulti'&&new Set(fields).size!==fields.length)return null;
    view.options=lisaOptions(options,kind,fields[0]);
    if('syncFields' in options){
      const flags=options.syncFields;
      if(!view.options||kind!=='gearyMulti'||!Array.isArray(flags)||flags.length!==fields.length||
          flags.some(value=>typeof value!=='boolean'))return null;
      view.options.syncFields=flags.slice();
    }
    if(quantileKinds.includes(kind)){
      const bins=quantileOptions(kind,fields,options);
      if(!view.options||!bins)return null;
      Object.assign(view.options,bins);
    }
  }
  if(multiKinds.includes(kind))view.options=multiOptions(kind,fields,options);
  if(kind==='conditional')view.options=conditionalOptions(fields,options);
  if(!view.options)return null;
  if(options.mapGraph!==undefined){
    const g=normalizeMapGraph(options.mapGraph);
    if(!['mapView','colocation',...rateKinds].includes(kind)||!g)return null;
    view.options.mapGraph=g;
  }
  const flags=kind==='matrix'?['axisFixed','standard','regimes','linear','lowess','slopes','details']:
    kind==='conditional'?['regression','status','legendFixed','showAxes','slopes','axisFixed','displayFixed','outlines','scientific','boundary']:kind==='SCATTER'?['axisFixed','displayFixed','syncX','syncY','timeScale','timeScaleX','timeScaleY','fixed','regimes','statistics','origin','status','linear','lowess','standard']:
    kind==='mapView'?['showSettings']:kind==='compare'?['bars','descending']:kind==='box'||kind==='HISTOGRAM'?['axisFixed','displayFixed','sync','fixed','showStats','status','showAxes']:[];
  if(kind==='box'||kind==='HISTOGRAM'){
    for(const key of ['displayDigits','axisDigits'])if(Number.isInteger(options[key])&&options[key]>=0&&options[key]<=9)view.options[key]=options[key];
    for(const key of ['markColor','background'])if(typeof options[key]==='string'&&/^#[0-9a-f]{6}$/i.test(options[key]))view.options[key]=options[key];
    for(const key of ['manual','count'])if(Number.isInteger(options[key])&&options[key]>=0&&options[key]<4096)view.options[key]=options[key];
  }
  for(const k of flags)if(typeof options[k]==='boolean')view.options[k]=options[k];
  if(kind==='SCATTER'&&options.unselectedAlpha!=null){
    if(!Number.isInteger(options.unselectedAlpha)||options.unselectedAlpha<0||options.unselectedAlpha>255)return null;
    view.options.unselectedAlpha=options.unselectedAlpha;
  }
  if(kind==='SCATTER'||kind==='matrix'||kind==='conditional'){
    for(const k of ['point','line','background'])if(typeof options[k]==='string'&&/^#[0-9a-f]{6}$/i.test(options[k]))view.options[k]=options[k];
    if(['rectangle','circle','line'].includes(options.shape))view.options.shape=options.shape;
    for(const [k,min,max] of [['span',.01,1],['delta',kind==='matrix'?.01:0,1],['digits',0,10],['axisDigits',0,10],['iterations',0,10]]){
      const v=options[k];
      if(Number.isFinite(v)&&v>=min&&v<=max&&(['span','delta'].includes(k)||Number.isInteger(v)))view.options[k]=v;
    }
  }
  const connectionMap=kind==='weights22'&&!!view.options.display;
  if(connectionMap||kind==='mapView'){
    const frame=mapCamera(options);
    if(!frame)return null;
    Object.assign(view.options,frame);
  }
  if((kind==='mapView'||connectionMap)&&options.basemap!=null){
    if(!baseSources.includes(options.basemap))return null;
    view.options.basemap=options.basemap;
    if(options.transparency!=null){
      if(!Number.isInteger(options.transparency)||options.transparency<0||options.transparency>100)return null;
      view.options.transparency=options.transparency;
    }
    for(const k of ['labels','rivers','monochrome'])if(typeof options[k]==='boolean')view.options[k]=options[k];
    // The current session's permission to fetch tiles is deliberately absent.
  }
  if(connectionMap||kind==='mapView'||kind==='cartogram'||kind==='conditional'){
    const frame=legendLayout(options);
    if(!frame)return null;
    Object.assign(view.options,frame);
  }
  if(kind==='mapView'||kind==='cartogram'){
    const order=options.legendOrder;
    if(kind==='mapView'&&Array.isArray(order)&&order.length<=66&&new Set(order).size===order.length&&
       order.every(i=>Number.isInteger(i)&&i>=0&&i<order.length))view.options.legendOrder=order.slice();
    const frame=mapAppearance(options,kind);
    if(!frame)return null;
    Object.assign(view.options,frame);
  }
  if(kind==='mapView'){
    const shapes=mapShapeStyle(options);
    const heat=mapHeatStyle(options);
    if(!shapes||!heat)return null;
    Object.assign(view.options,shapes,heat);
    if(options.shape!=null&&!['rectangle','circle','line'].includes(options.shape))return null;
    view.options.shape=options.shape??'rectangle';
    if(options.status!=null&&typeof options.status!=='boolean')return null;
    view.options.status=options.status??true;
    if(options.style==='unique'&&clusterMapKinds.includes(options.clusterSource)){
      if(options.clusterSource==='match22'){
        if(!validMatchIds(options.matchIds))return null;
        view.options.matchIds=options.matchIds.slice();
      }
      view.options.clusterSource=options.clusterSource;
      if(options.clusterSource==='dbscan30'&&options.star===true)view.options.star=true;
    }
    if(options.style==='geojenks'&&options.naturalBreaks!=null){
      if(!['classic','exact'].includes(options.naturalBreaks))return null;
      view.options.naturalBreaks=options.naturalBreaks;
    }
    if(options.style==='themeless')view.options.style=options.style;
    if(require('./classicMaps.cjs').variableClasses.includes(options.style)&&Number.isInteger(options.k)&&options.k>=2&&options.k<=10)
      view.options.k=options.k;
  }
  if(kind==='mapView'&&options.colors){
    view.options.colors=Object.fromEntries(Object.entries(options.colors).filter(([k,v])=>/^(?:[0-9]|[1-5][0-9]|6[0-3])$/.test(k)&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)));
  }
  if(kind==='compare'||kind==='mapView'){
    for(const k of ['style','secondary']){
      const v=options[k];
      if((styles.includes(v)&&(k==='secondary'||v))||typeof v==='string'&&/^custom:.{1,128}$/.test(v))view.options[k]=v;
    }
    for(const [sync,reference] of [['sync','reference'],['syncSecond','secondReference']].slice(0,fields.length)){
      if(typeof options[sync]==='boolean')view.options[sync]=options[sync];
      const source=options[reference];
      if(typeof source==='string'&&source.length&&source.length<=1024)view.options[reference]=source;
    }
  }
  if((kind==='box'||kind==='conditional')&&[1.5,3].includes(options.hinge))view.options.hinge=options.hinge;
  if(kind==='matrix'){
    if(typeof options.multicolor==='boolean')view.options.multicolor=options.multicolor;
    if(Number.isInteger(options.intervals)&&options.intervals>0&&options.intervals<=200)view.options.intervals=options.intervals;
  }
  if(kind==='HISTOGRAM'){
    for(const key of ['binColumns','multicolor'])if(typeof options[key]==='boolean')view.options[key]=options[key];
    if(['histogram','unique'].includes(options.method)||typeof options.method==='string'&&/^custom:.{1,128}$/.test(options.method))
      view.options.method=options.method;
    if(Number.isInteger(options.intervals)&&options.intervals>=1&&options.intervals<=200)view.options.intervals=options.intervals;
  }
  if(rect&&['x','y','width','height'].every(k=>Number.isFinite(rect[k])&&Math.abs(rect[k])<=32768)
    &&rect.width>=280&&rect.height>=180){
    const {x,y,width,height}=rect;
    view.rect={x,y,width,height,...displayHint(rect)};
  }
  return view;
}
function checkedViews(list){
  if(!Array.isArray(list)||list.length>16)throw Error('A project can restore up to 16 comparison windows.');
  return list.map(v=>{
    const valid=v&&viewState(v.kind,v.fields,v.options,v.rect);
    if(!valid)throw Error('Invalid comparison window in project.');
    const outlets=placements(v.kind,v.outlets);
    if(Object.keys(outlets).length)valid.outlets=outlets;
    return valid;
  });
}
// Only the already-open, independently linked windows participate. Resolve
// dependencies against a fresh snapshot before sending a mutation to Rust.
function editImpact(edit,project){
  if(edit.history)return project?.[edit.history==='undo'?'tableUndo':'tableRedo']||{};
  const v=edit.variable;
  if(v?.action==='set')return {
    rename:v.field!==v.name?[v.field,v.name]:null,
    unavailable:['number','integer'].includes(v.format?.kind)?[]:[v.field]
  };
  if(v?.action==='drop'||v?.action==='dropmany')return {unavailable:v.fields||[v.field]};
  return {};
}
function affectedViews(views,fields){
  return views.filter(v=>viewFields(v).some(f=>fields.includes(f)));
}
function editViews(views,edit,project,resumeWeights){
  // Only the initiating dialog resumes after this edit. This is transient
  // state, never part of the saved weights matrix or project options.
  if(resumeWeights&&edit.variable?.initial?.sequence==='recordIds'){
    const at=views.findIndex(v=>v.resumeTarget&&v.kind==='weights22'&&!v.options.weightsName);
    views=views.slice();
    const {resumeTarget,...manager}=at<0?viewState('weights22',[],{}):views[at];
    views[at<0?views.length:at]={...manager,resumeWeights:{kind:resumeWeights.kind,name:resumeWeights.name,params:resumeWeights.params,id:edit.variable.name}};
  }
  const {rename,unavailable=[]}=editImpact(edit,project);
  const conflicts=affectedViews(views,unavailable);
  if(conflicts.length)throw Error('Change the variable or close the linked windows first · '+
    conflicts.map(v=>viewFields(v).join(' × ')).join(', '));
  if(!rename)return views;
  const mapped=f=>f===rename[0]?rename[1]:f;
  return views.map(v=>{
    const options={...v.options};
    if(pairKinds.includes(v.kind))options.coordinates=options.coordinates.map(mapped);
    if(v.kind==='validity22')options.additional=options.additional.map(v=>mapIndicator(v,mapped));
    if(['validity22','match22'].includes(v.kind))for(const key of ['originIndicator','targetIndicator'])options[key]=mapIndicator(options[key],mapped);
    for(const key of relatedFields)if(options[key])options[key]=mapped(options[key]);
    return {...v,fields:v.fields.map(mapped),options};
  });
}
// Allow restored plots to share a laptop display. Dialogs and analyses
// keep their usual minimum width.
function studyWidth(kind,normal){
  if(kind==='mapView'||kind==='colocation')return 360;
  return [...multiKinds,'conditional','matrix','HISTOGRAM','SCATTER','box','averages'].includes(kind)?560:normal;
}
// Keep each display's tiled rows independent. If screens are missing (including
// a desktop project opened in a browser), fit the displaced windows together
// with those on the toolbar screen, preserving stacking order and outlet roles.
function restoreLayout(views,area,normal,others=[]){
  const screens=new Map(others.map(screen=>[screen.screenOffset.join(),screen]));
  const groups=new Map();
  const result=views.map(v=>({...v,...(v.outlets&&{outlets:{...v.outlets}})}));
  function add(kind,rect,put,linked){
    const offset=rect?.screenOffset;
    const target=screens.get(offset?.join())??area;
    if(!groups.has(target))groups.set(target,[]);
    groups.get(target).push({kind,rect,put,linked,missing:!!offset&&target===area});
  }
  for(const v of result){
    add(v.kind,v.rect,r=>{if(r)v.rect=r},false);
    for(const [role,r] of Object.entries(v.outlets??{})){
      if(!r.closed&&r.width)add('mapOutput',r,p=>{v.outlets[role]=p},true);
    }
  }
  for(const [target,items] of groups){
    if(!items.some(w=>w.missing)){
      const parents=items.filter(w=>!w.linked);
      const fitted=fitComparisonRow(parents,target,normal);
      parents.forEach((w,i)=>w.put(fitted[i].rect));
      continue;
    }
    const frames=items.filter(w=>w.rect);
    const gap=6,top=target.top??0;
    const min=Math.max(...frames.map(w=>w.linked?350:studyWidth(w.kind,normal)));
    const cols=Math.max(1,Math.min(frames.length,Math.floor((target.width-gap)/(min+gap))));
    const rows=Math.ceil(frames.length/cols);
    const width=Math.floor((target.width-gap)/cols)-gap;
    const height=Math.floor((target.height-top-gap)/rows)-gap;
    frames.sort((a,b)=>{
      const [ax,ay]=a.rect.screenOffset??[0,0], [bx,by]=b.rect.screenOffset??[0,0];
      return ay-by||ax-bx||a.rect.y-b.rect.y||a.rect.x-b.rect.x;
    });
    frames.forEach(({rect,put},i)=>{
      const {screenOffset,...rest}=rect;
      if(width>=min&&height>=440){
        put({...rest,x:gap+(i%cols)*(width+gap),y:top+gap+Math.floor(i/cols)*(height+gap),width,height});
      }else{
        // A small laptop cannot tile all views. Keep title bars reachable.
        const delta=Math.min(32,Math.max(0,Math.floor((target.height-top-440)/frames.length)));
        const y=top+delta*i;
        put({...rest,x:Math.min(i*18,Math.max(0,target.width-min)),y,
          width:Math.min(rest.width,Math.max(min,target.width-i*18)),height:Math.min(rest.height,Math.max(440,target.height-y))});
      }
    });
  }
  return result;
}
// Preserve intentional layering. Only resize rows that form a tiled grid.
// The original array order doubles as the window stacking order.
function fitComparisonRow(views,area,normal){
  if(views.length<2||views.some(v=>!v.rect))return views;
  const bands=[];
  for(const item of views.map((v,i)=>({v,i})).sort((a,b)=>a.v.rect.y-b.v.rect.y)){
    const {y,height}=item.v.rect;
    const last=bands.at(-1);
    if(!last||y>=last.bottom)bands.push({top:y,bottom:y+height,items:[item]});
    else last.items.push(item);
  }
  if(bands.length===1)return fitOneRow(views,area,normal);
  for(const {top,bottom,items} of bands){
    let end=-Infinity,min=0;
    for(const {v:{kind,rect:r}} of items.sort((a,b)=>a.v.rect.x-b.v.rect.x)){
      if(r.y!==top||r.y+r.height!==bottom||r.x<end)return views;
      end=r.x+r.width;
      min+=studyWidth(kind,normal);
    }
    if(min>area.width)return views;
  }
  const resize=bands.at(-1).bottom>area.height;
  const spare=area.height-440*bands.length;
  if(resize&&spare<0)return views;
  const top=Math.min(area.top??0,Math.max(0,spare-4*(bands.length+1)));
  const gap=Math.min(10,Math.floor((spare-top)/(bands.length+1)));
  const height=Math.floor((area.height-top-(bands.length+1)*gap)/bands.length);
  const fitted=views.slice();
  bands.forEach(({items},j)=>{
    const row=items.map(({v})=>resize?{...v,rect:{...v.rect,y:top+gap+j*(height+gap),height}}:v);
    fitOneRow(row,area,normal).forEach((v,i)=>{fitted[items[i].i]=v});
  });
  return fitted.every((v,i)=>v===views[i])?views:fitted;
}
function fitOneRow(views,area,normal){
  const row=views.map(({kind,rect},i)=>({i,...rect,min:studyWidth(kind,normal)})).sort((a,b)=>a.x-b.x);
  if(row.some((v,i)=>i&&row[i-1].x+row[i-1].width>v.x)||
     Math.max(...row.map(r=>r.y))>=Math.min(...row.map(r=>r.y+r.height)))return views;
  const last=row.at(-1);
  const keepX=row[0].x>=0&&last.x+last.width<=area.width&&row.every(r=>r.width>=r.min);
  if(keepX&&row.every(r=>r.y+r.height<=area.height))return views;
  const available=area.width-row.reduce((n,r)=>n+r.min,0);
  if(available<0)return views;
  const gap=Math.min(10,Math.floor(available/(row.length+1)));
  const spare=available-(row.length+1)*gap;
  const flex=row.reduce((n,r)=>n+Math.max(0,r.width-r.min),0);
  const scale=flex?Math.min(1,spare/flex):0;
  const result=views.slice();
  let x=gap+Math.floor((spare-flex*scale)/2);
  for(const r of row){
    const width=keepX?r.width:r.min+Math.floor(Math.max(0,r.width-r.min)*scale);
    const y=r.y+r.height<=area.height?r.y:Math.max(0,Math.min(r.y,120,area.height-440));
    const height=Math.min(r.height,area.height-y);
    result[r.i]={...views[r.i],rect:{...displayHint(views[r.i].rect),x:keepX?r.x:x,y,width,height}};
    x+=width+gap;
  }
  return result;
}
// Desktop uses work-area coordinates. Web uses viewport coordinates.
function fitWindow(rect,area,minWidth,minHeight){
  const width=Math.min(area.width,Math.max(minWidth,Math.round(rect.width)));
  const height=Math.min(area.height,Math.max(minHeight,Math.round(rect.height)));
  const x=Math.max(0,Math.min(area.width-width,Math.round(rect.x)));
  const y=Math.max(0,Math.min(area.height-height,Math.round(rect.y)));
  return {x,y,width,height};
}
// Standalone graph and map windows start in different modes. Normalize
// saved projects and tool updates before passing settings to a renderer.
// Resolve one command from the same menu as the independent map.
function rateVariableMap(kind,{field,id,fields,options},theme){
  if(!require('./analysisViews.cjs').rateKinds.includes(kind))throw Error('Choose an active rate map.');
  if(id==='colocation'){
    const view=viewState('colocation',fields,options);
    if(!view||!view.fields.every(f=>theme?.columns?.includes(f)))throw Error('Choose two or more integer fields.');
    return view;
  }
  const command=require('./classicMaps.cjs').types.flatMap(item=>item.children??[item]).find(c=>c.id===id);
  if(!command||!theme?.columns?.includes(field))
    throw Error('Choose an available map and numeric field.');
  const {method:style,k}=command.facet;
  return viewState('mapView',[field],{style,k,...(style==='geojenks'?{naturalBreaks:'classic'}:{})});
}

function connectivityWindow(spec,names){
  const {connectivity,weightsName}=spec;
  const view=viewState('weights22',[],{connectivity,weightsName});
  if(!view||!weightsName||!names?.includes(weightsName))throw Error('Choose an available weights matrix.');
  return view;
}

// Offer the most recently opened compatible plot as a draft. Never
// auto-run it or substitute its fields for an explicit project recipe.
function plotDraft(kind,views){
  if(kind!=='3d'&&kind!=='bubble')return;
  for(const view of Array.from(views).reverse()){
    const plot=view.settings??view.savedView;
    if((plot?.kind==='bubble'||plot?.kind==='3d')&&plot.fields.length===3)return plot.fields.slice();
  }
}
module.exports={mapHeatStyle,heatKeys,mapShapeStyle,cubeFields,conditionalRoles,plotDraft,movieLimit,pcpLimit,axisPages,axisRange,rateVariableMap,connectivityDisplay,connectivityWindow,timedLisaKinds,conditionalAxes,canRestoreFields,resultViews,matchBudget,matchDisplay,quantileKinds,quantileOptions,joinKinds,localMoranKinds,matchPanels,matchOperators,lisaStyle,matchDefaults,matchPlan,localMaps,lisaDefaults,lisaMethods,lisaBins,lisaBinsByMethod,lisaComparisons,restoreLayout,fitComparisonRow,studyWidth,multiKinds,onlineThemes,baseSources,fitWindow,conditionalFields,conditionalNames,styles,viewFields,autoRestore,viewState,checkedViews,editViews,affectedViews};
