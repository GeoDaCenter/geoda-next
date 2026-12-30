// Balanced, period-major panel. Include original row keys to support rejoining.
export function panelCSV(data:{columns:Record<string,number[]>;keys:string[]},fields:string[],labels:string[],
    first:number,last:number,selected:number[],fit:{coefficients:{estimate:number}[];n:number}|null=null) {
  const quoted=(s:unknown)=>typeof s==='string'?'"'+(/^\s*[-=+@]/.test(s)?"'":'')+s.replaceAll('"','""')+'"':s;
  const mask=new Set(selected);
  const terms=fit?.coefficients.map(c=>c.estimate);
  const lines=[['KEY','PERIOD','FIELD','VALUE','SPACE','TIME','INTERACT',...(terms?['PREDICTED','RESIDUAL']:[])].join(',')];
  const order=first===last?[first]:[first,last];
  for(const [time,k] of order.entries()) {
    const values=data.columns[fields[k]!]!;
    if(!values||labels[k]===undefined||terms&&terms.length<4)throw Error('Incomplete panel.');
    data.keys.forEach((key,i)=>{
      if(fields.some(f=>!Number.isFinite(data.columns[f]?.[i])))return;
      const space=+mask.has(i), value=values[i]!;
      const row=[key,labels[k],fields[k],value,space,time,time*space];
      if(terms){
        const fitted=terms[0]!+terms[1]!*space+terms[2]!*time+terms[3]!*space*time;
        row.push(fitted,value-fitted);
      }
      lines.push(row.map(quoted).join(','));
    });
  }
  if(fit&&fit.n!==lines.length-1)throw Error('The panel has changed. Run the test again.');
  return lines.join('\r\n')+'\r\n';
}
