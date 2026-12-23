// Smoke-test the projects in a trusted local teaching build using the shipped
// desktop resources and the shipped Web bundle. Run with Electron, outside
// of the signed app. Only the file chooser and WebMCP registry are fixtures.
const {app,BrowserWindow,Menu,dialog}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs'),net=require('node:net');
const http=require('node:http'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);
const out=path.resolve(process.argv[3]);
const resources=path.join(root,'GeoDa Next 0.1 Teaching Preview.app/Contents/Resources/app');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'teaching-'));
app.setPath('userData',tmp);
process.env.GEODA_MAP_DIR=tmp;
const projects={
  'Ceara-Cartogram':[184,0,'cartogram','outline'],
  'Ceara-Co-location':[184,17,'mapView','mapView','colocation'],
  'Ceara-Map-Movie':[184,21,'movie','second'],
  'Ceara-Rates':[184,0,'eb','referenceRate'],
  'Chicago-Bivariate-Moran':[791,0,'localBi','paired'],
  'Chicago-Multivariate-Geary':[791,0,'gearyMulti','localParallel'],
  'Chicago-Neighbor-Match':[791,0,'neighborMatch'],
  Chicago:[1412,207],
  'Guerry-Teaching':[85,0,'weights22','pca','kmeans','kmedians'],
  'ItalyBanks-HDBSCAN':[261,0,'hdbscan30'],
  'Oaxaca-Averages':[570,121,'mapView','averages'],
  'Oaxaca-Compare-Moran':[570,0,'lisa26','paired'],
  'Oaxaca-Compare-Rates':[570,0,'lisa26','paired'],
  'Oaxaca-Conditional-Moran':[570,0,'lisa26'],
  'Oaxaca-Correlations':[570,0,'matrix'],
  'Oaxaca-Histogram':[570,0,'HISTOGRAM'],
  'Oaxaca-Linked':[570,99,'mapView','HISTOGRAM'],
  'Oaxaca-Local-Moran':[570,0,'lisa26','significance']
};
assert.deepEqual(fs.readdirSync(root).filter(f=>f.endsWith('.gda')).sort(),Object.keys(projects).map(n=>n+'.gda').sort());
fs.mkdirSync(out,{recursive:true});
const requested=process.argv.slice(4);
for(const name of requested)assert(Object.hasOwn(projects,name),'Unknown teaching project '+name);
const targets=Object.keys(projects).filter(k=>!requested.length||requested.includes(k));
assert(targets.length,'Choose project basenames from the teaching folder');

async function inspect(names,projects,host){
  const wait=async (test,detail)=>{
    const end=Date.now()+20000;
    let error;
    do{
      try{if(await test())return}catch(e){error=e}
      await new Promise(r=>setTimeout(r,60));
    }while(Date.now()<end);
    throw Error(detail()+' '+(error?.message||''));
  };
  const result={};
  for(const name of names){
    let last;
    try{
      await wait(async()=>await host.empty()&&(await host.state()).empty,()=>name+' initial workspace');
      await host.open(name);
      const [n,selected,...views]=projects[name];
      await wait(async()=>{
        const state=await host.state();
        if(state.empty)return false;
        const layer=state.layers.find(l=>l.active);
        const windows=state.windows.map(w=>w.role||w.kind).sort();
        last={n:layer?.rows,selected:state.selectedCount,windows,pending:state.windows.filter(w=>!w.ready).map(w=>w.role||w.kind)};
        if(name==='Chicago'){
          last.layers=state.layers.map(l=>l.rows).sort((a,b)=>a-b);
          if(last.layers.join()!=='77,1412')return false;
        }
        if(name==='Oaxaca-Local-Moran'){
          const source=state.windows.find(w=>w.kind==='lisa26');
          const peer=state.windows.find(w=>w.role==='significance'&&w.sourceId===source?.id);
          last.cluster=source?.summary?.counts;
          last.significance=peer?.summary?.cuts;
          if(last.cluster?.join()!=='454,40,48,12,16'||last.significance?.join()!=='454,72,35,9')return false;
        }
        return last.n===n&&last.selected===selected&&!last.pending.length&&
          JSON.stringify(windows)===JSON.stringify(views.sort());
      },()=>name+' '+JSON.stringify(last));
      result[name]=last;
    }catch(e){result[name]={error:String(e),last}}
    await host.log(name,result[name]);
    if(!(await host.empty()))await host.close();
    await wait(async()=>await host.empty()&&(await host.state()).empty,()=>name+' close');
  }
  return result;
}

async function desktop(){
  process.argv.push('--map-mcp');
  dialog.showErrorBox=(title,text)=>{throw Error(title+' '+text)};
  require(path.join(resources,'apps/desktop/main.cjs'));
  await app.whenReady();
  const run=script=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html')&&
    !w.webContents.isLoading())?.webContents.executeJavaScript(script);
  const state=()=>new Promise((resolve,reject)=>{
    const socket=net.connect(path.join(tmp,'map-'+process.pid+'.sock'),()=>{
      socket.write(JSON.stringify({name:'geoda_workspace_state',args:{}})+'\n');
    });
    let text='';
    socket.setEncoding('utf8').on('data',s=>text+=s).on('error',reject).on('end',()=>{
      try{const reply=JSON.parse(text);if(reply.error)throw Error(reply.error);resolve(reply.result)}catch(e){reject(e)}
    });
  });
  return inspect(targets,projects,{
    state,empty:()=>run('!!document.querySelector("[data-tool=OPEN]:enabled")'),
    open(name){
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path.join(root,name+'.gda')]});
      Menu.getApplicationMenu().getMenuItemById('file-project').click();
    },
    close:()=>run('document.querySelector("[data-tool=CLOSE]").click();document.querySelector(".close-workspace [value=close]").click()'),
    log:(name,result)=>console.log('Desktop',name,JSON.stringify(result))
  });
}

