const fs=require('node:fs');
const path=require('node:path');
const {Menu}=require('electron');
const {sourceReady}=require('./source-window.cjs');
module.exports=(number,visit)=>async function({getState,getTable,getToolbar,studies,until,evidence,errors,openFile,mapPanel}){
  const menu=Menu.getApplicationMenu();
  const out=process.env.GEODA_RESULTS;
  const js=(win,fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  let study,styles;
  const find=kind=>require('electron').BrowserWindow.getAllWindows().find(w=>
    w.webContents.getURL().endsWith('?dialog='+kind)&&w.isVisible()&&!w.webContents.isLoading());
  async function attached(kind){
      study=(await until(()=>[...studies.views.values()].find(v=>v.kind===kind),'study '+kind)).win;
      await until(()=>study.isVisible()&&!study.webContents.isLoading()&&
          study.webContents.getURL().includes('study.html'),'study '+kind);
  }
  const result=await visit({
    attached,
    async overview(fn,[x,y]=['housing','sanitation'],...args){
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
      await js(settings,()=>{document.querySelector('#layer-styles').click();return true});
      styles=await until(()=>find('layers'),'Layers & style window');
      const width=await until(()=>js(styles,()=>document.querySelector(
        '#map-panel[data-standalone=true] #theme-field')?.getBoundingClientRect().width),'Map variable');
      console.log('Map field width',width);
      if(width<25)throw Error('Map field is clipped');
    },
    styles:(...args)=>js(styles,...args),
    ...(number===76?{pairFile:require('./pair-export.cjs')}:{}),
    ...(number===29?require('./data32-host.cjs')({out,menu}):{}),
    async load(name,n,format){
      const epoch=getState().epoch;
      if(format==='add')openFile(path.resolve(__dirname,'../../assets/demo',name+'.geojson'),undefined,true);
      else if(format==='gdan')openFile(path.join(out,name+'.gdan'));
      else if(format==='gda'){
        // DuckDB projects go through the same staging and window restoration
        // as File > Open. Only the native file picker is substituted.
        const {dialog}=require('electron'),original=dialog.showOpenDialog;
        try{
          dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path.join(out,name+'.gda')]});
          for(const selector of ['#OPEN','[data-source=File]','#connect-file']){
            const host=selector==='#OPEN'?getToolbar():await sourceReady(until);
            await until(()=>js(host,s=>!!document.querySelector(s),selector),selector);
            await js(host,s=>document.querySelector(s).click(),selector);
          }
          await until(()=>{
            if(errors.length)throw Error(JSON.stringify(errors));
            return getState().epoch!==epoch;
          },'project import');
        }finally{dialog.showOpenDialog=original}
      }
      else menu.getMenuItemById('sample-'+name.toLowerCase()).click();
      await until(async()=>getState().epoch!==epoch&&getState().rows===n&&await getTable().webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,name);
    },
    async aggregate(){menu.getMenuItemById('table-group').click();},
    async dissolve(){menu.getMenuItemById('table-spatial').click();},
    async quick(button,kind,item,title){
      const activate=()=>js(getToolbar(),id=>document.querySelector('[data-tool="'+id+'"]').click(),button);
      if(item){
        // Inspect the actual Electron Menu routed by the icon without a system
        // tracking loop. Dispatch its real click handler and await the window.
        const popup=Menu.prototype.popup;
        let menu;
        Menu.prototype.popup=function(){menu=this;};
        try{
          await activate();
          await until(()=>menu,'open '+button);
          const flatten=m=>m.items.flatMap(i=>i.submenu?flatten(i.submenu):[i]);
          const target=menu.getMenuItemById(item)||flatten(menu).find(i=>i.label===title);
          if(!target||!target.enabled||target.label!==title)throw Error('Menu '+item+' / '+target?.label);
          target.click();
        }finally{Menu.prototype.popup=popup;}
      }else await activate();
      await attached(kind);
    },
    async menuItem(section,id,label,kind){
      const entry=menu.items.find(item=>item.label===section)?.submenu?.items.find(item=>item.id===id);
      if(!entry?.enabled||entry.label!==label)throw Error('Missing '+section+' → '+label);
      entry.click();
      if(kind)await attached(kind);
    },
    async open(command){
      const kind=/^map-(tree|centers|thiessen)-/.test(command)?command.split('-')[1]:command.startsWith('conditional-')?'conditional':command.startsWith('map-')?'categories':command;
      menu.getMenuItemById(command==='mapView'?'new-map':command).click();
      await attached(kind);
      if(kind==='SCATTER')await js(study,require('./scatter-settings.cjs'));
    },
    async seekAlongside(fn,index){
      const prior=study;
      menu.getMenuItemById('timePlayer').click();
      await attached('timePlayer');
      await js(study,fn,index);
      study.close();
      await until(()=>study.isDestroyed(),'close time player');
      study=prior;
    },
    async closeAfterSave(){if(!study.isDestroyed())study.close();await until(()=>study.isDestroyed(),'close saved study');},
    async close(){study.close();await until(()=>study.isDestroyed(),'close');},
    table:(...args)=>js(getTable(),...args),
    study:(...args)=>js(study,...args),
    parallel(...args){return this.linked('localParallel',...args);},
    async linked(role,...args){
      const child=await until(()=>[...studies.views.values()].find(v=>v.role===role&&v.ready&&
        studies.views.get(v.sourceId)?.win===study),'linked '+role);
      return js(child.win,...args);
    },
    async toolbarWidths(inspect){
      const win=getToolbar(),[width,height]=win.getContentSize();
      win.setResizable(true);
      try{
        for(const w of [800,1024,1131,1280,1361,1440,1461].filter(w=>w<width)){
          win.setContentSize(w,height);
          await until(()=>js(win,n=>innerWidth===n,w),'toolbar width '+w);
          await js(win,inspect,'classic-hd');
          if(w===1024)await this.capture('narrow','toolbar');
        }
      }finally{
        win.setContentSize(width,height);
        win.setResizable(false);
        await until(()=>js(win,n=>innerWidth===n,width),'restore toolbar');
      }
    },
    toolbar:require('./textbook-toolbar.cjs')({js,until,getToolbar,mapPanel,getState}),
    async image(...args){return js(await until(()=>find('image'),'Image export'),...args);},
    async openLayerSettings(){
      mapPanel('layerSettings');
      await until(()=>find('layerSettings'),'Layer settings');
    },
    async closeLayerSettings(selector){
      const frame=await until(()=>find('layerSettings'),'Layer settings action');
      // Electron can destroy the renderer before executeJavaScript resolves.
      // Wait for the close event and let the caller verify the workspace result.
      const closed=new Promise(resolve=>frame.once('closed',resolve));
      const click=js(frame,id=>document.querySelector(id).click(),selector);
      await Promise.race([click,closed]);
      await until(()=>frame.isDestroyed(),'Close layer settings');
    },
    async layerSettings(...args){return js(await until(()=>find('layerSettings'),'Layer settings'),...args);},
    async imported(n){
      await until(()=>!find('connect')&&getState().rows===n,'Imported '+n+' records');
    },
    async connect(...args){
      if(!find('connect'))await js(getToolbar(),()=>document.querySelector('#OPEN').click());
      return js(await sourceReady(until),...args);
    },
    async csvPreview(...args){return js(await until(()=>find('csv'),'CSV preview'),...args);},
    source:async(...args)=>js(await sourceReady(until),...args),
    async capture(name,source){
      const frame=source==='layerSettings'?await until(()=>find('layerSettings'),'Layer settings'):source==='image'?await until(()=>find('image'),'Image export'):source==='csv'?await until(()=>find('csv'),'CSV preview'):source==='connect'?await sourceReady(until):source==='styles'?styles:source==='toolbar'?getToolbar():study && !study.isDestroyed()?study:getTable();
      await js(frame,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      const image=await frame.webContents.capturePage();
      fs.writeFileSync(path.join(out,name+number+'.png'),image.resize({width:frame.getContentSize()[0]}).toPNG());
    },
    async selected(n,expectedBins,previousKeys){
      // Two different pairs can have the same count. Wait for the frame
      // that actually rendered this selection before recording its keys.
      await until(()=>{
        const keys=evidence.at(-1)?.keys;
        return getState().selected===n&&keys?.length===n&&
          (!previousKeys||keys.some(key=>!previousKeys.includes(key)));
      },'linked count '+n);
      const {drawn,keys,bins}=evidence.at(-1);
      if(drawn!==3||(expectedBins?JSON.stringify(bins)!==JSON.stringify(expectedBins):bins.reduce((a,b)=>a+b,0)!==n))throw Error('Missed selection');
      return keys.slice().sort();
    }
  });
  if(errors.length)throw Error(JSON.stringify(errors));
  fs.writeFileSync(path.join(out,'native-visit'+number+'.json'),JSON.stringify(result,null,2)+'\n');
  console.log('PASS Desktop textbook visit',number);
};
