// node tests/sql/tools14.cjs <results dir> after tests/sql/arrow13.cjs.
// The same operations run in Node/DuckDB and in a real Chrome/DuckDB-Wasm worker.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { createServer } = require('node:http');
const { createHash } = require('node:crypto');
const out = process.argv[2];
const ipc = fs.readFileSync(path.join(out, 'Guerry.arrow'));

async function exercise(createEngine, createTools, data) {
  const e = await createEngine();
  try {
    await e.register('geoda', data);
    const tool = createTools(e);
    await e.query(`CREATE TEMP TABLE points AS
      SELECT ST_PointOnSurface(geometry) AS geom, Litercy, __geoda_id AS code
      FROM geoda WHERE __geoda_id <> '75' ORDER BY 3 DESC`);
    const initial = await tool({op:'catalog'});
    const name = 'test "table"';
    const renamed = await tool({op:'rename', table:'points', name});
    const result = {initial, renamed, joins:{}, fields:{}, rejected:[]};
    for (const aggregate of ['count', 'sum', 'avg', 'median', 'stddev', 'min', 'max']) {
      result.joins[aggregate] = await tool({op:'join', table:'geoda', aggregate, field:'sj',
        predicate:'intersects', column:'Litercy'});
    }
    for (const predicate of ['within','touches','contains','covers','coveredby']) {
      result.joins[predicate] = await tool({op:'join', table:name, aggregate:'avg', field:'sj',
        predicate, column:'Litercy'});
    }
    for (const [field, expression] of Object.entries({
      doubled:'Litercy * 2',
      delta:'Litercy - avg(Litercy) OVER ()',
      missing:"CASE WHEN __geoda_id<>'75' THEN Dprtmnt END",
      flag:'Litercy > 40',
      cast:'CAST(Litercy AS DECIMAL(9,2))',
    })) result.fields[field] = await tool({op:'calculate', field, expression});

    result.after = await tool({op:'drop',table:name});
    const layer = sql => tool({op:'layer',name:'Query',sql});
    const subset = await layer(`WITH top AS (SELECT __geoda_id, Litercy FROM geoda)
      SELECT * FROM top ORDER BY Litercy DESC, __geoda_id LIMIT 3;`);
    const point = await layer(`SELECT ST_PointOnSurface(geometry) AS geometry, __geoda_id,
      'wrong' AS CODE_DE FROM geoda WHERE __geoda_id='75'`);
    const detached = await layer('SELECT ST_Point(2.35,48.855) AS geometry');
    for (const dataset of [subset,point,detached]) {
      dataset.features = JSON.parse(dataset.geojson).features.map(f => ({
        id:f.id, properties:f.properties, type:f.geometry.type,
      }));
      delete dataset.geojson;
    }
    Object.assign(result,{subset,point,detached});
    for (const [label,request] of Object.entries({
      protected:{op:'drop',table:'geoda'},
      missing:{op:'join',table:'Missing',predicate:'within',aggregate:'count',field:'f'},
      badPredicate:{op:'join',table:'geoda',predicate:'x',aggregate:'count',field:'f'},
      existing:{op:'calculate',field:'litercy',expression:'Litercy'},
      badNumber:{op:'calculate',field:'f',expression:'1.0/0'},
      script:{op:'layer',name:'a',sql:'SELECT 1; DROP TABLE geoda'},
      noSource:{op:'layer',name:'b',sql:'SELECT count(*) AS n FROM geoda'},
      stale:{op:'layer',name:'c',sql:"SELECT 'unknown' AS __geoda_id, ST_Point(0,0) AS geometry"},
      duplicate:{op:'layer',name:'d',sql:'SELECT __geoda_id FROM geoda CROSS JOIN range(2)'},
      unsupported:{op:'layer',name:'e',sql:"SELECT ST_GeomFromText('LINESTRING(0 0,1 1)') AS geometry"},
    })) {
      try {await tool(request);}
      catch { result.rejected.push(label); continue; }
      throw Error('Accepted invalid input: '+label);
    }
    const page = await layer(`SELECT i AS item, ST_Point(2.35,48.855) AS geometry
      FROM range(2061) t(i) ORDER BY i DESC`);
    const features = JSON.parse(page.geojson).features;
    result.paging = {preview:page.preview.length, rows:page.rows,
      ordered:features.every(({properties:p,id},i)=>p.item===2060-i && id==='feature:'+(i+1))};
    try {
      await layer(`SELECT i, IF(i<2048,ST_Point(2,48),NULL) AS geometry FROM range(2049) t(i)`);
      throw Error('Accepted partial layer');
    } catch (e) {
      if (!e.message.includes('nonempty Point')) throw e;
    }
    result.finalTables = (await tool({op:'catalog'})).tables.map(t=>t.name);
    result.intact = (await e.query('SELECT count(*) FROM geoda')).rows[0][0];
    return result;
  } finally {
    await e.close();
  }
}

