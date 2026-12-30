// NYC examples for the original GeoDa workbook, chapters 2b, 3a and 3c.
// Read a pinned local data file and create new projects. No network access.
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {project}=require('../../apps/desktop/project.mts');
const {checkedViews,conditionalNames}=require('../../apps/shared/view-state.ts');
(async()=>{
  const {conditionalRequest,multiRequest}=await import('../../apps/shared/plot-options.ts');
  assert(process.argv[2],'Supply the nyc.geojson file from https://geodacenter.github.io/data-and-lab/data/nyc.zip');
  const fixture='befd09a112405711b2eb6798b61da42926ab3060752db6db58093bc557a0a56b';
  fs.mkdirSync('runs',{recursive:true});
  const out=process.argv[3]?path.resolve(process.argv[3]):fs.mkdtempSync(path.resolve('runs/nyc-'));
  if(process.argv[3])fs.mkdirSync(out);
  const api=localAnalysis(out,'NYC',{fixture},process.argv[2]);
  const {opened}=api;
  assert.equal(opened.scene.keys.length,55);
  const fields=['hhsiz02','hhsiz05','hhsiz08'];
  api.send({op:'time',edit:{action:'define',before:null,groups:[{name:'hhsiz',fields}],labels:['2002','2005','2008']}});
  const definition={title:'custom1',boundary:'mixed',breaks:[2,2.5,2.8,3],colors:['#ffffd4','#fed98e','#fe9929','#d95f0e','#993404']};
  api.send({op:'categories',edit:{action:'put',field:'hhsiz02',definition}});
  const style='custom:custom1';
  api.send({op:'theme',field:'hhsiz02',x:'hhsiz00',y:'yrhom02',method:style,k:5});
  const rect=(x,y,width,height)=>({x,y,width,height});
  const maps=fields.map((f,i)=>({kind:'mapView',fields:[f],options:{style,sync:i===0,showSettings:false},rect:rect(12+i*630,120,615,705)}));
  const matrix={kind:'matrix',fields:['hhsiz00','kids2000','yrhom02','pubast00'],options:{linear:true,slopes:true,lowess:false},rect:rect(16,120,846,753)};
  const options={hm:'geoquantile',vm:'geoquantile',hk:3,vk:3,theme:'box15',k:6};
  const grid={kind:'conditional',fields:['forhis08','hhsiz08','rent2008'],options:{...options,facet:'map'},rect:rect(879,120,1000,753)};
  const scatter={kind:'conditional',fields:['hhsiz00','yrhom02','kids2000','pubast00'],options:{...options,facet:'scatter',regression:true},rect:rect(161,154,990,712)};
  const xyz=['kids2000','pubast00','rent2002'];
  const axes={kind:'pcp',fields:xyz,options:{theme:'none',point:'#0c985b',showStats:true,showAxes:true,digits:3},rect:rect(16,120,895,816)};
  const cube={kind:'3d',fields:xyz,options:{point:'#2f708b',angles:[-50,33],zoom:1.04,projectTo:[2],rotate:true,radius:5.5,brushCenter:[0,0,.4],brushSize:[1,1,.2]},rect:rect(930,120,948,816)};
  const bubble={kind:'bubble',fields:xyz,options:{colorField:'rent2002',theme:'stddev',k:6,scale:.93,opacity:.8},rect:rect(16,120,895,816)};
  const basis=checkedViews([axes,cube,bubble]);
  const recipe={...Object.fromEntries(basis.map(v=>[v.kind,multiRequest(v.kind,v.fields,v.options,[])])),
    matrix:{model:'matrix',x:matrix.fields,options:{operation:'fit',standard:false,selected:[]}},
    ...Object.fromEntries([grid,scatter].map(v=>[v.options.facet,conditionalRequest(conditionalNames(v),v.options,[])])),
    ...Object.fromEntries(fields.map(f=>[f,{model:'statmap',method:'mapView',x:[f],options:{style,profile:definition}}]))};
  // Each check is executed through Wasm and the native study binary.
  const source=path.join(out,'NYC.gdan');
  const r=api.check('NYC',recipe);
  assert.deepEqual(r.bubble.color.theme.legend.map(l=>l.count),[0,4,34,11,0,6]);
  const top=r.bubble.color.classes.flatMap((x,i)=>x===5?[opened.scene.keys[i]]:[]);
  assert.deepEqual(top,['row:18','row:19','row:20','row:21','row:22','row:23']);
  assert.equal(r.matrix.cells.length,12);
  assert.deepEqual(r.map.color.theme.legend.map(l=>l.count),[3,4,15,19,8,6]);
  for(const result of [r.map,r.scatter]){
    assert.equal(result.panels.length,9);
    const slots=result.panels.flatMap(p=>p.slots);
    assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:55},(_,i)=>i));
  }
  assert.deepEqual(fields.map(f=>r[f].legend.map(l=>l.count)),[[5,15,20,13,2],[5,20,20,7,3],[6,24,20,3,2]]);

  const backgrounds=['positron','dark'].map((basemap,i)=>({
    kind:'mapView',fields:['hhsiz02'],rect:rect(16+944*i,120,920,814),
    options:{basemap,showSettings:false,style,transparency:40,labels:true,rivers:true,monochrome:false}
  }));
  const projects={
    Bubble:[bubble,{...axes,rect:cube.rect}],Space:[axes,cube],Periods:maps,
    Matrix:[matrix,grid],Scatter:[scatter],Backgrounds:backgrounds
  };
  const {cubeSelection,cubeBounds}=await import('../../apps/shared/multivariate-scenes.ts');
  const data=Object.fromEntries(xyz.map(f=>[f,api.rows.map(r=>r[f])]));
  const bounds=cubeBounds(data,xyz);
  const fromBox=center=>cubeSelection(data,xyz,bounds,{center,size:cube.options.brushSize});
  const slots=top.map(k=>opened.scene.keys.indexOf(k));
  assert.deepEqual(fromBox(cube.options.brushCenter),slots);
  // Rent 2200 sits on the inclusive lower face when the Z center is 0.48.
  assert.deepEqual(fromBox([0,0,.48]),slots);
  assert.deepEqual(fromBox([0,0,.49]),slots.filter(i=>data.rent2002[i]>2200));
  api.send({op:'brush',brush:{owner:20,base:api.rev,slots,phase:'select',mode:'replace'}});
  const selected=path.join(out,'selected.gdan');
  fs.writeFileSync(selected,api.send({op:'save'}).text);

  const examples=path.join(out,'examples');
  fs.mkdirSync(examples);
  for(const [name,windows] of Object.entries(projects)){
    const target=path.join(examples,'NYC-'+name+'.gda');
    const views=checkedViews(windows),src=name==='Space'?selected:source;
    await project({save:true,source:src,target,views});
    const reread=path.join(out,name+'.gdan');
    assert.deepEqual(await project({source:target,target:reread}),views);
    assert.equal(fs.readFileSync(reread,'utf8'),fs.readFileSync(src,'utf8'));
  }
  const report={
    title:'New York City sub-borough areas',source:'https://geodacenter.github.io/data-and-lab/nyc/',
    archive:'https://geodacenter.github.io/data-and-lab/data/nyc.zip',file:'nyc.geojson',sha256:fixture,
    rows:api.rows.length,projects:fs.readdirSync(examples).sort(),
    tiles:'OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors. Online sources require a separate connection.'
  };
  assert.equal(report.projects.length,6);
  fs.writeFileSync(path.join(examples,'source.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS six NYC DuckDB projects',examples,api.metrics());
})();