async function browser(names,projects,inspect,token){
  const post=data=>fetch(token,{method:'POST',body:JSON.stringify(data)});
  const registry=new Map();
  Object.defineProperty(document,'modelContext',{value:{
    registerTool:tool=>registry.set(tool.name,tool),unregisterTool:name=>registry.delete(name)
  }});
  const q=s=>document.querySelector(s);
  try{
    const report=await inspect(names,projects,{
      state:async()=>{
        const reply=await registry.get('geoda_workspace_state').execute({});
        if(reply.isError)throw Error(reply.content[0].text);
        return reply.structuredContent;
      },
      empty:()=>!!q('[data-tool=OPEN]:enabled'),
      async open(name){
        const blob=await (await fetch(token+'/'+name+'.gda')).blob();
        const input=q('.bar input[type=file]');
        input.addEventListener('click',e=>e.preventDefault(),{once:true});
        q('[data-menu=File]').click();
        await new Promise(requestAnimationFrame);
        q('[data-command=file-project]').click();
        const list=new DataTransfer();
        list.items.add(new File([blob],name+'.gda'));
        input.files=list.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      },
      close(){q('[data-tool=CLOSE]').click();q('.close-workspace [value=close]').click()},
      log:(name,result)=>post({name,result})
    });
    await post({report});
  }catch(e){await post({failure:String(e.stack||e)})}
}

async function web(){
  const token='/'+require('node:crypto').randomUUID();
  const folder=path.join(root,'Web');
  const mime={'.wasm':'application/wasm','.js':'text/javascript','.html':'text/html','.css':'text/css'};
  const routes=new Map(targets.map(n=>[token+'/'+n+'.gda',path.join(root,n+'.gda')]));
  for(const file of fs.readdirSync(folder,{recursive:true})){
    const p=path.join(folder,file);
    if(fs.statSync(p).isFile())routes.set('/'+file,p);
  }
  const start='('+browser.toString()+')('+JSON.stringify(targets)+','+JSON.stringify(projects)+','+inspect.toString()+','+JSON.stringify(token)+');';
  const html=fs.readFileSync(path.join(folder,'index.html'),'utf8').replace('<script type="module"', '<script src="'+token+'.js"></script><script type="module"');
  assert(html.includes(token+'.js'),'Missing Web entry script');
  let chrome,server,timer;
  try{
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Chrome timed out')),Math.max(90000,targets.length*25000));
      server=http.createServer((req,res)=>{
        if(req.headers.host!=='127.0.0.1:'+server.address().port)return res.writeHead(403).end();
        const url=req.url.split('?')[0];
        if(url===token&&req.method==='POST'){
          let text='';
          req.setEncoding('utf8').on('data',d=>{text+=d;if(text.length>100000)req.destroy()}).on('end',()=>{
            res.end();
            try{
              const {report,failure,name,result}=JSON.parse(text);
              if(failure)reject(Error(failure));
              else if(report)resolve(report);
              else console.log('Web',name,JSON.stringify(result));
            }catch(e){reject(e)}
          });
          return;
        }
        res.setHeader('Content-Type',mime[path.extname(url)]||'application/octet-stream');
        if(url==='/index.html')return res.end(html);
        if(url===token+'.js')return res.end(start);
        const file=routes.get(url);
        if(!file)return res.writeHead(404).end();
        fs.createReadStream(file).pipe(res);
      });
      server.on('error',reject).listen(0,'127.0.0.1',()=>{
        chrome=spawn(process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
          '--headless=new','--enable-unsafe-webgpu','--window-size=1470,960','--disable-background-networking',
          '--user-data-dir='+path.join(tmp,'profile'),'--no-first-run','--no-default-browser-check',
          'http://127.0.0.1:'+server.address().port+'/index.html'
        ],{stdio:'ignore'});
        chrome.on('error',reject).on('exit',()=>reject(Error('Chrome closed before reporting')));
      });
    });
  }finally{
    clearTimeout(timer);
    chrome?.kill();
    server?.close();
  }
}
async function main(){
  const completed=await Promise.allSettled([desktop(),web()].map(async(p,i)=>{
    const r=await p;
    fs.writeFileSync(path.join(out,i?'web.json':'desktop.json'),JSON.stringify(r,null,2)+'\n');
    assert.deepEqual(Object.keys(r).sort(),targets.slice().sort());
    return r;
  }));
  const reports=completed.map(p=>{if(p.status==='rejected')throw p.reason;return p.value});
  for(const report of reports)for(const [name,r] of Object.entries(report))assert(!r.error,name+' '+r.error);
  assert.deepEqual(reports[0],reports[1]);
  console.log('PASS preview projects',targets.length);
}
main().then(()=>app.exit(0),error=>{console.error(error);app.exit(1)});
