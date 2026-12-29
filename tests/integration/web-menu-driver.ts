import type {LegacyRecord} from '../../apps/shared/types.ts';
import {mount} from '../../apps/web/app.tsx';

type MenuTest = {
  name: string;
};

type WebMenuDriverContentItem = {
  type: string;
  mimeType: string;
};

export function runMenuTest(visit: (actions: Awaited<ReturnType<typeof driver>>) => unknown){
const registry=new Map();
const host={registerTool:(t: MenuTest)=>registry.set(t.name,t),unregisterTool:(id: string)=>registry.delete(id)};
Object.defineProperty(document,'modelContext',{value:host,configurable:true});
async function driver(){
  await mount();
  return {
    // Desktop-only hooks are absent in the browser. CommonJS infers
    // destructured parameters as required even for guarded hooks.
    menuItems: undefined, clipboardProbe: undefined, capture: undefined, fixture: undefined,
    toolbar:(fn: () => unknown)=>fn(),drive:(_: unknown,fn: (step: number) => unknown,step: number)=>fn(step),
    async menu(title: string,id: string){
      const names={'table-join':'tools-join','table-spatial':'tools-dissolve'};
      document.querySelector<HTMLElement>('[data-menu='+title+']')!.click()!;
      await new Promise(requestAnimationFrame);
      const el=document.querySelector<HTMLElement>('[data-command='+(names[id as keyof typeof names]||id)+']');
      if(!el)throw Error('Missing '+id);
      if(el.closest('details'))el.closest('details')!.open=true;
      el.click();
      await new Promise(requestAnimationFrame);
    },
    async call(name: string,args: LegacyRecord){
      const reply=await registry.get(name).execute(args);
      if(reply.isError)throw Error(name+' '+reply.content[0].text+' '+document.body.innerText.slice(-300));
      const image=reply.content.find((c: WebMenuDriverContentItem)=>c.type==='image'&&['image/png','image/bmp','image/svg+xml'].includes(c.mimeType));
      return image?{...reply.structuredContent,base64:image.data}:reply.structuredContent;
    }
  };
}
driver().then(actions => visit(actions)).catch(e=>({error:String(e.stack||e)})).then(r=>fetch(location.pathname,{method:'POST',body:JSON.stringify(r)}));
}
