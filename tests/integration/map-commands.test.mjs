import {attachViews,detachViews} from '../../apps/shared/project-db.ts';
test('cartogram companion keeps a bounded frame without geometry or the parent settings',()=>{
  const rect={x:0,y:0,width:480,height:420};
  const outlet=outline=>detachViews(attachViews('{}',[{kind:'cartogram',fields:['a','a'],options:{linkedMap:true},
    outlets:{outline:{...rect,outline}}}])).views[0].outlets.outline;
  const frame={camera:[.3,.4,1.5],shape:'line',legendPosition:[.2,.3],legendWidth:160};
  assert.deepEqual(outlet({...frame,keys:['abc'],geometry:[1],cartIterations:3}),{...rect,outline:frame});
  for(const patch of [{camera:[0,0,25]},{shape:'other'},{legendPosition:[.2,2]},{legendWidth:139},{colors:['red']}])
    assert.deepEqual(outlet({...frame,...patch}),rect);
});

test('linked scatter display excludes source and simulation parameters',()=>{
  const rect={x:1,y:2,width:420,height:360};
  const outlet=scatterStyle=>detachViews(attachViews('{}',[{kind:'lisa26',fields:['p'],options:{scatter:true,cluster:true},
    outlets:{localScatter:{...rect,scatterStyle}}}])).views[0].outlets.localScatter;
  const style={point:'#887733',span:.27,iterations:2,origin:false};
  assert.deepEqual(outlet(style),{...rect,scatterStyle:style});
  for(const patch of [{weights:'Q'},{fields:['p']},{seed:1},{permutations:999},{span:0},{origin:1},{point:'red'},{keys:[5]}])
    assert.deepEqual(outlet({...style,...patch}),rect);
});
import {referenceEdit,validModel,position} from '../../apps/shared/map-windows.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapCommand,mapState,mapTools} from '../../apps/shared/mapCommands.ts';
import {palette,presets} from '../../apps/shared/map-palette.ts';

import {mapLayout} from '../../apps/shared/geometry-layout.ts';
import {resultViews,checkedViews,editViews,viewFields,fitComparisonRow} from '../../apps/shared/view-state.ts';

import {cutoffFrame,manualFrame,nextFrame} from '../../apps/shared/statistical-maps.ts';

import {coLegend,schemes} from '../../apps/shared/colocation.ts';
import {matchLegend,clusterSwatch} from '../../apps/shared/clusterViews.ts';

test('Cluster map palette wraps at 60 and matching preserves signed target IDs, empty slots and nulls',()=>{
  assert.deepEqual([8,9,10,11,60].map(clusterSwatch),['#6a3d9a','#ffff99','#b15928','#ffffb3','#a6cee3']);
  const matchIds=[-4,0,6,27],values=[null,27,0,-4,27];
  const spec={kind:'clusterMap',method:'match22',field:'Common',matchIds};
  const output=[{field:'Common',values}];
  assert.deepEqual(resultViews([],spec,output)[0].options.matchIds,matchIds);
  const data=matchLegend({values},matchIds);
  assert.deepEqual(data.classes,[4,3,1,0,3]);
  assert.deepEqual(data.legend.map(l=>l.count),[1,1,0,2,1]);
  assert.equal(matchLegend({values:[-4,27]},matchIds).legend.length,4);
  assert.throws(()=>matchLegend({values:[5]},matchIds),/unknown target/);
  for(const bad of [[0,0],[1,2],[-4,0,27.5],Array.from({length:65},(_,i)=>i-5)])
    assert.throws(()=>resultViews([],{...spec,matchIds:bad},output),/Invalid cluster/);
});

test('Density maps keep zero distinct, validate display limits and match the label column by name',()=>{
  const publish=values=>resultViews([],{kind:'clusterMap',method:'hdbscan30',field:'CL'},[
    {field:'P',values:values.map(()=>.25)},{field:'CL',values}]);
  assert.throws(()=>publish([0,0]),/No clusters/);
  assert.throws(()=>publish(Array.from({length:65},(_,i)=>i)),/64 categories/);
  const [map]=publish([0,1,2,2]);
  assert.deepEqual(map.fields,['CL']);
  assert.equal(map.options.colors[0],'#a6cee3');
  assert.equal(map.options.colors[1],'#1f78b4');
  assert.equal(map.options.colors[2],'#b2df8a');
});

test('Ward map rejects stale tree cuts before writing a field',()=>{
  const recipe={kind:'clusterMap',method:'ward',field:'Tree',k:5};
  const publish=values=>resultViews([],recipe,[{field:'Tree',values}]);
  assert.throws(()=>publish([1,2,1,2,1]),/dendrogram cut/);
  assert.throws(()=>publish([1,2,3,4,6]),/dendrogram cut/);
  const [map]=publish([1,2,3,4,5]);
  assert.equal(map.options.clusterSource,'ward');
  assert.equal(map.options.colors[4],'#fb9a99');
  assert.equal(map.options.k,undefined);
});

test('Co-location schemes preserve codes, input constraints and hidden legend swatches',()=>{
  assert.equal(Object.keys(schemes).length,18);
  const data={labels:['0','1','3','Mismatch','No data'],counts:[0,17,2,164,1]};
  const options={coScheme:'lisa',excludeCodes:[0]};
  const {order,legend}=coLegend(data,options);
  assert.deepEqual(order,[3,0,1,2,4]);
  assert.equal(legend[1].hidden,false);
  assert.equal(legend[0].hidden,true);
  assert.equal(legend[2].label,'Low-High');
  assert.equal(legend[2].color,'#9696ff');
  assert.equal(legend[3].label,'Others');
  assert.equal(legend[4].label,'No data');
  for(let n=2;n<=10;n++)assert.equal(schemes['quantile'+n].colors.length,n+1);
  const req={kind:'colocation',fields:['a','b'],...options};
  for(const change of [{fields:['a','a']},{fields:['a']},{coScheme:'unknown'},{coColors:['red']},
    {coOrder:['0','0']},{excludeCodes:[1,1]},{excludeCodes:[2.1]}])
    assert.throws(()=>buildView({...req,...change},null,workspace));
  assert.throws(()=>coLegend(data,{coOrder:['0','1']},true));
  assert.deepEqual(buildView({fields:['b','c']},buildView(req,null,workspace),workspace).options.excludeCodes,[]);
});

