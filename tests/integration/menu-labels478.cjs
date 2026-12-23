const assert=require('node:assert/strict');
const {plotZh,menuText}=require('../../apps/shared/translations.cjs');
const commands=require('../../apps/shared/commands.json');
const labels=new Set([...Object.keys(commands),'File','Edit','Tools','Table','Map','Preferences…']);
for(const values of [...Object.values(commands),require('../../apps/shared/tableMenu.json'),require('../../apps/shared/conditional.json')])
  for(const label of Object.values(values))labels.add(label);
for(const entries of Object.values(require('../../apps/shared/toolbarMenus.json').legacy))
  for(const {id,label} of entries)assert.notEqual(menuText(plotZh,id,label),label);
require('../../apps/shared/classicMaps.cjs').menu.forEach(function visit({label,children}){
  if(!/^\d+$/.test(label))labels.add(label);
  children?.forEach(visit);
});
for(const label of labels)assert.match(plotZh(label),/\p{Script=Han}/u,label);
for(const id of ['map-profile-0','sample-file'])assert.equal(menuText(plotZh,id,'Map'),'Map');
assert.equal(menuText(plotZh,'file-new','New'),'新建');
assert.equal(plotZh('New'),'新值');
console.log('PASS',labels.size,'menu labels and user-defined names');
