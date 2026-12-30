// Chicago's published boundary and profile data separated for I §2.4.3.
// Reverse the CSV so an accidental record-order join cannot match the IDs.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {createHash}=require('node:crypto');
const {createEngine}=require('../../apps/sql/native.mts');
const {createTools}=require('../../apps/shared/data-tools.ts');
const {localAnalysis}=require('./local-analysis.cjs');
const {chicagoAreaFields}=require('./chicago-areas.cjs');
const book=require('../reference/merge-figure.json');
const out=process.argv[2];
const fixture='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const {rows,open,same,send,check,write,arrow}=localAnalysis(out,'ChicagoCCA',{fixture,revision:'I §2.4.3 Fig. 2.23'});
const geo=Buffer.from(JSON.stringify(chicagoAreaFields()));
const boundaries=path.join(out,'Chicago101.geojson');
if(fs.existsSync(boundaries))assert(geo.equals(fs.readFileSync(boundaries)),'Wrong Chicago101.geojson');
else fs.writeFileSync(boundaries,geo);
const csvNames=['GEOID','GEOG','2000_POP','Population 2010','Population 2020','district'];
const names=['GEOID','GEOG','2000_POP','2010_POP','TOT_POP','district'];
const output=['GEOID','GEOG','POP_2000','POP_2010','POP_2020'];
const reversed=rows.slice().reverse();
function csv(records) {
  const cell=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"';
  return Buffer.from([csvNames.join(','),...records.map(r=>names.map(k=>cell(r[k])).join(','))].join('\r\n')+'\r\n');
}
const sha=buf=>createHash('sha256').update(buf).digest('hex');
fs.writeFileSync(path.join(out,'Chicago105.csv'),csv(reversed));
const {scene}=open(geo,'geojson');
const negative=[];
async function test(db){
  const {initialMerge,include,dbfFields,fieldProblem}=await import('../../apps/shared/merge-plan.ts');
  const api=createTools(db);
  await db.register('geoda',arrow());
  const load=records=>db.importFile('overlay',[{name:'Chicago105.csv',bytes:csv(records)}]);
  await load(reversed);
  const {tables}=await api({op:'catalog'}),[main,right]=tables;
  const initial=initialMerge(main,right);
  assert.equal(initial.currentKey,'area_num_1');assert.equal(initial.importKey,'GEOID');
  const fields=include(main,{...initial,skip:true},csvNames);
  const dbf=dbfFields(main,fields,true);
  const plan={op:'merge',...initial,skip:true,dbf:true,fields:dbf.map((f,i)=>({...f,field:output[i]}))};
  assert.equal(fieldProblem(main,plan),'');
  assert.deepEqual(dbfFields(main,dbf,false),fields);
  assert.deepEqual(include(main,{...initial,skip:true,dbf:true},csvNames),dbf);
  const record=await api({...plan,mode:'order'});
  const ix=record.keys.indexOf('35');
  assert.equal(record.fields[0].values[ix],reversed[0].GEOID);
  for(const [problem,field] of [['length','Population_2020'],['case','geoID'],['digit','2000_POP'],['space','TOT POP']]){
    const invalid={...plan,fields:plan.fields.map((v,i)=>i===4?{...v,field}:v)};
    assert(fieldProblem(main,invalid));await assert.rejects(api(invalid),/Rename|DBF/);
    negative.push(problem);
  }
  for(const [name,last] of [['duplicate',{...reversed.at(-1),GEOID:reversed[0].GEOID}],
      ['missing',{...reversed.at(-1),GEOID:null}]]){
    await load([...reversed.slice(0,-1),last]);
    await assert.rejects(api(plan),/Duplicate keys|missing values/);negative.push(name);
  }
  await load([...reversed.slice(0,-1),{...reversed.at(-1),GEOID:9000}]);
  const partial=await api(plan);
  const absent=partial.keys.findIndex(k=>k==='35');
  assert(partial.fields.every(f=>f.values[absent]===null));
  const left=[partial.matched,partial.unmatched,partial.unused];
  assert.deepEqual(left,[76,1,1]);
  await load(reversed);
  const joined=await api(plan);
  assert.equal(joined.matched,77);
  send({op:'applydata',edit:{keys:joined.keys,fields:joined.fields}});
  const {data}=check('Merged105',{data:{model:'geometry',method:'attributes',options:{start:0,limit:77}}});
  same(data.keys,scene.keys);
  const column=k=>data.rows.map(row=>row[data.fields.indexOf(k)]);
  const imported=output.map(column);
  for(const [i,field] of imported.entries())same(field,rows.map(r=>r[names[i]]));
  const figures=rows.slice(0,10).map((r,i)=>book.fields.map((name,j)=>{
    const v=j<6?column(name)[i]:imported[j-6][i];
    return j===2||j===3?+v.toFixed(6):v;
  }));
  assert.deepEqual(figures,book.rows);
  await db.register('geoda',arrow());
  const {bytes}=await api({op:'export',format:'dbf'});
  const reader=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const aliases=[];
  for(let pos=32;pos<reader.getUint16(8,true)-1;pos+=32)
    aliases.push(new TextDecoder().decode(bytes.subarray(pos,pos+11)).split('\0')[0]);
  assert.deepEqual(aliases.slice(-5),output);
  write('merge105',{figure:figures,sha:sha(csv(reversed)),geometry:sha(geo),fixture,
    left,negative,aliases,order:record.fields[0].values[ix],suggested:dbf.map(f=>f.field)});
}
(async()=>{const db=await createEngine();try{await test(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