test('Movie seek includes displayed ties, preserves zero and never serializes actions',()=>{
  const left={values:[.53600001,.536,.6,null]},order=[1,0,2];
  assert.equal(cutoffFrame({order,left},.536,false),2);
  assert.equal(cutoffFrame({order:[2,0,1],left},.536,true),3);
  assert.equal(cutoffFrame({order,left},.5,false),0);
  assert.throws(()=>cutoffFrame({order,left},NaN,false));
  assert.equal(nextFrame(1,3,true,true),3);
  assert.equal(nextFrame(3,3,false,false),null);
  assert.equal(manualFrame(1,3,true),0);
  const request={kind:'movie',fields:['a','b'],frame:2,revision:'7'};
  const view=buildView(request,null,workspace);
  assert.equal(view.options.frame,2);
  const standalone=buildView({...request,fields:['a']},null,workspace);
  assert.deepEqual(detachViews(attachViews('{}',[standalone])).views,[standalone]);
  assert.throws(()=>buildView({...request,fields:['a','b','a']},null,workspace));
  assert.throws(()=>buildView({...request,cutoff:.5},null,workspace));
  assert.throws(()=>buildView({...request,frame:21},null,workspace));
  assert.throws(()=>buildView({frame:1},view,workspace));
  assert.throws(()=>buildView({speed:11},view,workspace));
  const live={...standalone,ready:true};
  for(const request of [{movieAction:'play'},{movieAction:'pause',revision:'7'},
    {movieAction:'reset',frame:2,revision:'7'},{movieAction:'stepForward',movieSpeed:10,revision:'7'}])
    assert.throws(()=>buildView(request,live,workspace));
  const play=buildView({movieAction:'play',revision:'7'},live,workspace);
  assert.deepEqual(play,standalone);
  const saved=attachViews('{}',[{...view,movieRevision:'7',options:{...view.options,playing:true,revision:'7'}}]);
  assert.deepEqual(detachViews(saved).views,[view]);
  assert.ok(!/revision|playing/i.test(saved));
});

test('Reference rate edits are bound to the acknowledged output and never take supplied values',()=>{
  const peer={role:'referenceRate',version:3,ready:true,output:{renderer:'rate',keys:['a','b'],
    result:{map:{classes:[1,0]},groups:[{},{}],values:[.8,.3]}}};
  const edit={field:'R_RAW_RT',version:3,category:false,values:[1,1]};
  assert.deepEqual(referenceEdit(peer,edit).fields[0].values,[.8,.3]);
  assert.deepEqual(referenceEdit(peer,{...edit,category:true}).fields[0].values,[2,1]);
  for(const patch of [{ready:false},{version:4},{role:'outline'}])
    assert.throws(()=>referenceEdit({...peer,...patch},edit));
  assert.throws(()=>referenceEdit(peer,{...edit,category:'false'}));
});

test('Project stores linked map placements without result data or unsupported windows',()=>{
  const rect={x:816,y:104,width:632,height:650};
  const view={kind:'neighborMatch',fields:['a','b'],options:{neighborCount:6,epsg:3435},
    outlets:{reference:{...rect,model:{keys:['private']}},attribute:{closed:true},arbitrary:rect}};
  const saved=attachViews('{}',[view]);
  assert.deepEqual(detachViews(saved).views[0].outlets,{reference:rect,attribute:{closed:true}});
  assert.ok(!saved.includes('private'));
  const rate={kind:'eb',fields:['cases','population'],options:{referenceRate:'rate'}};
  const graph={matrix:'rook',showGraph:true,hideMap:true};
  for(const [mapGraph,expected] of [[graph,{...rect,mapGraph:graph}],[{...graph,keys:['private']},rect],[{...graph,showGraph:false},rect]]){
    const value=attachViews('{}',[{...rate,outlets:{referenceRate:{...rect,mapGraph}}}]);
    assert.deepEqual(detachViews(value).views[0].outlets.referenceRate,expected);
  }
  assert.equal(validModel(view.kind,'reference',{renderer:'stat',keys:['a'],title:'A'},1),false);
  const {source,map}=position({width:1470,height:960},rect,'reference');
  assert.ok(source.x+source.width<map.x&&map.x+map.width<=1470);
});

import {shapePreset} from '../../apps/shared/geometry-outputs.ts';
test('Save As retains the derived map working projection and checks it before export',()=>{
  const preset={method:'thiessen',filename:'Cells'};
  assert.equal(shapePreset(1,preset).shape.epsg,4326);
  for(const epsg of [32616,3435,4326])assert.equal(shapePreset(1,{...preset,epsg}).shape.epsg,epsg);
  for(const epsg of [0,32661,'4326'])assert.throws(()=>shapePreset(1,{...preset,epsg}));
});
import {geometryMap,derivedMethod} from '../../apps/shared/classicMaps.ts';
import geometryActions from '../../apps/shared/geometry-actions.json' with {type:'json'};
test('all geometry commands open a regular map and retain their own projection and output options',()=>{
  const expected={
    meanFields:['mean','fields'],centroidFields:['centroid','fields'],mean:['mean','layer'],centroid:['centroid','layer'],
    meanSave:['mean','layer'],centroidSave:['centroid','layer'],display:['thiessen','layer'],save:['thiessen','layer'],duplicates:['thiessen','duplicates']
  };
  for(const [kind,menu] of Object.entries(geometryActions))for(const action of Object.keys(menu.actions)){
    const facet=geometryMap(kind,action);
    assert.equal(facet.method,'themeless');
    if(kind==='tree'){assert.equal(facet.prim,true);continue}
    const [method,output]=expected[action];
    assert.deepEqual(facet.derived,{method,action:output});
    const derived={...facet.derived,epsg:3435,showLayers:false};
    const options={derived,basemap:'atlas',style:'geoquantile',k:5};
    const map={kind:'mapView',fields:['TOT_POP'],options};
    const [saved]=detachViews(attachViews('{}',[map])).views;
    assert.deepEqual(saved.options.derived,derived);
    assert.equal(derivedMethod({kind:'mapView',savedView:saved}),method);
    for(const patch of [{method:'tree'},{epsg:0},{action:kind==='centers'?'duplicates':'fields'},{showLayers:1}])
      assert.throws(()=>checkedViews([{...map,options:{...options,derived:{...derived,...patch}}}]));
    assert.throws(()=>checkedViews([{...map,options:{...options,prim:{epsg:4326,root:0,center:'mean'}}}]));
  }
  assert.equal(geometryMap('mapView'),null);
});

