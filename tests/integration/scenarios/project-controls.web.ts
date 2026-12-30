import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {mount} from '../../../apps/web/app.tsx';
import {controls} from './project-controls.cjs';

type ProjectControlEntry = {
  name: string;
};

const registry=new Map();
const host={registerTool:(t: ProjectControlEntry)=>registry.set(t.name,t),unregisterTool:(id: string)=>registry.delete(id)};
Object.defineProperty(document,'modelContext',{value:host,configurable:true});
const run=async()=>{
  await mount();
  return controls({
    toolbar:(fn: () => unknown)=>fn(),table:(fn: () => unknown)=>fn(),
    async info(){
      document.querySelector<HTMLElement>('[data-menu=File]')!.click()!;
      await new Promise(requestAnimationFrame);
      document.querySelector<HTMLElement>('[data-command=file-info]')!.click()!;
    },
    async call(name: string,args: LegacyRecord){
      const reply=await registry.get(name).execute(args);
      if(reply.isError)throw Error(reply.content[0].text);
      return reply.structuredContent;
    }
  });
};
run().catch(e=>({error:String(e.stack||e)})).then(r=>fetch(location.pathname,{method:'POST',body:JSON.stringify(r)}));
