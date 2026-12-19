import {mount} from '../../apps/web/app.jsx';
const post=result=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=selector=>document.querySelector(selector);
async function run(ctx){
  const res=await fetch('/desktop138.gda');
  await ctx.load([new File([await res.blob()],'portable.gda')]);
  await ctx.settled();
  const {scene,selected}=ctx.state();
  const first=q('.table-host tbody tr');
  if(scene.project.layers.length!==2||selected.length!==1||scene.keys[selected[0]]!=='k24'||
    first.dataset.key!=='k24'||first.getAttribute('aria-selected')!=='true')
    throw Error('Lost desktop selection or table '+document.body.innerText.slice(-450));
  const text=JSON.parse(await ctx.saveProject());
  const layer=text.layers[text.active],{columns,rows}=layer.dataset;
  if(rows[1][columns.indexOf('中文')]!=='测试'||rows[1][columns.indexOf('city')]!=="Xi'an 1"||
     rows[1][columns.indexOf('score')]!==1/3||rows[0][columns.indexOf('missing')]!==null)
    throw Error('Changed input values');
  await ctx.editLayer({action:'maptool',index:0,value:'pan'});
  await ctx.settled();
  q('.table-host tbody tr:nth-child(2)').click();
  await ctx.settled();
  const old=HTMLAnchorElement.prototype.click;
  const create=URL.createObjectURL;
  let download,blobUrl;
  try{
    URL.createObjectURL=b=>{blobUrl=b;return create.call(URL,b)};
    HTMLAnchorElement.prototype.click=function(){
      if(!this.download.endsWith('.gda'))throw Error(this.download);
      download=blobUrl;
    };
    q('#project-save').click();
    for(let n=0;!download&&n<500;n++)await new Promise(r=>setTimeout(r,25));
    if(!download)throw Error('No database '+document.body.innerText.slice(-240));
  }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=old}
  const blob=await download;
  const file=new File([blob],'from-web.gda');
  const before=ctx.state().epoch;
  await ctx.load([file]);
  await ctx.settled();
  const copy=JSON.parse(await ctx.saveProject());
  if(ctx.state().epoch===before||copy.map_tool!=='pan'||copy.layers[copy.active].selected.join()!=='k23')
    throw Error('Web round trip lost settings');
  const reader=new FileReader();
  const db=await new Promise((resolve,reject)=>{
    reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;
    reader.readAsDataURL(blob);
  });
  await post({passed:true,layers:scene.project.layers.map(l=>l.rows),first:'k24',selected:selected.length,db});
}
const fail=e=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