test('MST maps retain the working projection, center and root alongside their map style',()=>{
  const prim={epsg:32616,root:6,center:'mean'};
  const options={spanningTree:true,treeWidth:'strong',treeColor:'#123456',prim,basemap:'atlas',style:'geoquantile',k:5};
  const map={kind:'mapView',fields:['TOT_POP'],options};
  const [saved]=detachViews(attachViews('{}',[map])).views;
  for(const key of Object.keys(options))assert.deepEqual(saved.options[key],options[key]);
  for(const patch of [{epsg:32661},{root:-1},{root:1.5},{center:'invalid'}])
    assert.throws(()=>checkedViews([{...map,options:{...options,prim:{...prim,...patch}}}]));
});

test('Map windows share Web Mercator geometry and never save permission to connect',()=>{
  const points=[[-74.25,40.5],[-73.89,40.79],[-73.8,40.87]];
  const {extent:[x,y,w,h],locations}=mapLayout({points},true);
  points.forEach(([lon,lat],i)=>{
    const [u,v]=locations[i];
    const a=(x+w*u/620)*180/Math.PI;
    const b=(2*Math.atan(Math.exp(-y-h*v/500))-Math.PI/2)*180/Math.PI;
    assert.ok(Math.abs(lon-a)<1e-10&&Math.abs(lat-b)<1e-10);
  });
  const req={kind:'mapView',fields:['a'],basemap:'dark'};
  assert.throws(()=>buildView(req,null,workspace),/online/);
  const view=buildView({...req,online:true},null,workspace);
  assert.equal(view.options.basemap,'dark');
  assert(!('online' in view.options));
  const altered={...view,options:{...view.options,online:true,allowTiles:true}};
  assert.deepEqual(checkedViews([altered]),[view]);
  assert.throws(()=>checkedViews([{...view,options:{basemap:'https://example.org'}}]));
});
const state={project:{camera:[.5,.5,1],layers:[{active:true,epsg:4326,opacity:1}]},
  theme:{method:'unique',k:2,field:'test',breaks:[1],legend:['#000000','#111111','#aaaaaa'].map(color=>({color})),
    mapStyle:{colors:['#000000','#111111','#aaaaaa'],order:[1,2,0]}}};
import {allTools} from '../../apps/shared/mapCommands.ts';
import {workspaceTools,workspaceCommand,checkInput,buildView,recordWindow,describeWindow} from '../../apps/shared/workspaceCommands.ts';

const workspace={epoch:'7',rows:20,theme:{columns:['a','b','c'],time:{index:1,
  groups:[{name:'sales',fields:['a','b']}],labels:['2000','2010']}}};
import {matchReference,matchGroups,lisaPartition} from '../../apps/shared/local-inference.ts';
import {registerLisaMap,readLisaMap} from '../../apps/shared/lisa-image.ts';

import {pairedCounts} from '../../apps/shared/local-comparison.ts';

test('Neighbor Match reference keys and predicates survive edits and exclude unknown values',()=>{
  const base=buildView({kind:'neighborMatch',fields:['a'],distance:'manhattan'},null,workspace);
  const pinned=buildView({matchPanel:'selection',matchKeys:['four','two']},base,workspace);
  const field=buildView({matchPanel:'field',compareField:'b',matchOperator:'le',matchValue:.05},pinned,workspace);
  assert.deepEqual(checkedViews(JSON.parse(JSON.stringify([pinned,field]))),[pinned,field]);
  assert(!('matchKeys' in field.options));
  assert.throws(()=>buildView({matchKeys:['two','two']},pinned,workspace));
  assert.throws(()=>buildView({matchOperator:'sql'},field,workspace));
  assert.throws(()=>buildView({compareField:'missing'},field,workspace));
  assert.throws(()=>buildView({matchPermutations:999},field,workspace));
  assert.throws(()=>editViews([field],{variable:{action:'drop',field:'b'}}),/linked/);
  const data={keys:['one','two','three','four'],columns:{b:[.05,null,.4,.03]}};
  const fixed=matchReference(data,pinned.options),predicate=matchReference(data,field.options);
  assert.deepEqual(fixed.cores,[1,3]);
  assert.deepEqual(matchGroups({p:[.001,.001,.001,null]},.001,predicate),
    {all:[0,1,2],both:[0],only:[2],reference:[3],omitted:[1]});
  assert.equal(matchReference(data,{...pinned.options,matchKeys:['missing']}),null);
});

test('multivariate and match views restore typed inputs, without trusting computed results',()=>{
  const fields=['a','b','c'];
  const geary=buildView({kind:'gearyMulti',fields,permutations:99999,scatter:true},null,workspace);
  const match=buildView({kind:'neighborMatch',fields,matchPanel:'compare',matchPermutations:99999,
    bonferroni:true,epsg:3435,threshold:.001},null,workspace);
  const serialized=JSON.parse(JSON.stringify([geary,match]));
  for(const item of serialized)Object.assign(item.options,{local:[11],gal:'ignored',action:'save'});
  assert.deepEqual(checkedViews(serialized),[geary,match]);
  assert.equal(geary.options.clusterColors.length,3);
  assert.equal(buildView({matchPanel:'graphs'},match,workspace).options.matchPermutations,0);
  assert.throws(()=>buildView({clusterColors:Array(5).fill('#123456')},geary,workspace));
  assert.throws(()=>buildView({fields:['a']},geary,workspace));
  for(const patch of [{fields:['a','a']},{fields:['a']},{matchTransform:'raw'},{distance:'manhattan'},
    {matchPermutations:100},{threshold:1.1},{neighborCount:20},{metric:'unknown'}])
    assert.throws(()=>buildView(patch,match,workspace));
});

