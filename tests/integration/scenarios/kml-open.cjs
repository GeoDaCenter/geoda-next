async function kmlOpen({call,toolbar,source=toolbar,capture,save,reopen,fileChoice,captureOnly}){
  const wait=async(f,label)=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('KML '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  for(const args of [{source:'wfs',format:'kml'},{source:'file',format:'not-a-format'}]){
    let rejected=false;
    try{await call('geoda_connect_source',args)}catch{rejected=true}
    if(!rejected)throw Error('Invalid format accepted');
  }
  const result=await call('geoda_connect_source',{source:'file',format:'kml'});
  if(!result.awaitingInput||result.format!=='kml')throw Error('Prefill');
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='kml'),'format');
  const xml="<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<kml xmlns=\"http://www.opengis.net/kml/2.2\"><Document><name>Chicago</name>\n<Schema id=\"places\" name=\"places\"><SimpleField name=\"count\" type=\"int\"/></Schema>\n<Placemark><name>A &amp; B</name><description>place 0</description><ExtendedData><SchemaData schemaUrl=\"#places\"><SimpleData name=\"count\">7</SimpleData></SchemaData><Data name=\"code\"><value>001</value></Data></ExtendedData><Point><coordinates>-87.65,41.88,0</coordinates></Point></Placemark>\n<Placemark><name>市中心</name><description>place 1</description><ExtendedData><SchemaData schemaUrl=\"#places\"><SimpleData name=\"count\">8</SimpleData></SchemaData><Data name=\"code\"><value>002</value></Data></ExtendedData><Point><coordinates>-87.64,41.900000000000006,0</coordinates></Point></Placemark>\n<Placemark><name>Lake</name><description>place 2</description><ExtendedData><SchemaData schemaUrl=\"#places\"><SimpleData name=\"count\">9</SimpleData></SchemaData><Data name=\"code\"><value>003</value></Data></ExtendedData><Point><coordinates>-87.63000000000001,41.92,0</coordinates></Point></Placemark>\n</Document></kml>";
  if(capture)await capture('connect');
  if(captureOnly)return {capture:true};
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
  const check=async()=>{
    const s=await call('geoda_workspace_state',{});
    const {rows}=await call('geoda_table_read',{epoch:s.epoch,fields:['Name','description','count','code'],limit:5});
    if(rows.length!==3||rows.some(({values:[name,desc,n,c]},i)=>name!==['A & B','市中心','Lake'][i]||desc!=='place '+i||n!==i+7||c!=='00'+(i+1)))throw Error(JSON.stringify(rows));
    return rows;
  };
  const before=await check();
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const after=await check();
  if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Project roundtrip');
  return {rows:after};
}
module.exports={kmlOpen};
