// Same layer names and row representation on both hosts.
module.exports = function service(createEngine, reply) {
  let engine;
  return async ({op, layers, files, sql}) => {
    try {
      if (op === 'read') {
        engine = await createEngine();
        reply({result:await engine.readSpatial(files)});
      } else if (op === 'register') {
        engine = await createEngine();
        for (const [index, bytes] of layers.entries())
          await engine.register(index ? 'layer_' + index : 'geoda', bytes);
        reply({result:true});
      } else if (op === 'import') {
        reply({result:await engine.importFile('overlay', files)});
      } else if (op === 'query') {
        reply({result:await engine.query(sql)});
      } else throw Error('Unsupported request.');
    } catch (error) {
      reply({error:String(error.message || error)});
    }
  };
};
