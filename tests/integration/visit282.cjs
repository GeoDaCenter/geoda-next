async function validationExport({toolbar,call,drive,menu,capture}){
  const epoch=await require('./visit145.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const spec={epoch,kind:'validity22',fields:[],originIndicator:'field:micro_code',targetIndicator:'',epsg:32724,inspectConnectivity:true};
  const {view}=await call('geoda_view_open',spec);
  const read=async id=>call('geoda_validation_report',{epoch,id});
  const {text}=await read(view.id);
  if(!text.includes('23001')||!text.includes('32724')||!text.includes(menu?'米和平方米':'Metres and square metres'))throw Error(text.slice(-380));
  const content=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-validation-summary] '+s);
    for(let i=0;i<260&&!q('summary');i++)await new Promise(r=>setTimeout(r,20));
    q('summary').click();
    const area=q('textarea');
    const point=document.querySelector('[data-connect-map] [data-slot]');
    if(!point||!/^#[a-f0-9]{6}$/i.test(point.getAttribute('fill')))throw Error('Map missing');
    const buttons=document.querySelectorAll('[data-validation-summary] button');
    const click=HTMLAnchorElement.prototype.click,create=URL.createObjectURL;
    const original=Object.getOwnPropertyDescriptor(navigator,'clipboard');
    let blob,url,download,copy;
    try{
      URL.createObjectURL=function(value){blob=value;return url=create.call(URL,value)};
      HTMLAnchorElement.prototype.click=function(){download=this.href===url&&this.download};
      buttons[0].click();
      if(download!=='Spatial-Validation.txt'||await blob.text()!==area.value)throw Error('File differs');
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{copy=t}}});
      area.setSelectionRange(0,15);
      buttons[1].click();
      if(copy!==area.value.slice(0,15))throw Error('Copy selection');
      area.setSelectionRange(0,0);
      buttons[1].click();
      if(copy!==area.value)throw Error('Copy whole');
    }finally{
      HTMLAnchorElement.prototype.click=click;URL.createObjectURL=create;
      if(original)Object.defineProperty(navigator,'clipboard',original);else delete navigator.clipboard;
    }
    return copy;
  },'validationExport282');
  if(content!==text)throw Error('Clipboard payload differs');
  if(capture)await capture('export','[data-validation-summary]');
  const {view:second}=await call('geoda_view_open',{...spec,originIndicator:'field:zika_d',inspectConnectivity:false});
  if((await read(second.id)).total!==1||(await read(view.id)).text!==text)throw Error('Reports leaked between windows');
  return {windows:2,bytes:new TextEncoder().encode(text).length,groups:view.summary.ids.length};
}
module.exports={validationExport};
