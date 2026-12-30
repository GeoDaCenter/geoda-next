// Project storage is exercised across Wasm, native Rust and native DuckDB.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.mts');
const {DuckDBInstance}=require('@duckdb/node-api');
const {attachViews,detachViews}=require('../../apps/shared/project-db.ts');
function checkViews(){
  const {editViews,autoRestore}=require('../../apps/shared/view-state.ts');
  const cache=require('../../apps/shared/layer-views.ts').layerViews();
  const project=(viewIds,active)=>({viewIds,layers:viewIds.map((_,i)=>({name:'same',active:active===i}))});
  const v=[{kind:'matrix',fields:['b','a'],options:{}}];
  const a=project([0,1],0),b=project([0,1],1),reordered=project([1,0],0);
  assert.deepEqual(cache.switchTo(a,b,()=>v),[]);
  const archive=cache.archive(reordered,[]);
  const doc='{"active":0,"layers":[{},{}]}';
  const packed=detachViews(attachViews(doc,archive));
  assert.deepEqual(packed,{text:doc,views:{active:[],inactive:[{layer:1,views:v}]}});
  for(const inactive of [[{layer:0,views:v}],[{layer:2,views:v}],[{layer:1,views:v},{layer:1,views:v}]])
    assert.throws(()=>attachViews(doc,{active:[],inactive}),/Invalid layer/);
  const reopened=project([0,1],0);
  assert.deepEqual(cache.open(reopened,packed.views),[]);
  assert.deepEqual(cache.switchTo(reopened,project([0,1],1),()=>[]),v);
  cache.open(reopened,packed.views);
  cache.prune(project([0],0));
  assert.deepEqual(cache.switchTo(project([0],0),b,()=>[]),[]);
  assert.deepEqual(cache.open(reopened),[]);
  const {fitWindow}=require('../../apps/shared/view-state.ts');
  const area={width:1280,height:720};
  assert.deepEqual(fitWindow({x:1800,y:102,width:498,height:901},area,360,420),
    {x:782,y:0,width:498,height:720});
  assert.deepEqual(fitWindow({x:-2,y:798,width:320,height:102},area,360,420),
    {x:0,y:300,width:360,height:420});
  const text='{"id":9007199254740993,"value":1.0}';
  const view={kind:'SCATTER',fields:['x','y'],options:{point:'#00cc88'}};
  const unsafe={...view,options:{...view.options,line:['#00ff11'],command:'open',span:999}};
  assert.deepEqual(detachViews(attachViews(text,[unsafe])),{text,views:[view]});
  assert.deepEqual(detachViews(text),{text,views:[]});
  for(const bad of [{kind:'open'},{kind:['SCATTER']},{fields:['x']}])
    assert.throws(()=>detachViews(JSON.stringify({studyViews:[{...view,...bad}]})),/Invalid comparison/);
  const heat={kind:'heat30',fields:[],options:{source:'points',epsg:3857,radius:10,group:'class',coreField:'radius',
    transform:'raw',distance:'euclidean',color:'#cc0022',opacity:.2}};
  const tree={kind:'ward',fields:['amount'],options:{k:5,transform:'zscore',distance:'euclidean',linkage:'ward',order:'source'}};
  const time={kind:'box',fields:['y'],options:{sync:false,fixed:true,count:2,manual:1}};
  const hdb={kind:'hdbscan30',fields:['x','y'],options:{source:'fields',transform:'raw',distance:'manhattan',
    selection:'leaf',alpha:1.2,allowSingle:false,minSize:4,minPts:5,legacyScores:true,layer:'outlier',panel:'condensed'}};
  const timeMap={kind:'compare',fields:['x','y'],options:{syncSecond:true,reference:'x',secondReference:'x',style:'custom:fixed'}};
  const set=[heat,tree,time,hdb,timeMap];
  for(const patch of [{minSize:1},{alpha:0},{selection:'other'},{source:'points'},{heatRadius:-1}])
    assert.throws(()=>attachViews(text,[{...hdb,options:{...hdb.options,...patch}}]),/Invalid comparison/);
  assert.equal(editViews(set,{variable:{action:'set',field:'x',name:'new',format:{kind:'number'}}})[4].options.secondReference,'new');
  assert.deepEqual(detachViews(attachViews(text,set)).views,set);
  assert.throws(()=>editViews(set,{variable:{action:'drop',field:'radius'}}),/linked windows/);
  assert.throws(()=>editViews(set,{history:'undo'},{tableUndo:{unavailable:['amount']}}),/linked windows/);
  assert.equal(editViews(set,{variable:{action:'set',field:'class',name:'grouped',format:{kind:'integer'}}})[0].options.group,'grouped');
  assert.equal(autoRestore(tree,{keys:Array(1001),columns:{amount:[]}}),false);
  assert.equal(autoRestore(tree,{keys:[0],columns:{}}),false);
  for(const options of [{...heat.options,epsg:4326},{...heat.options,radius:-2},{...tree.options,k:1}])
    assert.throws(()=>attachViews(text,[{...(options.k?tree:heat),options}]),/Invalid comparison/);
  const matrix={kind:'matrix',fields:['z','y','x'],options:{standard:true,lowess:true,span:.35,details:true}};
  const conditional={kind:'conditional',fields:['z','x'],options:{facet:'map',hm:'none',vm:'geoquantile',hk:2,vk:3,
    theme:'inline',k:6,colorCuts:[1,3,5],status:false}};
  const online={kind:'mapView',fields:['y'],options:{basemap:'bright',transparency:40,labels:false}};
  // Map appearance is normalized on load. Network consent must never travel with a project.
  const normalized={...online,options:{...online.options,camera:[.5,.5,1],shape:'rectangle',status:true,
    centroids:false,meanCenters:false,meanBorder:'#ffffff',thiessen:false,spanningTree:false,treeColor:'#276f98',treeWidth:'normal',
    coreField:'',heatAuto:true,heatColor:'#286fb9',heatMap:false,heatOpacity:20/255,heatOutline:false,
    heatRadius:0,heatSingle:false,heatStroke:'#52718d',heatTop:false,heatUnit:'deg'}};
  const restored=detachViews(attachViews(text,[{...online,options:{...online.options,online:true,allowTiles:true}}]));
  assert.deepEqual(restored,{text,views:[normalized]});
  assert.deepEqual(detachViews(attachViews(text,restored.views)),restored);
  assert.throws(()=>attachViews(text,[{...online,options:{basemap:'unlisted'}}]),/Invalid comparison/);
  const plots=[matrix,conditional];
  assert.deepEqual(detachViews(attachViews(text,plots)),{text,views:plots});
  const {conditionalFields,conditionalNames}=require('../../apps/shared/view-state.ts');
  assert.deepEqual(conditionalFields(conditionalNames(conditional),conditional.options),conditional.fields);
  for(const bad of [{...matrix,fields:['x','x']},{...matrix,fields:['x']},{...conditional,fields:['x']},
    ...[{facet:'script'},{colorCuts:[1,1]},{colorCuts:['1',2]},{vm:'none'},{vk:88},
      {smoother:{span:.2,iterations:1,delta:0}}].map(p=>({...conditional,options:{...conditional.options,...p}}))])
    assert.throws(()=>attachViews(text,[bad]),/Invalid comparison/);
  assert.throws(()=>attachViews(text,Array(17).fill(view)),/16 comparison/);
}
async function main(){
  checkViews();
  const out=fs.mkdtempSync(path.join(process.argv[2],'roundtrip-'));
  const local=name=>path.join(out,name);
  const api=localAnalysis(out,'Ceara',require('../reference/legacy-classifications.json'));
  const bytes=Buffer.from(JSON.stringify({type:'FeatureCollection',features:[3,1,4,2].map(id=>({
    type:'Feature',id,properties:{id,a:id+1,b:10-id},geometry:{type:'Point',coordinates:[id,id%2]}
  }))}));
  const time={groups:[{name:'Rate',fields:['a','b']}],labels:['2000','2020'],index:0};
  const chain={name:'Chain',kind:'gal',primary:true,text:'0 4 Panel id\n1 1\n2\n2 2\n1 3\n3 2\n2 4\n4 1\n3\n'};
  const flow={name:'Flow',kind:'gwt',text:'0 4 Panel id\n1 2 1.5\n2 3 2.5\n3 4 3.5\n4 1 4.5\n'};
  const open=(settings={})=>api.send({op:'open',format:'geojson',name:'Panel',sizes:[bytes.length,0,0,0],
    classic:{name:'Panel',field:'',profiles:[],active:null,time,weights:[chain,flow],...settings}},bytes);
  open();
  api.send({op:'time',edit:{action:'seek',index:1}});
  const view={start:0,sort:1,desc:true,order:[2,1,0],hidden:[2],widths:{1:133}};
  api.send({op:'tableview',view});
  const save=()=>api.send({op:'save'}).text;
  const original=save();
  for(const settings of [{weights:[chain,{...flow,primary:true}]},
    {weights:[chain,{...flow,text:flow.text.replace('4 1 4.5','8 1 4.5')}]},
    {time:{...time,groups:[{name:'Rate',fields:['a','unknown']}]}}]){
    assert.throws(()=>open(settings));
    assert.equal(save(),original);
  }
  for(const bad of [{start:100},{sort:30},{order:[1,1]},{widths:{0:3}},{hidden:[0,1,2]}]){
    assert.throws(()=>api.send({op:'tableview',view:{...view,...bad}}));
    assert.equal(save(),original);
  }
  const source=local('original.gdan'),target=local('packed.gda'),restored=local('restored.gdan');
  fs.writeFileSync(source,original);
  await project({save:true,source,target});
  await project({source:target,target:restored});
  const result=api.open(fs.readFileSync(restored),'project');
  assert.equal(save(),original);
  assert.deepEqual(result.scene.project.tableView,view);
  assert.equal(result.scene.theme.time.index,1);
  const inspect=name=>({model:'weights22',options:{action:'inspect',name}});
  const {gal,gwt}=api.check('Panel',{gal:inspect('Chain'),gwt:inspect('Flow')});
  assert.deepEqual(gal.matrix.neighbors,[[2,3],[3],[0],[0,1]]);
  assert.deepEqual(gwt.matrix.neighbors,[[2],[3],[1],[0]]);
  assert.deepEqual(gwt.matrix.values,[[3.5],[1.5],[4.5],[2.5]]);
  const originalFile=fs.readFileSync(target);
  fs.writeFileSync(source,'invalid');
  await assert.rejects(project({save:true,source,target}));
  assert.deepEqual(fs.readFileSync(target),originalFile);
  const db=await DuckDBInstance.create(target);
  const c=await db.connect();
  try{await c.run('UPDATE gda_project SET version=900')}finally{c.closeSync();db.closeSync()}
  await assert.rejects(project({source:target,target:local('unknown.gdan')}),/Unsupported/);
  assert.equal(save(),original);
  if(process.argv[3]){
    const chicago=path.join(process.argv[2],'Updated57.gdan');
    if(fs.existsSync(chicago))await project({save:true,source:chicago,target:path.join(process.argv[2],'Chicago.gda')});
    const web=local('web.gdan');
    const views=await project({source:process.argv[3],target:web});
    assert.equal(views.active.length,10);
    assert.equal(views.inactive[0].layer,0);
    const saved=views.inactive[0].views;
    assert.deepEqual(saved.map(v=>v.kind),['matrix','conditional','bubble','pcp','3d']);
    assert.equal(saved[2].options.colorField,'Litercy');
    assert.deepEqual(saved[3].fields,['Litercy','Crm_prp','Crm_prs']);
    assert.deepEqual(saved[4].options.brushSize,[1,1,1]);
    assert.deepEqual(saved[4].options.angles,[-35,40]);
    api.open(fs.readFileSync(web),'project');
    const copy=JSON.parse(save());
    assert.equal(copy.map_tool,'pan');
    assert.deepEqual(copy.layers[copy.active].selected,['k23']);
    assert.equal(copy.layers[copy.active].table_view.start,100);
    api.check('WebReturn',{});
    // Simulate a single row saved on an ultrawide screen. The test host
    // may be much narrower, but normally has room for three compact maps.
    const wide=['amount','score','missing'].map((field,i)=>({
      kind:'mapView',fields:[field],options:{style:'geoquantile',showSettings:false},
      rect:{x:12+i*2000,y:120,width:1980,height:900}
    }));
    await project({save:true,source:web,target:path.join(process.argv[2],'Wide.gda'),views:wide});
  }
  console.log('PASS DuckDB data, time, GAL/GWT by ID, table view, rollback and file replacement');
}
main().catch(e=>{console.error(e);process.exitCode=1});
