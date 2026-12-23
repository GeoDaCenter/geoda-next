import {mount} from '../../apps/web/app.jsx';
export function runMenuTest(visit){
const registry=new Map();
const host={registerTool:t=>registry.set(t.name,t),unregisterTool:id=>registry.delete(id)};
Object.defineProperty(document,'modelContext',{value:host,configurable:true});
async function run(){
  await mount();
  return visit({
    toolbar:fn=>fn(),drive:(_,fn,step)=>fn(step),
    async menu(title,id){
      const names={'table-join':'tools-join','table-spatial':'tools-dissolve'};
      document.querySelector('[data-menu='+title+']').click();
      await new Promise(requestAnimationFrame);
      const el=document.querySelector('[data-command='+(names[id]||id)+']');
      if(!el)throw Error('Missing '+id);
      if(el.closest('details'))el.closest('details').open=true;
      el.click();
      await new Promise(requestAnimationFrame);
    },
    async call(name,args){
      const reply=await registry.get(name).execute(args);
      if(reply.isError)throw Error(name+' '+reply.content[0].text+' '+document.body.innerText.slice(-300));
      const image=reply.content.find(c=>c.type==='image'&&['image/png','image/bmp','image/svg+xml'].includes(c.mimeType));
      return image?{...reply.structuredContent,base64:image.data}:reply.structuredContent;
    }
  });
}
run().catch(e=>({error:String(e.stack||e)})).then(r=>fetch(location.pathname,{method:'POST',body:JSON.stringify(r)}));
}
