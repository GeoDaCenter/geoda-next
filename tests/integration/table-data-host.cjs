// Substitute native file choosers only during the table data exercise.
// Exercise main's extension validation, exclusive file creation and read path.
const fs=require('node:fs');
const path=require('node:path');
const {dialog}=require('electron');
module.exports=({out,menu})=>{
  let output;
  return {
    saveTableAs(){menu.getMenuItemById('table-export').click()},
    async withFileChooser(mode,run){
      const save=mode==='save', add=mode==='add';
      if(save)output=path.join(fs.mkdtempSync(path.join(out,'gml-')),'Chicago32.gml');
      const prop=save?'showSaveDialog':'showOpenDialog', original=dialog[prop];
      let called=false, failure;
      dialog[prop]=async(_,options)=>{
        const title=save?'Save a new file':add?'Add layer':'Open project or data';
        if(called||options.title!==title||save&&options.defaultPath!=='Chicago32.gml'){
          failure=Error('Unexpected '+prop+' '+JSON.stringify(options));
          return {canceled:true};
        }
        called=true;
        if(save)return {canceled:false,filePath:output};
        return {canceled:false,filePaths:[add?output:path.resolve(__dirname,'../../assets/demo/ChicagoCCA.geojson')]};
      };
      try{
        await run();
        if(failure)throw failure;
        if(!called)throw Error('Missing '+mode+' dialog');
        if(save)return fs.readFileSync(output,'utf8');
      }finally{dialog[prop]=original}
    },
  };
};