test('Neighbor Match reuses both computations for display edits and rejects stale and mixed reads',async()=>{
  let item;
  const actions=[];
  const host={
    state:()=>workspace,windows:()=>item?[describeWindow(item,'7')]:[],
    query:async(_,spec)=>{actions.push(spec.options.action);return {}},
    lisaRun:()=>item.lisaRun,
    show(view,id,online,lisaRun){
      const version=(item?.version??-1)+1;
      item={kind:view.kind,id:1,version,lisaRun};
      assert(recordWindow(item,version,view.fields,view.options,{}));
      return describeWindow(item,'7');
    },
    lisaMap:async()=>{item.version++;return {}}
  };
  const epoch='7',id='7/1';
  await workspaceCommand('geoda_view_open',{epoch,kind:'neighborMatch',fields:['a','b'],
    matchPanel:'compare',matchPermutations:999},host);
  const update=patch=>workspaceCommand('geoda_view_update',{epoch,id,...patch},host);
  await update({threshold:.01,bonferroni:true});
  assert.deepEqual(actions,['neighborMatch','lisa']);
  await update({seed:0});
  assert.deepEqual(actions,['neighborMatch','lisa','lisa']);
  const read=patch=>workspaceCommand('geoda_neighbor_match',{epoch,id,...patch},host);
  await assert.rejects(read({key:'1',group:'matches'}),/without row filters/);
  await assert.rejects(read({key:'1'}),/Stale/);
});

test('bivariate direction is derived from ordered inputs and survives axis swaps',()=>{
  const args={kind:'localBi',fields:['a','b'],compareKind:'reverse',
    weights:'@knn',neighborCount:6,metric:'euclidean',epsg:3435,threshold:.01};
  const view=buildView(args,null,workspace);
  const [swapped]=checkedViews([buildView({fields:['b','a']},view,workspace)]);
  assert.deepEqual(swapped.fields,['b','a']);
  assert.equal(swapped.options.compareKind,'reverse');
  assert.equal(swapped.options.epsg,3435);
  assert.equal(swapped.options.threshold,.01);
  assert(!('compareField' in swapped.options));
  for(const patch of [{fields:['a','a']},{fields:['a']},{compareField:'c'},{compareSecond:'c'},
    {kind:'lisa26',fields:['a']}])assert.throws(()=>buildView({...args,...patch},null,workspace));
});

test('paired Local Moran validates two inputs, edits dependencies and discards inactive settings',()=>{
  const raw=buildView({kind:'lisa26',fields:['a']},null,workspace);
  const rates=buildView({compareKind:'ebLocal',compareField:'b',compareSecond:'c'},raw,workspace);
  assert.deepEqual(checkedViews([rates]),[rates]);
  assert.deepEqual(viewFields(rates),['a','b','c']);
  assert.throws(()=>editViews([rates],{variable:{action:'drop',field:'c'}}),/linked windows/);
  const [renamed]=editViews([rates],{variable:{action:'set',field:'c',name:'base',format:{kind:'number'}}});
  assert.equal(renamed.options.compareSecond,'base');
  assert.deepEqual(buildView({compareKind:'none'},rates,workspace),raw);
  const geary=buildView({compareKind:'gearyLocal'},rates,workspace);
  assert(!('compareSecond' in geary.options));
  for(const args of [{compareKind:'ebLocal'},{compareKind:'diffLocal',compareSecond:'a'},
    {compareKind:'lisa26'},{compareKind:'getis',medianAxes:'separate'},
    {compareKind:'medianLocal',compareStandard:false},{compareKind:'gearyLocal',compareField:'bad'},
    {compareKind:'medianLocal',compareMap:'both'},{compareSecond:'b'}]){
    assert.throws(()=>buildView(args,raw,workspace));
  }
});

test('paired Local Moran distinguishes omitted rows from neither and builds a significance cross table',()=>{
  const view=(cluster,significance)=>({cluster,significance,cutoff:.05,
    legends:{significance:[0,1,2,-1,-2].map(i=>({i}))}});
  const a=view([4,2,0,0,-1,0],[1,2,0,0,-1,0]),b=view([1,0,1,0,1,-2],[2,0,1,0,2,-2]);
  const {summary,membership}=pairedCounts(a,b,'significance');
  assert.deepEqual(membership,['both','left','right','neither','omitted','omitted']);
  assert.deepEqual(summary.counts,[[1,1,0],[0,0,1],[1,0,0]]);
  assert.equal(summary.overlap.omitted,2);
});

test('conditional Local Moran retains both axes through project edits and clears both together',()=>{
  const view=buildView({kind:'lisa26',fields:['a'],horizontalField:'b',verticalField:'c',
    hm:'geojenks',hk:10,vm:'geoequal',vk:4,conditionalWindow:true,axisDigits:2},null,workspace);
  const [saved]=checkedViews(JSON.parse(JSON.stringify([view])));
  assert.deepEqual(viewFields(saved),['a','b','c']);
  const [renamed]=editViews([saved],{variable:{action:'set',field:'c',name:'d',format:{kind:'number'}}});
  assert.equal(renamed.options.verticalField,'d');
  assert.deepEqual([renamed.options.conditionalWindow,renamed.options.axisDigits,renamed.options.hk],[true,2,10]);
  assert.throws(()=>editViews([saved],{variable:{action:'drop',field:'b'}}),/linked windows/);
  const single=buildView({horizontalField:''},saved,workspace);
  assert.deepEqual(single,buildView({kind:'lisa26',fields:['a']},null,workspace));
  const vertical=buildView({verticalField:'b',vm:'unique'},single,workspace);
  assert.equal(vertical.options.verticalField,'b');
  assert.equal(vertical.options.horizontalField,undefined);
  for(const patch of [{vm:'unique'},{hm:'geojenks'},{horizontalField:'missing'},
    {horizontalField:'b',hm:'inline'},{horizontalField:'b',hk:11},{horizontalField:'b',hk:1}])
    assert.throws(()=>buildView(patch,single,workspace));
});

test('conditional Local Moran orders vertical bins, retains missing rows and filters after neighbor expansion',async()=>{
  const split=await lisaPartition({horizontalField:'a',verticalField:'b',hm:'geojenks',hk:2,vm:'geoequal',vk:2},
    async({options})=>{
      const x=options.field==='a';
      return {theme:{...options,breaks:[5],legend:(x?['low','high','No data']:['low','high']).map(label=>({label}))},
        classes:x?[0,1,0,1,2]:[0,0,1,1,0]};
    });
  assert.deepEqual(split.cells,[3,4,0,1,5]);
  assert.equal(split.missing,1);
  const id='7/2',map='cluster',output='rows';
  const dispose=registerLisaMap(id,map,{keys:['a','b','c','d','e'],selected:[2],split,
    result:{local:[],p:[]},view:{cluster:[1,0,0,0,0],legends:{cluster:[{i:0},{i:1}]}},
    scopeRows:async scope=>({cores:[0],neighbors:[1,2],both:[0,1,2]})[scope]});
  try{
    const args={id,map,output,scope:'neighbors',category:0,cell:0};
    const result=await readLisaMap(args);
    assert.equal(result.scopeTotal,2);
    assert.equal(result.matches,1);
    assert.equal(result.rows[0].key,'c');
    assert.equal(result.rows[0].selected,true);
    assert.equal(result.conditional.groups[5].total,1);
    await assert.rejects(readLisaMap({...args,cell:6}),/cell/);
    await assert.rejects(readLisaMap({...args,output:'png'}),/row options/);
  }finally{dispose()}
});

