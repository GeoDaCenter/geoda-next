const xml="<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<kml xmlns=\"http://www.opengis.net/kml/2.2\"><Document><name>Chicago</name>\n<Schema id=\"schools\"><SimpleField type=\"int\" name=\"count\"/></Schema>\n<Folder><name>Districts</name>\n<Placemark><name>West</name><Polygon><outerBoundaryIs><LinearRing><coordinates>-87.8,41.8 -87.6,41.8 -87.6,42 -87.8,42 -87.8,41.8</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>\n</Folder>\n<Folder><name>Schools</name>\n<Placemark><name>A &amp; B</name><ExtendedData><SchemaData schemaUrl=\"#schools\"><SimpleData name=\"count\">7</SimpleData></SchemaData></ExtendedData><Point><coordinates>-87.65,41.88</coordinates></Point></Placemark>\n<Placemark><name>市中心</name><ExtendedData><SchemaData schemaUrl=\"#schools\"><SimpleData name=\"count\">8</SimpleData></SchemaData></ExtendedData><Point><coordinates>-87.64,41.89</coordinates></Point></Placemark>\n<Placemark><name>Lake</name><ExtendedData><SchemaData schemaUrl=\"#schools\"><SimpleData name=\"count\">9</SimpleData></SchemaData></ExtendedData><Point><coordinates>-87.63,41.90</coordinates></Point></Placemark>\n</Folder></Document></kml>";
async function folderKml({call,toolbar,source=toolbar,capture,fileChoice}){

  const wait=async(f,label)=>{
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,45))}
    throw Error('KML '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  const ready=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  await wait(ready,'toolbar');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const select=async(layer,expected)=>{
    const result=await call('geoda_connect_source',{source:'file',format:'kml',...(layer?{layer}:{})});
    if(!result.awaitingInput)throw Error('KML choice');
    await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='kml'),'format');
    if(fileChoice){
      fileChoice('Folders374.kml',xml);
      await source(()=>document.querySelector('#connect-file').click());
    }else await toolbar(()=>{
      const input=document.querySelector('.bar input[type=file]');
      input.addEventListener('click',e=>e.preventDefault(),{once:true});
      document.querySelector('#connect-file').click();
      const list=new DataTransfer();
      list.items.add(new File([xml],'Folders374.kml'));
      input.files=list.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await wait(()=>source(()=>!!document.querySelector('#database45-layer')),'layer list');
    const choice=await source(()=>{
      const sel=document.querySelector('#database45-layer');
      if(Array.from(sel.options,o=>o.value).join()!=='Districts,Schools')throw Error(sel.innerHTML);
      return [sel.value,document.querySelector('#database45-info').dataset.size];
    });
    if(choice.join()!==expected)throw Error(JSON.stringify(choice));
    if(capture&&layer)await capture('connect');
    await source(()=>document.querySelector('#connect-open').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'open');
    const {epoch}=await call('geoda_workspace_state',{});
    const {rows}=await call('geoda_table_read',{epoch,fields:layer?['Name','count']:['Name'],limit:8});
    return rows.map(r=>r.values);
  };
  const districts=await select(null,'Districts,1');
  if(districts.length!==1||districts[0][0]!=='West')throw Error('First folder');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(ready,'reopen');
  const schools=await select('Schools','Schools,3');
  if(schools.flat().join()!=='A & B,7,市中心,8,Lake,9'||typeof schools[1][1]!=='number')throw Error('Second folder');
  return {districts,schools};
}
module.exports={folderKml,xml};
