async function menuLanguage({toolbar,drive,menu,menuItems,call}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const read=()=>call('geoda_table_read',{epoch,fields:['ppov_10'],limit:2});
  const first=await read();
  const check=(ok,value)=>{if(!ok)throw Error(JSON.stringify(value))};
  await menu('File','preferences');
  const snapshots=[];
  for(const code of ['zh','en']){
    const action=code==='zh'?async()=>{
      const q=s=>document.querySelector(s);
      const el=q('#pref-language');
      el.value='zh';el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      q('#pref-apply').click();
    }:async()=>{
      const el=document.querySelector('#pref-language');
      el.value='en';el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      document.querySelector('#pref-apply').click();
    };
    await drive('study',action,'menuLanguage478');
    const zh=code==='zh',expected=zh?'散点图矩阵':'Scatter Plot Matrix';
    let icons,labels;
    for(let i=0;i<120;i++){
      icons=await toolbar(()=>[...document.querySelectorAll('[data-classic] [data-tool]')].map(b=>[b.dataset.tool,b.title,b.ariaLabel]));
      if(icons.find(([id])=>id==='matrix')?.[1]===expected)break;
      await new Promise(r=>setTimeout(r,24));
    }
    check(icons.length===25&&icons.every(([,a,b])=>a&&a===b)&&icons[13][1]===expected,icons);
    if(menuItems){
      for(let i=0;i<120;i++){
        labels=menuItems(['section-File','file-new','section-Explore','matrix','timePlayer','edit-category','section-Map','preferences']);
        if(labels[3][1]===expected)break;
        await new Promise(r=>setTimeout(r,20));
      }
    }else{
      labels=await toolbar(async()=>{
        const result=[];
        for(const [name,id] of [['File','file-new'],['Explore','matrix'],['Time','timePlayer'],['Edit','edit-category'],['Map','map-custom'],['File','preferences']]){
          const b=document.querySelector('[data-menu="'+name+'"]');
          if(['File','Explore'].includes(name)&&id!=='preferences')result.push([name,b.textContent.split(' ▾')[0],!b.disabled]);
          b.click();await new Promise(requestAnimationFrame);
          const el=document.querySelector('[data-command="'+id+'"]');
          result.push([id,el.textContent,!el.disabled]);
          b.click();await new Promise(requestAnimationFrame);
        }
        return result;
      });
    }
    check(labels[0][1]===(zh?'文件':'File')&&labels[1][1]===(zh?'新建':'New')&&labels[3][1]===expected&&
      !labels[4][2]&&labels[5][2]&&labels[7][1]===(zh?'偏好设置…':'Preferences…'),labels);
    snapshots.push({code,labels,icons:icons.length});
  }
  check(JSON.stringify(first.rows)===JSON.stringify((await read()).rows),first);
  return {epoch,snapshots,fields:['ppov_10']};
}
module.exports={menuLanguage};
