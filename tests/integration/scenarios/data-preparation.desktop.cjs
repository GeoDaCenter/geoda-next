const fs=require('node:fs');
const path=require('node:path');
const {Menu,BrowserWindow}=require('electron');
const {exerciseDataPreparation,visitDataPreparation}=require('./data-preparation.cjs');
const {preparePointRows,makeCsvTable,driveShapeTools}=require('../shape-tools.cjs');
const {driveTableMerge}=require('../merge-tables.cjs');
module.exports=async function({getState,getTable,previewCsv,studies,until,evidence,errors}){
  const menu=Menu.getApplicationMenu();
  let study;
  const out=process.env.GEODA_RESULTS;
  const js=(fn,...args)=>getTable().webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  const sample=n=>JSON.parse(fs.readFileSync('assets/demo/'+n+'.geojson')).features;
  const result=await visitDataPreparation({
    async points(){
      const csv=path.join(out,'Chicago_2020_carjackings.csv');
      fs.writeFileSync(csv,preparePointRows(sample('Carjackings')));
      await previewCsv(csv);
      const dialog=await until(()=>BrowserWindow.getAllWindows().find(w=>
        w.webContents.getURL().endsWith('?dialog=csv')&&w.isVisible()&&!w.webContents.isLoading()),'CSV preview');
      await dialog.webContents.executeJavaScript('('+makeCsvTable.toString()+')()');
      await until(async()=>getState().rows===1412 && await getTable().webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,'CSV');
      menu.getMenuItemById('table-points').click();
      return js(driveShapeTools,'points');
    },
    async grid(){
      menu.getMenuItemById('table-grid').click();
      return js(driveShapeTools,'grid');
    },
    async merge(){
      menu.getMenuItemById('table-merge').click();
      const profiles=sample('ChicagoCCA').map(({properties:p})=>[p.GEOID,p.TOT_POP,p.MEDINC,p.GEOG]);
      return js(driveTableMerge,profiles,{select:true,apply:true});
    },
    async load(name,n){
      menu.getMenuItemById('sample-'+name.toLowerCase()).click();
      await until(async()=>getState().rows===n && await getTable().webContents.executeJavaScript(
        'document.querySelector("tbody")?.dataset.epoch')===getState().epoch,name);
    },
    async open(op){
      if(op==='pca') {
        menu.getMenuItemById('pca').click();
        study=(await until(()=>[...studies.views.values()].find(v=>v.kind==='pca'),'study')).win;
        await until(()=>study.isVisible() && !study.webContents.isLoading() &&
          study.webContents.getURL().includes('study.html'),'PCA');
      } else menu.getMenuItemById(op==='group'?'table-group':'table-spatial').click();
    },
    async drive(step,arg){
      const win=step==='stored'?getTable():study||getTable();
      return win.webContents.executeJavaScript('('+exerciseDataPreparation.toString()+')(...'+JSON.stringify([step,arg])+')');
    },
    async capture(name){
      const win=study||getTable();
      const image=await win.webContents.capturePage();
      fs.writeFileSync(path.join(out,name+'17.png'),image.resize({width:win.getContentSize()[0]}).toPNG());
    },
    async selected(n){
      await until(()=>getState().selected===n && evidence.at(-1).keys.length===n,'linked count');
      const {drawn,keys,bins}=evidence.at(-1);
      if(drawn!==3||bins.reduce((a,b)=>a+b,0)!==n) throw Error('Missed selection');
      return keys.slice().sort();
    }
  });
  if(errors.length) throw Error(JSON.stringify(errors));
  fs.writeFileSync(path.join(out,'native-visit17.json'),JSON.stringify({passed:true,...result},null,2)+'\n');
  console.log('PASS Table Aggregate, Dissolve, Italy PCA selection and save');
};
