async function menuLanguage({toolbar,drive,menu,menuItems,call}){
  const check=(ok,value)=>{if(!ok)throw Error(JSON.stringify(value))};
  async function apply(page,code){
    const result=await drive(page,async step=>{
      const el=document.querySelector('#pref-language');
      el.value=step.split(':')[1];
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      document.querySelector('#pref-apply').click();
      await new Promise(requestAnimationFrame);
      const panel=document.querySelector('.pref128');
      return {count:el.options.length,saved:localStorage.getItem('geoda-next.language'),
        lang:document.documentElement.lang,overflow:panel.scrollWidth-panel.clientWidth,
        fillsWindow:panel.clientWidth>=Math.min(360,innerWidth-40)};
    },'menuLanguage478:'+code);
    check(result.count===6&&result.saved===code&&result.lang===code&&result.fillsWindow&&result.overflow<=1,result);
  }
  // Preferences must work without a sample, project, native map or selection.
  for(let i=0;i<250;i++){
    if(await toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')))break;
    await new Promise(r=>setTimeout(r,20));
  }
  check((await call('geoda_workspace_state',{})).empty,'Expected an empty workspace');
  if(menuItems)check(menuItems(['preferences'])[0][2],'Preferences disabled on startup');
  await menu('File','preferences');
  for(const code of ['zh','es','ru','pt','en','fr'])await apply('preferences',code);
  await drive('preferences',()=>document.querySelector('.pref128 [type=submit]').click(),'menuLanguage478');
  for(let i=0;i<150;i++){
    if(await toolbar(()=>document.documentElement.lang==='fr'&&!document.querySelector('.pref128'))&&
        (!menuItems||menuItems(['preferences'])[0][1]==='Préférences…'))break;
    await new Promise(r=>setTimeout(r,20));
  }
  check(await toolbar(()=>document.documentElement.lang==='fr'&&
    document.querySelector('[data-tool=TABLE]').disabled&&document.querySelector('[data-tool=OPEN]').title==='Ouvrir'),
    'Switching on startup must update the toolbar without enabling data commands');
  if(menuItems)check(menuItems(['preferences'])[0][1]==='Préférences…','Native menu language');
  else check(await toolbar(()=>document.querySelector('.empty-project h2').textContent==='Aucun projet ouvert'&&
    !document.querySelector('.preferences-dialog')),'Empty home language or close failed');
  check((await call('geoda_workspace_state',{})).empty,'Preferences opened a project');
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const read=()=>call('geoda_table_read',{epoch,fields:['ppov_10'],limit:2});
  const first=await read();
  await menu('File','preferences');
  const saved=await drive('study',()=>document.querySelector('#pref-language').value,'menuLanguage478');
  check(saved==='fr','Preferences lost the language when opening data');
  const snapshots=[];
  for(const [code,file,create,expected,prefs] of [
    ['zh','文件','新建','散点图矩阵','偏好设置…'],
    ['es','Archivo','Nuevo','Matriz de diagramas de dispersión','Preferencias…'],
    ['fr','Fichier','Nouveau','Matrice de nuages de points','Préférences…'],
    ['ru','Файл','Создать','Матрица диаграмм рассеяния','Настройки…'],
    ['pt','Ficheiro','Novo','Matriz de gráficos de dispersão','Preferências…'],
    ['en','File','New','Scatter Plot Matrix','Preferences…'],
  ]){
    await apply('study',code);
    let icons,labels;
    for(let i=0;i<120;i++){
      icons=await toolbar(()=>[...document.querySelectorAll('[data-classic] [data-tool]')].map(b=>[b.dataset.tool,b.title,b.ariaLabel]));
      if(icons.find(([id])=>id==='matrix')?.[1]===expected)break;
      await new Promise(r=>setTimeout(r,24));
    }
    check(icons.length===25&&icons.every(([,a,b])=>a&&a===b)&&icons[13][1]===expected,icons);
    if(menuItems){
      for(let i=0;i<120;i++){
        labels=menuItems(['section-File','file-new','section-Explore','matrix','timePlayer','edit-category','map-custom','preferences']);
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
    check(labels[0][1]===file&&labels[1][1]===create&&labels[3][1]===expected&&
      !labels[4][2]&&labels[5][2]&&labels[7][1]===prefs,labels);
    snapshots.push({code,labels,icons:icons.length});
  }
  check(JSON.stringify(first.rows)===JSON.stringify((await read()).rows),first);
  return {epoch,snapshots,fields:['ppov_10']};
}
module.exports={menuLanguage};
