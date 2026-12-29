const fs=require('node:fs');
const path=require('node:path');
const {Menu}=require('electron');
const {visit19}=require('./visit19.cjs');
module.exports=async function({getState,getTable,getToolbar,studies,until,evidence,errors,mapPanel}){
  const menu=Menu.getApplicationMenu();
  const out=process.env.GEODA_RESULTS;
  const js=(win,fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  let study;
  const result=await visit19({
    async load(){
      menu.getMenuItemById('sample-ceara').click();
      await until(async()=>getState().rows===184&&await getTable().webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,'Ceara');
    },
    async open(command){
      const kind=command.startsWith('map-')?'categories':command;
      menu.getMenuItemById(command).click();
      study=(await until(()=>[...studies.views.values()].find(v=>v.kind===kind),'study '+kind)).win;
      await until(()=>study.isVisible()&&!study.webContents.isLoading()&&
          study.webContents.getURL().includes('study.html'),'study '+kind);
    },
    async close(){study.close();await until(()=>study.isDestroyed(),'close');},
    table:(...args)=>js(getTable(),...args),
    study:(...args)=>js(study,...args),
    toolbar:require('./textbook-toolbar.cjs')({js,until,getToolbar,mapPanel,getState}),
    async capture(name){
      const image=await study.webContents.capturePage();
      fs.writeFileSync(path.join(out,name+'19.png'),image.resize({width:study.getContentSize()[0]}).toPNG());
    },
    async selected(n){
      await until(()=>getState().selected===n&&evidence.at(-1).keys.length===n,'linked count '+n);
      const {drawn,keys,bins}=evidence.at(-1);
      if(drawn!==3||bins.reduce((a,b)=>a+b,0)!==n)throw Error('Missed selection');
      return keys.slice().sort();
    }
  });
  if(errors.length)throw Error(JSON.stringify(errors));
  fs.writeFileSync(path.join(out,'native-visit19.json'),JSON.stringify(result,null,2)+'\n');
  console.log('PASS 7 themes, category table, 21 movie observations, 6 box outliers, 17 co-locations');
};
