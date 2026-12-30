async function exportNames({call,toolbar,table=toolbar,menu,capture,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,24))}
    throw Error('Field names '+String(f)+' '+await table(()=>document.querySelector('.tool-error')?.textContent));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const save=(format,dbfAliases)=>call('geoda_save_as',{epoch,format,filename:'Alias477',dbfAliases,selectedOnly:true});
  const fields=['2000_POP','community'];
  const {rows,revision}=await call('geoda_table_read',{epoch,fields,limit:2});
  await call('geoda_selection',{epoch,revision,keys:rows.map(r=>r.key),mode:'replace'});
  for(const [type,aliases] of [['csv',[['community','City']]],['dbf',[['2000_POP','1BAD']]],
    ['shp',[['unknown','City']]],['shp',[['community','GEODA_ID']]],['dbf',[['community','City'],['2000_POP','CITY']]]]){
    let refused=false;
    try{await save(type,aliases)}catch{refused=true}
    if(!refused)throw Error('Invalid '+JSON.stringify(aliases));
  }
  const outputs=[];
  for(const type of ['shp','dbf']){
    await save(type,[['community','City']]);
    await wait(()=>table(()=>!!document.querySelector('#export-edit-fields:enabled')));
    await table(()=>document.querySelector('#export-edit-fields').click());
    await wait(()=>table(()=>!!document.querySelector('#export-fields[open]')));
    const changed=await table(async()=>{
      const q=s=>document.querySelector(s);
      const search=q('#export-fields input[type=search]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'2000_pop');
      search.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(requestAnimationFrame);
      if(document.querySelectorAll('[data-dbf-field]').length!==2)throw Error('Filter and pending name');
      const input=q('[data-dbf-field="2000_POP"]');
      const edit=async value=>{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);
        input.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(requestAnimationFrame);
      };
      if(input.value!=='_2000_POP'||q('[data-dbf-field=community]').value!=='City')throw Error('Suggestions');
      await edit('CITY');
      if(document.querySelectorAll('[data-dbf-field][aria-invalid=true]').length!==2||!q('#export-fields-ok').disabled||!q('#export-fields [role=alert]'))throw Error('Duplicate');
      await edit('POP2000');
      if(q('#export-fields-ok').disabled)throw Error('Edit');
      return input.value;
    });
    if(capture&&type==='shp')await capture('table');
    await table(()=>document.querySelector('#export-fields-ok').click());
    await wait(()=>table(()=>!document.querySelector('#export-fields')&&document.querySelector('#export-edit-fields').textContent.includes('(2)')));
    const data=Uint8Array.from(atob(await exportFormat('Alias477.'+(type==='dbf'?'dbf':'zip'),wait)),c=>c.charCodeAt(0));
    const {dbf,fields:mapping}=type==='dbf'?{dbf:data}:await require('../../../apps/shared/archive.ts').readShapeZip(data);
    if(type==='shp'&&(mapping?.POP2000!=='2000_POP'||mapping.City!=='community'))throw Error('Archive mapping');
    const d=new DataView(dbf.buffer,dbf.byteOffset,dbf.byteLength),header=d.getUint16(8,true),names=[];
    let at=header+1;
    for(let p=32;p<header-1;p+=32){
      const field=new TextDecoder().decode(dbf.slice(p,p+11)).split('\0')[0];
      names.push(field);
      if(field===changed&&Number(new TextDecoder().decode(dbf.slice(at,at+dbf[p+16])))!==rows[0].values[0])throw Error('Value');
      at+=dbf[p+16];
    }
    if(!names.includes(changed)||!names.includes('City')||d.getUint32(4,true)!==2)throw Error(names.join());
    outputs.push([type,names.length,changed]);
    await table(()=>document.querySelector('#export-cancel').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')));
  }
  if(JSON.stringify((await call('geoda_table_read',{epoch,fields,limit:2})).rows.map(r=>r.values))!==JSON.stringify(rows.map(r=>r.values)))throw Error('Changed source');
  return {outputs,rows:rows.length};
}
module.exports={exportNames};
