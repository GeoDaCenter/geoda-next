import type {LegacyRecord} from '../../apps/shared/types.ts';
import {mount} from '../../apps/web/app.tsx';

type ProjectTest = {
  name: string;
};

type WebProjectDriverContentItem = {
  type: string;
  mimeType: string;
};

export function runProjectTest(visit: (actions: Awaited<ReturnType<typeof driver>>) => unknown){
const registry=new Map();
const host={registerTool:(t: ProjectTest)=>registry.set(t.name,t),unregisterTool:(id: string)=>registry.delete(id)};
Object.defineProperty(document,'modelContext',{value:host,configurable:true});
async function driver(){
  await mount();
  let project: Blob;
  const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
  return {
    // Desktop-only hooks are absent in the browser. CommonJS infers
    // destructured parameters as required even for guarded hooks.
    menu: undefined, pairFile: undefined, info: undefined, capture: undefined, fileChoice: undefined, mergeDatabase: undefined, gridDatabase: undefined, folderFiles: undefined, fixture: undefined, clipboardProbe: undefined, rightClickLayer: undefined, captureOnly: undefined,
    drive:(_: unknown,fn: (step: number) => unknown,step: number)=>fn(step),
    toolbar:(fn: () => unknown)=>fn(),
    async call(name: string,args: LegacyRecord){
      const reply=await registry.get(name).execute(args);
      if(reply.isError)throw Error(reply.content[0].text);
      const image=reply.content.find((c: WebProjectDriverContentItem)=>c.type==='image'&&['image/png','image/bmp','image/svg+xml'].includes(c.mimeType));
      return image?{...reply.structuredContent,base64:image.data}:reply.structuredContent;
    },
    async exportFormat(name: string,wait: (ready: () => boolean, label: string) => Promise<void>,aggregate: boolean | 'dummy' | 'validation' | 'report' | 'time'=false){
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click,blobs=new Map();
      let file!: File;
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
    async exportPair(wait: (ready: () => boolean, label: string) => Promise<void>,file='November.gpkg',signature='SQLite'){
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
    async save(wait: (ready: () => boolean, label: string) => Promise<void>,prompt: string){
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      try{
        URL.createObjectURL=function(blob){
          if(blob instanceof Blob && blob.type==='application/octet-stream')project=blob;
          return create.call(URL,blob);
        };
        HTMLAnchorElement.prototype.click=function(){if(prompt&&this.download!==prompt||!this.download.endsWith('.gda'))throw Error('Project extension')};
        q(prompt?'#save-project [type=submit]':'[data-tool=SAVE]').click();
        await wait(()=>{
          if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
          return project&&!(q('[data-tool=CLOSE]') as HTMLButtonElement).disabled;
        },'DuckDB download');
        if(await project.slice(8,12).text()!=='DUCK')throw Error('Not a DuckDB file');
      }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click}
    },
    async reopen(){
      const input=q('.bar input[type=file]')!;
      input.addEventListener('click',e=>e.preventDefault(),{once:true});
      q('[data-menu=File]').click();
      await new Promise(requestAnimationFrame);
      q('[data-command=file-project]').click();
      const list=new DataTransfer();
      list.items.add(new File([project],'roundtrip.gda'));
      (input as HTMLInputElement).files=list.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
  };
}
driver().then(actions => visit(actions)).catch(e=>({error:String(e.stack||e)})).then(r=>fetch(location.pathname,{method:'POST',body:JSON.stringify(r)}));
}
