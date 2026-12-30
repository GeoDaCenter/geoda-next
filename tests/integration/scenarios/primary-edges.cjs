async function primaryEdges({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_map_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const style=categoryOutlines=>call('geoda_map_legend',{categoryOutlines});
  const initial=await state();
  const chosen='#164fc5';
  const count=await toolbar(()=>+document.querySelectorAll('[data-legend-item]')[2]?.dataset.count);
  if(!count||initial.classes<3)throw Error('No third class '+initial.field);
  for(const invalid of [['blue'],initial.legend.colors.concat('')]){
    let rejected=false;
    try{await style(invalid)}catch{rejected=true}
    if(!rejected)throw Error('Bad outline accepted');
  }
  await style(['','',chosen]);
  const read=async()=>wait(async()=>{
    const s=await state();
    return s.legend.categoryOutlines?.[2]===chosen&&s;
  });
  const changed=await read();
  if(String(initial.colors)!==String(changed.colors))throw Error('Changed fill');
  if(!menu){
    await toolbar(async()=>{
      const q=s=>document.querySelector(s);
      document.querySelectorAll('[data-legend-item]')[2].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await new Promise(requestAnimationFrame);
      const picker=q('#legend-category-outline');
      if(picker.value!=='#164fc5'||q('#legend-inherit').disabled)throw Error('Missing class edit');
      q('#legend-inherit').click();
      await new Promise(requestAnimationFrame);
      if(!q('#legend-inherit').disabled)throw Error('Inherit');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(picker),'value').set.call(picker,'#164fc5');
      picker.dispatchEvent(new Event('input',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      q('#legend-apply').click();
    });
  }
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await read();
  if(restored.epoch===epoch||!restored.legend.outlines)throw Error('Missing restored outline');
  await toolbar(()=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'saveImage'})));
  const preview=await drive('image',async()=>{
    const q=s=>document.querySelector(s);
    for(let i=0;i<300&&!q('#map-image-art');i++)await new Promise(r=>setTimeout(r,25));
    const read=async s=>{
      const img=q(s);
      await img.decode();
      const xml=decodeURIComponent(img.src.split(',').slice(1).join(','));
      const root=new DOMParser().parseFromString(xml,'image/svg+xml');
      if(root.querySelector('parsererror'))throw Error('Invalid export');
      return root.querySelectorAll('[stroke="#164fc5"]').length;
    };
    return [await read('#map-image-art'),await read('#map-image-legend img')];
  },'primaryEdges351');
  if(preview[0]!==count||preview[1]!==1)throw Error('Wrong SVG outline '+preview+' expected '+count);
  if(capture)await capture('image','#map-image-art');
  await drive('image',()=>document.querySelector('#map-image-close').click(),'primaryEdges351');
  await style([]);
  if((await state()).legend.categoryOutlines?.length)throw Error('Reset failed');
  return {field:initial.field,classes:initial.classes,count,preview};
}
module.exports={primaryEdges};
