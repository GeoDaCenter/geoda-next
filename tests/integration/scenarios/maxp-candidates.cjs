// Classic MX370 exported by area_num_1, plus the winning MaxpRegion
// solution before and after local search in source order (C++ final IDs + 1).
const legacy='66633666773333737773663677367312222222222244444454445441111151511555515151576';
const initial='11111511152222727775255257724752415755333334533533344462644666664415646464757';
const final='11111211152222727775255257725752611751333336534233343366664646644445646464757';
const cppCosts=[
  127.3225228543338,134.93612166349538,130.95352020747092,136.08056419758825,
  135.47779093975592,134.0038282103797,135.3020782283207,131.99785016670594,
  132.80205993960962,146.22200564949173,143.48491658195354,145.2611482510395,
  139.22844179920196,151.39150027744734,146.43868245536095,151.48953635396822,
  136.80920722363024,140.6839094280416,153.3919740633625,119.70237571215092,
  148.88767854263887,148.36214502447152,138.4302685570346,141.3907024197673,
  149.1360521450922,146.77637106623354,138.80734546399128,159.6089559452962,
  159.75056880532918,154.40524809509708,129.43813761657128,151.93356507529842,
  121.41094606734738,165.5685581644121
];
async function maxpCandidates({toolbar,menu,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const weights=args=>call('geoda_weights',{epoch,...args});
  await weights({action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  await weights({action:'create',kind:'inclusive',matrices:['K4'],name:'Chicago370'});
  const {view}=await call('geoda_view_open',{epoch,kind:'maxp',seed:123456789,weights:'active',
    fields:['TOT_POP','WHITE','UNEMP'],minRegionSize:10,constructionAttempts:99,inspectGrowth:true});
  const {id,summary:s}=view;
  const page=opts=>call('geoda_cluster_rows',{epoch,id,...opts});
  if(s.finalists!==34||s.constructions!==99||s.winningFinalist!==1+cppCosts.indexOf(Math.min(...cppCosts))||s.winningIndex!==s.winningFinalist-1||
     Math.abs(s.withinSS-119.70237571215092)>1e-8)throw Error(JSON.stringify(s));
  const best=await page({finalist:s.winningFinalist});
  const table=await call('geoda_table_read',{epoch,fields:['area_num_1'],limit:100});
  const code=new Map(table.rows.map(r=>[r.key,Number(legacy[Number(r.values[0])-1])]));
  if(best.rows.length!==77||best.rows.some(r=>r.cluster!==code.get(r.key))||
     best.rows.map(r=>r.beforeSearch).join('')!==initial||best.rows.map(r=>r.afterSearch).join('')!==final||
     best.seed!==123456839||best.searchSeed!==123456944||Math.abs(best.initialSS-155.31065080689694)>1e-8||
     Math.abs(best.withinSS-s.withinSS)>1e-8)throw Error(JSON.stringify(best).slice(0,420));
  const first=await page({finalist:1,category:7,offset:2,limit:4});
  if(first.matches!==10||first.rows.length!==4||first.rows.some(r=>r.cluster!==7)||
     Math.abs(first.withinSS-127.3225228543338)>1e-8)throw Error(JSON.stringify(first));
  if(await page({finalist:35}).then(()=>true,()=>false))throw Error('Invalid finalist');
  for(let i=1;i<cppCosts.length;i++){
    if(i+1===s.winningFinalist)continue;
    const cost=(await page({finalist:i+1,limit:1})).withinSS;
    if(!(Math.abs(cost-cppCosts[i])<1e-8))throw Error('Candidate '+(i+1)+' cost '+cost+' vs '+cppCosts[i]);
  }
  const moved=best.rows.filter(r=>r.reassigned).length;
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=maxp] '+s);
    for(let i=0;i<320&&!q('[data-maxp-moved]');i++)await new Promise(r=>setTimeout(r,25));
    const freq=[...document.querySelectorAll('[data-growth-p]')].map(el=>el.dataset.frequency);
    const n=Number(q('[data-maxp-moved]').dataset.maxpMoved);
    const select=q('[data-pick-finalist]');
    if(select.value!=='19'||freq.join()!=='10,55,34')throw Error(JSON.stringify(freq));
    select.value='0';select.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(!q('[data-finalist-index="0"]'))throw Error('Inspect finalist');
    q('[data-pick-best]').click();
    await new Promise(requestAnimationFrame);
    const bar=q('[data-record-pages]');
    const [prev,next]=bar.querySelectorAll('button');
    const labels=[bar.querySelector('strong'),prev,next].map(b=>b.innerText).join('|');
    if(labels!==(window.study?'区域|上一页|下一页':'Region|Previous page|Next page'))throw Error(labels);
    next.click();
    await new Promise(requestAnimationFrame);
    if(!next.disabled||document.querySelectorAll('.alist [data-record]').length!==17)throw Error('Last records');
    prev.click();
    await new Promise(requestAnimationFrame);
    if(!prev.disabled||document.querySelectorAll('.alist [data-record]').length!==60)throw Error('First records');
    q('[data-pick-best]').scrollIntoView({block:'center'});
    return n;
  },'maxpCandidates370');
  if(moved!==ui)throw Error('Moved '+moved+' vs '+ui);
  if(capture)await capture('winner','[data-finalist-index="19"]');
  return {winner:best.finalist,moved,seed:best.seed,rows:best.rows.length,withinSS:best.withinSS,counts:s.counts};
}
module.exports={maxpCandidates};
