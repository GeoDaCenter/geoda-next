const {axes19}=require('./visit19.cjs');
const {action16}=require('./drive-selection16.cjs');
const {exerciseTimeEditor20,exerciseTimePlayer20,exerciseTimeBox20,exerciseTimeScatter20}=require('./time20.cjs');
const {exerciseSpatial21,exerciseRegional21}=require('./regional21-ui.cjs');

async function groupedAverages(){
  const root=()=>document.querySelector('[data-study=averages]');
  const q=s=>root()?.querySelector(s);
  const numbers=()=>JSON.parse(root()?.dataset.numbers||'null');
  async function wait(fn){
    for(let i=0;i<500;i++){
      if(fn())return;
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Group comparison '+fn+' '+root()?.innerText.slice(-250));
  }
  async function set(label,value){
    const el=q('select[aria-label="'+label+'"]');
    el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('.avg20[aria-busy=false]')&&el.value===value);
  }
  await wait(()=>q('option[value="time:p_PHA"]')&&q('.avg20[aria-busy=false]'));
  await set('Averages variable','time:p_PHA');
  await wait(()=>numbers()?.periods.length===3);
  const means=numbers().periods.map(p=>[p.selected,p.unselected].map(g=>+g.mean.toFixed(2)));
  await set('Period 2','2');
  await wait(()=>numbers()?.interaction?.n===1140);
  q('.av-primary').click();
  await wait(()=>q('[data-term=INTERACT]'));
  return {means,interaction:+q('[data-term=INTERACT] td').textContent,r2:+numbers().interaction.r2.toFixed(6)};
}
async function visit21(h){
  const r={passed:true};
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  r.time=await h.study(exerciseTimeEditor20);
  await h.capture('editor');
  await h.close();
  await h.open('timePlayer','Time');
  r.play=[];
  for(const i of [1,2,0])r.play.push(await h.study(exerciseTimePlayer20,i));
  await h.capture('player');
  await h.close();
  await h.open('box','Explore');
  r.box=await h.study(exerciseTimeBox20);
  r.outliers=await h.selected(22);
  await h.capture('periods');
  await h.close();
  await h.open('SCATTER','Explore');
  r.scatter=await h.study(exerciseTimeScatter20);
  await h.capture('lagged');
  await h.close();
  await h.table(action16,'button');
  await h.table(action16,'range',{mode:'new',column:'ALTID',min:'1807',max:'2616'});
  r.treated=await h.selected(190);
  await h.open('averages','Explore');
  r.policy=await h.study(groupedAverages);
  await h.capture('policy');
  await h.close();
  await h.load('Ceara',184);
  // Default acu_mic_4q omits 65 municipalities from the histogram.
  await h.toolbar(axes19);
  await h.open('scmeans','Clusters');
  r.spatial=await h.study(exerciseSpatial21);
  r.changed=await h.selected(114);
  await h.capture('spatial');
  await h.close();
  await h.open('skater','Clusters');
  r.regional=await h.study(exerciseRegional21);
  r.members=await h.selected(43);
  await h.capture('regional');
  await h.close();
  return r;
}
module.exports={visit21};
