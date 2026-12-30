// Execute this exact function in both real table documents.
async function action(op, value, input) {
  const q=s=>document.querySelector(s);
  const body=()=>q('tbody[data-sql]');
  const wait=async (predicate,label) => {
    const t=performance.now();
    while (!predicate()) {
      if (performance.now()-t>35000) throw Error(label+' '+q('#sql-status')?.textContent);
      await new Promise(r=>setTimeout(r,20));
    }
  };
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const ready=()=>q('#sql-run') && body()?.closest('table').ariaBusy==='false';
  if (op==='open') {
    await wait(()=>q('#sql-toggle'),'no SQL button');
    q('#sql-toggle').click();
    await wait(()=>q('#sql-editor'),'missing SQL editor');
    return;
  }
  if (op==='close') {
    q('#sql-close').click();
    await wait(()=>q('#sql-toggle') && q('tbody[data-rev]')?.rows.length,'back to Table');
    return;
  }
  if (op==='row') {
    const row=body().rows[value];
    if(!row || row.ariaDisabled==='true')throw Error('no linked row '+value);
    const before=body().dataset.rev;
    row.click();
    await wait(()=>ready() && body().dataset.rev!==before,'SQL result selection');
    return;
  }
  if (op==='file') {
    const file=input instanceof File ? input :
      new File([Uint8Array.from(atob(input),c=>c.charCodeAt(0))],value);
    const transfer=new DataTransfer();
    transfer.items.add(file);
    const el=q('#sql-files');
    el.files=transfer.files;
    el.dispatchEvent(new Event('change',{bubbles:true}));
  } else if (op==='query' || op==='invalid' || op==='cancel') {
    const el=q('#sql-editor');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,value);
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await frame();
    q('#sql-run').click();
    if (op==='cancel') {
      await wait(()=>q('#sql-cancel'),'no cancel');
      q('#sql-cancel').click();
      await wait(()=>q('#sql-run') && q('#sql-status').textContent.includes('Canceled'),'cancel');
      return true;
    }
  } else if (op==='next') q('#sql-next').click();
  else if (op==='sort') q('button[data-sql-column="'+value+'"]').click();
  await frame();
  await wait(()=>ready() || q('#sql-status[role=alert]'),'not ready: '+op);
  const msg=q('#sql-status');
  if (op==='invalid') {
    if (msg.getAttribute('role')!=='alert' || body().rows.length) throw Error('invalid query accepted');
    return true;
  }
  if (msg.getAttribute('role')==='alert') throw Error(op+' '+value+' '+msg.textContent);
  if (op==='file' && !msg.textContent.includes('overlay')) throw Error('No overlay');
  const rows=Array.from(body().rows);
  return {total:+msg.dataset.total, linked:msg.dataset.linked==='true',
    start:+body().dataset.start, highlighted:rows.filter(r=>r.ariaSelected==='true').map(r=>r.dataset.key??null),
    rows: rows.map(r=>Array.from(r.cells,c=>c.textContent))};
}

async function exercise({drive, verify, files, upload, load, capture}) {
  const query = sql=>drive('query',sql);
  const out={};
  await drive('open');
  out.version=(await query('SELECT version()')).rows[0][0];
  out.drivers=(await query("SELECT short_name FROM ST_Drivers() WHERE short_name IN ('GeoJSON','GPKG','FlatGeobuf','ESRI Shapefile','KML') ORDER BY 1")).rows.flat();
  const ranked = 'WITH ranked AS (SELECT __geoda_id, Litercy, row_number() over (order by Litercy desc, __geoda_id) AS pos FROM geoda) SELECT * FROM ranked ORDER BY pos';
  out.ranked=await query(ranked);
  await verify('ranked',[out.ranked.rows[0][0]],()=>drive('row',0));
  out.sorted=await drive('sort','__geoda_id');
  await verify('map',['75'],'MAP');
  await verify('scatter',files.scatter,'SCATTER');
  await verify('histogram',files.hist,'BIN');
  out.reverse=(await drive('read')).highlighted;
  const paris="SELECT __geoda_id, Dprtmnt, ST_Within(ST_Point(2.35,48.855),geometry) AS paris FROM geoda ORDER BY paris DESC, 1";
  out.paris=await query(paris);
  await verify('paris',['75'],()=>drive('row',0));
  if (capture) await capture('paris');
  const group="SELECT Region, list(__geoda_id ORDER BY __geoda_id) AS __geoda_ids, count(*) FROM geoda GROUP BY Region ORDER BY Region NULLS LAST";
  out.groups=await query(group);
  const members=JSON.parse(out.groups.rows[0][1]);
  await drive('row',0);
  await drive('close');
  await verify('group',members);
  await drive('open');
  let e=await query('SELECT a.__geoda_id, b.__geoda_id AS neighbor FROM geoda a JOIN geoda b ON ST_Intersects(a.geometry,b.geometry) WHERE a.__geoda_id<>b.__geoda_id ORDER BY 1,2');
  out.edges=[];
  while(true) {
    if (e.start!==out.edges.length || !e.linked || !e.rows.length || e.total!==420) throw Error('Join paging');
    out.edges.push(...e.rows);
    if (out.edges.length===e.total) break;
    e=await drive('next');
  }
  await drive('row',0);
  out.oneToMany=(await drive('read')).highlighted;
  await drive('close');
  await verify('multi',[out.edges[400][0]]);
  await drive('open');
  out.unlinked=await query("SELECT count(*) AS n FROM geoda");
  out.badId=await query("SELECT 'unknown' AS __geoda_id");
  out.invalid=await drive('invalid','SELECT missing_column FROM geoda');
  out.external=await drive('invalid','SET enable_external_access=true');
  out.canceled=await drive('cancel','SELECT sum(sqrt(i)) FROM range(10000000000) t(i)');
  out.retry=await query('SELECT __geoda_id FROM geoda ORDER BY 1 LIMIT 1');
  out.formats={};
  for(const name of ['regions.fgb','regions.gpkg']) {
    await upload(name);
    const result=await query('SELECT a.__geoda_id, b.CODE_DE FROM geoda a JOIN overlay b ON ST_Within(ST_PointOnSurface(a.geometry),b.geometry) ORDER BY 1');
    out.formats[name]=result.rows;
    if (capture) await capture('join');
  }
  await drive('close');
  await load('regions.gpkg',false);
  await load('regions.fgb',true);
  await drive('open');
  out.layers=(await query('SELECT a.__geoda_id, b.__geoda_id AS related FROM geoda a JOIN layer_1 b ON ST_Within(ST_PointOnSurface(a.geometry),b.geometry) ORDER BY 1')).rows;
  await drive('close');
  return out;
}
module.exports={action, exercise};
