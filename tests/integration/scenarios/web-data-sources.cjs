// No external requests. A real renderer worker rejects a non-HTTPS source.
// For the success paths only, the test worker replaces fetch with textbook
// bytes and invokes the unchanged source-request-worker.js implementation.
async function driveWebSource(step,text){
  const q=s=>document.querySelector(s);
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(rule,negative=false){
    for(let i=0;i<750;i++){
      if(!negative&&q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
      if(rule())return;
      await pause();
    }
    throw Error(step+' '+rule+' '+document.body.innerText.slice(0,265));
  }
  async function click(s,negative=false){
    await wait(()=>q(s)&&!q(s).disabled,negative);
    q(s).scrollIntoView({block:'nearest'});
    q(s).click();await pause();
  }
  async function set(s,value){
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await pause();
  }
  if(step==='invalid'){

    await click('[data-source=Web]');
    await set('#source53-url','file://invalid');
    await click('#source53-read',true);
    await wait(()=>q('#source53-error')?.textContent.includes('HTTPS URL'),true);
    if(!q('#connect-open').disabled)throw Error('Unsafe URL accepted');
    await set('#source53-url','');
    return 'blocked';
  }
  if(step==='point'||step==='wfs'){
    const wfs=step==='wfs';
    if(wfs){
      await click('[data-source=Web]');
      await set('#source53-type','wfs');
    }
    const Original=window.Worker;
    let workers=0;
    window.Worker=class extends Original{
      constructor(url,opts){
        if(opts?.name!=='geoda-public-source'){
          super(url,opts);return;
        }
        super(location.protocol==='file:'?'../../dist/source-transport.js':'./source-transport.js',opts);
        workers++;
        super.postMessage({fixture:text});
      }
    };
    try{
      await set('#source53-url','https://textbook.example/'+(wfs?'wfs':'prim.geojson'));
      let layers=[];
      if(wfs){
        await click('#source53-list');
        await wait(()=>q('#source53-layer')?.options?.length===2);
        layers=Array.from(q('#source53-layer').options,o=>o.value);
        await set('#source53-layer','geo:cca');
      }
      await click('#source53-read');
      await wait(()=>q('#source53-summary')&&q('#connect-open:enabled'));
      return {count:+q('#source53-summary').dataset.count,layers,workers};
    } finally{window.Worker=Original;}
  }
  if(step==='open'){
    if(window.geo?.action){q('#connect-open').click();return}
    await click('#connect-open');
    await wait(()=>!q('#connect-source')&&q('#layer-active')?.title.includes(text+' observations'));
    return;
  }
  if(step==='table'){
    const sel='tbody tr[data-key="'+text+'"]';
    const field=text==='35'?'TOT_POP':'X';
    await wait(()=>q(sel)&&q('[data-column="'+field+'"]')&&q(sel).closest('table').ariaBusy==='false');
    const col=Array.from(document.querySelectorAll('[data-column]')).findIndex(th=>th.dataset.column===field);
    const value=+q(sel).cells[1+col].title;
    await click(sel+' th');await wait(()=>q(sel).ariaSelected==='true');
    return value;
  }
  throw Error(step);
}

async function visitWebDataSources(h){
  await h.load('ItalyBanks',261);
  const answer={passed:true,transport:'offline fixture',rejected:await h.connect(driveWebSource,'invalid')};
  for(const [type,source,n,key] of [['point','Prim49',9,'1'],['wfs','ChicagoCCA',77,'35']]){
    const sample=await h.fixture(source);
    const result=await h.connect(driveWebSource,type,sample);
    await h.capture(type,'connect');
    await h.connect(driveWebSource,'open',n);
    await h.imported?.(n);
    result.value=await h.table(driveWebSource,'table',key);
    result.keys=await h.selected(1);
    answer[type]=result;
  }
  await h.capture('source');
  return answer;
}
module.exports={visitWebDataSources};
