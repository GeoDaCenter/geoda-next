import fs from 'node:fs';
import path from 'node:path';
import samples from '../apps/shared/classic-samples.json' with {type:'json'};
import bundled from '../apps/shared/samples.json' with {type:'json'};
import textbook from '../apps/shared/book-samples.json' with {type:'json'};
import previews from '../assets/samples/previews.json' with {type:'json'};
import * as NodeCrypto from 'node:crypto';
// Rebuild only the additional samples. The two textbook lists and their order
// are maintained independently against the published chapters.
const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'apps/shared/extra-samples.json');

function summarize(id:string) {
  const {features}:{features:{properties:object;geometry:{type:string}}[]} = JSON.parse(fs.readFileSync(path.join(root, 'assets/demo', id+'.geojson'),'utf8'));
  const fields = [...new Set(features.flatMap(f => Object.keys(f.properties)))];
  const types = new Set(features.map(f => f.geometry.type));
  const geometry = types.size===1 && types.has('Point') ? 'Points' : 'Polygons';
  if (!features.length || (geometry==='Polygons' && [...types].some(t=>!['Polygon','MultiPolygon'].includes(t))))
    throw Error('Unexpected sample geometry '+id);
  return {rows:features.length, fields, geometry};
}

const hash = (file:string) => NodeCrypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if (Object.keys(previews).join()!==Object.keys(samples).join()) throw Error('Preview catalog does not match Sample Data');
for (const [id, layer] of Object.entries(samples)) {
  const image = path.join(root, 'assets/samples', layer.replaceAll(' ', '')+'.png');
  const preview = previews[id as keyof typeof previews], source = path.join(root,'assets/demo',id+'.geojson');
  if (!Object.hasOwn(bundled,id) || !preview || preview.file!==path.basename(image) ||
      hash(source)!==preview.source || hash(image)!==preview.sha256)
    throw Error('Stale GeoDa Next preview for '+id+'. Run the sample preview capture again.');
}
const extra = Object.keys(samples).filter(id=>!Object.hasOwn(textbook,id));
const data = Object.fromEntries(extra.map(id=>[id,summarize(id)]));
const payload = JSON.stringify(data,null,2)+'\n';
if (process.argv.includes('--write')) fs.writeFileSync(output,payload);
else if (!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==payload)
  throw Error('Stale sample index. Run node tools/sample-index.mts --write');
console.log('PASS sample index',Object.keys(textbook).length,'textbook +',extra.length,'additional');
