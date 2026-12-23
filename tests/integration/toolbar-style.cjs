// Executed in a browser page or the actual isolated Electron Preferences window.
async function applyIcons(style){
  const q=s=>document.querySelector(s);
  async function wait(test){
    for(let i=0;i<300;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Preferences: '+style+' '+test+' '+q('.pref128')?.innerText);
  }
  await wait(()=>q('.pref128[data-probe=true] input[name=toolbar-icons]'));
  if(q('input[name=toolbar-icons]:checked').value===style)throw Error('Incorrect saved icon style');
  q('input[name=toolbar-icons][value='+style+']').click();
  await wait(()=>q('input[name=toolbar-icons]:checked').value===style);
  q('#pref-apply').click();
  await wait(()=>q('.pref128 [role=status]'));
}
async function inspectIcons(style){
  const nav=document.querySelector('nav[data-classic]');
  for(let i=0;i<300&&nav?.dataset.icons!==style;i++)await new Promise(r=>setTimeout(r,20));
  if(nav?.dataset.icons!==style)throw Error('Toolbar style was not applied: '+style);
  const tools=Array.from(nav.querySelectorAll(':scope > button[data-tool]'));
  const bounds=nav.getBoundingClientRect();
  if(nav.scrollWidth>nav.clientWidth+1)throw Error('Toolbar has hidden horizontal overflow');
  for(const b of nav.querySelectorAll(':scope > button')){
    const r=b.getBoundingClientRect();
    if(r.width<28||r.height<28||r.left<Math.max(0,bounds.left)-.5||r.right>Math.min(innerWidth,bounds.right)+.5||
        r.top<0||r.bottom>innerHeight||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      throw Error('Toolbar button clipped or covered at '+innerWidth+': '+b.id);
  }
  const marks=new Set();
  const layout=tools.map(b=>{
    const art=b.querySelector(style==='classic'?'img':'svg');
    if(!art||art.getBoundingClientRect().width<20||(b.disabled&&b.dataset.tool!=='time')||b.title!==b.ariaLabel)
      throw Error('Missing toolbar icon '+b.title);
    if(style!=='classic'){
      if(style==='classic-hd'&&(!art.hasAttribute('data-classic-hd')||art.querySelector('image')))throw Error('Expected vector '+b.title);
      if(art.dataset.icon!==b.dataset.tool||art.getBBox().width<14||art.getBBox().height<12)
        throw Error('Wrong SVG '+b.title);
      marks.add(art.innerHTML);
    }else marks.add(art.src);
    return [b.dataset.tool,b.title,b.getAttribute('aria-haspopup'),b.offsetLeft,b.offsetWidth,b.offsetHeight];
  });
  if(marks.size!==25)throw Error('Expected 25 distinct icons');
  const groups=tools.filter(b=>b.dataset.divider).map(b=>b.dataset.tool).join();
  if(groups!=='TABLE,MAP,categories,HISTOGRAM,clusters,moran-menu,time,regression')throw Error('XRC groups '+groups);
  return layout;
}
// Probe the actual SVG strokes, including both corners below the sloping grid line.
function inspectMapOutline(){
  const tools=document.querySelectorAll('nav[data-classic] > button[data-tool]');
  const icon=tools[6]?.querySelector('svg[data-classic-hd][data-icon=MAP]');
  if(tools[5]?.dataset.tool!=='weights22'||!icon||icon.getBoundingClientRect().width<20)
    throw Error('Missing Maps and Rates icon after Weights Manager');
  const paths=Array.from(icon.querySelectorAll('path'));
  const check=(x,y)=>{
    if(!paths.some(p=>p.isPointInStroke(new DOMPoint(x,y))))
      throw Error('Open map outline at '+x+', '+y);
  };
  for(let y=4;y<=27.5;y+=.5){check(4,y);check(28,y)}
  for(let x=4;x<=28;x+=.5){check(x,4);check(x,27.5)}
  return icon.getBoundingClientRect().width;
}
module.exports={applyIcons,inspectIcons,inspectMapOutline};
