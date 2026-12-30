async function importWidths({call,toolbar,menu,source=toolbar,table=toolbar,csv=toolbar,fileChoice,capture,exportFormat,captureOnly}){
  const wait=async(f,label)=>{
    for(let i=0;i<300;i++){if(await f())return;await new Promise(r=>setTimeout(r,45))}
    throw Error('Import '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.innerText));
  };
  const {shapefile,dbase}=require('../../../apps/shared/export-shapefile.ts');
  const {wkt}=require('../../../apps/shared/export-crs.ts');
  const records=[['A',0.125,5,'city',null],['B',-1.25,2,'town',null],['C',4,3,'test',null]];
  const fields={LLP_15:{width:24,decimals:15},Count:{width:8,decimals:0},City:{width:25,decimals:0},Blank:{width:9,decimals:2}};
  const columns=['geoda_id','LLP_15','Count','City','Blank'].map((name,i)=>({name,numeric:[1,2,4].includes(i)}));
  const bytes=dbase(columns,records,fields).dbf;
  const zip=shapefile(records,columns,records.map((_,i)=>({type:'Point',coordinates:[-87+i,42]})),wkt(4326,true),fields);
  const results=[];
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'toolbar');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  for(const [format,filename,data] of [['shp','Banks337.zip',zip],['dbf','Banks337.dbf',bytes]]){
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'open');
    await call('geoda_connect_source',{source:'file',format});
    await wait(()=>source(()=>!!document.querySelector('#connect-file')),'file');
    if(fileChoice){
      fileChoice(filename,data);
      await source(()=>document.querySelector('#connect-file').click());
    }else await toolbar(()=>{
      const list=new DataTransfer();
      list.items.add(new File([data],filename));
      document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
    });
    if(format==='dbf'){
      await wait(()=>csv(()=>!!document.querySelector('#sheet65-preview:enabled')),'dbf');
      await csv(()=>document.querySelector('#sheet65-preview').click());
      await wait(()=>csv(()=>!!document.querySelector('#csv-import:enabled')),'import');
      await csv(()=>{
        const types=Array.from(document.querySelectorAll('[data-csv-type]'),el=>el.value).join(',');
        if(types!=='string,real,integer,string,real')throw Error(types);
        document.querySelector('#csv-import').click();
      });
    }
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'loaded '+filename);
    const {epoch}=await call('geoda_workspace_state',{});
    let range;
    for(const [field,spec] of Object.entries(fields)){
      const {format:f,dbfRange,missing}=await call('geoda_table_properties',{epoch,field});
      if(!f.dbf||f.dbf.width!==spec.width||f.dbf.decimals!==spec.decimals)throw Error(JSON.stringify({format,field,f}));
      if(field==='Blank'&&(missing!==3||f.kind!=='number'))throw Error(JSON.stringify({field,f,missing}));
      if(field==='Count'&&(f.kind!=='integer'||dbfRange.minimum!=='-9999999'))throw Error('Integer');
      if(field==='LLP_15'){
        range=dbfRange;
        if(f.digits!==6||range.maximum!=='99999999.999999999999999'||range.minimum!=='-9999999.999999999999999')throw Error('Capacity');
      }
    }
    await call('geoda_table_show',{epoch});
    await wait(()=>table(()=>!!document.querySelector('[data-edit-type=LLP_15]')),'table');
    await table(()=>document.querySelector('[data-edit-type=LLP_15]').click());
    await wait(()=>table(()=>!!document.querySelector('#variable-range')),'properties');
    const values=await table(()=>Array.from(document.querySelectorAll('#variable-range output'),x=>x.textContent));
    if(values.join(',')!==[range.minimum,range.maximum].join(','))throw Error('UI '+values);
    if(capture&&format==='shp'){
      if(!await table(()=>document.querySelector('#variable-range').innerText.includes('最小可存储值')))throw Error('Translation');
      await capture('table');
      if(captureOnly)return {capture:true};
    }
    results.push({format,range});
    await table(()=>document.querySelector('#variable-cancel').click());
    if(format==='shp'){
      await call('geoda_save_as',{epoch,filename:'Storage337',format:'dbf'});
      await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')),'save');
      const output=Uint8Array.from(atob(await exportFormat('Storage337.dbf',wait)),c=>c.charCodeAt(0));
      const d=new DataView(output.buffer);
      const descriptors={};
      for(let i=32;i<d.getUint16(8,true)-1;i+=32){
        const name=new TextDecoder().decode(output.slice(i,i+11)).split('\0')[0];
        descriptors[name]=[String.fromCharCode(output[i+11]),output[i+16],output[i+17]].join(',');
      }
      if(descriptors.Blank!=='N,9,2'||descriptors.LLP_15!=='N,24,15'||descriptors.City!=='C,25,0'||
         descriptors.Count!=='N,8,0')throw Error(JSON.stringify(descriptors));
      await table(()=>document.querySelector('#export-cancel').click());
    }
    if(format==='shp')await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  }
  return {results};
}
module.exports={importWidths};