test('Local Moran restores typed weights and rejects mismatched colors and invalid inference',()=>{
  const args={kind:'lisa26',fields:['a'],weights:'@knn',neighborCount:5,metric:'km',epsg:4326,
    seed:0,threshold:.01,correction:'fdr',significance:false,status:false};
  const original=buildView(args,null,workspace);
  const [saved]=checkedViews(JSON.parse(JSON.stringify([original])));
  assert.equal(saved.options.neighborCount,5);
  assert.equal(saved.options.seed,0);
  assert.equal(saved.options.status,false);
  assert.deepEqual(saved,original);
  const queen=buildView({weights:''},saved,workspace);
  assert.equal(queen.options.neighborCount,undefined);
  for(const permutations of [10000,99999]){
    const view=buildView({permutations},saved,workspace);
    assert.equal(checkedViews([view])[0].options.permutations,permutations);
  }
  for(const patch of [{cluster:false},{threshold:0},{neighborCount:20},{weights:'',metric:'km'},
    {clusterColors:['#000000']},{significanceColors:Array(7).fill('red')},{seed:-1},{permutations:100000}]){
    assert.throws(()=>buildView(patch,saved,workspace));
  }
  assert.throws(()=>checkedViews([{...saved,options:{...saved.options,correction:'bad'}}]));
});

test('Local Moran color and inference edits reuse a single permutation sample',async()=>{
  let runs=0,filters=0,item;
  const host={
    state:()=>workspace,
    windows:()=>item?[describeWindow(item,'7')]:[],
    lisaRun:()=>item.lisaRun,
    query:async(epoch,{options:{action,params}})=>{
      if(action==='lisaFilter'){
        filters++;
        assert.deepEqual(params.p,[.03]);
        return {alpha:params.alpha};
      }
      assert.equal(action,'lisa');
      runs++;
      return {inference:{alpha:params.alpha},p:[.03]};
    },
    show(view,id,online,lisaRun){
      const version=(item?.version??-1)+1;
      item={kind:view.kind,id:1,version,lisaRun};
      assert(recordWindow(item,version,view.fields,view.options,{}));
      return describeWindow(item,'7');
    }
  };
  const {view}=await workspaceCommand('geoda_view_open',{epoch:'7',kind:'lisa26',fields:['a']},host);
  const update=patch=>workspaceCommand('geoda_view_update',{epoch:'7',id:view.id,...patch},host);
  await update({clusterColors:Array(5).fill('#123456')});
  await update({threshold:.01});
  assert.deepEqual([runs,filters],[1,1]);
  await update({seed:999});
  assert.deepEqual([runs,filters],[2,1]);
  const stale=item.version;
  assert(recordWindow(item,stale,null,null));
  assert.equal(describeWindow(item,'7').ready,false);
  assert.equal(describeWindow(item,'7').fields,undefined);
});

test('Restored comparison windows share a smaller display without covering the middle map',()=>{
  const map=(x,field)=>({kind:'mapView',fields:[field],rect:{x,y:120,width:615,height:705}});
  const trio=[map(1272,'2008'),map(12,'2002'),map(642,'2005')];
  const pair=[{kind:'pcp',rect:{x:16,y:120,width:895,height:816}},
    {kind:'3d',rect:{x:930,y:120,width:948,height:816}}];
  for(const normal of [660,680]){
    for(const width of [1120,1200,1280,1366,1440,1600]){
      for(const list of [trio,pair]){
        const next=fitComparisonRow(list,{width,height:720},normal);
        assert.deepEqual(next.map(v=>v.fields),list.map(v=>v.fields));
        const rects=next.map(v=>v.rect).sort((a,b)=>a.x-b.x);
        for(const [i,r] of rects.entries()){
          assert.ok(r.x>=0&&r.x+r.width<=width&&r.y===120&&r.y+r.height<=720);
          assert.ok(r.width>=(list===trio?360:560));
          if(i)assert.ok(r.x>=rects[i-1].x+rects[i-1].width);
        }
      }
    }
    const laptop={width:1440,height:720};
    for(const list of [[map(20,'a'),map(50,'b')],[...trio,{kind:'pcp'}],
      [map(50,'a'),{kind:'pcp',rect:{x:700,y:900,width:800,height:650}}]])
      assert.equal(fitComparisonRow(list,laptop,normal),list);
    assert.equal(fitComparisonRow(trio,{width:900,height:720},normal),trio);
    assert.equal(fitComparisonRow(trio,{width:1920,height:1080},normal),trio);
  }
});

test('Linked multivariate settings survive the project boundary and protect independent color fields',()=>{
  const bubble=buildView({kind:'bubble',fields:['a','b'],theme:'inline',colorCuts:[1,4],colorField:'c',scale:1.4,opacity:0},null,workspace);
  const axes=buildView({kind:'pcp',fields:['c','a','b'],digits:0,standard:true,showStats:false},null,workspace);
  const box={brushCenter:[.2,0,-.5],brushSize:[.1,.8,1]};
  const cube=buildView({kind:'3d',fields:['a','b','c'],angles:[-25,81],zoom:.65,projectTo:[2,0],...box},null,workspace);
  const views=[bubble,axes,cube];
  assert.deepEqual(checkedViews(JSON.parse(JSON.stringify(views))),views);
  assert.equal(bubble.options.opacity,0);
  assert.equal(axes.options.digits,0);
  assert.deepEqual(viewFields(bubble),['a','b','c']);
  assert.throws(()=>editViews([bubble],{variable:{action:'drop',field:'c'}}),/linked windows/);
  const renamed=editViews(views,{variable:{action:'set',field:'c',name:'d',format:{kind:'number'}}});
  assert.equal(renamed[0].options.colorField,'d');
  assert.deepEqual(renamed[1].fields,['d','a','b']);
  assert(!('brushCenter' in buildView({clearBox:true},cube,workspace).options));
  assert(!('brushSize' in buildView({fields:['b','a','c']},cube,workspace).options));
  const muted=buildView({neighbors:false,connections:true,angles:[0,90]},cube,workspace);
  assert.equal(checkedViews([muted])[0].options.connections,true);
  assert.equal(buildView({neighbors:true},muted,workspace).options.connections,true);
  for(const patch of [{angles:[0,91]},{projectTo:[0,0]},{brushCenter:[0,0,1]},
      {brushSize:[1,1,0]},{zoom:4},{radius:0},{lineColor:'red'}]){
    assert.throws(()=>checkedViews([{...cube,options:{...cube.options,...patch}}]));
  }
  for(const [v,patch] of [[cube,{brushSize:box.brushSize}],[cube,{connections:3}],
    [axes,{fields:['a','a']}],[axes,{digits:7}],[bubble,{colorField:'x'}],
    [bubble,{colorCuts:[1,1]}],[bubble,{scale:2.1}],[bubble,{theme:'custom:unknown'}]]){
    assert.throws(()=>buildView(patch,v,workspace));
  }
});

