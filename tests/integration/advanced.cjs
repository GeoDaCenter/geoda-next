// Only pass the requested input fields and settings to the UI driver.
module.exports = function plan(stage) {
  const tools = require('../../apps/shared/advanced.json');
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
