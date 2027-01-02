import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {isLanguage,languages,resolveLanguage} from '../../apps/shared/languages.ts';
import {mapText,menuText,plotText,studyTitle} from '../../apps/shared/translations.ts';
import {popupTemplate} from '../../apps/shared/brush-menu.ts';

const read=name=>JSON.parse(readFileSync(new URL('../../apps/shared/'+name+'.json',import.meta.url),'utf8'));
const maps=read('maps.zh'),plots=read('plots.zh');
const keys=[...new Set([...Object.keys(maps),...Object.keys(plots),...Object.values(read('classroom.en').strings)])].sort();
const tokens=s=>(s.match(/\{\w+\}|[α-ω∑²⁻₀-₉≠≥≤]|\*\.\w+|\.gda\b|\.xlsx?\b|\.ods\b/gu)??[]).sort();

test('preference takes precedence over regional platform languages, with English fallback',()=>{
  assert.deepEqual(Object.values(languages),['English','简体中文','Español','Français','Русский','Português']);
  for(const [region,code] of Object.entries({'pt-BR':'pt','fr_CA':'fr','es-419':'es','RU-ru':'ru','zh-Hans-CN':'zh','de-DE':'en'})){
    assert.equal(resolveLanguage(null,region),code);
    assert.equal(resolveLanguage('fr',region),'fr');
  }
  for(const invalid of ['constructor','__proto__','de',null,1])assert.equal(isLanguage(invalid),false);
  assert.equal(resolveLanguage('unknown','zh-CN'),'en');
  assert.equal(plotText('unknown')('Map'),'Map');
});

for(const code of Object.keys(languages)){
  const t=plotText(code),map=mapText(code);
  if(!['zh','en'].includes(code))test(code+' covers every map, plot and classroom control with intact parameters',()=>{
    const dictionary=read(code);
    assert.deepEqual(Object.keys(dictionary).sort(),keys);
    for(const key of keys){
      const value=dictionary[key];
      assert.ok(typeof value==='string'&&value.trim(),key);
      assert.doesNotMatch(value,/<unk>|�|\p{Script=Han}/u,key);
      assert.deepEqual(tokens(value),tokens(key),key+' → '+value);
      assert.equal(t(key),value);
    }
    for(const label of ['File','Map','Language','Scatter Plot Matrix','Apply','Connect to Data Source','Layers','Open Project','Save Project','Preferences…'])
      assert.notEqual(t(label),label);
    for(const modifier of ['Command','Ctrl'])assert.ok(t(modifier+' + drag to pan').includes(modifier));
    assert.equal(map('New'),menuText(t,'file-new','New'));
    assert.notEqual(map('New'),t('New'));
    assert.equal(map('Circle Size'),dictionary['Circle Size']);
  });
  test(code+' leaves custom names, field names, sample IDs and missing labels alone',()=>{
    for(const id of ['sample-file','map-profile-0'])assert.equal(menuText(t,id,'Map'),'Map');
    assert.equal(studyTitle({kind:'mapView',settings:{fields:['Map','Time']}},{},t),t('Map')+' · Map × Time');
    assert.equal(studyTitle({kind:'mapView',output:{title:'Map'}},{},t),'Map');
    const popup=popupTemplate({map:true,profiles:[{title:'Time'}]},()=>{},code);
    assert.equal(popup.flatMap(x=>x.submenu??[]).find(x=>x.id==='brush-custom-0').label,'Time');
    for(const key of ['__proto__','constructor','unknown-label'])assert.equal(t(key),key);
  });
}
