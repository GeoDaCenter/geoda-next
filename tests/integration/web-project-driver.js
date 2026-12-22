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
      const image=reply.content.find(c=>c.type==='image'&&c.mimeType==='image/png');
      return image?{...reply.structuredContent,base64:image.data}:reply.structuredContent;
    },
    async save(wait){
      const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      try{
        URL.createObjectURL=function(blob){
          if(blob.type==='application/octet-stream')project=blob;
          return create.call(URL,blob);
        };
        HTMLAnchorElement.prototype.click=function(){if(!this.download.endsWith('.gda'))throw Error('Project extension')};
        q('[data-tool=SAVE]').click();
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
