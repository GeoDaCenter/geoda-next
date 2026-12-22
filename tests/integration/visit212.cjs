// Exercise the same Unicode and leading-zero sample as visit205, then save two rows.
async function documents({call,toolbar,source=toolbar,fileChoice,menu,table=toolbar,exportFormat}){
  const wait=async(f,label)=>{
    for(let i=0;i<420;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,35));
    }
    throw Error('Export '+(label||f)+' '+await table(()=>document.querySelector('[role=alert]')?.innerText));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const result=await call('geoda_connect_source',{source:'file',format:'kml'});
  if(!result.awaitingInput||result.format!=='kml')throw Error('Prefill');
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='kml'),'format');
  const xml="<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<kml xmlns=\"http://www.opengis.net/kml/2.2\"><Document><name>Chicago</name>\n<Schema id=\"places\" name=\"places\"><SimpleField name=\"count\" type=\"int\"/></Schema>\n<Placemark><name>A &amp; B</name><description>place 0</description><ExtendedData><SchemaData schemaUrl=\"#places\"><SimpleData name=\"count\">7</SimpleData></SchemaData><Data name=\"code\"><value>001</value></Data></ExtendedData><Point><coordinates>-87.65,41.88,0</coordinates></Point></Placemark>\n<Placemark><name>市中心</name><description>place 1</description><ExtendedData><SchemaData schemaUrl=\"#places\"><SimpleData name=\"count\">8</SimpleData></SchemaData><Data name=\"code\"><value>002</value></Data></ExtendedData><Point><coordinates>-87.64,41.900000000000006,0</coordinates></Point></Placemark>\n<Placemark><name>Lake</name><description>place 2</description><ExtendedData><SchemaData schemaUrl=\"#places\"><SimpleData name=\"count\">9</SimpleData></SchemaData><Data name=\"code\"><value>003</value></Data></ExtendedData><Point><coordinates>-87.63000000000001,41.92,0</coordinates></Point></Placemark>\n</Document></kml>";
  if(fileChoice){
    fileChoice('points205.kml',xml);
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(()=>{
    const input=document.querySelector('.bar input[type=file]');
    input.addEventListener('click',e=>e.preventDefault(),{once:true});
    document.querySelector('#connect-file').click();
    if(input.accept!=='.kml')throw Error('File filter '+input.accept);
    const list=new DataTransfer();
    list.items.add(new File([xml],'points205.kml'));
    input.files=list.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'open');
  const {epoch,revision}=await call('geoda_workspace_state',{});
  const {rows}=await call('geoda_table_read',{epoch,fields:['count'],limit:2});
  const keys=rows.map(r=>r.key);
  const selection=await call('geoda_selection',{epoch,revision,mode:'replace',keys});
  const files={};
  for(const format of ['kml','ods']){
    const name='Export212.'+format;
    const result=await call('geoda_save_as',{epoch,filename:'Export212',format,selectedOnly:true});
    if(result.rows!==2)throw Error('Scope');
    await wait(()=>table(()=>!!document.querySelector('#export-save:enabled')));
    if(await table(()=>!!document.querySelector('#export-epsg')))throw Error('Projection should be fixed');
    files[name]=await exportFormat(name,wait);
    await table(()=>document.querySelector('#export-close').click());
    await wait(()=>table(()=>!document.querySelector('#export-dialog')));
  }
  const next=await call('geoda_workspace_state',{});
  if(next.epoch!==epoch||next.revision!==selection.revision)throw Error('Original changed');
  return {files,keys};
}
module.exports={documents};
