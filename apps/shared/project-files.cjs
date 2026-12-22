// Session data only. Do not serialize absolute paths into project files,
// study snapshots, recent item summaries or automation responses.
const {proj4}=require('./export-crs17.cjs');
const basename=path=>path?.split(/[\\/]/).pop()||null;
const types={arrow:'Arrow',parquet:'Parquet',geojson:'GeoJSON',json:'GeoJSON',
  shp:'ESRI Shapefile',gpkg:'GeoPackage',gdb:'File Geodatabase',sqlite:'SQLite',
  gda:'GeoDa Next',gdan:'GeoDa Next',tsv:'TSV',csv:'CSV',tab:'MapInfo',mif:'MapInfo',mid:'MapInfo'};
function projectFiles(){
  const files=new Map();
  let projectFile=null,title=null;
  const ids=p=>p.viewIds??p.layers.map((_,i)=>i);
  function opened(p,file,previous){
    if(!previous){
      files.clear();
      projectFile=/\.gdan?$/i.test(file)?file:null;
      title=projectFile?basename(file).replace(/\.gdan?$/i,''):p.layers.find(l=>l.active)?.name;
    }
    const current=ids(p),prior=previous?ids(previous):[];
    for(const key of files.keys())if(!current.includes(key))files.delete(key);
    for(const id of current)if(!prior.includes(id))files.set(id,file||null);
  }
  function saved(file){
    projectFile=file;
    title=basename(file)?.replace(/\.gdan?$/i,'');
  }
  function describe(p,local=false){
    const file=files.get(ids(p)[p.layers.findIndex(l=>l.active)]);
    const name=basename(file),ext=name?.split('.').pop().toLowerCase();
    const type=ext&&Object.hasOwn(types,ext)?types[ext]:ext?.toUpperCase();
    return {projectTitle:title||null,projectFile:local?projectFile:basename(projectFile),
      sourceFile:local?file||null:name,sourceType:type||null};
  }
  return {opened,saved,describe};
}
function details(info,files){
  return {...info,...files,proj4:info.sourceEpsg?proj4(info.sourceEpsg):null};
}
function projectName(value){
  if(typeof value!=='string')return null;
  const base=value.trim().replace(/\.gda$/i,'');
  if(!base||base.startsWith('.')||/[. ]$/.test(base)||/[\x00-\x1f\x7f/\\:*?"<>|]/.test(base)||
     new TextEncoder().encode(base).length>200)return null;
  return base+'.gda';
}
module.exports={projectFiles,details,projectName};
