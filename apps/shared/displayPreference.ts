// A display preference belongs to the user profile, never the dataset.
const key='geoda-next.appearance.v1';
export const appearances=['system','light','dark'];
const system=typeof window!=='undefined'&&window.matchMedia?.('(prefers-color-scheme: dark)');
const listeners=new Set<()=>void>();
let choice='system',dark=false;
export const preference=()=>choice;
export const isDark=()=>dark;
export function observeAppearance(fn: ()=>void){
  listeners.add(fn);
  return ()=>{listeners.delete(fn)};
}
function read(){
  try{
    const stored=localStorage.getItem(key);
    if(stored&&appearances.includes(stored))return stored;
  }catch{}
  return 'system';
}
function apply(next: string){
  choice=next;
  dark=choice==='system'?!!system&&system.matches:choice==='dark';
  const root=document.documentElement;
  root.style.colorScheme=dark?'dark':'light';
  root.dataset.appearance=root.style.colorScheme;
  window.geo?.appearance?.(choice);
  for(const fn of listeners)fn();
}
export function chooseAppearance(next: string){
  if(!appearances.includes(next))throw Error('Unknown appearance');
  if(choice===next)return;
  try{localStorage.setItem(key,next)}catch{/* Use the current window in restricted profiles. */}
  apply(next);
}

// Existing dialogs ship their own CSS. Convert literal UI colors once, including
// rules in @scope and styles mounted later by React. Never walk row data,
// change inline styles, SVG fills, palette stops, bitmaps or canvas pixels.
const edges=['border-top-color','border-right-color','border-bottom-color','border-left-color'];
const seen=new WeakSet<CSSStyleSheet>();
function token(value: string,role: 'edge'|'paper'|'ink'){
  if(value==='white')value='rgb(255, 255, 255)';
  if(value==='black')value='rgb(0, 0, 0)';
  const rgb=/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(value);
  if(!rgb)return;
  const r=Number(rgb[1]),g=Number(rgb[2]),b=Number(rgb[3]);
  const light=(r*30+g*59+b*11)/100;
  const teal=g-r>9&&g>=b-2;
  const warm=r-b>13&&r-g>7;
  const blue=b-r>19;
  if(role==='edge')return light>145?'#3b5065':teal?'#58bab3':undefined;
  if(role==='paper'){
    if(light<175)return;
    if(warm)return '#503326';
    if(teal)return '#1d4547';
    if(blue)return '#263f57';
    if(light>=253)return '#18222f';
    if(light>=246)return '#1d2937';
    if(light>=232)return '#202f40';
    return '#30445a';
  }
  if(light>164)return;
  if(warm)return '#ffb580';
  if(teal)return '#74d9ce';
  if(r>g+22&&b>g+18)return '#deb5ff';
  if(light<78)return '#e2edf8';
  if(light<109)return '#c4d9ef';
  return '#adc2d6';
}
function adapt(rules: CSSRuleList){
  for(const rule of rules){
    if('cssRules' in rule&&rule.cssRules instanceof CSSRuleList&&rule.cssRules.length)adapt(rule.cssRules);
    if(!(rule instanceof CSSStyleRule)||!rule.selectorText||!rule.style||rule.selectorText.includes('[data-appearance'))continue;
    const style=rule.style;
    for(const prop of ['color','background-color',...edges]){
      const light=style.getPropertyValue(prop);
      if(!light)continue;
      const night=token(light,prop==='color'?'ink':prop==='background-color'?'paper':'edge');
      if(night)style.setProperty(prop,'light-dark('+light+','+night+')',style.getPropertyPriority(prop));
    }
  }
}
function styles(){
  for(const sheet of document.styleSheets){
    if(seen.has(sheet))continue;
    try{adapt(sheet.cssRules);seen.add(sheet)}
    catch(error){if(!(error instanceof DOMException)||error.name!=='SecurityError')throw error}
  }
}
if(system){
  apply(read());
  system.addEventListener('change',()=>{if(choice==='system')apply(choice)});
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null)apply(read());
  });
  // Stylesheets can also be loaded after the module, e.g. the desktop table.
  if(CSS.supports('color','light-dark(black,white)')){
    styles();
    window.addEventListener('load',styles,{once:true});
    new MutationObserver(changes=>{
      for(const c of changes){
        if(c.target.nodeName==='STYLE'||Array.from(c.addedNodes).some(n=>
          n.nodeName==='STYLE'||n instanceof Element&&n.firstElementChild&&n.querySelector('style'))){
          styles();
          break;
        }
      }
    }).observe(document.documentElement,{childList:true,subtree:true});
  }
}
