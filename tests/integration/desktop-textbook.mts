import fs from 'node:fs';
import path from 'node:path';
import {Menu,BrowserWindow,dialog,type MenuItem} from 'electron';
import {createRequire} from 'node:module';
import {sourceReady} from './source-window.mts';
import type {Host,until as waitFor} from '../../tools/link.mts';
const require=createRequire(import.meta.url);
type Fixture=Pick<Host,'getState'|'getTable'|'getToolbar'|'studies'|'evidence'|'errors'|'openFile'|'mapPanel'>&{until:typeof waitFor};
type Script=(...args:never[])=>unknown;
type Args=[Script,...unknown[]];
export default (number:number,visit:(actions:object)=>Promise<unknown>)=>async function({getState,getTable,getToolbar,studies,until,evidence,errors,openFile,mapPanel}:Fixture){
  const menu=Menu.getApplicationMenu();
  const out=process.env.GEODA_RESULTS;
  if(!menu||!out)throw Error('Desktop textbook needs a menu and output directory');
  const js=(win:BrowserWindow,fn:Script,...args:unknown[])=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  let study:BrowserWindow,styles:BrowserWindow;
  const find=(kind:string)=>BrowserWindow.getAllWindows().find(w=>
    w.webContents.getURL().endsWith('?dialog='+kind)&&w.isVisible()&&!w.webContents.isLoading());
  async function attached(kind:string){
      study=(await until(()=>[...studies.views.values()].find(v=>v.kind===kind),'study '+kind)).win;
      await until(()=>study.isVisible()&&!study.webContents.isLoading()&&
          study.webContents.getURL().includes('study.html'),'study '+kind);
  }
  const actions={
    attached,
    async overview(fn:Script,[x,y]=['housing','sanitation'],...args:unknown[]){
      mapPanel('overviewVariables');
      const win=await until(()=>find('overview'),'Overview variables');
      await js(win,fn,...args);
      await until(()=>getState().theme.x===x&&getState().theme.y===y,'Overview fields');
    },
    async currentMapType(){
      studies.open('categories',{method:'geoquantile',k:5});
      await attached('categories');
    },
    async openStyles(){
      if(await js(getToolbar(),()=>!!document.querySelector('.map-tools')?.getClientRects().length))
        throw Error('Map controls leaked into main toolbar');
      mapPanel('layerSettings');
      const settings=await until(()=>find('layerSettings'),'Map Layer Settings');
      await until(()=>js(settings,()=>!!document.querySelector('#layer-styles:enabled')),'Layers & style button');
      await js(settings,()=>{document.querySelector<HTMLElement>('#layer-styles')!.click();return true});
      styles=await until(()=>find('layers'),'Layers & style window');
      const width=await until(()=>js(styles,()=>document.querySelector(
        '#map-panel[data-standalone=true] #theme-field')?.getBoundingClientRect().width),'Map variable');
      console.log('Map field width',width);
      if(width<25)throw Error('Map field is clipped');
    },
    styles:(...args:Args)=>js(styles,...args),
    ...(number===76?{pairFile:require('./pair-export.cjs')}:{}),
    ...(number===29?require('./table-data-host.cjs')({out,menu}):{}),
    async load(name:string,n:number,format?:string){
      const epoch=getState().epoch;
      if(format==='add')openFile(path.resolve(import.meta.dirname,'../../assets/demo',name+'.geojson'),undefined,true);
      else if(format==='gdan')openFile(path.join(out,name+'.gdan'));
      else if(format==='gda'){
        // DuckDB projects go through the same staging and window restoration
        // as File > Open. Only the native file picker is substituted.
        const original=dialog.showOpenDialog;
        try{
          dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path.join(out,name+'.gda')]});
          for(const selector of ['#OPEN','[data-source=File]','#connect-file']){
            const host=selector==='#OPEN'?getToolbar():await sourceReady(until);
            await until(()=>js(host,(s:string)=>!!document.querySelector(s),selector),selector);
            await js(host,(s:string)=>document.querySelector<HTMLElement>(s)!.click(),selector);
          }
          await until(()=>{
            if(errors.length)throw Error(JSON.stringify(errors));
            return getState().epoch!==epoch;
          },'project import');
        }finally{dialog.showOpenDialog=original}
      }
      else menu.getMenuItemById('sample-'+name.toLowerCase())!.click();
      await until(async()=>getState().epoch!==epoch&&getState().rows===n&&await getTable()!.webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,name);
    },
    async aggregate(){menu.getMenuItemById('table-group')!.click();},
    async dissolve(){menu.getMenuItemById('table-spatial')!.click();},
    async quick(button:string,kind:string,item?:string,title?:string){
      const activate=()=>js(getToolbar(),(id:string)=>document.querySelector<HTMLElement>('[data-tool="'+id+'"]')!.click(),button);
      if(item){
        // Inspect the actual Electron Menu routed by the icon without a system
        // tracking loop. Dispatch its real click handler and await the window.
        const popup=Menu.prototype.popup;
        let menu:Menu|undefined;
        Menu.prototype.popup=function(){menu=this;};
        try{
          await activate();
          const opened=await until(()=>menu,'open '+button);
          const flatten=(m:Menu):MenuItem[]=>m.items.flatMap(i=>i.submenu?flatten(i.submenu):[i]);
          const target=opened.getMenuItemById(item)||flatten(opened).find(i=>i.label===title);
          if(!target||!target.enabled||target.label!==title)throw Error('Menu '+item+' / '+target?.label);
          target.click();
        }finally{Menu.prototype.popup=popup;}
      }else await activate();
      await attached(kind);
    },
    async menuItem(section:string,id:string,label:string,kind?:string){
      const entry=menu.items.find(item=>item.label===section)?.submenu?.items.find(item=>item.id===id);
      if(!entry?.enabled||entry.label!==label)throw Error('Missing '+section+' → '+label);
      entry.click();
      if(kind)await attached(kind);
    },
    async open(command:string){
      const kind=/^map-(tree|centers|thiessen)-/.test(command)?'mapView':command.startsWith('conditional-')?'conditional':command.startsWith('map-')?'categories':command;
      menu.getMenuItemById(command==='mapView'?'new-map':command)!.click();
      await attached(kind);
      if(kind==='SCATTER')await js(study,require('./scatter-settings.cjs'));
    },
    async seekAlongside(fn:Script,index:number){
      const prior=study;
      menu.getMenuItemById('timePlayer')!.click();
      await attached('timePlayer');
      await js(study,fn,index);
      study.close();
      await until(()=>study.isDestroyed(),'close time player');
      study=prior;
    },
    async closeAfterSave(){if(!study.isDestroyed())study.close();await until(()=>study.isDestroyed(),'close saved study');},
    async close(){study.close();await until(()=>study.isDestroyed(),'close');},
    table:(...args:Args)=>js(getTable()!,...args),
    study:(...args:Args)=>js(study,...args),
    async connectivity(view:string,name:string,...args:Args){
      const child=await until(()=>[...studies.views.values()].find(v=>v.kind==='weights22'&&
        v.savedView?.options.weightsName===name&&v.savedView.options.connectivity===view&&v.loaded),view+' '+name);
      return js(child.win,...args);
    },
    parallel(...args:Args){return this.linked('localParallel',...args);},
    async linked(role:string,...args:Args){
      const child=await until(()=>[...studies.views.values()].find(v=>v.role===role&&v.ready&&
        v.sourceId!=null&&studies.views.get(v.sourceId)?.win===study),'linked '+role);
      return js(child.win,...args);
    },
    async toolbarWidths(inspect:Script){
      const win=getToolbar(),[width,height]=win.getContentSize() as [number,number];
      win.setResizable(true);
      try{
        for(const w of [800,1024,1131,1280,1361,1440,1461].filter(w=>w<width)){
          win.setContentSize(w,height);
          await until(()=>js(win,(n:number)=>innerWidth===n,w),'toolbar width '+w);
          await js(win,inspect,'classic-hd');
          if(w===1024)await this.capture('narrow','toolbar');
        }
      }finally{
        win.setContentSize(width,height);
        win.setResizable(false);
        await until(()=>js(win,(n:number)=>innerWidth===n,width),'restore toolbar');
      }
    },
    toolbar:require('./textbook-toolbar.cjs')({js,until,getToolbar,mapPanel,getState}),
    async image(...args:Args){return js(await until(()=>find('image'),'Image export'),...args);},
    async openLayerSettings(){
      mapPanel('layerSettings');
      await until(()=>find('layerSettings'),'Layer settings');
    },
    async closeLayerSettings(selector:string){
      const frame=await until(()=>find('layerSettings'),'Layer settings action');
      // Electron can destroy the renderer before executeJavaScript resolves.
      // Wait for the close event and let the caller verify the workspace result.
      const closed=new Promise<void>(resolve=>frame.once('closed',()=>resolve()));
      const click=js(frame,(id:string)=>document.querySelector<HTMLElement>(id)!.click(),selector);
      await Promise.race([click,closed]);
      await until(()=>frame.isDestroyed(),'Close layer settings');
    },
    async layerSettings(...args:Args){return js(await until(()=>find('layerSettings'),'Layer settings'),...args);},
    async imported(n:number){
      await until(()=>!find('connect')&&getState().rows===n,'Imported '+n+' records');
    },
    async connect(...args:Args){
      if(!find('connect'))await js(getToolbar(),()=>document.querySelector<HTMLElement>('#OPEN')!.click());
      return js(await sourceReady(until),...args);
    },
    async csvPreview(...args:Args){return js(await until(()=>find('csv'),'CSV preview'),...args);},
    source:async(...args:Args)=>js(await sourceReady(until),...args),
    async capture(name:string,source:string){
      const frame=source==='layerSettings'?await until(()=>find('layerSettings'),'Layer settings'):source==='image'?await until(()=>find('image'),'Image export'):source==='csv'?await until(()=>find('csv'),'CSV preview'):source==='connect'?await sourceReady(until):source==='styles'?styles:source==='toolbar'?getToolbar():study && !study.isDestroyed()?study:getTable()!;
      await js(frame,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      const image=await frame.webContents.capturePage();
      fs.writeFileSync(path.join(out,name+number+'.png'),image.resize({width:frame.getContentSize()[0]!}).toPNG());
    },
    async selected(n:number,expectedBins?:number[],previousKeys?:string[]){
      // Two different pairs can have the same count. Wait for the frame
      // that actually rendered this selection before recording its keys.
      await until(()=>{
        const keys=evidence.at(-1)?.keys;
        return getState().selected===n&&Array.isArray(keys)&&keys.length===n&&
          (!previousKeys||keys.some(key=>!previousKeys.includes(key)));
      },'linked count '+n);
      const {drawn,keys,bins}=evidence.at(-1)!;
      if(!Array.isArray(keys)||!Array.isArray(bins))throw Error('Missing selection evidence');
      if(drawn!==3||(expectedBins?JSON.stringify(bins)!==JSON.stringify(expectedBins):bins.reduce((a,b)=>a+b,0)!==n))throw Error('Missed selection');
      return keys.slice().sort();
    }
  };
  const result=await visit(actions);
  if(errors.length)throw Error(JSON.stringify(errors));
  fs.writeFileSync(path.join(out,'native-visit'+number+'.json'),JSON.stringify(result,null,2)+'\n');
  console.log('PASS Desktop textbook visit',number);
};
