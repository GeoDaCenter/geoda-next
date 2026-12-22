// Exercise the native CSV writer. Substitute only the path picker.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {dialog}=require('electron');
module.exports=async function pairFile(click){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'geoda-pair-')),prior=dialog.showSaveDialog;
  let name,file;
  try{
    dialog.showSaveDialog=async(win,options)=>{
      name=options.defaultPath;
      if(!name.endsWith('.csv')||name!==path.basename(name)||!win.webContents.getURL().includes('study.html'))
        throw Error('Unexpected CSV dialog');
      file=path.join(tmp,name);
      return {filePath:file,canceled:false};
    };
    await click();
    for(let i=0;i<300;i++){
      if(file&&fs.existsSync(file)){
        const csv=fs.readFileSync(file,'utf8');
        if(csv.endsWith('\n'))return {filename:name,csv};
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing pair CSV '+name);
  }finally{dialog.showSaveDialog=prior}
};
