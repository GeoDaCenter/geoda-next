import {mount} from '../../apps/web/app.jsx';
export function runProjectTest(visit){
const registry=new Map();
const host={registerTool:t=>registry.set(t.name,t),unregisterTool:id=>registry.delete(id)};
Object.defineProperty(document,'modelContext',{value:host,configurable:true});
async function run(){
  await mount();
  let project;
  const q=s=>document.querySelector(s);
  return visit({
    drive:(_,fn,step)=>fn(step),
    toolbar:fn=>fn(),
    async call(name,args){
      const reply=await registry.get(name).execute(args);
      if(reply.isError)throw Error(reply.content[0].text);
      const image=reply.content.find(c=>c.type==='image'&&['image/png','image/bmp','image/svg+xml'].includes(c.mimeType));
      return image?{...reply.structuredContent,base64:image.data}:reply.structuredContent;
    },
    async exportFormat(name,wait,aggregate=false){
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click,blobs=new Map();
      let file;
      try{
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url};
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!==name)throw Error('Unexpected export '+this.download);
          file=blobs.get(this.href);
        };
        q(aggregate==='dummy'?'[data-panel116] button[type=submit]':aggregate==='validation'?'[data-validation-window] [data-save-report]':aggregate==='report'?'[data-save-report]':aggregate==='time'?(name.endsWith('.gal')?'#time-gal':'#time-save'):aggregate?'#agg-save':'#export-save').click();
        await wait(()=>{
          const err=q('.tool-error,[data-panel116] [role=alert]');if(err)throw Error(err.textContent);
          return !!file;
        },'Save '+name);
        if(file.size>(/^(?:Areas341_|Stacked[.]geojson|Keys389[.]geojson)/.test(name)?4:1)*1024*1024)throw Error('Use a smaller fixture');
        return btoa(Array.from(new Uint8Array(await file.arrayBuffer()),v=>String.fromCharCode(v)).join(''));
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    },
    async exportPair(wait,file='November.gpkg',signature='SQLite'){
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      const blobs=new Map(),files=new Map();
      try{
        URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url};
        HTMLAnchorElement.prototype.click=function(){files.set(this.download,blobs.get(this.href))};
        q('#export-save').click();
        await wait(()=>{
          if(q('.tool-error'))throw Error(q('.tool-error').textContent);
          return !!q('#export-download-project:enabled');
        },'Prepare project');
        q('#export-download-project').click();
        project=files.get(file.replace(/\.[^.]+$/,'.gda'));
        if(await project.slice(8,12).text()!=='DUCK'||await files.get(file).slice(0,signature.length).text()!==signature)throw Error('Format');
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    },
    async save(wait,prompt){
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      try{
        URL.createObjectURL=function(blob){
          if(blob.type==='application/octet-stream')project=blob;
          return create.call(URL,blob);
        };
        HTMLAnchorElement.prototype.click=function(){if(prompt&&this.download!==prompt||!this.download.endsWith('.gda'))throw Error('Project extension')};
        q(prompt?'#save-project [type=submit]':'[data-tool=SAVE]').click();
        await wait(()=>{
          if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
          return project&&!q('[data-tool=CLOSE]').disabled;
        },'DuckDB download');
        if(await project.slice(8,12).text()!=='DUCK')throw Error('Not a DuckDB file');
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    },
    async reopen(){
      const input=q('.bar input[type=file]');
      input.addEventListener('click',e=>e.preventDefault(),{once:true});
      q('[data-menu=File]').click();
      await new Promise(requestAnimationFrame);
      q('[data-command=file-project]').click();
      const list=new DataTransfer();
      list.items.add(new File([project],'roundtrip.gda'));
      input.files=list.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
  });
}
run().catch(e=>({error:String(e.stack||e)})).then(r=>fetch(location.pathname,{method:'POST',body:JSON.stringify(r)}));
}
