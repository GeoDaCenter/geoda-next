import {createRequire} from 'node:module';
import tools from '../../apps/shared/advanced.json' with {type:'json'};
import extensions from '../../apps/shared/extensions.json' with {type:'json'};
const require=createRequire(import.meta.url);
type Input={x:string[];options:object;method?:string;sample?:string};
// Only pass the requested input fields and settings to the UI driver.
export default function plan(stage:string) {
  const exercise = (name:string, select:(item:Input)=>boolean = () => true, milestone = 11) =>
    (require('../reference/' + name + milestone + '-legacy.json') as {cases:Input[]})
      .cases.filter(select)
      .map(({ x, options }) => ({ x, options }));
  const azp = (sample:string) =>
    exercise('azp', (c) => c.sample === sample).map(({ x, options }) => ({
      x,
      options: { ...tools.azp.options, ...options },
    }));
  if (stage === 'fdr')
    return {
      stage,
      sample: 'Guerry',
      rows: 85,
      menu: 'Space',
      methods: { inference: exercise('lessons', (c) => c.method === 'inference') },
    };
  if (stage === 'medoids')
    return {
      stage,
      sample: 'Chicago',
      rows: 77,
      methods: { pam: exercise('lessons', (c) => c.method === 'pam'), azp: azp('Chicago') },
    };
  if (stage === 'counties')
    return { stage, sample: 'Counties', rows: 3085, methods: { azp: azp('Counties') } };
  if (stage === 'places')
    return { stage, sample: 'Places', rows: 1251, methods: { spectral: exercise('spectral') } };
  if (stage === 'panel')
    return {
      stage,
      sample: 'CountyPanel',
      rows: 6170,
      methods: {
        tsne: exercise('tsne').map(({ x, options }) => ({
          x,
          options: { ...tools.tsne.options, ...options },
        })),
      },
    };
  const regional = (method:string) =>
    exercise(method, undefined, 12).map(({ x, options }) => ({
      x,
      options: {
        ...(method === 'azp' ? tools.azp : extensions.maxp).options,
        ...options,
      },
    }));
  if (stage === 'regions')
    return { stage, sample: 'Chicago', rows: 77, methods: { azp: regional('azp'), maxp: regional('maxp') } };
  if (stage === 'transfer12')
    return {
      stage,
      sample: 'Guerry',
      rows: 85,
      methods: {
        maxp: [
          {
            x: ['Litercy', 'Crm_prs'],
            options: {
              ...extensions.maxp.options,
              minSize: 7,
              starts: 12,
              seed: 42,
              transform: 'range',
            },
          },
        ],
      },
    };
  if (stage === 'bounds')
    return {
      stage,
      sample: 'Chicago',
      rows: 77,
      methods: {
        azp: [
          {
            x: ['unemprt', 'lt_high'],
            options: {
              ...tools.azp.options,
              k: 4,
              minSize: 6,
              boundField: 'medinc',
              bound: 200000,
              transform: 'range',
              starts: 5,
            },
          },
        ],
      },
    };
  if (stage === 'rates') {
    const { cases }:{cases:Record<string,Input[]>} = require('../reference/rates-legacy.json');
    const methods = Object.fromEntries(
      Object.entries(cases).map(([key, list]) => [key, list.map(({ x, options }) => ({ x, options }))])
    );
    return { stage, sample: 'SIDS', rows: 100, methods };
  }
  if (stage === 'transfer')
    return {
      stage,
      sample: 'Spirals',
      rows: 300,
      methods: {
        spectral: [
          { x: ['x', 'y'], options: { ...tools.spectral.options, k: 2, neighbors: 3, transform: 'raw' } },
        ],
      },
    };
  if (stage !== 'advanced') throw Error('Unknown exercise set');
  const methods:Record<string,Input[]> = {};
  for (const name of Object.keys(tools)) {
    const { cases }:{cases:Input[]} = require('../reference/' + name + '-legacy.json');
    // Apply controlling choices before dependent inputs.
    methods[name] = cases.map(({ x, options }) => ({ x, options: { ...tools[name as keyof typeof tools].options, ...options } }));
  }
  return { stage, sample: 'Chicago', rows: 77, methods };
};
