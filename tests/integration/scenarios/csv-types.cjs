async function csvTypes({call,toolbar,drive,menu,table=toolbar,exportFormat}){
  const wait=async f=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('CSVT '+f+' '+await table(()=>document.querySelector('#export-dialog')?.innerText.slice(-320)));
  };
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  const {rows,revision}=await call('geoda_table_read',{epoch,fields:['Longitude','Latitude'],limit:2});
  await call('geoda_selection',{epoch,revision,keys:rows.map(r=>r.key),mode:'replace'});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    await menu('File','preferences');
  }else{
    await toolbar(async()=>{
      document.querySelector('[data-menu=File]').click();
      await new Promise(requestAnimationFrame);
      document.querySelector('[data-command=preferences]').click();
      await new Promise(requestAnimationFrame);
    });
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    q('#pref-tab-Data').click();await new Promise(requestAnimationFrame);
    if(q('#pref-csvt').checked)throw Error('Unexpected CSVT default');
    q('#pref-csvt').click();await new Promise(requestAnimationFrame);
    q('.pref128 [type=submit]').click();
  },'csvTypes480');
  await wait(()=>toolbar(()=>localStorage.getItem('geoda-next.csvt.v1')==='1'));
  const save=options=>call('geoda_save_as',{epoch,format:'csv',selectedOnly:true,filename:'Types480',coordinates:true,...options});
  let refused=false;
  try{await save({format:'geojson',coordinates:false,csvt:true})}catch{refused=true}
  if(!refused)throw Error('Expected CSV-only option');
  const decoder=new TextDecoder();
  let archive,plain;
  for(const bundle of [true,false]){
    await save(bundle?{}:{csvt:false});
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')));
    if(await table(()=>document.querySelector('#export-csvt').checked)!==bundle)throw Error('Incorrect preference');
    const base64=await exportFormat('Types480.'+(bundle?'zip':'csv'),wait);
    if(bundle)archive=base64;
    else plain=decoder.decode(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)));
    await table(()=>document.querySelector('#export-cancel').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')));
  }
  const zip=require('../../../apps/shared/archive.ts').directory(Uint8Array.from(atob(archive),c=>c.charCodeAt(0)),'CSV ZIP');
  const text=async file=>decoder.decode(await zip.read('features.'+file));
  const data=await text('csv'),types=(await text('csvt')).trim().split(',');
  const lines=data.trim().split(/\r?\n/),header=lines[0].split(',');
  if(data!==plain||lines.length!==3||!lines[1].includes(String(rows[0].values[0]))||
     !lines[2].includes(String(rows[1].values[1]))||types.length!==header.length||
     types[0]!=='String'||types[header.indexOf('Longitude')]!=='Real'||types.slice(-2).join()!=='CoordX,CoordY'||
     !(await text('prj')).includes('WGS 84'))throw Error(JSON.stringify({types,header,lines:lines.length}));
  return {archive,types,header,rows:lines.length-1};
}
module.exports={csvTypes};
