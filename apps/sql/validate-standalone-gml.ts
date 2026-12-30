// Inspect standalone XML before handing it to a GDAL driver. Use expanded
// namespace names so changing an XLink or XInclude prefix cannot change policy.
import {SaxesParser} from 'saxes';
export function validateStandaloneGml(bytes: Uint8Array){
  const parser=new SaxesParser({xmlns:true});
  let depth=0;
  const reject=()=>{throw Error('Choose a standalone GML file without external references.');};
  parser.on('doctype',reject);
  parser.on('processinginstruction',reject);
  parser.on('xmldecl',d=>{if(d.encoding&&!/^utf-?8$/i.test(d.encoding))reject();});
  parser.on('opentag',tag=>{
    if(++depth>128)throw Error('GML nesting exceeds 128.');
    if(tag.uri==='http://www.w3.org/2001/XInclude')reject();
    for(const attr of Object.values(tag.attributes)){
      if(attr.uri==='http://www.w3.org/1999/xlink'||
         /^(?:href|src|base|schemaLocation|noNamespaceSchemaLocation)$/i.test(attr.local))reject();
    }
  });
  parser.on('closetag',()=>{depth--;});
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  parser.write(text).close();
}
