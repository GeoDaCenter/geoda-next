// GeoDa I §§10.2–10.4. Compare Rust native, Wasm and independent JS
// adjacency from the unprojected source boundaries. No display required.
const fs=require('node:fs'), assert=require('node:assert/strict'), path=require('node:path');
const {execFileSync}=require('node:child_process');
const out=process.argv[2]; assert(out,'Specify a report directory');fs.mkdirSync(out,{recursive:true});
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const core=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd}));
  const ptr=core.prepare_command(header.length+body.length);assert(ptr);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const reply=core.dispatch(header.length);
  const r=JSON.parse(Buffer.from(core.memory.buffer,reply,core.reply_len()));
  if(r.error)throw Error(r.error);
  if(r.epoch)epoch=r.epoch;if(r.rev)rev=r.rev;
  return r;
}
function open(blob,format,name='Ceara'){return send({op:'open',name,format,sizes:[blob.length,0,0,0]},blob)}
const request=options=>({model:'weights22',options});
const study=spec=>send({op:'study',spec}).result;
const query=options=>study(request(options));
const edit=edit=>send({op:'weights22',edit});
const inspect=name=>query({action:'inspect',name});
const activate=name=>edit({action:'activate',name});
function native(file,recipe){
  const recipePath=path.join(out,'weights22-'+path.basename(file)+'-recipe.json');
  fs.writeFileSync(recipePath,JSON.stringify(recipe,null,2));
  return JSON.parse(execFileSync('target/release/examples/study',[file,recipePath],{maxBuffer:16*1024*1024}));
}
function read(file){
  const buf=fs.readFileSync(file);
  open(buf,'geojson',path.parse(file).name);
  return JSON.parse(buf).features;
}
const ascending=(a,b)=>a-b;
const sorted=set=>Array.from(set).sort(ascending);
function graph(rows,rook=false) {
  const bins=new Map(),adj=rows.map(()=>new Set());
  rows.forEach(({geometry:g},i)=>{
    for(const ring of g.type==='MultiPolygon'?g.coordinates.flat():g.coordinates){
      for(let j=1;j<ring.length;j++){
        const from=ring[j-1].join(','), to=ring[j].join(',');
        if(from===to)continue;
        const key=rook?[from,to].sort().join('/'):from;
        if(!bins.has(key))bins.set(key,new Set());
        const owners=bins.get(key);
        for(const other of owners)if(other!==i){adj[i].add(other);adj[other].add(i)}
        owners.add(i);
      }
    }
  });
  return adj.map(sorted);
}
function second(adj,includeLower){
  return adj.map((row,i)=>{
    const via=new Set(row.flatMap(j=>adj[j]));
    via.delete(i);for(const j of row)if(includeLower)via.add(j);else via.delete(j);
    return sorted(via);
  });
}
function gal(text,ids,adj){
  const [header,...lines]=text.trimEnd().split('\n');
  assert.equal(header.split(' ')[1],String(adj.length));
  for(let i=0;i<adj.length;i++){
    assert.equal(lines[2*i],ids[i]+' '+adj[i].length);
    assert.deepEqual((lines[2*i+1]||'').split(/\s+/).filter(Boolean).sort(),adj[i].map(j=>ids[j]).sort());
  }
  assert(lines.length===adj.length*2 || lines.length===adj.length*2-1 && !adj.at(-1).length);
  return header;
}
const file='assets/demo/Ceara.geojson',rows=read(file);
assert.equal(rows.length,184);
const ids=rows.map(f=>String(f.properties.code7));
const rook=graph(rows,true),queen=graph(rows);
const report={passed:true,source:file,rows:rows.length,summary:{}};
const cases=[
  ['ceara_r','rook',1,false,5.09,936,rook],
  ['ceara_q','queen',1,false,5.43,1000,queen],
  ['ceara_q2','queen',2,false,12.07,2220,second(queen,false)],
  ['ceara_q2i','queen',2,true,17.5,3220,second(queen,true)],
];
const recipe={};
const initialEpoch=epoch;
for(const [name,kind,order,includeLower,mean,links,adj] of cases){
  const settings={name,kind,id:'code7',params:{order,includeLower}};
  recipe[name]=request({action:'preview',...settings});
  const e=edit({action:'create',...settings});
  assert.equal(e.epoch,initialEpoch);
  assert.equal(e.scene.project.activeWeights,name);
  const got=inspect();
  assert.deepEqual(got.ids,ids);
  assert.deepEqual(got.matrix.neighbors,adj);
  const s=got.entry.summary;
  assert.equal(s.links,links);assert.equal(+s.mean.toFixed(2),mean);
  assert.equal(s.islands,0);assert(s.symmetric);assert.equal(s.density,100*links/(184**2));
  const {text,format}=query({action:'export',name,layer:'zika_ceara'});
  assert.equal(format,'gal');
  assert.equal(gal(text,ids,adj),'0 184 zika_ceara code7');
  assert.deepEqual(query({action:'preview',kind:'gal',params:{text}}).matrix,got.matrix);
  fs.writeFileSync(path.join(out,name+'.gal'),text);
  report.summary[name]=s;
}
const oracle=native(file,recipe);
for(const [name] of cases){
  const got=inspect(name);
  for(const key of ['entry','ids','matrix'])assert.deepEqual(got[key],oracle[name][key]);
}
assert.deepEqual(rook[ids.indexOf('2300101')].map(j=>ids[j]).sort(),['2302503','2308302','2308401']);
report.thirteen=ids.filter((_,i)=>queen[i].length===13);
assert.deepEqual(report.thirteen.sort(),['2308708','2312205']);
const six=queen.flatMap((row,i)=>row.length===6?[i]:[]);
report.six=six.reduce((acc,i)=>{const n=rook[i].length;acc[n]=(acc[n]||0)+1;return acc},{});
assert.deepEqual(report.six,{4:2,5:12,6:22});
activate('ceara_q');
const chosen=[ids.indexOf('2312205')];
const first=query({action:'expand',slots:chosen}).slots;
assert.equal(first.length,14);
const next=query({action:'expand',slots:first}).slots;
assert.deepEqual(next,sorted(new Set([...chosen,...cases[3][6][chosen[0]]])));
report.expanded=[1,first.length,next.length];
send({op:'brush',brush:{owner:22,phase:'select',mode:'replace',slots:six,base:rev}});
const before=send({op:'save'}).text;
const project=path.join(out,'ceara_weights22.gdan');
fs.writeFileSync(project,before);
assert.equal(open(Buffer.from(before),'project').selectedCount,36);
assert.equal(send({op:'save'}).text,before);
assert.equal(inspect().entry.name,'ceara_q');
const restored=native(project,{catalog:request({action:'catalog'}),current:request({action:'inspect'})});
assert.deepEqual(restored.catalog,query({action:'catalog'}));assert.deepEqual(restored.current,inspect());
const create={action:'create',kind:'rook',id:'code7',name:'ceara_r'};
for(const bad of [create,{...create,name:'dup',id:'state_code'},{...create,name:'bad',params:{order:0}},
  {...create,name:'bad',params:{precision:-1}},{action:'activate',name:'missing'},
  {action:'remove',name:'missing'},{...create,name:'bad',kind:'gal',params:{text:'0 184 bad code7\n2300101 42\n'}},
  {...create,name:'bad',kind:'gwt',params:{text:'0 184 bad code7\n2300101 2302503 1\n2300101 2302503 2\n'}}]){
  assert.throws(()=>edit(bad));
}
assert.equal(send({op:'save'}).text,before);
const broken=JSON.parse(before);broken.layers[0].weights22.entries[0].matrix.neighbors[0][0]=184;
assert.throws(()=>open(Buffer.from(JSON.stringify(broken)),'project'));
assert.equal(send({op:'save'}).text,before);
const imported={...create,name:'read_file',kind:'gal',params:{text:query({action:'export'}).text}};
edit(imported);
assert.equal(inspect().entry.kind,'custom');assert.deepEqual(inspect().matrix.neighbors,queen);
edit({action:'remove',name:'read_file'});
const panel=read('assets/demo/Oaxaca.geojson');
assert.equal(panel.length,570);
edit({action:'create',kind:'queen',id:'mun',name:'oaxaca_q'});
const oa=graph(panel);
assert.deepEqual(inspect().matrix.neighbors,oa);
const fields=['p_P614NS00','p_P614NS10','p_P614NS20'];
const time={labels:['2000','2010','2020'],index:0,groups:[{name:'p_P614NS',fields}]};
const spec={model:'time_table',weights:'active',options:{time,selected:[],start:0,limit:2048}};
const batch=study(spec);assert.equal(batch.total,1710);
const records=batch.csv.trimEnd().split('\n');
assert.equal(records.shift(),'STID,mun,TIME,T_2000,T_2010,T_2020,p_P614NS');
assert.equal(records.length,1710);
const stacked=records.map((s,i)=>{
 const t=Math.floor(i/570),row=panel[i%570].properties;
 const bits=[0,0,0];bits[t]=1;
 const values=s.split(',');
 assert.deepEqual(values.slice(0,6).map(Number),[i+1,Number(row.mun),+time.labels[t],...bits]);
 assert.equal(+values[6],+row[fields[t]]);
 return oa[i%570].map(j=>j+570*t);
});
assert.equal(gal(batch.gal,records.map((_,i)=>String(i+1)),stacked),'0 1710 SpaceTime STID');
const panelPath=path.join(out,'oaxaca_weights22.gdan');
fs.writeFileSync(panelPath,send({op:'save'}).text);
assert.deepEqual(native(panelPath,{panel:spec}).panel,batch);
report.spaceTime={rows:batch.total,links:stacked.reduce((n,x)=>n+x.length,0),id:'mun',periods:time.labels};
fs.writeFileSync(path.join(out,'weights22.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
