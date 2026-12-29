
type ClassroomCaseItem = {
  scope: string;
  volume: number;
};

// Drive both the bundled, offline exercises and the measured answer key.
const post = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
function check(ok: unknown, key: string) {
  if (!ok) throw Error(key);
}
function inspect(name:string, measured:false):Promise<{ids:string[]; sections:number; workflows:number; practice:unknown[]}>;
function inspect(name:string, measured:true):Promise<string[]>;
async function inspect(name:string, measured:boolean) {
  const frame = document.createElement('iframe');
  const loaded = new Promise((resolve) => {
    frame.onload = resolve;
  });
  frame.src = '/' + name + '.html?lang=zh';
  document.body.replaceChildren(frame);
  await loaded;
  const doc = frame.contentDocument;
  const q = (sel: string) => doc!.querySelector(sel)!;
  const cases = JSON.parse(q('#cases').textContent);
  const ids = [];
  const saved=new Set(),objects=new Map();
  // Observe the bytes actually handed to createObjectURL without starting
  // a download or adding blob: to the guide's network policy.
  if(!measured){
    const api=(frame.contentWindow as Window & typeof globalThis).URL,create=api.createObjectURL.bind(api);
    const revoke=api.revokeObjectURL.bind(api);
    api.revokeObjectURL=url=>{objects.delete(url);revoke(url)};
    api.createObjectURL=blob=>{
      const url=create(blob);
      objects.set(url,blob);
      return url;
    };
  }
  let comparisons=0,sections=0,workflows=0;
  for (const c of cases) {
    check(q('#title').textContent === c.title && (q('#scope') as HTMLElement).dataset.scope === c.scope, c.id);
    check((q('#list [aria-current]') as HTMLAnchorElement).hash === '#' + c.id && (q('#source') as HTMLAnchorElement).href === c.source, c.id + ' links');
    check(q('#steps').children.length === c.steps.length, c.id + ' steps');
    const modern = !measured || cases.every((chapter: ClassroomCaseItem) => chapter.scope === 'ui');
    const instructions = q('#steps').textContent;
    if (modern && ['1.01', '1.07', '1.08'].includes(c.id)) {
      check(['框内', 'Esc', 'Shift', '右键'].every((s) => instructions.includes(s)), c.id + ' brush controls');
    }
    if (modern && c.id === '2.11') {
      check(['Check constraints', 'Clusters → max-p', 'ConvTabu 10', 'AZP-SA'].every(
        (s) => instructions.includes(s)), 'regionalization instructions');
    }
    if(!measured){
      check(q('h2 #data')?.textContent===c.data&&
        (q('#steps').compareDocumentPosition(q('#textbook'))&Node.DOCUMENT_POSITION_FOLLOWING),
        c.id+' basic exercise sample and order');
      const practice=q('#practice')!;
      for(let i=0;i<600&&practice.getAttribute('aria-busy')==='true';i++)
        await new Promise(r=>setTimeout(r,20));
      check(practice.getAttribute('aria-busy')==='false'&&!practice.querySelector('[role=alert]'),c.id+' '+(practice as HTMLElement).innerText);
      const downloads=Array.from(doc!.querySelectorAll<HTMLAnchorElement>('#practice a'));
      check(objects.size===downloads.length,c.id+' released previous exercise files');
      check(downloads.length===(c.practice?.length||0),c.id+' exercise download links');
      for(const [i,link] of downloads.entries()){
        const meta=c.practice[i];
        check(link.download===meta.name&&link.href.startsWith('blob:'),'local download');
        check(objects.has(link.href),'untracked exercise data '+meta.name);
        const bytes=await objects.get(link.href).arrayBuffer();
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
        check(bytes.byteLength===meta.size&&hash===meta.sha256,meta.name);
        saved.add(meta.name);
      }
      const links=Array.from(doc!.querySelectorAll<HTMLAnchorElement>('#textbook .book-index a'));
      const tasks=Array.from(doc!.querySelectorAll<HTMLElement>('#textbook button'));
      check(links.length===c.book.sections.length&&links.every((e,i)=>e.href===c.book.sections[i].url&&
        e.innerText===c.book.sections[i].number&&e.dataset.tested===String(!!c.book.sections[i].reports.length)),c.id+' anchors');
      check(tasks.length===c.book.exercises.length,c.id+' workflows');
      sections+=links.length;
      for(const [i,b] of tasks.entries()){
        const refs=Array.from(b.previousElementSibling!.querySelectorAll('a'));
        const expected=c.book.exercises[i].sources;
        check(refs.length>0&&refs.length===expected.length&&refs.every((a,j)=>a.href===expected[j].url&&
          a.textContent==='§'+expected[j].number&&a.rel.includes('noopener')),c.id+' workflow sections');
        const answer=b.nextElementSibling as HTMLElement;
        check(answer.hidden&&b.getAttribute('aria-expanded')==='false','hidden expected values');
        b.click();
        check(!answer.hidden&&answer.innerText.includes(c.book.exercises[i].answer),'reveal expected values');
        b.click();
        check(answer.hidden,'hide expected values');
        workflows++;
      }
    }
    (q('summary') as HTMLElement).click();
    const table = q('tbody')!;
    check((q('details') as HTMLDialogElement).open && (table as HTMLTableElement).rows.length === Object.keys(c.expected).length, c.id + ' metrics');
    for (const row of (table as HTMLTableElement).rows) {
      const key = row.cells[0].textContent;
      check(row.cells.length === (measured ? 3 : 2) && key in c.expected, key);
      if (measured) check(row.cells[2].textContent.length > 0 && key in c.observed, key + ' observed');
    }
    if(!measured||ADVANCED_GUIDE) {
      const totals=!measured||EXTENDED_GUIDE ? {'1.06':8,'1.21':3,'2.04':5,'2.07':2,'2.08':7,'2.11':!measured||REGION_GUIDE?14:6}
        : {'1.06':8,'2.04':3,'2.08':3,'2.11':4};
      const n=totals[c.id as keyof typeof totals]||0;
      const trials=[...doc!.querySelectorAll<HTMLElement>('#trials section')];
      check(trials.length===n && (q('#trials') as HTMLElement).hidden===!n,c.id+' advanced profiles');
      for(const [i,t] of trials.entries()){
        const key=c.trials[i];
        check(t.innerText.includes(key.original)&&t.innerText.includes(key.title),c.id+' baseline');
        if(measured) check(t.querySelector<HTMLElement>('.measured')!.innerText.includes(key.observed)&&key.highlight>0,c.id+' answer');
        comparisons++;
      }
    }
    ids.push(c.id);
    const filter = q('#filter')!;
    (filter as HTMLInputElement).value = c.scope;
    filter.dispatchEvent(new Event('change'));
    check(
      q('#list').children.length === cases.filter((x: ClassroomCaseItem) => x.volume === c.volume && x.scope === c.scope).length,
      'filter'
    );
    if (ids.length === cases.length) break;
    const next = new Promise((resolve) =>
      frame.contentWindow!.addEventListener('hashchange', resolve, { once: true })
    );
    (q('#next') as HTMLElement).click();
    await next;
  }
  check((q('#next') as HTMLButtonElement).disabled && new Set(ids).size === 33, 'incomplete chapters');
  if(!measured||ADVANCED_GUIDE)check(comparisons===(!measured||REGION_GUIDE?39:EXTENDED_GUIDE?31:18),'comparison total');
  if(!measured){
    check(sections===698&&workflows>=29,'textbook links or exercises missing');
    const search=q('#search')!;
    (search as HTMLInputElement).value='CLARANS';search.dispatchEvent(new Event('input'));
    check(Array.from(doc!.querySelectorAll<HTMLAnchorElement>('#list a')).some(a=>a.hash==='#2.07'),'find method');
    (search as HTMLInputElement).value='7.3.4.1';search.dispatchEvent(new Event('input'));
    check((q('#list a') as HTMLAnchorElement)?.hash==='#2.07','find section');
    check(['Chicago45.gpkg','Ceara113.csv','Ceara113.tsv','Chicago101.geojson','Ceara102.gda','Chicago105.csv','Chicago97.csv','Valid95.gdan','Table57.gdan','Join61.gdan','Valid63.gdan','Chicago65.xlsx','Chicago65.ods','Chicago65.dbf','Chicago65.csv','Chicago72.gdan','Chicago77.shp','Chicago77.prj','Layers81.gdan','Chicago82.zip','Cars82.zip','Cars89.zip'].every(k=>saved.has(k)),'Missing practice inputs');
    return {ids,sections,workflows,practice:[...saved]};
  }
  return ids;
}
async function run() {
  const {ids:bundled,sections,workflows,practice} = await inspect('guide', false);
  const measured = await inspect('checked', true);
  check(JSON.stringify(bundled) === JSON.stringify(measured), 'chapter order');
  await post({ passed: true, bundled, measured,sections,workflows,practice, ...(ADVANCED_GUIDE?{comparisons:REGION_GUIDE?39:EXTENDED_GUIDE?31:18}:{}) });
}
run().catch((e) => post({ error: String(e.stack || e) }));
