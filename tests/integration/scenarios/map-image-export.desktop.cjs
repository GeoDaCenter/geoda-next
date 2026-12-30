const fs=require('node:fs');
const path=require('node:path');
const {dialog}=require('electron');
const textbook=require('../desktop-textbook.mts').default;
const {visitMapImageExport}=require('./map-image-export.cjs');
module.exports=args=>textbook(33,h=>visitMapImageExport({...h,
  async mapDownload(ext,save){
    const file=path.join(fs.mkdtempSync(path.join(process.env.GEODA_RESULTS,'map-')),'Ceara.'+ext);
    const original=dialog.showSaveDialog;
    try{
      dialog.showSaveDialog=async(_,opts)=>{
        if(opts.defaultPath!==path.basename(file))throw Error('Unexpected image '+opts.defaultPath);
        return {filePath:file,canceled:false};
      };
      await save();
      return fs.readFileSync(file);
    }finally{dialog.showSaveDialog=original}
  },
  async mapGesture(from,to){
    const {brush,brushReports,until,errors}=args;
    for(const [phase,[x,y]] of [['down',from],['move',to],['up',to]]){
      const n=brushReports.length;
      brush(['BRUSH','MAP',phase,x,y,'replace'].join(' '));
      await until(()=>brushReports.length>n||errors.length,'Map navigation '+phase);
      const report=brushReports.at(-1);
      if(errors.length||report?.phase!==phase||report.kind!=='MAP')throw Error('Navigation failed '+errors);
    }
  }
}))(args);
