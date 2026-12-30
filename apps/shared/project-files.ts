// Session data only. Do not serialize absolute paths into project files,
// study snapshots, recent item summaries or automation responses.
import {proj4} from './export-crs17.ts';
type Layers = {viewIds?: number[]; layers: {name?: string; active?: boolean}[]};
type FilePath = string|null|undefined;
const basename=(path: FilePath)=>path?.split(/[\\/]/).pop()||null;
const types: Record<string,string>={arrow:'Arrow',parquet:'Parquet',geojson:'GeoJSON',json:'GeoJSON',
  shp:'ESRI Shapefile',gpkg:'GeoPackage',gdb:'File Geodatabase',sqlite:'SQLite',
  gda:'GeoDa Next',gdan:'GeoDa Next',tsv:'TSV',csv:'CSV',tab:'MapInfo',mif:'MapInfo',mid:'MapInfo'};
export function projectFiles(){
  const files=new Map<number,string|null>();
  let projectFile: FilePath=null,title: FilePath=null;
  const ids=(p: Layers)=>p.viewIds??p.layers.map((_,i)=>i);
  function opened(p: Layers,file?: FilePath,previous?: Layers|null){
    if(!previous){
      files.clear();
      projectFile=file&&/\.gdan?$/i.test(file)?file:null;
      title=projectFile?basename(file)?.replace(/\.gdan?$/i,''):p.layers.find(l=>l.active)?.name;
    }
    const current=ids(p),prior=previous?ids(previous):[];
    for(const key of files.keys())if(!current.includes(key))files.delete(key);
    for(const id of current)if(!prior.includes(id))files.set(id,file||null);
  }
  function saved(file: string){
    projectFile=file;
    title=basename(file)?.replace(/\.gdan?$/i,'');
  }
  function describe(p: Layers,local=false){
    const id=ids(p)[p.layers.findIndex(l=>l.active)];
    const file=id===undefined?null:files.get(id);
    const name=basename(file),ext=name?.split('.').pop()?.toLowerCase();
    const type=ext&&Object.hasOwn(types,ext)?types[ext]:ext?.toUpperCase();
    return {projectTitle:title||null,projectFile:local?projectFile:basename(projectFile),
      sourceFile:local?file||null:name,sourceType:type||null};
  }
  return {opened,saved,describe};
}
export function details(info: unknown,files: ReturnType<ReturnType<typeof projectFiles>['describe']>){
  if(!info||typeof info!=='object'||Array.isArray(info))throw Error('Missing project information.');
  const code='sourceEpsg' in info?info.sourceEpsg:null;
  if(code&&typeof code!=='number')throw Error('Invalid source EPSG.');
  return {...info,...files,proj4:typeof code==='number'&&code?proj4(code):null};
}
export function projectName(value: unknown){
  if(typeof value!=='string')return null;
  const base=value.trim().replace(/\.gda$/i,'');
  if(!base||base.startsWith('.')||/[. ]$/.test(base)||/[\x00-\x1f\x7f/\\:*?"<>|]/.test(base)||
     new TextEncoder().encode(base).length>200)return null;
  return base+'.gda';
}
