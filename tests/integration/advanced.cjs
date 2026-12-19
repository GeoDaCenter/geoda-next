// Only pass the requested input fields and settings to the UI driver.
module.exports = function plan(stage) {
  const tools = require('../../apps/shared/advanced.json');
  const exercise = (name, select = () => true, milestone = 11) =>
    require('../reference/' + name + milestone + '-legacy.json')
      .cases.filter(select)
      .map(({ x, options }) => ({ x, options }));
  const azp = (sample) =>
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
  const regional = (method) =>
    exercise(method, undefined, 12).map(({ x, options }) => ({
      x,
      options: {
        ...(method === 'azp' ? tools.azp : require('../../apps/shared/extensions.json').maxp).options,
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
              ...require('../../apps/shared/extensions.json').maxp.options,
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
    const { cases } = require('../reference/rates-legacy.json');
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
  const methods = {};
  for (const name of Object.keys(tools)) {
    const { cases } = require('../reference/' + name + '-legacy.json');
    // Apply controlling choices before dependent inputs.
    methods[name] = cases.map(({ x, options }) => ({ x, options: { ...tools[name].options, ...options } }));
  }
  return { stage, sample: 'Chicago', rows: 77, methods };
};
