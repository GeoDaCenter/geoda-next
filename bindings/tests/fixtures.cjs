// Use the actual map commands, including the GeoDa convention for ties.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const out=process.argv[2];
const wasm=new WebAssembly.Module(fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'));
const cases={Guerry:['Crm_prs','Litercy','Distanc'],Oaxaca:['p_CAR00','p_CAR10','p_CAR20'],
  Ceara:['housing','sanitation','pop'],ItalyBanks:['CAPRAT13','LIQASS_13']};
const styles={geoquantile:['quantile',5],quartiles:['quantile',4],sextiles:['quantile',6],
  octiles:['quantile',8],geojenks:['natural',5],geoequal:['equal',5],
  box15:['hinge15',6],box30:['hinge30',6],percentile:['percentile',6],stddev:['stddev',6]};
const rows=[];
if(process.env.NYC_GEOJSON)cases.NYC=['hhsiz02','hhsiz05','hhsiz08'];
for(const [name,columns] of Object.entries(cases)){
  const file=name==='NYC'?process.env.NYC_GEOJSON:'assets/demo/'+name+'.geojson';
  const bytes=fs.readFileSync(file);
  const w=new WebAssembly.Instance(wasm).exports;
  function send(cmd,b=Buffer.alloc(0)){
    const h=Buffer.from(JSON.stringify(cmd)),p=w.prepare_command(h.length+b.length);
    assert(p);
    new Uint8Array(w.memory.buffer).set(Buffer.concat([h,b]),p);
    const reply=w.dispatch(h.length);
    const result=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
    assert(!result.error,result.error);
    return result;
  }
  const {epoch}=send({op:'open',name,format:'geojson',sizes:[bytes.length,0,0,0]},bytes);
  const recipe={};
  for(const field of columns){
    for(const style in styles)recipe[field+'-'+style]={model:'statmap',method:'mapView',x:[field],options:{style}};
    if(name==='NYC')recipe[field+'-custom']={model:'statmap',method:'mapView',x:[field],
      options:{style:'custom:custom1',profile:{title:'custom1',boundary:'mixed',breaks:[2,2.5,2.8,3],
        colors:['#ffffd4','#fed98e','#fe9929','#d95f0e','#993404']}}};
  }
  const source=path.join(out,name+'.json');
  fs.writeFileSync(source,JSON.stringify(recipe));
  const native=JSON.parse(execFileSync('target/release/examples/study',[file,source],{maxBuffer:8e6}));
  for(const [id,spec] of Object.entries(recipe)){
    const r=send({op:'study',epoch,spec}).result;
    assert.deepEqual(r,native[id],id);
    if(spec.options.profile){
      const counts=r.legend.map(l=>l.count);
      assert.deepEqual(counts,[[5,15,20,13,2],[5,20,20,7,3],[6,24,20,3,2]][columns.indexOf(spec.x[0])]);
      console.log('NYC',id,counts);
    }else{
      const [method,k]=styles[spec.options.style];
      rows.push([name+'-'+id,method,k,r.values.map(n=>n??'NA').join(','),r.breaks.join(',')].join('\t'));
    }
  }
}
fs.writeFileSync(path.join(out,'cases.tsv'),rows.join('\n')+'\n');
console.log('PASS Native + Wasm',rows.length,'classifications');
