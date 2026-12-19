import service from '../shared/sql-service.cjs';
import {createEngine} from '../sql/web.js';
const receive = service(createEngine, result => self.postMessage(result));
self.onmessage = event => receive(event.data);
