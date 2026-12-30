// Shared GUI exercises for the toolbar (CSV) and Table (Tools > Shape).
// preparePointRows() generates the CSV from the published sample's attributes.
// All functions run unchanged on both hosts. Deliberately use explicit IDs.
function preparePointRows(features) {
  const quote=value=>value==null?'':'"'+String(value).replaceAll('"','""')+'"';
  const columns=Object.keys(features[0].properties).filter(k=>k!=='CODE_DE');
  return [columns.map(quote).join(','),...features.map(f=>columns.map(k=>quote(f.properties[k])).join(','))].join('\n')+'\n';
}

async function makeCsvTable() {
  const q=selector=>document.querySelector(selector);
  const pause=()=>new Promise(resolve=>setTimeout(resolve,20));
  for(let i=0;i<350 && !q('#csv-import');i++) await pause();
  const defaults=['id','x','y','epsg'].map(id=>q('#csv-'+id)?.value);
  if(defaults.join()!=='ID,Longitude,Latitude,4326') throw Error('CSV coordinate inference '+defaults);
  if(q('#csv-import').disabled || q('.csv-preview tbody tr td[data-axis=x]').textContent!=='-87.648174955')
    throw Error('Longitude preview');
  q('#csv-table').click();
  await pause();
  if(q('#csv-x').value || q('#csv-y').value || !q('#csv-epsg').disabled || q('#csv-import').disabled)
    throw Error('Table mode');
  setTimeout(()=>q('#csv-import').click(),0);
  return defaults;
}

// Use tableTool('points'|'grid') or Web Tools > Shape menu first. Run with
// 'points' on the imported table, then 'grid' on the Chicago_CCA sample.
async function driveShapeTools(kind) {
  const q=selector=>document.querySelector(selector);
  const wait=async (check,step)=>{
    for(let i=0;i<450;i++){
      const error=q('#shape-dialog [role=alert]');
      if(error) throw Error(error.innerText);
      if(check()) return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Tools > Shape > '+kind+' · '+step);
  };
  const body=()=>q('tbody[data-epoch]');
  await wait(()=>q('#shape-dialog[open]') && body(),'open');
  const epoch=body().dataset.epoch;
  const points=kind==='points';
  if(!points){
    if(q('#shape-source').value!=='manual'||q('#shape-rows').value!=='2'||q('#shape-columns').value!=='2')throw Error('New grid defaults');
    q('[name=shape-source][value=layer]').click();await new Promise(requestAnimationFrame);
    for(const [name,value] of [['source','0'],['rows','10'],['columns','5']]){
      const el=q('#shape-'+name);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
      el.dispatchEvent(new Event(name==='source'?'change':'input',{bubbles:true}));
      await new Promise(requestAnimationFrame);
    }
  }
  const settings=(points?['x','y','epsg']:['rows','columns']).map(id=>q('#shape-'+id)?.value);
  if(settings.join()!==(points?'Longitude,Latitude,4326':'10,5')) throw Error(kind+' defaults '+settings);
  if(!points && q('#shape-count').innerText.trim()!=='50 cells ·') throw Error('Grid count preview');
  if(q('#shape-create').disabled) throw Error('Not ready');
  q('#shape-create').click();
  await wait(()=>!q('#shape-dialog') && body() && body().dataset.epoch!==epoch &&
    body().closest('table').ariaBusy==='false','commit layer');
  const keys=Array.from(body().rows,r=>r.dataset.key);
  if(points ? (keys.length!==100 || keys[0]!=='12243012') :
     (keys.length!==50 || keys.some((k,i)=>k!==String(i+1)))) throw Error(kind+' result keys');
  return {settings,keys,name:q('.grid-heading h1').textContent};
}
module.exports={preparePointRows,makeCsvTable,driveShapeTools};
