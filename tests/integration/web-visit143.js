import {mount} from '../../apps/web/app.jsx';
import {controls} from './visit143.cjs';
const registry=new Map();
const host={registerTool:t=>registry.set(t.name,t),unregisterTool:id=>registry.delete(id)};
Object.defineProperty(document,'modelContext',{value:host,configurable:true});
const run=async()=>{
  await mount();
  return controls({
    toolbar:fn=>fn(),table:fn=>fn(),
    async info(){
      document.querySelector('[data-menu=File]').click();
      await new Promise(requestAnimationFrame);
      document.querySelector('[data-command=file-info]').click();
    },
    async call(name,args){
      const reply=await registry.get(name).execute(args);
      if(reply.isError)throw Error(reply.content[0].text);
      return reply.structuredContent;
    }
  });
};
run().catch(e=>({error:String(e.stack||e)})).then(r=>fetch(location.pathname,{method:'POST',body:JSON.stringify(r)}));