test('Reject a workspace response if a layer switch or pending edit invalidates it',async()=>{
  for(const replacement of [{...workspace,epoch:'8'},false]){
    let current=workspace;
    let reads=0;
    const host={
      state:()=>current,
      async query(epoch){
        assert.equal(epoch,workspace.epoch);
        reads++;
        current=replacement;
        return {rows:[],fields:[],selectedKeys:['old-layer-row']};
      },
      windows:()=>assert.fail('A stale response cannot be mixed with the new layer')
    };
    await assert.rejects(workspaceCommand('geoda_workspace_state',{},host),
      new RegExp('read from 7 to '+(replacement.epoch??'busy')));
    assert.equal(reads,1);
  }
});

test('Store the displayed method and only permit switches within the same menu',()=>{
  const item={id:1,kind:'rate'},fields=['a','b'];
  const settings={resultKind:'eb',referenceRate:'rate'};
  assert(recordWindow(item,0,fields,settings,{}));
  const saved=describeWindow(item,'7');
  assert.equal(saved.kind,'eb');
  assert.equal(saved.options.referenceRate,'rate');
  assert.equal(recordWindow(item,0,fields,{resultKind:'pca'},{}),false);
  assert.equal(recordWindow(item,1,fields,{resultKind:'risk'},{}),false);
  assert.deepEqual(describeWindow(item,'7'),saved);
  const next=buildView({referenceRate:''},saved,workspace);
  assert.equal(next.options.referenceRate,undefined);
  assert.throws(()=>buildView({referenceRate:'weights:bad'},saved,workspace));
  assert.throws(()=>buildView({kind:'pca',fields,axes:[0,0]},null,workspace));
  assert.throws(()=>buildView({kind:'kmeans',fields,k:3,starts:201},null,workspace));
  assert.throws(()=>buildView({kind:'kmedians',fields,k:21},null,workspace));
  assert.equal(validModel('rate','referenceRate',{renderer:'rate',title:'Crude',keys:['a']},1),true);
  assert.equal(validModel('pca','referenceRate',{renderer:'rate',title:'Crude',keys:['a']},1),false);
});

test('Reject inconsistent weights operations before any call to the layer',async()=>{
  let calls=0;
  const host={state:()=>workspace,windows:()=>[],query:()=>{calls++},weights:()=>{calls++}};
  for(const invalid of [{kind:'knn',k:3,order:2},{kind:'queen',k:4},{kind:'knn'},{kind:'rook',key:'one'}])
    await assert.rejects(workspaceCommand('geoda_weights',{epoch:'7',action:'create',name:'W',...invalid},host),/Choose|without read filters/);
  assert.equal(calls,0);
});

test('Cartogram recipes preserve two axes, linked outlets, palette and total iterations',()=>{
  const req={kind:'cartogram',fields:['a','a'],cartIterations:200,linkedMap:true,
    cartOrder:[1,0],cartColors:['#345678','#ab1234']};
  const v=buildView(req,null,workspace);
  assert.equal(v.options.style,'box15');
  assert.equal(v.options.status,true);
  assert.equal(buildView({status:false,shape:'line'},v,workspace).options.status,false);
  assert.throws(()=>buildView({shape:'freehand'},v,workspace));
  assert.deepEqual(checkedViews([{...v,options:{...v.options,resume:{locations:[[1,2]]}}}]),[v]);
  const changed=buildView({fields:['a','b']},v,workspace);
  assert.equal(changed.options.cartIterations,200);
  assert.deepEqual(changed.options.cartColors,[]);
  assert.equal(buildView({fields:['b','b']},v,workspace).options.cartIterations,100);
  for(const patch of [{fields:['a']},{style:'bad'},{cartIterations:-1},{k:11},{cartColors:['red']},
    {cartOrder:[0,0]},{cartCamera:[0,0,0]},{cartCamera:[.3,.7]},{linkedMap:1},{resume:{}},{cartIterations:0}])
    assert.throws(()=>buildView({...req,...patch},null,workspace));
  assert.throws(()=>buildView({...req,cartIterations:1000},null,{...workspace,rows:1000}));
});

test('Distribution settings round-trip without row payloads, invalid class brushes cannot edit selection',async()=>{
  const settings={showStats:true,showAxes:false,status:false,displayDigits:9,axisDigits:0,
    background:'#ededed',markColor:'#ffeace'};
  for(const kind of ['HISTOGRAM','box']){
    const v=buildView({kind,fields:['c'],...settings,...(kind==='box'?{}:{histogramMethod:'unique',binColumns:true})},null,workspace);
    const [restored]=checkedViews([v]);
    for(const [k,value] of Object.entries(settings))assert.equal(restored.options[k],value);
    if(kind==='HISTOGRAM')assert.equal(restored.options.method,'unique');
  }
  assert.throws(()=>buildView({kind:'HISTOGRAM',fields:['c'],histogramMethod:'custom:missing'},null,workspace));
  const item={kind:'HISTOGRAM',id:1};
  const outputs={keys:Array(20).fill('abc'),categoryCount:2,categories:Array(20).fill(2)};
  recordWindow(item,0,['c'],{intervals:2},{n:20,outputs});
  assert(!('outputs' in describeWindow(item,'7').summary));
  let writes=0;
  const host={state:()=>workspace,windows:()=>[describeWindow(item,'7')],analysisRows:()=>item.outputs,select:()=>writes++};
  for(const categories of [[0],[1,1],[3],[]])await assert.rejects(workspaceCommand('geoda_class_select',
    {epoch:'7',id:'7/1',revision:'0',mode:'replace',categories},host));
  assert.equal(writes,0);
  recordWindow(item,0,null,null);
  assert.equal(item.outputs,undefined);
});

