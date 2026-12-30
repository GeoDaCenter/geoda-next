// MapInfo Native or Interchange. A complete, same-stem set is staged
// under generated names. Never open paths referenced by a TAB definition.
export const suffix=(name: string)=>name.slice(name.lastIndexOf('.')+1).toLowerCase();
export const match=(name: string)=>/\.(mif|mid|tab|map|dat|id|ind)$/i.test(name);
export const required=(ext: string)=>['mif','mid'].includes(ext)?['mif','mid']:['tab','dat','map','id'];
export function group<T extends {name: string}>(files: T[],desktop=false){
  if(!files.length)throw Error('Choose one MapInfo dataset with matching filenames.');
  const need=required(suffix(files[0]!.name));
  const allowed=need[0]==='tab'?[...need,'ind']:need;
  const parts=new Map<string,T>(),base=files[0]!.name.replace(/\.[^.]+$/,'').toLowerCase();
  for(const f of files){
    const key=suffix(f.name);
    if(!match(f.name)||!allowed.includes(key)||parts.has(key)||f.name.replace(/\.[^.]+$/,'').toLowerCase()!==base)
      throw Error('Choose one MapInfo dataset with matching filenames.');
    parts.set(key,f);
  }
  if(desktop&&files.length===1&&/^(mif|mid|tab)$/.test(suffix(files[0]!.name)))return files;
  if(need.some(key=>!parts.has(key)))throw Error(need[0]==='mif'?
    'Include both .mif and .mid files.':'Include the .tab, .dat, .map and .id files.');
  return allowed.flatMap(key=>{const part=parts.get(key);return part?[part]:[]});
}
export function header(files: {name: string; bytes: Uint8Array}[]){
  const main=group(files)[0]!,ext=suffix(main.name);
  const text=new TextDecoder('latin1').decode(main.bytes.subarray(0,65536));
  if(ext==='tab'){
    if(main.bytes.length>65536||!/^\s*!table\s*$/im.test(text)||
       !/^\s*Type\s+NATIVE(?:\s+Charset\s+"[^"]*")?\s*$/im.test(text)||
       /^\s*(?:file|join|view|seamless|include)\b/im.test(text)||text.includes('\0'))
      throw Error('Select a standalone MapInfo Native table.');
    return;
  }
  // Some GDAL builds omit MIF CRS metadata. Only accept complete
  // parameter sets for projections supported by the shared Rust core.
  const lines=text.split(/^\s*Data\s*$/im);
  if(lines.length<2)throw Error('Missing MapInfo Data section.');
  const value=/^\s*CoordSys[ \t]+Earth[ \t]+Projection[ \t]+(.+)$/im.exec(lines[0]!)?.[1];
  if(!value)return;
  const fields=value.replace(/\s+Bounds\s+.*$/i,'').split(',').map(x=>x.trim().toLowerCase());
  if(fields.join(',')==='1,104')return 'EPSG:4326';
  if(fields.join(',')==='10,157,"m",0')return 'EPSG:3857';
  const [kind,datum,units,lon,lat,k,x,y]=fields;
  const zone=(Number(lon)+183)/6;
  if(fields.length===8&&fields.every(Boolean)&&kind==='8'&&datum==='104'&&units==='"m"'&&
      Number.isInteger(zone)&&zone>=1&&zone<=60&&Number(lat)===0&&Number(k)===.9996&&Number(x)===500000&&[0,10000000].includes(Number(y)))
    return 'EPSG:'+((Number(y)?32700:32600)+zone);
}
export default {suffix,match,required,group,header};
