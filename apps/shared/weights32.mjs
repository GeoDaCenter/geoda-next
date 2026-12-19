// Resolve one record using the exact same row-batched GAL exporter used
// by Save Space-Time Table/Weights. No n × n matrix is materialized.
export async function spaceTimeRow(query,{time,rows,stid,active}){
  const start=stid-1,total=rows*time.labels.length;
  if(!Number.isSafeInteger(stid)||stid<1||stid>total)throw Error('Choose a valid STID (1–'+total+').');
  const result=await query({model:'time_table',weights:active?'active':undefined,
    options:{time,selected:[],start,limit:1}});
  if(result.end!==stid||result.total!==total||!!result.gal!==!!active)
    throw Error('The table or active weights changed. Refresh the preview.');
  const block=Math.floor(start/rows),offset=block*rows,slot=start-offset;
  const neighbors=[];
  if(active){
    const lines=result.gal.trimEnd().split('\n');
    if(!start&&lines.shift()!=='0 '+total+' SpaceTime STID')throw Error('Unexpected space-time header.');
    const [id,count]=lines[0].trim().split(/\s+/).map(Number);
    if(lines[1])neighbors.push(...lines[1].trim().split(/\s+/).map(Number));
    if(id!==stid||neighbors.length!==count||new Set(neighbors).size!==count||
        neighbors.some(j=>!Number.isSafeInteger(j)||j<=offset||j>offset+rows))
      throw Error('Invalid GAL row or a neighbor outside this time period.');
  }
  return {stid,total,slot,block,offset,period:time.labels[block],neighbors,
    slots:neighbors.map(id=>id-offset-1),csv:result.csv.trimEnd(),gal:result.gal?.trimEnd()};
}
