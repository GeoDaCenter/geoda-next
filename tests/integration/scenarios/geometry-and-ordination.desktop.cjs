const fs=require('node:fs');
const path=require('node:path');
const {Menu,dialog}=require('electron');
const {exerciseVariableEditor}=require('../edit-variable.cjs');
const {driveDataExport}=require('../data-export.cjs');
const {driveGeometry,visitGeometryAndOrdination}=require('./geometry-and-ordination.cjs');
module.exports=async function({getState,getTable,studies,until,evidence,errors}){
  const menu=Menu.getApplicationMenu();
  const out=process.env.GEODA_RESULTS;
  const js=(win,fn,...args)=>win.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  let study;
  const result=await visitGeometryAndOrdination({
    async load(name,n){
      menu.getMenuItemById('sample-'+name.toLowerCase()).click();
      await until(async()=>getState().rows===n && await getTable().webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,name);
    },
    variables:()=>js(getTable(),exerciseVariableEditor),
    async open(command){
      const kind=command==='mds'?'mds':'mapView';
      menu.getMenuItemById(kind==='mds'?kind:'map-'+command).click();
      study=(await until(()=>[...studies.views.values()].find(v=>v.kind===kind),'study '+kind)).win;
      await until(()=>study.isVisible()&&!study.webContents.isLoading()&&
          study.webContents.getURL().includes('study.html'),'study '+kind);
    },
    async close(){
      study.close();
      await until(()=>study.isDestroyed(),'Close tree');
    },
    async exportSelected(){
      const filePath=path.join(fs.mkdtempSync(path.join(out,'export-ui-')),'one.geojson');
      const original=dialog.showSaveDialog;
      dialog.showSaveDialog=async(parent,opts)=>{
        if(parent!==getTable()||opts.title!=='Save a new file')throw Error('Unexpected save dialog');
        return {canceled:false,filePath};
      };
      try{
        menu.getMenuItemById('table-export-selected').click();
        await js(getTable(),driveDataExport);
        return JSON.parse(fs.readFileSync(filePath)).features.map(f=>String(f.id));
      }finally{dialog.showSaveDialog=original;}
    },
    drive:(step,arg)=>js(study,driveGeometry,step,arg),
    table:arg=>js(getTable(),driveGeometry,'table',arg),
    async capture(name){
      const image=await study.webContents.capturePage();
      fs.writeFileSync(path.join(out,name+'18.png'),image.resize({width:study.getContentSize()[0]}).toPNG());
    },
    async selected(n){
      await until(()=>getState().selected===n&&evidence.at(-1).keys.length===n,'linked count');
      const {drawn,keys,bins}=evidence.at(-1);
      if(drawn!==3||bins.reduce((a,b)=>a+b,0)!==n)throw Error('Missed selection');
      return keys.slice().sort();
    }
  });
  if(errors.length)throw Error(JSON.stringify(errors));
  fs.writeFileSync(path.join(out,'native-visit18.json'),JSON.stringify({passed:true,...result},null,2)+'\n');
  console.log('PASS Table variables, shape centers, minimum spanning tree, Thiessen, export and MDS');
};
