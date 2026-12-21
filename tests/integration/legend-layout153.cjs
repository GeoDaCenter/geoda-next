// Run with electron tests/integration/legend-layout153.cjs <local Web preview URL> [capture directory].
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const [, , url, out]=process.argv;
app.setPath('userData',fs.mkdtempSync(path.join(require('node:os').tmpdir(),'geoda-legend-')));

async function exercise(){
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const find=selector=>document.querySelector(selector);
  async function ready(check,name){
    for(let i=0;i<250;i++){
      const value=check();
      if(value)return value;
      await pause(30);
    }
    throw Error('Timeout '+name+' '+document.body.innerText.slice(-350));
  }
  (await ready(()=>find('[data-tool=OPEN]:enabled'),'Open')).click();
  (await ready(()=>find('[data-sample=Carjackings]'),'sample')).click();
  const dock=await ready(()=>find('.map-window .legend-dock'),'legend');
  const plot=dock.parentElement.querySelector('.plot.map');
  const edge=dock.querySelector('[role=separator]');
  await ready(()=>plot.fit&&edge,'projection');
  await document.fonts.ready;
  await pause(200);
  function layout(){
    const rows=[...dock.querySelectorAll('[data-legend-item]')];
    return {
      width:dock.offsetWidth, plot:[plot.offsetLeft,plot.offsetWidth,...plot.fit],
      rows:rows.map(b=>{
        const label=b.querySelector('.gda-class-label');
        const range=document.createRange();
        range.selectNodeContents(label);
        if(range.getClientRects().length!==1||label.scrollWidth>label.clientWidth+1||b.scrollWidth>b.clientWidth+1)
          throw Error('Broken legend row '+b.innerText+' width '+b.clientWidth);
        return [b.offsetTop,b.offsetHeight];
      })
    };
  }
  const pointer=(node,type,x,y)=>node.dispatchEvent(new PointerEvent('pointer'+type,{
    bubbles:true,pointerId:3,button:0,buttons:type==='up'?0:1,clientX:x,clientY:y}));
  const before=layout(), r=plot.getBoundingClientRect();
  const cx=r.left+r.width/2,cy=r.top+r.height/2,[w,h]=plot.fit;
  pointer(plot,'down',cx-.24*w,cy-.265*h);
  pointer(plot,'move',cx+.185*w,cy+.024*h);
  pointer(plot,'up',cx+.185*w,cy+.024*h);
  await ready(()=>dock.querySelector('[data-highlight=true] [data-ties]'),'selected ties');
  await pause(120);
  const selected=layout();
  const counts=()=>[...dock.querySelectorAll('.gda-class-total')].map(el=>el.textContent);
  const original=counts();
  const box=edge.getBoundingClientRect();
  pointer(edge,'down',box.x+3,box.y+60);
  pointer(edge,'move',box.x+123,box.y+60);
  await pause(60);
  pointer(edge,'up',box.x+123,box.y+60);
  await pause(260);
  const wide=layout(), after=counts();
  if(!find('.legend-resize'))throw Error('Lost separator');
  edge.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
  await ready(()=>dock.offsetWidth===before.width,'automatic width');
  await pause(120);
  return {before,selected,wide,original,after,reset:layout(),ties:[...dock.querySelectorAll('[data-ties]')].map(n=>n.dataset.ties)};
}
app.whenReady().then(async()=>{
  const win=new BrowserWindow({width:784,height:858,useContentSize:true,show:false,webPreferences:{backgroundThrottling:false}});
  await win.loadURL(url);
  const wc=win.webContents;
  const result=await wc.executeJavaScript('('+exercise.toString()+')()');
  console.log(JSON.stringify(result));
  if(out)fs.writeFileSync(path.join(out,'web.png'),(await wc.capturePage()).toPNG());
  assert.deepEqual(result.ties,['46','12']);
  assert.deepEqual(result.before,result.selected);
  assert.deepEqual(result.original,result.after);
  assert.equal(result.wide.width,result.before.width+120);
  assert.deepEqual(result.reset,result.before);
  app.quit();
}).catch(e=>{console.error(e);app.exit(1)});
