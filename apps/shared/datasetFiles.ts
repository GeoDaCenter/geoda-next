import mapInfo from './mapinfo208.ts';
import {legacy,tabular} from './formats82.ts';
// A single logical dataset per drop. Desktop can discover sidecars next to
// the supplied .shp. A browser receives only the files the user granted.
export function datasetFiles(input: Iterable<File>,desktop=false){
  const files=Array.from(input);
  if(files.some(f=>mapInfo.match(f.name)))return mapInfo.group(files,desktop);
  if(files.length===1&&/\.xls$/i.test(files[0]!.name)&&files[0]!.size<512)throw Error(legacy);
  if(files.length===1&&tabular.test(files[0]!.name))return files;
  const main=files.filter(f=>/\.(geojson|json|shp|zip|gpkg|sqlite|parquet|arrow|fgb|gml|kml|csv|tsv|gdan?)$/i.test(f.name));
  if(main.length!==1)throw Error('Drop one dataset or project at a time.');
  const file=main[0]!;
  if(!/\.shp$/i.test(file.name)){
    if(files.length!==1)throw Error('Drop a single file.');
    return [file];
  }
  const stem=(s: string)=>s.replace(/\.[^.]+$/,'').toLowerCase();
  const seen=new Set<string>();
  for(const f of files){
    const ext=mapInfo.suffix(f.name);
    if(stem(f.name)!==stem(file.name)||!['shp','shx','dbf','prj','cpg'].includes(ext)||seen.has(ext))
      throw Error('Choose one Shapefile with matching sidecar files.');
    seen.add(ext);
  }
  if(!desktop&&!seen.has('dbf'))throw Error('Include the matching .dbf. Add .prj for projected coordinates.');
  return [file,...files.filter(f=>f!==file)];
}
