// Measure Arrow export buffers separately from SQL results, UI and process RSS.
// Usage after building the release arrow_batch_export example and both hosts:
//   node tests/sql/batch14.cjs <result-directory>
const assert = require('node:assert/strict');
const {execFileSync, spawn} = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {tableFromIPC} = require('apache-arrow');
const esbuild = require('esbuild');
const database = require('../../apps/desktop/database.mts').database;

const out = process.argv[2];
const sql = `SELECT count(*), count(DISTINCT __geoda_id), count(geometry),
   count(*) FILTER (WHERE Litercy > 0.5),
   bit_xor(hash(__geoda_id, Litercy, Crm_prs, ST_AsWKB(geometry)))::VARCHAR
   FROM geoda`;
const samples = {Guerry:85, Points:100000, Double:200000};

// Desktop uses its production Electron-side adapter, standalone child and
// extension. The only substitute for winit is feeding the example's file to
// the snapshot callback instead of holding a visible project open.
async function desktop(source, temp, count) {
  const file = path.join(temp, 'stream.arrow');
  const heap = JSON.parse(execFileSync('target/release/examples/arrow_batch_export', [source, file]));
  const columns = tableFromIPC(fs.readFileSync(file));
  assert.equal(columns.numRows, count);
  const keys = Array.from(columns.getChild('__geoda_id'));
  const epoch = '1';
  let copies = 0, staged;
  const db = database(msg => {
    if (msg.op !== 'snapshot') return;
    copies++;
    staged = msg.directory;
    fs.copyFileSync(file, path.join(staged, '0.arrow'));
    db.complete({request:msg.request, epoch, keys, layers:1, batches:[heap.batches]});
  }, () => ({epoch, rows:count, project:{layers:[{rows:count,active:true}]}}));
  try {
    const result = await db.invoke({epoch,op:'query',sql});
    assert.equal(fs.existsSync(staged), false);
    assert.deepEqual((await db.invoke({epoch,op:'query',sql})).rows, result.rows);
    assert.equal(copies, 1);
    assert.equal(result.keys.length, count);
    return {heap, row:result.rows[0]};
  } finally {
    db.close();
  }
}

async function browser(connect, database, samples, sql) {
  const core = await connect();
  const reports = {};
  try {
    for (const [name, n] of Object.entries(samples)) {
      const data = await (await fetch('/'+name+'.geojson')).blob();
      const latest = {current:await core.open([new File([data], name+'.geojson')])};
      const {epoch} = latest.current;
      let rows = 0, batches = 0, maxRows = 0, maxPageBytes = 0, last;
      const tracked = {
        async command(msg) {
          if (msg.op !== 'arrow' || rows !== msg.offset || last?.byteLength)
            throw Error('Unbounded IPC transfer or bad offset');
          const page = await core.command(msg);
          rows += page.rows;
          batches++;
          maxRows = Math.max(maxRows, page.rows);
          maxPageBytes = Math.max(maxPageBytes, page.bytes.byteLength);
          last = page.bytes.buffer;
          return page;
        }
      };
      const db = database(tracked, latest);
      try {
        const answer = await db.invoke({epoch,op:'query',sql});
        const retry = await db.invoke({epoch,op:'query',sql});
        if (rows !== n || last.byteLength || answer.keys.length !== n ||
            JSON.stringify(answer.rows) !== JSON.stringify(retry.rows))
          throw Error('Wrong data, ownership or repeated registration');
        reports[name] = {rows, batches, maxRows, maxPageBytes, transferred:true, row:answer.rows[0]};
      } finally {
        db.close();
      }
    }
    return reports;
  } finally {
    core.terminate();
  }
}

async function web(paths, temp) {
  const contents = `
    import {connect} from './apps/web/client.ts';
    import {database} from './apps/web/database.ts';
    const done = x => fetch('/out', {method:'POST', body:JSON.stringify(x)});
    (${browser})(connect,database,${JSON.stringify(samples)},${JSON.stringify(sql)})
      .then(done,e=>done({error:e.message, stack:e.stack}));`;
  const script = esbuild.buildSync({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false})
    .outputFiles[0].contents;
  const files = {'/worker.js':'dist/web/worker.js','/sql-worker.js':'dist/web/sql-worker.js',
                 '/geoda.wasm':'dist/web/geoda.wasm'};
  for (const [name, source] of Object.entries(paths)) files['/'+name+'.geojson'] = source;
  for (const file of fs.readdirSync('dist/web/sql',{recursive:true}))
    if (fs.statSync('dist/web/sql/'+file).isFile()) files['/sql/'+file] = 'dist/web/sql/'+file;
  return new Promise((resolve,reject) => {
    const server = http.createServer((req,res) => {
      if (req.url === '/') return res.end('<script src="/test.js"></script>');
      if (req.url === '/out') {
        let body='';
        req.on('data',chunk=>body+=chunk);
        req.on('end',()=>{
          res.end('ok');
          try {
            const data = JSON.parse(body);
            if (data.error) throw Error(data.error+' '+data.stack);
            resolve(data);
          } catch (err) { reject(err); }
          end();
        });
        return;
      }
      res.setHeader('Content-Type',req.url.endsWith('.wasm') ? 'application/wasm' :
        req.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      if (req.url === '/test.js') return res.end(script);
      if (Object.hasOwn(files,req.url)) return fs.createReadStream(files[req.url]).pipe(res);
      res.writeHead(404).end();
    });
    let chrome;
    const timeout = setTimeout(()=>{reject(Error('DuckDB-Wasm batch timeout'));end();},90000);
    function end() {
      clearTimeout(timeout);
      server.close();
      chrome?.kill();
    }
    server.listen(0,'127.0.0.1',()=>{
      chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        ['--headless','--disable-background-networking','--user-data-dir='+path.join(temp,'profile'),
          'http://127.0.0.1:'+server.address().port], {stdio:'ignore'});
      chrome.on('error',e=>{reject(e);end();});
      chrome.on('exit',()=>{reject(Error('Browser exited'));end();});
    });
  });
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'batch14-'));
  try {
    const paths = {Guerry:'assets/demo/Guerry.geojson',Points:'assets/demo/Points.geojson',
                   Double:path.join(temp,'Double.geojson')};
    const data = JSON.parse(fs.readFileSync(paths.Points));
    fs.writeFileSync(paths.Double,JSON.stringify({...data,features:data.features.concat(data.features)}));
    const native = {};
    for (const [name,n] of Object.entries(samples)) native[name] = await desktop(paths[name],temp,n);
    const wasm = await web(paths,temp);
    for (const [name,n] of Object.entries(samples)) {
      const {heap,row} = native[name];
      assert.deepEqual(row.slice(0,4), [n,n,n,n === 85 ? 85 : 49990*n/100000]);
      assert.deepEqual(row, wasm[name].row);
      for (const k of ['rows','batches','maxRows','maxPageBytes']) assert.equal(heap[k],wasm[name][k]);
      if (n >= 100000) {
        assert(heap.streamHeapPeakBytes < heap.fullHeapPeakBytes / 2);
        assert(heap.maxPageBytes < heap.fullBytes / 2);
      }
    }
    fs.writeFileSync(path.join(out,'batch14.json'),JSON.stringify({passed:true,native,wasm},null,2)+'\n');
    console.log('PASS Native and Web batch import, matched Guerry, 100k and 200k rows');
  } finally {
    fs.rmSync(temp,{recursive:true,force:true,maxRetries:5});
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
