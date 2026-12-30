const {dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitLegacyProjectExport}=require('./legacy-project-export.cjs');
module.exports=require('../desktop-textbook.mts').default(118,h=>visitLegacyProjectExport({...h,async exportLegacyProject(save){
  const output=path.join(fs.mkdtempSync(path.join(process.env.GEODA_RESULTS,'classic118-')),'Ceara.gda');
  const original=dialog.showSaveDialog;
  let once=false;
  dialog.showSaveDialog=async(_,opts)=>{
    if(once||opts.title!=='Save a new file'||opts.defaultPath!=='Ceara.gda')return {canceled:true};
    once=true;
    return {canceled:false,filePath:output};
  };
  try{
    const result=await save();
    return {...result,xml:fs.readFileSync(output,'utf8')};
  }finally{dialog.showSaveDialog=original;}
}} ,require('node:zlib').gzipSync(fs.readFileSync(path.join(__dirname,'../../../assets/demo/Ceara.geojson'))).toString('base64')));
