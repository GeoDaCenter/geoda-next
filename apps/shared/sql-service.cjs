// Same layer names and row representation on both hosts.
const { createTools } = require('./data-tools.cjs');
const table = index => index ? 'layer_' + index : 'geoda';

module.exports = function service(createEngine, reply) {
  let engine, tools, staged;
  function stage(parts, size) {
    const id = crypto.randomUUID();
    staged = {id, parts};
    return {id, size, chunks:parts.length};
  }
  let next = 0, position = 0, expected = 0;
  return async (message) => {
    const { op, layers, files, sql } = message;
    try {
      if (op === 'read' && message.options?.shapeZip) {
        if(files.length!==1)throw Error('Open one Shapefile ZIP at a time.');
        reply({result:await require('./archive82.cjs').readShapeZip(files[0].bytes)});
      } else if (op === 'read') {
        engine = await createEngine();
        reply({result:await engine.readSpatial(files,message.options)});
      } else if (op === 'batch') {
        const {index, offset, total, rows, bytes} = message;
        if (tools || index !== next || offset !== position ||
            !Number.isSafeInteger(total) || !Number.isSafeInteger(rows) ||
            rows <= 0 || rows + offset > total || (position && total !== expected))
          throw Error('Out-of-order Arrow batch');
        engine ??= await createEngine();
        expected = total;
        const info = await engine.register(table(index), bytes, offset !== 0);
        position += rows;
        if (info.rows !== position) throw Error('Incomplete Arrow batch');
        if (position === total) {
          next++;
          position = 0;
        }
        reply({result:true});
      } else if (op === 'register') {
        if (layers) {
          if (engine) throw Error('Duplicate Arrow registration');
          engine = await createEngine();
          for (const [index, source] of layers.entries())
            await engine.register(table(index), source);
        } else if (tools || !engine || position || !next || message.count !== next) {
          throw Error('Incomplete Arrow registration');
        }
        tools = createTools(engine, stage);
        reply({result:true});
      } else if (!tools) {
        throw Error('Register all project layers before running SQL');
      } else if (op === 'fetchLayer') {
        const {id, index} = message;
        if (!staged || id !== staged.id || !Number.isSafeInteger(index) || !staged.parts[index])
          throw Error('Expired layer preview');
        reply({result:staged.parts[index]});
      } else if (op === 'tools') {
        if (['layer', 'spatial', 'subset', 'merge'].includes(message.request?.op)) staged = null;
        reply({result:await tools(message.request)});
      } else if (op === 'import') {
        reply({result:await engine.importFile('overlay', files, false, message.request?.layer,false,false,message.request?.csv)});
      } else if (op === 'query') {
        reply({result:await engine.query(sql)});
      } else throw Error('Unsupported request.');
    } catch (error) {
      reply({error:String(error.message || error)});
    }
  };
};