test('Rates calculator protects new columns and binds writes to a complete source epoch',async()=>{
  const source={epoch:'5',rows:2,theme:{columns:['events','base']}};
  let written;
  const host={state:()=>source,query:async(epoch,spec)=>{
    if(spec.model==='workspace')return {columns:['events','base','Name']};
    assert.deepEqual(spec.x,['events','base']);
    assert.equal(spec.options.table,true);
    return {keys:['a','b'],values:[.25,.5]};
  },edit:async(epoch,update)=>{written=update;return '6'}};
  const run=opts=>workspaceCommand('geoda_rate_calculate',{epoch:'5',kind:'rate',fields:['events','base'],...opts},host);
  for(const bad of [{field:'name'},{field:'new',offset:0},{kind:'risk',rateScale:2},{weightsName:'W'},
    {fields:['base','base']},{epoch:'4'}])await assert.rejects(run(bad));
  assert.equal(written,undefined);
  assert.equal((await run({field:'Raw'})).epoch,'6');
  assert.deepEqual(written,{keys:['a','b'],fields:[{field:'Raw',values:[.25,.5]}]});
  host.query=async()=>{source.epoch='7';return {keys:['a','b'],values:[1,2]}};
  await assert.rejects(run({field:'new'}),/Workspace changed/);
});

test('Chapter 7 chart settings survive a project round trip without cached fits',()=>{
  const theme={columns:['a','b','c'],time:{groups:[{name:'Food',fields:['a','b','c']}]}};
  const view=opts=>buildView({kind:'averages',fields:theme.columns,seriesName:'Food',...opts},null,{theme,rows:570});
  const v=view({periods:[0,2],valueRange:[5,30],axisDigits:3,meanGroups:['selected','unselected']});
  assert.deepEqual(checkedViews([{...v,summary:{comparison:{p:0}}}]),[v]);
  for(const bad of [{periods:[0,3]},{valueRange:[0]},{valueRange:[10,5]},{seriesName:'Wrong'},
    {meanGroups:['all','selected']},{fields:['b','a','c']},{axisDigits:7}])assert.throws(()=>view(bad));
  const matrix=rows=>buildView({kind:'matrix',fields:theme.columns},null,{theme,rows});
  assert.deepEqual([3,49,570,1000].map(rows=>matrix(rows).options.intervals),[3,7,23,25]);
});

test('Both transports expose the same guarded workspace schema',async()=>{
  const names=new Set(allTools.map(t=>t.name));
  assert.equal(names.size,allTools.length);
  assert.equal(names.size,86);
  assert.equal(workspaceTools.length,76);
  assert(names.has('geoda_save_project'));
  assert(names.has('geoda_time_table'));
  assert(names.has('geoda_lisa_navigate'));
  assert(names.has('geoda_lisa_select'));
  assert(names.has('geoda_tsne_control'));
  assert(names.has('geoda_embedding_weights'));
  assert(names.has('geoda_pca_report'));
  assert(names.has('geoda_validation_report'));
  assert(names.has('geoda_plot_image'));
  assert(names.has('geoda_bubble_select'));
  assert(names.has('geoda_conditional_map_select'));
  assert(names.has('geoda_map_legend'));
  assert(names.has('geoda_rate_calculate')&&names.has('geoda_matrix_cells'));
  assert(names.has('geoda_rate_save')&&names.has('geoda_class_select'));
  assert(names.has('geoda_cartogram_save'));
  assert(names.has('geoda_colocation_save'));
  for(const suffix of ['analysis_rows','cluster_rows','weights','connectivity'])assert(names.has('geoda_'+suffix));
  assert(names.has('geoda_geometry'));
  assert(names.has('geoda_neighbor_match'));
  for(const t of workspaceTools){
    assert.equal(t.inputSchema.additionalProperties,false);
    assert.equal(t.inputSchema.required.includes('epoch'),!['geoda_connect_source','geoda_open_sample','geoda_workspace_state'].includes(t.name),t.name);
  }
  let writes=0;
  const host={state:()=>workspace,windows:()=>[],edit:()=>writes++,show:()=>writes++,select:()=>writes++};
  for(const [suffix,args] of [
    ['table_preview',{page:-1}],['table_preview',{filter:'write'}],['table_preview',{apply:true}],
    ['table_cell',{epoch:'6',field:'a',key:'k1',input:'2'}],
    ['table_cell',{field:'a',key:'k1',input:'2',missing:true}],
    ['table_cell',{field:'a',key:'k1'}],['table_cell',{field:'a',key:'k1',input:2}],
    ['table_read',{fields:['a'],key:'k1',offset:2}],
    ['view_open',{kind:'SCATTER',fields:['a'],k:5}],
    ['view_open',{kind:'mapView',fields:['a'],reference:'c'}],
    ['view_open',{kind:'mapView',fields:['a'],style:'custom:absent'}],
    ['view_open',{kind:'ward',fields:['a','b'],k:10,distance:'manhattan'}],
    ['view_open',{kind:'hdbscan30',fields:['a'],minPts:21}],
    ['view_update',{id:'7/1',fields:['a','b']}],
    ['view_close',{id:'7/2'}],['time_seek',{index:2}],
    ['selection',{keys:['k','k'],revision:'1',mode:'replace'}]
  ])await assert.rejects(workspaceCommand('geoda_'+suffix,{epoch:'7',...args},host));
  for(const value of [null,[],{epoch:7},JSON.parse('{"__proto__":{}}'),{epoch:'7',sql:'SELECT 1'}])
    assert.throws(()=>checkInput(workspaceTools,'geoda_workspace_state',value));
  assert.equal(writes,0);
});
test('Box comparisons preserve ordered physical fields independently of the clock',()=>{
  const fields=['b','c','a'];
  const timed=buildView({kind:'box',fields:['a'],count:2,sync:true},null,workspace);
  const view=buildView({fields,hinge:3,showStats:true},timed,workspace);
  assert.deepEqual(view,{kind:'box',fields,options:{hinge:3,showStats:true}});
  assert.deepEqual(detachViews(attachViews('{}',[view])).views,[view]);
  assert.deepEqual(buildView({fields:['b']},view,workspace).options.manual,1);
  for(const bad of [[],['a','a'],Array.from({length:33},(_,i)=>String(i))])
    assert.throws(()=>checkedViews([{...view,fields:bad}]));
  for(const patch of [{fields:['a','missing']},{count:1},{sync:true},{fixed:false}])
    assert.throws(()=>buildView(patch,view,workspace));
  assert.throws(()=>buildView({kind:'HISTOGRAM',fields},null,workspace));
});
test('Only current configuration reports can acknowledge a target',()=>{
  const item={kind:'mapView',id:4,version:3};
  assert.equal(recordWindow(item,2,['a'],{}),false);
  assert(!describeWindow(item,'7').ready);
  assert(recordWindow(item,3,['b'],{sync:true,reference:'a',style:'geoquantile'},{maps:[{counts:[2,3]}]}));
  const saved=describeWindow(item,'7');
  assert.equal(saved.id,'7/4');
  assert.deepEqual(saved.summary.maps[0].counts,[2,3]);
  assert.equal(buildView({preset:'iris'},saved,workspace).options.colors[0],palette('iris',5)[0]);
  assert.equal(buildView({fields:['c']},{kind:'box',fields:['a']},workspace).options.manual,0);
});

