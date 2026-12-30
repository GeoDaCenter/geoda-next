// Compare classic MDS KNN and kernel files, including all 77 self links and boundary zeros.
async function mdsKernel({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields:['TOT_POP','WHITE','UNEMP']});
  const settings=async step=>drive('study',async step=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<420;i++){
        const warn=q('[data-embedding-modal] [role=alert]');
        if(warn)throw Error(warn.innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error(String(f)+' '+q('[data-embedding-modal]')?.innerText);
    };
    async function pick(s,v){
      const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q(s)?.value===v);
    }
    const name=step.split(':')[1];
    const create=async n=>{
      q('[data-embedding-confirm]').click();
      await wait(()=>q('[data-embedding-saved]')?.dataset.links===String(n)&&!q('dialog[data-embedding-modal]').open);
      return q('[data-embedding-saved]').dataset.embeddingSaved;
    };
    if(name==='save')return create(462);
    await wait(()=>q('[data-embedding-create]'));
    q('[data-embedding-create]').click();
    await wait(()=>q('[data-embedding-modal][open] [data-threshold]'));
    const k='[aria-label="Number of neighbors"]';
    q('[data-embedding-method=knn]').click();
    await wait(()=>q('#ties39'));
    if(q(k).value!=='4'||q('#ties39').value!=='source')throw Error('KNN defaults');
    if(name==='knn'){
      await pick('[data-embedding-graph]','intersection');
      await wait(()=>q('[data-embedding-k]')?.value==='6');
      await pick('[data-embedding-graph]','knn');
      await wait(()=>q('[data-embedding-id]'));
      await pick('[data-embedding-id]','area_num_1');
      q('[data-embedding-inverse]').click();
      await wait(()=>q('[data-embedding-inverse]').checked);
      if(q('[data-embedding-inverse]').offsetWidth>20)throw Error('Checkbox layout');
      return create(308);
    }
    q('[data-embedding-method=kernel]').click();
    await wait(()=>q('#kernel229-function'));
    if(q(k).value!=='5'||q('#kernel229-function').value!=='uniform'||!q('#kernel229-maximum:checked')||!q('#kernel229-diagonal-0:checked'))
      throw Error('Kernel defaults');
    await pick('#kernel229-function','epanechnikov');
    q('#kernel229-diagonal-1').click();q('#kernel229-adaptive').click();
    await wait(()=>q('#kernel229-adaptive:checked')&&q('#kernel229-diagonal-1:checked'));
    const modal=q('[data-embedding-modal]');
    if(modal.scrollWidth>modal.clientWidth+1||q('#kernel229-adaptive').offsetWidth>20)throw Error('Layout');
    return q('[data-embedding-id]').value;
  },'mdsKernel259:'+step);
  const knn=await settings('knn');
  if(await settings('kernel')!=='area_num_1')throw Error('ID');
  if(capture)await capture('mds-kernel');
  const kernel=await settings('save');
  const check=async(name,expected)=>{
    const lines=[];
    for(let i=1;i<=77;i++){
      const row=await call('geoda_weights',{epoch,action:'inspect',name,key:String(i)});
      row.neighbors.forEach((j,k)=>lines.push([i,j,+row.values[k].toPrecision(9)].join(' ')));
    }
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(lines.sort().join('\n')));
    const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if(hash!==expected)throw Error(name+' '+hash+' '+lines.slice(0,7));
    return {hash,count:lines.length};
  };
  const command=args=>call('geoda_embedding_weights',{epoch,id,action:'preview',kind:'knn',...args});
  const squared=await command({ties:'random',tieSeed:17,power:2});
  if(squared.entry.summary.links!==308||squared.entry.params.tieSeed!==17)throw Error('KNN options');
  let invalid=false;
  try{await command({ties:'all',tieSeed:17})}catch{invalid=true}
  if(!invalid)throw Error('Unrelated seed accepted');
  return {knn:await check(knn,'e8d5dcfe4e1ca12dff7fb4499bb956f9c715032cd7807a28dd8beb41aa5cf428'),
    kernel:await check(kernel,'16b40c9b38164a5354ec1f43f69cdcd73aae1513374b1838b555a21c26d6f652')};
}
module.exports={mdsKernel};
