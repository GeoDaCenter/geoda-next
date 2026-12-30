async function dbfWidths({call,toolbar,menu,table=toolbar,capture,save,reopen,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error('DBF '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const props=(field,opts={})=>call('geoda_table_properties',{epoch,field,...opts});
  const state=()=>call('geoda_workspace_state',{});
  const text=(await props('Date',{dbfWidth:34}));
  epoch=text.epoch;
  if(text.format.dbf.width!==34||text.format.dbf.decimals)throw Error('Text width');
  for(const [field,dbfWidth,dbfDecimals] of [['Date',33,1],['Longitude',12,15]]){
    let refused=false;
    try{await props(field,{dbfWidth,dbfDecimals})}catch{refused=true}
    if(!refused||(await state()).epoch!==epoch)throw Error('Invalid width');
  }
  await call('geoda_table_show',{epoch});
  await wait(()=>table(()=>!!document.querySelector('[data-edit-type=Longitude]')));
  await table(()=>document.querySelector('[data-edit-type=Longitude]').click());
  await wait(()=>table(()=>!!document.querySelector('#variable-width')));
  await table(async()=>{
    const q=s=>document.querySelector(s);
    const set=async(id,v)=>{
      const el=q('#variable-'+id);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await new Promise(r=>setTimeout(r,25));
    };
    q('#variable-width').focus();
    await set('width','4');q('#variable-width').blur();
    await new Promise(r=>setTimeout(r,30));
    if(q('#variable-width').value!=='17')throw Error('Width clamp');
    await set('decimals','5');await set('width','13');await set('digits','2');
    if(q('#variable-width').value!=='13'||q('#variable-decimals').value!=='5'||q('#variable-digits').value!=='2')throw Error('Shared controls');
  });
  if(capture)await capture('table');
  await table(()=>document.querySelector('#variable-apply').click());
  await wait(()=>table(()=>!document.querySelector('#variable-dialog')&&!!document.querySelector('[data-edit-type=Longitude]')),'apply');
  epoch=(await state()).epoch;
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  const {format}=await props('Longitude');
  if(format.dbf?.width!==13||format.dbf.decimals!==5||format.digits!==2||(await props('Date')).format.dbf?.width!==34)throw Error('Restore');
  const records=[];
  for(let offset=0;offset<1412;offset+=200)records.push(...(await call('geoda_table_read',{epoch,fields:['Longitude','Date'],offset,limit:200})).rows);
  if(records.length!==1412||records[0].values[0]===Number(records[0].values[0].toFixed(5)))throw Error('Storage rounded');
  const outputs=[];
  for(const type of ['dbf','shp']){
    const filename='Columns_'+type;
    await call('geoda_save_as',{epoch,filename,format:type});
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')));
    const base64=await exportFormat(filename+(type==='dbf'?'.dbf':'.zip'),wait);
    const file=Uint8Array.from(atob(base64),v=>v.charCodeAt(0));
    const data=type==='dbf'?file:(await require('../../../apps/shared/archive.ts').readShapeZip(file)).dbf;
    const d=new DataView(data.buffer,data.byteOffset,data.length);
    const header=d.getUint16(8,true),stride=d.getUint16(10,true),decoder=new TextDecoder();
    let start=1;
    const columns={};
    for(let p=32;p<header-1;p+=32){
      const name=decoder.decode(data.slice(p,p+11)).split('\0')[0];
      columns[name]={width:data[p+16],decimals:data[p+17],start};start+=data[p+16];
    }
    const lon=columns.Longitude,date=columns.Date;
    if(lon.width!==13||lon.decimals!==5||date.width!==34||d.getUint32(4,true)!==1412)throw Error(JSON.stringify(columns));
    for(const [i,{values:[x,stamp]}] of records.entries()){
      const value=c=>decoder.decode(data.subarray(header+i*stride+c.start,header+i*stride+c.start+c.width)).trim();
      if(value(lon)!==x.toFixed(5)||value(date)!==stamp)throw Error('Data mismatch '+i);
    }
    outputs.push({type,stride,rows:records.length});
    await table(()=>document.querySelector('#export-cancel').click());
  }
  const reset=await props('Longitude',{resetDbf:true});
  if(reset.format.dbf||reset.format.digits!==2)throw Error('Automatic storage');
  return {format,outputs};
}
module.exports={dbfWidths};
