// The exporter writes uncompressed shapefiles. Verify actual DBF records,
// indexed polygon records and CRS on both hosts. Used only on test outputs.
const text=bytes=>new TextDecoder().decode(bytes);
function ensure(value,name){if(!value)throw Error('Invalid '+name);}
function unpackAggregateFiles(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const files={};
  let p=0;
  while(view.getUint32(p,true)===0x04034b50){
    ensure(!view.getUint16(p+8,true),'zip encoding');
    const size=view.getUint32(p+18,true),n=view.getUint16(p+26,true);
    const name=text(bytes.slice(p+30,p+30+n));
    p+=30+n+view.getUint16(p+28,true);
    files[name]=bytes.slice(p,p+size);
    p+=size;
  }
  ensure(view.getUint32(p,true)===0x02014b50,'central directory');
  return files;
}
function readAggregateDbf(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const n=view.getUint32(4,true),start=view.getUint16(8,true),width=view.getUint16(10,true);
  const names=[],sizes=[],rows=[];
  for(let p=32;p<start-1;p+=32){
    names.push(text(bytes.slice(p,p+11)).split('\u0000')[0]);
    sizes.push(bytes[p+16]);
  }
  for(let i=0;i<n;i++){
    let p=start+width*i;
    ensure(bytes[p++]===32,'record flag');
    const row=sizes.map(size=>{
      const v=text(bytes.slice(p,p+size)).trim();
      p+=size;
      return v===''?null:Number(v);
    });
    ensure(p===start+width*(i+1),'DBF length');
    rows.push(row);
  }
  return {names,rows};
}
function readAggregateOutput(ext,bytes){
  if(ext==='csv'){
    const [names,...rows]=text(bytes).trimEnd().split(/\r?\n/).map(s=>s.split(','));
    return {names,rows:rows.map(r=>r.map(Number))};
  }
  if(ext==='dbf')return readAggregateDbf(bytes);
  const files=unpackAggregateFiles(bytes);
  const {names,rows}=readAggregateDbf(files['features.dbf']);
  const mapping=JSON.parse(text(files['fields.json']));
  const read=name=>new DataView(files[name].buffer);
  const shp=read('features.shp'),shx=read('features.shx');
  ensure(shp.getInt32(0)===9994 && shp.getInt32(32,true)===5,'polygon type');
  ensure(shx.byteLength===100+8*rows.length,'Shapefile index');
  let p=100;
  for(let i=0;i<rows.length;i++){
    ensure(shp.getInt32(p)===i+1 && shx.getInt32(100+i*8)*2===p,'offset');
    const size=shp.getInt32(p+4)*2;
    ensure(size===shx.getInt32(104+i*8)*2 && shp.getInt32(p+8,true)===5 &&
      shp.getInt32(p+44,true)>0 && shp.getInt32(p+48,true)>=4,'polygon record');
    p+=size+8;
  }
  ensure(p===shp.byteLength && text(files['features.prj']).startsWith('GEOGCS["GCS_WGS_1984"'),'shape CRS');
  return {names:names.map(n=>mapping[n]),rows,polygons:rows.length,epsg:4326};
}
module.exports={readAggregateOutput,unpackAggregateFiles};