const cmd=(name,args)=>mapCommand('geoda_map_'+name,args,state);
test('Map tools validate edits before submitting any mutation',()=>{
  assert.deepEqual(mapTools.map(t=>t.name).sort(),['association','basemap','layer','legend','navigate','palette','refresh','state','transparency','view'].map(n=>'geoda_map_'+n));
  assert.deepEqual(cmd('view',{camera:[.3,.6,1]}).value,[.3,.6,1]);
  const world={...state,project:{...state.project,cameraBounds:[[-2,3],[-1,4]]}};
  assert.deepEqual(mapCommand('geoda_map_view',{camera:[-1,.5,1]},world).value,[-1,.5,1]);
  assert.throws(()=>mapCommand('geoda_map_view',{camera:[-3,.5,1]},world));
  const city={...world,project:{...world.project,minZoom:1/512}};
  assert.deepEqual(mapCommand('geoda_map_view',{camera:[.5,.5,1/256]},city).value,[.5,.5,1/256]);
  assert.throws(()=>mapCommand('geoda_map_view',{camera:[.5,.5,1/1024]},city));
  for(const pair of [
    ['view',{camera:[-0.1,0,1]}],['view',{camera:[.5,.5,25]}],['view',{tool:'pan',fit:true}],
    ['layer',{index:1,visible:true}],['layer',{index:0,opacity:-1}],
    ['basemap',{source:'maplibre'}],['basemap',{source:'dark'}],
    ['basemap',{source:'atlas',url:'https://invalid/'}],['basemap',{source:'earth',transparency:101}],
    ['palette',{colors:['#nope','#ffffff']}],['palette',{colors:['#123456','#111111','#dddddd']}],
    ['palette',{preset:'lagoon',colors:['#112233','#445566']}],['state',{script:'x'}]
  ])assert.throws(()=>cmd(...pair));
  assert.equal(cmd('basemap',{source:'dark',online:true}).value.transparency,0);
  const saved={...state,project:{...state.project,baseMap:{source:'earth',transparency:37}}};
  assert.equal(mapCommand('geoda_map_basemap',{source:'atlas'},saved).value.transparency,37);
  assert.equal(cmd('layer',{index:0,visible:false}).value,false);
});
test('legend placement and appearance share one edit and reject invalid coordinates',()=>{
  const style=cmd('legend',{precision:2}).value.style;
  assert.equal(style.background,undefined);
  assert.equal(style.map_background,undefined);
  assert.equal(cmd('legend',{map_background:'#ffffff'}).value.style.map_background,'#ffffff');
  assert.throws(()=>cmd('legend',{map_background:'white'}));
  const edit=cmd('legend',{position:[.42,.5],width:292,background:'#fafffc',precision:0});
  assert.equal(edit.action,'mapstyle');
  assert.equal(edit.value.style.precision,0);
  assert.deepEqual(edit.value.position,[.42,.5]);
  assert.equal(edit.value.width,292);
  assert.deepEqual(cmd('legend',{width:0}).value,{width:0});
  for(const width of [95,481,180.1])assert.throws(()=>cmd('legend',{width}));
  assert.deepEqual(cmd('legend',{dock:true}).value,{position:null});
  for(const bad of [{},{position:[1.1,.9]},{position:[0]},{dock:true,position:[0,0]},{precision:16}])
    assert.throws(()=>cmd('legend',bad));
});
test('Every preset matches class count and custom colors preserve missing values and visual order',()=>{
  assert.equal(Object.keys(presets).length,24);
  assert.deepEqual(mapTools.find(t=>t.name==='geoda_map_palette').inputSchema.properties.preset.enum,Object.keys(presets));
  for(const name of Object.keys(presets))for(let k=2;k<=10;k++){
    const ramp=palette(name,k);
    assert.equal(ramp.length,k);
    assert.equal(new Set(ramp).size,k,name);
    assert(ramp.every(hex=>/^#[0-9a-f]{6}$/i.test(hex)));
  }
  const colors=['#aabbcc','#445566'];
  assert.deepEqual(cmd('palette',{colors}).value.style.colors,['#445566','#aabbcc','#aaaaaa']);
  assert.deepEqual(mapState(state).colors,['#111111','#000000']);
});

import {classicSamples,practiceSamples} from '../../apps/shared/sample-menu.ts';
import bundledSamples from '../../apps/shared/samples.json' with {type:'json'};
test('the classic catalog and practice menu expose every bundled sample once',()=>{
  const catalog=Object.keys(classicSamples),practice=Object.keys(practiceSamples);
  assert.equal(catalog.length,12);
  assert.deepEqual([...catalog,...practice].sort(),Object.keys(bundledSamples).sort());
  assert.equal(classicSamples.ChicagoCCA,'Chicago Community Areas');
  assert.equal(practiceSamples.Chicago,'Chicago · Median income');
});
