import {isRecord,oneOf} from '../shared/guards.ts';
import {errorMessage} from '../shared/errorMessage.ts';

export type VectorDataset = {
  info?: {driverShortName: string;layers: {featureCount: number;fields: {name: string}[]}[]};
};
export interface VectorExporter<D extends VectorDataset = VectorDataset> {
  open(input: File[]|string): Promise<{datasets: D[]}>;
  ogr2ogr(dataset: D, args: string[], name: string): Promise<string>;
  close(dataset: D): Promise<void>;
  getOutputFiles(): Promise<{path: string;size: number}[]>;
  getFileBytes(file: string): Promise<Uint8Array>;
}

// One conversion per worker. Only a freshly generated GeoPackage is passed
// here. The output paths, layer names, drivers and options are all fixed.
export async function encodeVector<D extends VectorDataset>(g: VectorExporter<D>,input: File[]|string,format: unknown){
  const targets={
    tab:['MapInfo File'],mif:['MapInfo File','-dsco','FORMAT=MIF'],
    gdb:['OpenFileGDB'],sqlite:['SQLite','-lco','FORMAT=WKB','-lco','LAUNDER=NO']
  };
  if(!oneOf(format,['tab','mif','gdb','sqlite']))throw Error('Choose a supported GIS export format.');
  const src=(await g.open(input)).datasets[0];
  if(src?.info?.driverShortName!=='GPKG')throw Error('Missing GeoPackage input.');
  const expected=src.info.layers[0];
  if(!expected){await g.close(src);throw Error('Missing GeoPackage layer.')}
  try{
    await g.ogr2ogr(src,['-f',...targets[format],'-nln','features'],'features');
  }catch(e){
    // The JS wrapper rejects even successful GDAL field-name normalization.
    // Allow only those warnings, then verify all fields and records below.
    if(!isRecord(e)||!oneOf(e.no,[6,502])||typeof e.message!=='string'||!/^(Normalized\/laundered field name:|Field name .*contains invalid characters)/.test(e.message))
      throw Error(errorMessage(e));
  }finally{await g.close(src)}
  const output=(await g.open('/output/features.'+format)).datasets[0];
  if(!output)throw Error('Could not read the exported dataset.');
  try{
    const layer=output.info?.layers[0];
    if(format==='sqlite'&&expected.fields.some((f,i)=>f.name!==layer?.fields[i]?.name))
      throw Error('SQLite field names changed.');
    if(!layer||layer.featureCount!==expected.featureCount||layer.fields.length!==expected.fields.length)
      throw Error('Exported row or field count changed.');
  }finally{await g.close(output)}
  const parts: Record<string,Uint8Array>={};
  let total=0;
  for(const {path,size} of await g.getOutputFiles()){
    if(!/^\/output\/features\.(?:gdb\/[a-z0-9_.]+|tab|map|dat|id|ind|mif|mid|sqlite)$/i.test(path))continue;
    if((total+=size)>96*1024*1024)throw Error('Export exceeds 96 MiB.');
    parts[path.slice(8)]=await g.getFileBytes(path);
  }
  const required={mif:['mif','mid'],tab:['tab','dat','map','id'],sqlite:['sqlite'],gdb:['gdb/a00000001.gdbtable']};
  if(required[format].some(ext=>!parts['features.'+ext]?.length))throw Error('Missing companion file.');
  return parts;
}
