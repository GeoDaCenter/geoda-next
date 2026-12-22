// MapInfo Native or Interchange. A complete, same-stem set is staged
// under generated names. Never open paths referenced by a TAB definition.
const suffix=name=>name.split('.').pop().toLowerCase();
const match=name=>/\.(mif|mid|tab|map|dat|id|ind)$/i.test(name);
const required=ext=>['mif','mid'].includes(ext)?['mif','mid']:['tab','dat','map','id'];
function group(files,desktop=false){
  if(!files.length)throw Error('Choose one MapInfo dataset with matching filenames.');
  const need=required(suffix(files[0].name));
  const allowed=need[0]==='tab'?[...need,'ind']:need;
  const parts=new Map(),base=files[0].name.replace(/\.[^.]+$/,'').toLowerCase();
  for(const f of files){
    const key=suffix(f.name);
    if(!match(f.name)||!allowed.includes(key)||parts.has(key)||f.name.replace(/\.[^.]+$/,'').toLowerCase()!==base)
      throw Error('Choose one MapInfo dataset with matching filenames.');
    parts.set(key,f);
  }
  if(desktop&&files.length===1&&/^(mif|mid|tab)$/.test(suffix(files[0].name)))return files;
  if(need.some(key=>!parts.has(key)))throw Error(need[0]==='mif'?
    'Include both .mif and .mid files.':'Include the .tab, .dat, .map and .id files.');
  return allowed.map(key=>parts.get(key)).filter(Boolean);
}
function header(files){
  const main=group(files)[0],ext=suffix(main.name);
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
  const value=/^\s*CoordSys[ \t]+Earth[ \t]+Projection[ \t]+(.+)$/im.exec(lines[0])?.[1];
  if(!value)return;
  const fields=value.replace(/\s+Bounds\s+.*$/i,'').split(',').map(x=>x.trim().toLowerCase());
  if(fields.join(',')==='1,104')return 'EPSG:4326';
  if(fields.join(',')==='10,157,"m",0')return 'EPSG:3857';
  const [kind,datum,units,lon,lat,k,x,y]=fields;
  const zone=(+lon+183)/6;
  if(fields.length===8&&fields.every(Boolean)&&kind==='8'&&datum==='104'&&units==='"m"'&&
      Number.isInteger(zone)&&zone>=1&&zone<=60&&+lat===0&&+k===.9996&&+x===500000&&[0,10000000].includes(+y))
    return 'EPSG:'+((+y?32700:32600)+zone);
}
module.exports={suffix,match,required,group,header};
