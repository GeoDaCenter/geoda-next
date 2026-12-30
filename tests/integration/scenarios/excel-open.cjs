// Independent Excel 97 fixture written by xlwt 1.3.0, compressed for this test.
// Intro and 城市 contain identical columns. The latter adds an empty ratio.
const packed='eJztmE1IVFEUx3/3zpsPxY+ZSQMNZBCyMgk/Nm10LCkJSqyNUVGNOtSgzsQwEbYoy1wGQauijeCmjdWmDyqoXYvIqEUQBFrLVkFRC51X98yb0prAWWgG7//gvHs+7v/dd++5513ey5nQ7OSd2jl+QwcesnYJvkU2BZTklSBkbds2zfw9ANgu/iuUBILg8/Kw/LnfrKFZ7zk0t62naOA9cIRT9KSS8cgqYqeMIabMGNqVhUJzA00FNTKusMgBketE3pLYRyI7xXJZZDthZtUhZqI9jdudPD6o68VXgUZxT/q8FUsL1TwzeXz+isrFetmRTsSG16ajzipjCj90x5PxdGx4lip8TPHFjsDn/F59EnHtq2tXRODbUru/gP2qtmAM+7gyiThBOT7LeLzsSWbSqQnKCEsJ1upFnz46Ty9hoBSwYCA1GLegK5EZ9RrtdDLjhXQsk0h5oLm5xQ9dJxMDsRM5vVWjSnvOjIjSZsHexEjMcOWqQHBJFSiXvVGGZpBKaYdkhwQJMH/z06t9/b3RY2IZk8qf+z5sNC+EzQXTowxdIR6PSONplB5bRV4U1g3SrhVZhdfcG3qrncbucYm5JN4GArQJXkc3LWpvJsDEx/336yY+RLcQYLp77mzV9JvoJPWUMIiSa5wm1aSuXzN4EM3flVNJ3oms+aOqBHTQGbvtfAQrWZD5h5DInGZmR/3UtDNXOc1DSGbAcKkCXEq4LCdeCZf3R+V6TFjqXohGifiqDJdh0QVYtMT4HJbcevkdFi0s2yTisDYsHTrMXdOFTn5hNXLBcnNhjeWCYfEUYPFITMBh8QiLOf+d00YzLK0mWPvwyHtJTlEop1y4cOHChQsXawlKTig433/krGHODX7nv86CbdvZf/2TwsWK4QApUmSIsIskGdKMFpU/6/GqPJdaZp/8/0KDPlKkGaJfxjFUbPqa86xa/D7L7hgs+lF/Q9HPzxYzzhV+/nfcwRM3';
async function excelOpen({call,toolbar,source=toolbar,csv=toolbar,capture,fileChoice,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<380;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}
    throw Error('Excel '+label+' '+await toolbar(()=>document.querySelector('[role=alert]')?.textContent));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'toolbar');
  const bytes=new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(packed),c=>c.charCodeAt(0))]).stream()
    .pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_connect_source',{source:'file',format:'workbook'});
  await wait(()=>source(()=>document.querySelector('#input-file82')?.value==='workbook'),'prefill');
  if(fileChoice){
    fileChoice('cities206.xls',bytes);
    await source(()=>document.querySelector('#connect-file').click());
  }else await toolbar(()=>{
    const list=new DataTransfer();
    list.items.add(new File([bytes],'cities206.xls'));
    document.querySelector('#connect-source').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
  });
  await wait(()=>csv(()=>!!document.querySelector('#sheet65-select')),'workbook');
  const heading=await csv(async()=>{
    const q=s=>document.querySelector(s);
    if(q('#sheet65-select').value!=='Intro'||q('#sheet65-info').dataset.rows!=='2')throw Error('First sheet');
    q('#sheet65-preview').click();
    for(let i=0;i<200&&!q('#sheet65-back');i++)await new Promise(r=>setTimeout(r,25));
    if(q('.csv-preview tbody')?.rows.length!==2)throw Error('First preview');
    q('#sheet65-back').click();
    await new Promise(requestAnimationFrame);
    const list=q('#sheet65-select');
    list.value='城市';list.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(q('#sheet65-info').dataset.rows!=='3'||list.options.length!==2)throw Error('Selected sheet');
    return q('#workbook65-title').innerText;
  });
  if(!heading.startsWith(capture?'导入 XLS':'Import XLS'))throw Error(heading);
  if(capture)await capture('csv');
  await csv(()=>document.querySelector('#sheet65-preview').click());
  await wait(()=>csv(()=>!!document.querySelector('#csv-import:enabled')),'import');
  await csv(()=>{
    const types=Array.from(document.querySelectorAll('[data-csv-type]'),el=>el.value).join(',');
    if(types!=='string,string,integer,real'||!document.querySelector('.csv-null'))throw Error(types);
    document.querySelector('#csv-import').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'opened');
  const check=async()=>{
    const {epoch}=await call('geoda_workspace_state',{});
    const p=await call('geoda_table_read',{epoch,fields:['code','City','count','ratio'],limit:5});
    const expected=[['001','Chicago',10,1.25],['002','上海',11,1.5],['003','Lima',12,null]];
    if(JSON.stringify(p.rows.map(r=>r.values))!==JSON.stringify(expected))throw Error(JSON.stringify(p));
    return p.rows;
  };
  const before=await check();
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  if(JSON.stringify(before)!==JSON.stringify(await check()))throw Error('Project roundtrip');
  return {heading,rows:before};
}
module.exports={excelOpen};
