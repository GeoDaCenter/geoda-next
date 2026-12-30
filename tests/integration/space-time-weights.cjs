// Real GeoDa I §§11.5.4 and 12.2.1–12.2.2. Native and Wasm write the
// same files. Optional C++ reader: python3 -B tests/reference/space_time_weights.py <out>.
const assert=require('node:assert/strict');
const fs=require('node:fs'),{join}=require('node:path');
const verify=require('./neighbor-selection.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const source=require('../reference/distance-weights.json');
const legacy=require('../reference/weights32-legacy.json');
const {createHash}=require('node:crypto');
const out=process.argv[2],files={};
const weights=options=>({model:'weights22',options});
async function test(){
  const {spaceTimeRow}=await import('../../apps/shared/space-time-weights.ts');
  const study=localAnalysis(out,'ItalyBanks',{fixture:source.sha256,revision:source.revision});
  const meter={method:'knn',k:6,fields:['COORD_X','COORD_Y'],family:'inverse'};
  const km={...meter,fields:['XKM','YKM']};
  const kernel={fields:km.fields,family:'kernel',kernel:'epanechnikov',bandwidth:'adaptive',diagonal:true,k:7};
  verify.create(study,'italy_d73','idd','distance',{method:'band',fields:['XKM','YKM'],threshold:73});
  const profiles={id_m:meter,id_km:km,epa:kernel},specs={};
  for(const [name,params] of Object.entries(profiles)){
    study.send({op:'weights22',edit:{action:'create',kind:'advanced',name,id:'idd',params}});
    specs[name]=weights({action:'export',name,layer:'Italy Banks'});
    specs[name+'Matrix']=weights({action:'inspect',name});
  }
  const saved=study.check('Weights32Italy',specs);
  for(const name of Object.keys(profiles)){
    const {format,text}=saved[name];
    const {matrix,ids}=saved[name+'Matrix'];
    const file=name+'.'+format;
    assert.equal(format,name==='epa'?'kwt':'gwt');
    assert.equal(text.split('\n')[0],'0 261 "Italy Banks" idd');
    fs.writeFileSync(join(out,file),text);
    files[file]=matrix.neighbors.flatMap((row,i)=>row.map((j,p)=>[i,j,matrix.values[i][p]]));
    const back=study.run(weights({action:'preview',kind:format,params:{text}}));
    assert.deepEqual(back.matrix,matrix);
    const positional=study.run(weights({action:'export',name,recordOrder:true}));
    assert(positional.text.split('\n')[0].endsWith(' ogc_fid'));
    const byRow=study.run(weights({action:'preview',kind:format,params:{text:positional.text}}));
    assert.deepEqual(byRow.matrix,matrix);
    const other='reload_'+name;
    study.send({op:'weights22',edit:{action:'create',name:other,kind:format,id:'__geoda_id',params:{text}}});
    const lag=name=>study.run(weights({action:'transform',name,params:{op:'lag',x:'SERV_16'}}));
    study.same(lag(other).values,lag(name).values);
    const at=to=>matrix.values[0][matrix.neighbors[0].indexOf(ids.indexOf(String(to)))];
    const close=(a,b,tol)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
    if(name==='epa'){
      close(at(95),.123,.0005);assert.equal(at(1),.75);assert.equal(at(249),0);
    }else close(at(95),(name==='id_m'?1:1000)/49615.6221209855,1e-11);
    for(const bad of [text+'1 999999 0.25\n',text+'1 95 NaN\n',text.replace('0 261','0 260')])
      assert.throws(()=>study.run(weights({action:'preview',kind:format,params:{text:bad}})));
  }
  const mexico=localAnalysis(out,'Oaxaca',require('../reference/moran24-legacy.json'));
  const labels=['2000','2010','2020'],groups=['p_PHA','p_CAR','p_P614NS','p_PJOB'].map(name=>
    ({name,fields:['00','10','20'].map(s=>name+s)}));
  const time={labels,groups,index:0};
  mexico.send({op:'time',edit:{action:'define',labels,groups}});
  verify.mexicoMatrices(mexico);
  mexico.send({op:'weights22',edit:{action:'create',kind:'queen',name:'oaxaca_q',id:'mun'}});
  const panel=(start,limit)=>({model:'time_table',weights:'active',options:{time,selected:[],start,limit}});
  const result=mexico.check('Weights32Oaxaca',{all:panel(0,2000),a:panel(0,581),b:panel(581,579),c:panel(1160,550),
    graph:weights({action:'inspect',name:'oaxaca_q'})});
  for(const type of ['csv','gal'])assert.equal(result.all[type],['a','b','c'].map(k=>result[k][type]).join(''));
  const {csv,gal}=result.all;
  fs.writeFileSync(join(out,'space_time.csv'),csv);
  fs.writeFileSync(join(out,'space_time.gal'),gal);
  const neighbors=result.graph.matrix.neighbors;
  const edges=[];
  const lines=gal.trimEnd().split('\n');
  assert.equal(lines.shift(),'0 1710 SpaceTime STID');
  for(let i=0;i<1710;i++){
    const offset=570*Math.floor(i/570),row=neighbors[i%570];
    assert.equal(lines[i*2],(i+1)+' '+row.length);
    const ids=lines[i*2+1].trim().split(/\s+/).map(Number);
    assert.deepEqual(ids,row.map(j=>j+offset+1));
    for(const id of ids)edges.push([i,id-1,1]);
  }
  assert.equal(edges.length,9918);
  files['space_time.gal']=edges;
  const options={time,rows:570,active:'oaxaca_q'};
  const first=[177,178,218,264,298,362];
  for(const stid of [1,571,1141]){
    const r=await spaceTimeRow(mexico.run,{...options,stid});
    assert.equal(r.period,labels[(stid-1)/570]);
    assert.deepEqual(r.neighbors,first.map(j=>j+stid-1));
    assert.deepEqual(r.slots,first.map(j=>j-1));
  }
  await assert.rejects(spaceTimeRow(mexico.run,{...options,stid:1711}),/STID/);
  fs.writeFileSync(join(out,'weights32-files.json'),JSON.stringify(files));
  // Check exact files against the last successful original GeoDa reader run.
  assert(legacy.passed);
  assert.deepEqual(Object.keys(files).sort(),Object.keys(legacy.files).sort());
  for(const [name,edges] of Object.entries(files)){
    const known=legacy.files[name];
    assert.equal(known.maxError,0);
    assert.equal(known.links,edges.length);
    assert.equal(createHash('sha256').update(fs.readFileSync(join(out,name))).digest('hex'),known.sha256,name);
  }
  const report={legacy:{mode:'frozen reader hashes',revision:legacy.revision},links:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,v.length])),spaceTime:{rows:1710,first}};
  await verify.renderer();
  const exportsOnly=study.metrics();
  assert.equal(exportsOnly.maxError,0);
  report.italy=verify.italy(study);
  report.oaxaca=verify.oaxaca(mexico);
  study.write('weights32-italy',{rows:261,exportsOnly});
  mexico.write('weights32',report);
}
test().catch(e=>{console.error(e.stack);process.exitCode=1;});
