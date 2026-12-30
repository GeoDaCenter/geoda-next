// A small SQL preview does not establish the size or completeness of a layer.
// Expand Guerry attributes deterministically past both previous boundaries.
const statement = `WITH src AS (
 SELECT row_number() OVER (ORDER BY __geoda_id) AS k, Litercy, Crm_prs FROM geoda
)
SELECT i AS record_no, Litercy, Crm_prs,
 IF(i>=100000, repeat('x',3499)||'Z','') AS payload,
 ST_Point((i%500)*0.001+2, (i//500)*0.001+48) AS geometry
FROM range(120000) t(i) JOIN src ON k = 1 + i%85 ORDER BY i`;
async function createLarge() {
  const q = selector => document.querySelector(selector);
  const wait = async (predicate, message) => {
    const deadline = performance.now()+60000;
    while (!predicate()) {
      const issue = q('.tool-error,.alert');
      if (issue || performance.now()>deadline)
        throw Error(message+' '+(issue?.textContent || q('#tools-ready')?.innerText));
      await new Promise(r=>setTimeout(r,25));
    }
  };
  await wait(()=>q('#sql-layer:enabled'),'layer button');
  q('#sql-layer').click();
  await wait(()=>q('#tools-ready')?.dataset.ready==='true','catalog');
  const input=q('#layer-name');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Expanded Guerry');
  input.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(()=>q('#tools-preview:enabled'),'preview button');
  q('#tools-preview').click();
  await wait(()=>q('#tools-apply:enabled'),'no layer');
  const before=q('tbody[data-preview]').dataset.epoch;
  const preview=q('tbody[data-preview]').rows.length;
  q('#tools-apply').click();
  await wait(()=>q('#sql-toggle') && q('tbody[data-epoch]')?.dataset.epoch!==before &&
    q('tbody')?.closest('table').ariaBusy==='false','layer not activated');
  await wait(()=>q('tbody tr[data-key="feature:1"]'),'first row');
  q('tbody tr[data-key="feature:1"]').click();
  await wait(()=>q('tbody tr[data-key="feature:1"]').ariaSelected==='true','selection not applied');
  return preview;
}
async function exerciseLarge(sql, create) {
  await sql('open');
  const result = await sql('query',statement);
  if (result.total!==100000) throw Error('Expected a truncated SQL display, got '+result.total);
  const preview=await create();
  if(preview!==100) throw Error('Incomplete preview');
  return {preview, displayed:result.total};
}
module.exports = {createLarge,exerciseLarge};
