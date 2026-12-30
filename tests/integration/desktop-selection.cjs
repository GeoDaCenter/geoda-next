const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {Menu}=require('electron');
const {selectionAction,exerciseSelection}=require('./drive-selection.cjs');
const {selectionDate}=require('./carjackings.cjs');
module.exports=async function desktop({features,check,js,getState,getTable,getToolbar,until,errors,evidence,saveFile,saved}){
  const out=process.env.GEODA_RESULTS;
  const links={};
  const run=fn=>(...args)=>js('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  const drive=run(selectionAction);
  const capture=async label=>{
    const visible = await js(`(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const el=document.querySelector('#selection-tool');
      const action=el.querySelector('button[type=submit],#selection-apply');
      const box=el.getBoundingClientRect(), rect=action.getBoundingClientRect();
      const bottom=el.parentElement.getBoundingClientRect().bottom;
      return Math.abs(box.bottom-bottom)<2 && rect.bottom<=box.bottom &&
        document.elementFromPoint(rect.x+10,rect.y+10)===action &&
        el.querySelector('.selection-title span').innerText;
    })()`);
    assert(visible,'selection dialog clipped or obscured');
    if(label==='november') assert.match(visible,/^207 of 1,412/);
    const image=await getTable().webContents.capturePage();
    fs.writeFileSync(path.join(out,'data16-'+label+'.png'),image.toPNG());
  };
  const calculator=await run(require('./field-calculator.cjs').driveFieldCalculator)();
  const report=await exerciseSelection({drive,features,capture,async verify(label,keys,operation) {
    await check(label,keys,operation);
    const {keys:ids,bins}=evidence.at(-1);
    links[label]={keys:ids.slice().sort(),bins};
  }});
  saveFile(path.join(out,'native16.gdan'));
  await until(()=>saved.length||errors.length,'subset');
  const menu=Menu.getApplicationMenu();
  const table=menu.items.find(i=>i.label==='Table').submenu;
  const connect=require('./textbook-samples.cjs').chooseTextbookSample;
  await getToolbar().webContents.executeJavaScript('document.querySelector("#OPEN").click()');
  const toolbar=(await require('./source-window.mts').sourceReady(until)).webContents;
  const catalog=await toolbar.executeJavaScript('('+connect.toString()+')("Carjackings", false)');
  const image=await toolbar.capturePage();
  fs.writeFileSync(path.join(out,'connect17.png'),image.toPNG());
  await toolbar.executeJavaScript('document.querySelector("[data-sample=Carjackings]").click()');
  await until(()=>getState().rows===1412,'Chicago Carjackings');
  await until(()=>js('document.querySelector("tbody")?.dataset.epoch') .then(x=>x===getState().epoch),'table');
  table.getMenuItemById('table-calculate').click();
  await run(selectionDate)('Month');
  table.getMenuItemById('table-tool').click();
  await drive('range',{mode:'new',column:'Month',min:'11',max:'11'});
  await until(()=>getState().selected===207,'November 2020');
  const {keys,bins,drawn}=evidence.at(-1);
  assert.equal(drawn,3);
  assert.equal(keys.length,207);
  assert.deepEqual(errors,[]);
  await until(()=>js("document.querySelector('.selection-title span')?.textContent.startsWith('207 of')"),'selected total');
  await capture('november');
  const grid=await run(require('./table-columns.cjs').exerciseTableColumns)();
  fs.writeFileSync(path.join(out,'native-ui17.json'),JSON.stringify({passed:true,catalog,calculator,grid},null,2)+'\n');
  fs.writeFileSync(path.join(out,'native-selection16.json'),JSON.stringify({passed:true,report,links,
    november:{keys:keys.sort(),bins}},null,2)+'\n');
  console.log('PASS Table > Selection Tool, 207 Chicago incidents');
};
