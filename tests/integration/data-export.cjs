// In an isolated browser test page, replace only the final download gesture.
// On Desktop stub the native save dialog in the test host (never automate it).
async function driveDataExport({format='geojson',epsg=4326}={}) {
  const q=s=>document.querySelector(s);
  async function wait(check) {
    for (let i=0;i<800;i++) {
      const alert=q('#export-dialog [role=alert]');
      if(alert) throw Error(alert.textContent);
      if(check()) return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Timed out waiting for export');
  }
  function choose(selector,value) {
    const el=q(selector);
    el.value=String(value);
    el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  await wait(()=>q('#export-dialog'));
  choose('#export-format',format);
  if(epsg!==4326) {
    if (format==='csv') q('#export-xy').click();
    await wait(()=>q('#export-crs'));
    choose('#export-crs',epsg);
  }
  const click=HTMLAnchorElement.prototype.click;
  const create=URL.createObjectURL;
  const blobs=new Map();
  let file;
  try {
    if(!window.geoTable?.saveExport){
      // Observe the real download payload before the CSP blocks fetching blob: URLs.
      URL.createObjectURL=blob=>{
        const url=create.call(URL,blob);
        blobs.set(url,blob);
        return url;
      };
      HTMLAnchorElement.prototype.click=function(){
        file=blobs.get(this.href);
        if(!this.download||!file) throw Error('Missing download payload');
      };
    }
    await wait(()=>q('#export-save:enabled'));
    q('#export-save').click();
    await wait(()=>q('#export-result'));
    const status=q('#export-result').textContent;
    if(file) {
      const blob=await file;
      if(!blob.size) throw Error('Empty download');
      const ids=format==='geojson'?JSON.parse(await blob.text()).features.map(f=>f.id):undefined;
      return {status,ids,size:blob.size};
    }
    if(!status.startsWith('Saved ')) throw Error('Missing desktop file');
    return {status};
  } finally {
    URL.createObjectURL=create;
    HTMLAnchorElement.prototype.click=click;
  }
}
module.exports={driveDataExport};
