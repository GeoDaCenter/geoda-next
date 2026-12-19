const fs=require('node:fs');
const path=require('node:path');
const {Menu}=require('electron');
module.exports=(number,visit)=>async function({getState,getTable,getToolbar,studies,until,evidence,errors,openFile}){
  const menu=Menu.getApplicationMenu();
  const out=process.env.GEODA_RESULTS;
  const js=(win,fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  let study;
  const result=await visit({
    ...(number===29?require('./data32-host.cjs')({out,menu}):{}),
    async load(name,n,format){
      const epoch=getState().epoch;
      if(format==='gdan')openFile(path.join(out,name+'.gdan'));
      else menu.getMenuItemById('sample-'+name.toLowerCase()).click();
      await until(async()=>getState().epoch!==epoch&&getState().rows===n&&await getTable().webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,name);
    },
    async aggregate(){menu.getMenuItemById('table-group').click();},
    async dissolve(){menu.getMenuItemById('table-spatial').click();},
    async open(command){
      const kind=command.startsWith('conditional-')?'conditional':command.startsWith('map-')?'categories':command;
      menu.getMenuItemById(command).click();
      study=(await until(()=>[...studies.views.values()].find(v=>v.kind===kind),'study '+kind)).win;
      await until(()=>study.isVisible()&&!study.webContents.isLoading()&&
          study.webContents.getURL().includes('study.html'),'study '+kind);
    },
    async close(){study.close();await until(()=>study.isDestroyed(),'close');},
    table:(...args)=>js(getTable(),...args),
    study:(...args)=>js(study,...args),
    toolbar:(...args)=>js(getToolbar(),...args),
    async capture(name){
      const frame=study && !study.isDestroyed()?study:getTable();
      await js(frame,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      const image=await frame.webContents.capturePage();
      fs.writeFileSync(path.join(out,name+number+'.png'),image.resize({width:frame.getContentSize()[0]}).toPNG());
    },
    async selected(n){
      await until(()=>getState().selected===n&&evidence.at(-1).keys.length===n,'linked count '+n);
      const {drawn,keys,bins}=evidence.at(-1);
      if(drawn!==3||bins.reduce((a,b)=>a+b,0)!==n)throw Error('Missed selection');
      return keys.slice().sort();
    }
  });
  if(errors.length)throw Error(JSON.stringify(errors));
  fs.writeFileSync(path.join(out,'native-visit'+number+'.json'),JSON.stringify(result,null,2)+'\n');
  console.log('PASS Desktop textbook visit',number);
};
