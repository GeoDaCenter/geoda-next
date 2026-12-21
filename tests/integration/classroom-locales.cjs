// Exercise the built offline page under its real file CSP and isolated storage.
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(require('node:os').tmpdir(),'geo-lessons-')));
app.whenReady().then(async()=>{
  const w=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false}});
  const wc=w.webContents;
  const read=fn=>wc.executeJavaScript('('+fn.toString()+')()');
  await w.loadFile(path.resolve('dist/classroom.html'),{query:{lang:'en'}});
  const report=await read(async()=>{
    const q=s=>document.querySelector(s);
    let lessons=0;
    const issues=[];
    const data=JSON.parse(q('#cases').textContent);
    for(const c of data){
      location.hash=c.id;
      for(let i=0;i<100&&q('#list [aria-current]')?.hash!=='#'+c.id;i++)await new Promise(r=>setTimeout(r,15));
      const buttons=document.querySelectorAll('#textbook button');
      if(buttons.length!==c.book.exercises.length||q('#list [aria-current]')?.hash!=='#'+c.id)throw Error(c.id);
      for(const el of buttons)el.click();
      lessons+=buttons.length;
      const untranslated=q('main').textContent.match(/\p{Script=Han}+/gu);
      if(untranslated)issues.push([c.id,untranslated]);
    }
    if(issues.length||lessons!==161)throw Error(JSON.stringify(issues));
    q('#complete').click();
    return {chapters:data.length,lessons};
  });
  const loaded=new Promise(resolve=>wc.once('did-finish-load',resolve));
  await read(()=>{const el=document.querySelector('#language');el.value='zh';el.dispatchEvent(new Event('change'))});
  await loaded;
  if(!await read(()=>document.documentElement.lang==='zh'&&location.hash==='#2.12'&&
      document.querySelector('#complete').getAttribute('aria-pressed')==='true'&&document.querySelector('h1').textContent==='外部一致性'))
    throw Error('Switch lost chapter or completion status');
  console.log('PASS bilingual classroom',report);
  app.quit();
}).catch(e=>{console.error(e);app.exit(1)});
