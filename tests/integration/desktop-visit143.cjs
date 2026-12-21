// Run with Electron as a standalone test entry, using a private profile and socket.
const {app,BrowserWindow,Menu,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),net=require('node:net');
const {controls}=require('./visit143.cjs');
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'gda143-'));
app.setPath('userData',tmp);
process.env.GEODA_MAP_DIR=tmp;
process.argv.push('--map-mcp');
dialog.showErrorBox=(title,error)=>{throw Error(title+' '+error)};
require('../../apps/desktop/main.cjs');
const call=(name,args)=>new Promise((resolve,reject)=>{
  const socket=net.connect(path.join(tmp,'map-'+process.pid+'.sock'));
  let text='';
  socket.setEncoding('utf8').on('error',reject).on('data',d=>text+=d).on('end',()=>{
    const {result,error}=JSON.parse(text);
    if(error)reject(Error(error));else resolve(result);
  });
  socket.write(JSON.stringify({name,args})+'\n');
});
const windowFor=page=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/'+page+'.html'));
const js=(w,fn)=>w.webContents.executeJavaScript('('+fn.toString()+')()');
async function run(){
  await app.whenReady();
  const timeout=setTimeout(()=>{console.error('Controls timeout');app.exit(1)},55000);
  const project=path.join(tmp,'project.gda');
  const roundTrip=process.argv.includes('--save-restore');
  const visit=roundTrip?require('./visit144.cjs').roundTrip:controls;
  const result=await visit({call,
    async save(wait){
      dialog.showSaveDialog=async()=>({canceled:false,filePath:project});
      await js(windowFor('index'),()=>document.querySelector('[data-tool=SAVE]').click());
      await wait(()=>fs.existsSync(project)&&js(windowFor('index'),()=>document.querySelector('[data-tool=SAVE]').innerText.includes('Saved')),'DuckDB save');
      if(fs.readFileSync(project).subarray(8,12).toString()!=='DUCK')throw Error('Not a DuckDB file');
    },
    async reopen(){
      if(windowFor('table'))throw Error('Prior table leaked');
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[project]});
      Menu.getApplicationMenu().getMenuItemById('file-project').click();
    },
    toolbar:fn=>windowFor('index')&&js(windowFor('index'),fn),
    async table(fn){
      for(let i=0;i<250;i++){
        const w=windowFor('table');
        if(w&&!w.webContents.isLoading())return js(w,fn);
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('No table');
    },
    info(){Menu.getApplicationMenu().getMenuItemById('file-info').click()}
  });
  if(!roundTrip&&!BrowserWindow.getAllWindows().some(w=>w!==windowFor('index')))throw Error('MCP missed the new table');
  clearTimeout(timeout);
  fs.writeFileSync(process.argv[2],JSON.stringify(result));
  console.log('PASS desktop controls',result);
  windowFor('index').close();
}
run().catch(e=>{console.error(e);app.exit(1)});
