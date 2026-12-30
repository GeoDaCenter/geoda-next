async function pairReport({menu,pairFile,toolbar,drive,call,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const open=async(kind,extra)=> (await call('geoda_view_open',{epoch,kind,fields:['LLP_16'],coordinates:['COORD_X','COORD_Y'],cutoff:150000,...extra})).view;
  const read=(id,extra)=>call('geoda_pair_rows',{epoch,id,format:'classicCsv',...extra});
  async function download(format){
    const click=()=>drive('study',async step=>{
      const root=Array.from(document.querySelectorAll('.pairs23')).at(-1),q=s=>root.querySelector(s);
      const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
      const selector='[data-pair-save='+step.split(':')[1]+']';
      q('.pair-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
      await wait(()=>q(selector));
      if(window.study){q(selector).click();return}
      const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
      let blob,filename;
      try{
        URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};
        HTMLAnchorElement.prototype.click=function(){filename=this.download};
        q(selector).click();
        return {filename,csv:await blob.text()};
      }finally{URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click}
    },'pairReport286:'+format);
    return pairFile?pairFile(click):click();
  }
  const corr=await open('spatialCorrelogram',{intervals:15,statistics:true,bandwidth:.55});
  const full=await download('classicCsv'),long=await download('rowsCsv');
  const expected=",bin-0,bin-1,bin-2,bin-3,bin-4,bin-5,bin-6,bin-7,bin-8,bin-9,bin-10,bin-11,bin-12,bin-13,bin-14\nAutocorr.,0.503389,0.48296,0.188809,0.29753,0.161975,-0.0628751,-0.117561,-0.0407581,0.0421856,0.00681755,0.0039817,0.0426768,0.0621015,-0.0225673,-0.041261\nMin,0,10000,20000,30000,40000,50000,60000,70000,80000,90000,100000,110000,120000,130000,140000\nMax,10000,20000,30000,40000,50000,60000,70000,80000,90000,100000,110000,120000,130000,140000,150000\n# Pairs,111,231,383,461,459,450,449,470,492,441,481,478,522,558,593\n\nSummary:\nmin dist, max dist, total # pairs, Autocorr.=0 range, est. distance\n0,150000,6579,[50000 : 60000],52203.7\n";
  if(full.csv!==expected||full.csv!==(await read(corr.id)).csv)throw Error('Classic report '+full.csv);
  if(long.csv!==(await read(corr.id,{format:'rowsCsv'})).csv||long.csv.trim().split('\n').length!==16)throw Error('Long report');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.pairs23 '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('.pair-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('[data-edit-smoother]'));q('[data-edit-smoother]').click();
    await wait(()=>q('[data-lowess-reset]'));
    const before=q('[data-lowess76]').dataset.lowess76;
    q('[data-lowess-reset]').click();
    if(q('.lowess76 [name=bandwidth]').value!=='0.2'||q('[data-lowess76]').dataset.lowess76!==before)throw Error('Premature reset');
    q('.lowess76 summary').click();
  },'pairReport286');
  if(capture)await capture('lowess','.pairs23');
  await call('geoda_view_close',{epoch,id:corr.id});
  const scatter=await open('distanceScatter',{});
  const short=await download('classicCsv'),precise=await download('rowsCsv');
  if(!short.filename.endsWith('_dist.csv')||precise.filename!=='distance.csv')throw Error(short.filename);
  const all=short.csv.trim().split('\n');
  if(all.length!==6580||all[0]!=='geo_distance, var_distance'||all[1]!=='138.146576,0.199561'||all.at(-1)!=='149962.252694,0.021315')
    throw Error(JSON.stringify([all.length,all[0],all[1],all.at(-1)]));
  for(const [format,saved] of [['classicCsv',short],['rowsCsv',precise]]){
    const lines=saved.csv.split('\n');
    for(const offset of [0,6500]){
      const a=await read(scatter.id,{format,offset});
      if(a.total!==6579||a.csv!==lines.slice(offset?offset+1:0,Math.min(6580,offset+101)).join('\n')+'\n')throw Error('Page '+offset);
    }
  }
  let rejected=false;
  try{await read(scatter.id,{bin:1})}catch{rejected=true}
  if(!rejected)throw Error('CSV should refuse bin');
  const sums=all.slice(1).reduce(([a,b],row)=>{const [x,y]=row.split(',').map(Number);return [a+x,b+y]},[0,0]);
  if(Math.abs(sums[0]-555913594.54043)>.001||Math.abs(sums[1]-6470.952787)>.00001)throw Error(String(sums));
  return {count:all.length-1,sums,report:full.filename,scatter:short.filename};
}
module.exports={pairReport};
