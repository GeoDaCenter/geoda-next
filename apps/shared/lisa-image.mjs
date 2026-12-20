// The same projected paths, classes and current selection drive the panel,
// clipboard, file download and MCP PNG. No screen capture or external tiles.
const panels=new Map();
const key=(id,type)=>id+'|'+type;
export function registerLisaMap(id,type,panel){
  const k=key(id,type);
  panels.set(k,panel);
  return ()=>{if(panels.get(k)===panel)panels.delete(k)};
}
export function lisaTitle(type,result,override){
  const weights=result.name==='@rook'?'Rook':result.name||'Queen';
  return 'LISA '+(type==='cluster'?'Cluster':'Significance')+' Map · '+result.fields.join(', ')+' · '+(override||weights);
}
export function mapStatus(panel){
  const {keys,selected,result,view}=panel;
  return '#obs='+keys.length+'   ·   '+selected.length+' selected   ·   p ≤ '+Number(view.cutoff.toPrecision(6))+
    '   ·   '+result.permutations+' permutations';
}
function draw(panel,type){
  const {geo,selected,result,view,status}=panel;
  const legend=view.legends[type],active=new Set(selected);
  const palette=new Map(legend.map(row=>[row.i,row.color]));
  const canvas=document.createElement('canvas');
  canvas.width=1600;canvas.height=900;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,800,450);
  ctx.fillStyle='#16334d';ctx.font='bold 16px sans-serif';
  ctx.fillText(lisaTitle(type,result,panel.weightsLabel),16,26,768);
  ctx.fillStyle='#d6e0e7';ctx.fillRect(0,40,800,1);ctx.fillRect(194,41,1,375);
  ctx.font='13px sans-serif';
  legend.forEach(({color,label,n},i)=>{
    const y=60+i*28;
    ctx.fillStyle=color;ctx.fillRect(15,y,17,14);
    ctx.strokeStyle='#0003';ctx.strokeRect(15,y,17,14);
    ctx.fillStyle='#20384a';ctx.fillText(label+' ('+n+')',40,y+12,148);
  });
  ctx.save();ctx.translate(205,45);
  geo.paths.forEach((path,i)=>{
    if(!path)return;
    const marked=active.has(i),shape=new Path2D(path);
    ctx.globalAlpha=active.size&&!marked ? .43 : 1;
    ctx.fillStyle=palette.get(view[type][i]);
    ctx.fill(shape,'evenodd');
    ctx.strokeStyle=marked?'#ff7319':'#929ca3';
    ctx.lineWidth=marked?2:.45;
    ctx.stroke(shape);
  });
  ctx.restore();
  if(status){
    ctx.fillStyle='#f1f5f8';ctx.fillRect(0,418,800,32);
    ctx.fillStyle='#30485b';ctx.fillText(mapStatus(panel),15,439);
  }
  return canvas;
}
export function lisaPng(panel,type){
  return new Promise((resolve,reject)=>draw(panel,type).toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode PNG.'))));
}

export async function readLisaMap({id,map,output,page,category}){
  const panel=panels.get(key(id,map));
  if(!panel)throw Error('Closed or hidden Local Moran map. Show a single analysis without facets.');
  const {view,keys,result,selected}=panel;
  const legend=view.legends[map];
  const meta={legend,fields:result.fields,cutoff:view.cutoff,permutations:result.permutations,
    seed:result.seed,ranges:result.ranges,selected:selected.length,total:keys.length};
  if(output==='png'){
    if(page!==undefined||category!==undefined)throw Error('Invalid row options for PNG');
    return {...meta,mimeType:'image/png',width:1600,height:900,base64:draw(panel,map).toDataURL().split(',')[1]};
  }
  if(category!==undefined&&!legend.some(row=>row.i===category))throw Error('Unknown legend category');
  const slots=keys.flatMap((_,i)=>category===undefined||view[map][i]===category?[i]:[]);
  const pages=Math.max(1,Math.ceil(slots.length/100));
  page??=0;
  if(page>=pages)throw Error('Invalid result page');
  const marked=new Set(selected);
  return {...meta,page,pages,matches:slots.length,rows:slots.slice(page*100,page*100+100).map(i=>({
    key:keys[i],category:view[map][i],local:result.local[i],p:result.p[i],selected:marked.has(i)
  }))};
}

export async function exportLisaMap(panel,type,action,epoch){
  const png=lisaPng(panel,type);
  if(action==='copy'&&!window.study?.copyImage){
    if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('Clipboard unavailable. Use Save Image As.');
    return navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
  }
  const image=await png;
  const name='LISA '+(type==='cluster'?'Cluster':'Significance')+' Map';
  if(window.study?.saveLisa){
    const bytes=new Uint8Array(await image.arrayBuffer());
    return action==='copy'?window.study.copyImage(bytes):window.study.saveLisa({bytes,epoch,name,extension:'png'});
  }
  const link=document.createElement('a');
  link.download=name+'.png';link.href=URL.createObjectURL(image);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