function verify(r) {
  const input = fs.readFileSync('assets/demo/Guerry.geojson');
  const legacy = JSON.parse(fs.readFileSync('tests/reference/guerry-legacy.json'));
  assert.equal(createHash('sha256').update(input).digest('hex'), legacy.sourceSHA256);
  const props = JSON.parse(input).features.map(f => f.properties);
  const byId = new Map(props.map(row => [row.CODE_DE,row]));
  const ids = Array.from(byId.keys()).sort();
  const neighbors = new Map(props.map(({CODE_DE},i) => [CODE_DE,legacy.cases.queen.neighbors[i]]));
  const mean = a => a.reduce((s,v) => s+v,0)/a.length;
  const average = mean(props.map(p=>p.Litercy));
  function check(column, expected) {
    assert.deepEqual(column.keys,ids);
    assert.equal(column.values.length,ids.length);
    ids.forEach((id,i) => {
      const actual = column.values[i], want = expected(id, byId.get(id));
      if (typeof want === 'number') assert(typeof actual==='number' && Math.abs(actual-want)<1e-10,
        column.field+' '+id+' expected '+want+' got '+actual);
      else assert.deepEqual(actual,want);
    });
  }
  for (const [metric, column] of Object.entries(r.joins)) {
    check(column, (id,p) => {
      const a = [...neighbors.get(id),id].map(k=>byId.get(k).Litercy).sort((l,r)=>l-r);
      const n = a.length;
      return {
        count:n, sum:a.reduce((s,v)=>s+v,0), avg:mean(a), min:a[0], max:a[n-1],
        median:(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2,
        stddev: Math.sqrt(mean(a.map(v=>(v-mean(a))**2))),
        within:0, coveredby:0, contains:id==='75'?0:p.Litercy,
        covers:id==='75'?0:p.Litercy, touches:0,
      }[metric];
    });
  }
  check(r.fields.doubled,(id,p)=>p.Litercy*2);
  check(r.fields.missing,(id,p)=>id==='75'?null:p.Dprtmnt);
  check(r.fields.delta,(id,p)=>p.Litercy-average);
  check(r.fields.cast,(id,p)=>p.Litercy);
  check(r.fields.flag,(id,p)=>p.Litercy>40);
  assert.equal(r.initial.tables.find(t=>t.name==='points').rows,84);
  assert.equal(r.renamed.tables.find(t=>t.name==='test "table"').geometryType,'Point');
  assert.deepEqual(r.after.tables.map(t=>t.name),['geoda']);
  assert.deepEqual(r.subset.features.map(f=>f.id),['55','25','39']);
  assert.equal(r.subset.linked,true);
  assert.equal(r.point.features[0].id,'75');
  assert.equal(r.point.features[0].properties.source_CODE_DE,'wrong');
  assert.equal(r.detached.linked,false);
  assert.equal(r.detached.preview[0].key,null);
  assert.equal(r.rejected.length,10);
  assert.equal(r.intact,85);
  assert.deepEqual(r.paging,{rows:2061,preview:100,ordered:true});
  assert.deepEqual(r.finalTables,['geoda']);
}

async function web(run = exercise, payload = ipc) {
  const assets = new Map([['/data',payload],['/', '<script src="/launch.js"></script>'],
    ['/launch.js',`const w=new Worker('/test.js');
      const send=body=>fetch('/done',{method:'POST',body:JSON.stringify(body)});
      w.onmessage=e=>send(e.data);w.onerror=e=>send({error:e.message});`]]);
  for (const name of [
    'duckdb-browser-eh.worker.js',
    'duckdb-eh.wasm',
    'sql-wasm-browser.wasm',
    'v1.4.3/wasm_eh/parquet.duckdb_extension.wasm',
    'v1.4.3/wasm_eh/spatial.duckdb_extension.wasm',
  ])
    assets.set('/sql/'+name,fs.readFileSync('dist/web/sql/'+name));
  assets.set('/test.js',require('esbuild').buildSync({
    stdin:{resolveDir:process.cwd(),contents:`
      import {createEngine} from './apps/sql/web.ts';
      import {createTools} from './apps/shared/data-tools.cjs';
      fetch('/data').then(r=>r.arrayBuffer()).then(data=>(${run})(createEngine,createTools,new Uint8Array(data)))
        .then(result=>postMessage(result),e=>postMessage({error:e.message+' '+e.stack}));`},
    bundle:true,write:false,
  }).outputFiles[0].contents);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'geoda-tools-'));
  return new Promise((resolve,reject) => {
    let child;
    const server = createServer((req,res)=>{
      if(req.url==='/done'){
        let text='';
        req.on('data',chunk=>text+=chunk);
        req.on('end',()=>{
          res.end();
          try {
            const data=JSON.parse(text);
            finish(data.error?Error(data.error):null,data);
          } catch(e){finish(e);}
        });
      } else if(assets.has(req.url)){
        const type=req.url.endsWith('.wasm')?'application/wasm':req.url.endsWith('.js')?
          'text/javascript':req.url==='/'?'text/html':'application/octet-stream';
        res.setHeader('Content-Type',type);
        res.end(assets.get(req.url));
      } else res.writeHead(404).end();
    });
    const timeout=setTimeout(()=>finish(Error('Chrome timed out')),60000);
    let done=false;
    function finish(err,value){
      if(done)return;
      done=true;
      clearTimeout(timeout);
      child?.kill();
      server.close();
      if(err)reject(err); else resolve(value);
    }
    server.on('error',finish);
    server.listen(0,'127.0.0.1',()=>{
      child=spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        ['--headless','--disable-background-networking','--no-first-run','--user-data-dir='+dir,
          'http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
      child.on('error',finish);
      child.on('exit',()=>{
        fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
        finish(Error('Chrome closed before reporting'));
      });
    });
  });
}

module.exports = {web};
if (require.main===module) (async()=>{
  const native=await exercise(require('../../apps/sql/native.cjs').createEngine,
    require('../../apps/shared/data-tools.cjs').createTools,ipc);
  verify(native);
  const wasm=await web();
  verify(wasm);
  assert.deepEqual(wasm,native);
  fs.writeFileSync(path.join(out,'tools14.json'), JSON.stringify({passed:true,native,web:wasm},null,2)+'\n');
  console.log('PASS DuckDB Native and Chrome Wasm, 85 Guerry keys, 12 joins, 5 calculator fields, 3 layers, 10 negative controls');
})().catch(e=>{console.error(e);process.exitCode=1;});
