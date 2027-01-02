import type {BrowserContext} from '../../apps/web/app.tsx';
import type {LegacyRecord} from '../../apps/shared/types.ts';
import {mount} from '../../apps/web/app.tsx';


const post=(result: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
async function wait(test: () => unknown,name: string){
  for(let i=0;i<600;i++){
    if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
    if(test())return;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error(name);
}
async function click(title: string,cmd: string,parent?: string | null){
  q('[data-menu="'+title+'"]').click();
  const sel='[data-command="'+cmd+'"]';
  await wait(()=>q(sel),cmd);
  if(parent)q('[data-command="'+parent+'"]').click();
  q(sel).click();
}
export function exercise(visit: (actions: ReturnType<typeof driver>) => unknown){
function driver(ctx: BrowserContext){
  const invoke=<Args extends unknown[], R>(fn: (...args: Args) => R, ...args: Args) => fn(...args);
  return {
    async load(name: string,n: number,format?: string){
      const epoch=ctx.state().epoch;
      if(format==='gdan'||format==='gda'||format==='add'){
        const file=name+(format==='add'?'.geojson':'.'+format);
        const res=await fetch('/'+file);
        if(!res.ok)throw Error('Missing '+file);
        await ctx.load([new File([await res.arrayBuffer()],file)],undefined,format==='add');
      }else await click('Sample Data',name);
      await wait(()=>ctx.state().scene.rowCount===n&&(epoch==null||ctx.state().epoch!==epoch),name);
      await ctx.settled();
    },
    async aggregate(){await click('Table','table-group');},
    async dissolve(){await click('Tools','tools-dissolve');},
    async quick(button: LegacyRecord,kind: unknown,item: string,title: string){
      await ctx.settled();
      q('[data-tool="'+button+'"]').click();
      if(item){
        const opt=()=>q('.gda-dropdown [data-command="'+item+'"]');
        await wait(opt,item);
        const group=opt().closest('details')!;
        if(group&&!group.open)group.querySelector('summary')!.click()!;
        await wait(()=>opt()?.getClientRects().length,item+' visible');
        if(opt().innerText!==title)throw Error(item+' title '+opt().innerText);
        opt().click();
      }
    },
    async currentMapType(){
      await ctx.settled();
      window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'mapType'}));
    },
    async open(cmd: string,section: string){
      await ctx.settled();
      await click(section,cmd,cmd.startsWith('conditional-')?'conditional':undefined);
      if(cmd==='SCATTER')await require('./scatter-settings.cjs')();
    },
    async seekAlongside(fn: (index: number) => unknown,index: number){
      await click('Time','timePlayer');
      await fn(index);
      q('[data-study=timePlayer]').closest('.floating')!.querySelector<HTMLElement>('button[title="Close window"]')!.click();
      await wait(()=>!q('[data-study=timePlayer]'),'close time player');
    },
    async closeAfterSave(){
      await this.close();
    },
    async close(){
      // A study can also publish a linked map, scatter or parallel plot.
      for(const win of Array.from(document.querySelectorAll('.floating')).reverse()){
        if(win.isConnected)win.querySelector<HTMLElement>('button[title="Close window"]')?.click();
        await ctx.settled();
      }
      await wait(()=>!q('.floating'),'close studies');
    },
    async connect<Args extends unknown[], R>(fn: (...args: Args) => R,...args: Args){
      if(!q('#connect-source[open]'))q('#OPEN').click();
      await wait(()=>q('#connect-source[open]'),'Connect to Data Source');
      return invoke(fn,...args);
    },
    image:invoke,csvPreview:invoke,toolbar:invoke,study:invoke,table:invoke,parallel:invoke,
    connectivity:<Args extends unknown[], R>(_view:string,_name:string,fn:(...args:Args)=>R,...args:Args)=>invoke(fn,...args),
    linked:<Args extends unknown[], R>(_role: string,fn: (...args: Args) => R,...args: Args)=>invoke(fn,...args),
    async capture(){},
    async mapFrame(){
      const img=await ctx.read();
      return {img,box:ctx.canvas.getBoundingClientRect(),r:ctx.boxes[0].getBoundingClientRect()};
    },
    async selected(n: number,expectedBins?: number[]){
      await ctx.settled();
      const {selected,scene,bins}=ctx.state();
      if(ctx.drawn()!==ctx.state()||selected.length!==n||(expectedBins?JSON.stringify(bins)!==JSON.stringify(expectedBins):bins.reduce((a: number,b: number)=>a+b,0)!==n))
        throw Error('Draw mismatch '+JSON.stringify({n,bins,selected:selected.length}));
      return Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort();
    }
  };
}
async function run(ctx: BrowserContext){
  await post(await visit(driver(ctx)));
}
const fail=(e: Error)=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
}
