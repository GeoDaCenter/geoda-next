// Ceará, Quantile Map → 4, acu_mic_4q. The first two classes are empty.
// Keep a mix of valid and undefined observations in the linked selection.
async function visitEmptyQuantiles(h){
  await h.load('Ceara',184);
  await h.toolbar(async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){
        if(f())return;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error('Ceara '+f+' '+q('.gda-legend')?.textContent.slice(-140));
    };
    const legend=()=>q('.gda-legend[data-map-field="acu_mic_4q"]');
    const set=async(name,value,done)=>{
      const el=q('#theme-'+name);
      if(el.value!==value){
        el.value=value;
        el.dispatchEvent(new Event('change',{bubbles:true}));
      }
      await wait(done);
    };
    await wait(()=>q('#theme-field option[value=acu_mic_4q]'));
    // The starter plots must include rows with a missing map attribute.
    await set('x','area_km2',()=>q('#theme-x').value==='area_km2');
    await set('y','code7',()=>q('#theme-y').value==='code7');
    await set('field','acu_mic_4q',legend);
    await set('method','geoquantile',()=>legend()?.dataset.method==='geoquantile');
    await set('k','4',()=>legend()?.dataset.k==='4');
    q('[data-tool=TABLE]').click();
  });
  await h.table(()=>document.querySelector('tbody tr[data-key]').click());
  await h.selected(1);
  await h.table(()=>document.querySelectorAll('tbody tr[data-key]')[32]
    .dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true})));
  const keys=await h.selected(33);
  const classes=await h.toolbar(()=>Array.from(document.querySelectorAll(
    '.gda-legend[data-map-field="acu_mic_4q"] [data-legend-item]'),
    ({dataset:d})=>({count:+d.count,selected:+d.selected,color:d.color})));
  if(classes.map(c=>c.count).join()!=='0,0,93,26,65'||classes.map(c=>c.selected).join()!=='0,0,18,5,10')
    throw Error('Expected classic breaks and linked counts '+JSON.stringify(classes));
  return {classes,keys};
}
module.exports={visitEmptyQuantiles};
