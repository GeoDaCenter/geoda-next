const service = require('../shared/sql-service.cjs');
const {createEngine} = require('../sql/native.cjs');
process.on('message', service(createEngine, result => process.send(result)));
process.on('disconnect', () => process.exit());
