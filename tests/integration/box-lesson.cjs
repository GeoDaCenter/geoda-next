// M9 entry. Share a real chapter 1.05 brush between Electron and Chrome.
// This function also runs inside an isolated Electron renderer.
async function boxAction(action, argument) {
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const root = () => document.querySelector('[data-study="box"]');
  const find = selector => root()?.querySelector(selector);
  const chart = () => find('[data-explore] canvas');
  const numbers = () => JSON.parse(root()?.dataset.numbers || 'null');
  async function wait(test) {
    for(let n=0;n<300;n++) {
      if(test()) return;
      await frame();
    }
    throw Error('Box Plot unavailable for ' + action + ' ' + argument);
  }
  await wait(()=>chart()?.geodaPixels && Number(chart().dataset.visible)===85);
  if(action==='read') {
    await wait(()=>Number(chart().dataset.selected)===argument);
    const {hash,orange} = await chart().geodaPixels();
    if (!(orange>0)) throw Error('Missing box highlight');
    return {hash,orange};
  }
  const set = (select,value) => {
    select.value=String(value);
    select.dispatchEvent(new Event('change',{bubbles:true}));
  };
  if(action==='setup') {
    set(find('[data-field="0"]'),'Donatns');
    await wait(()=>numbers()?.names[0]==='Donatns');
    return numbers().values;
  }
  if(action!=='brush') throw Error('Unexpected exercise');
  const hinge=find('[aria-label="Hinge"]');
  set(hinge,argument);
  await frame();
  await frame();
  if (+hinge.value!==argument) throw Error('Wrong hinge');
  const [min,q1,,q3,max]=numbers().values;
  const upper=q3+argument*(q3-q1);
  const lo=Math.min(min,q1-argument*(q3-q1)), hi=Math.max(max,upper);
  const canvas=chart(), rect=canvas.getBoundingClientRect();
  // Box Plot graph bounds in Explore.jsx. Brush from above the maximum
  // to the computed fence, never inject row numbers or selection state.
  const bottom=27+(hi-upper)/(hi-lo)*(canvas.clientHeight-67);
  for(const [type,x,y] of [['down',1,1],['up',canvas.clientWidth-1,bottom]]) {
    canvas.dispatchEvent(new PointerEvent('pointer'+type,{
      pointerId:17,button:0,bubbles:true,clientX:rect.left+x,clientY:rect.top+y
    }));
  }
  return upper;
}

async function exercise(drive, verify, table) {
  const five=await drive('setup');
  const steps=[];
  for(const [name,hinge,keys] of [
    ['hinge 1.5',1.5,['14','29']],['table 79',null,['79']],['hinge 3',3,['14']]
  ]) {
    let upper;
    await verify(name,keys,async ()=>{
      if (hinge===null) await table();
      else upper=await drive('brush',hinge);
    });
    steps.push({name,keys,upper,...await drive('read',keys.length)});
  }
  if(new Set(steps.map(s=>s.hash)).size!==steps.length) throw Error('Box Plot did not repaint');
  return {passed:true,field:'Donatns',five,steps};
}

module.exports={boxAction,exercise};
