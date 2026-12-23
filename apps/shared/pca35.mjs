// Matrices feed both the PCA report and its downloadable plain-text version.
export const transformLabels={raw:'Raw',center:'Demean',z:'Standardize (Z)',mad:'Standardize (MAD)',adjust:'Range Adjust',range:'Range Standardize'};
export const pc=i=>'PC'+(i+1);
export const number=n=>+n.toPrecision(7);
export function reportTables(fields,fit){
  return [
    ['Variance decomposition',[
      ['Standard deviation',...fit.eigenvalues.map(Math.sqrt)],
      ['Eigenvalues',...fit.eigenvalues],
      ['Proportion',...fit.proportion],
      ['Cumulative proportion',...fit.cumulative]
    ]],
    ...[['Variable Loadings',fit.loadings],['Squared correlations',fit.squared]]
      .map(([label,values])=>[label,fields.map((f,i)=>[f,...values.map(col=>col[i])])])
  ];
}
export function reportText(fields,fit,options,tables=reportTables(fields,fit),t=s=>s){
  const item=(key,value)=>t(key)+': '+value;
  return ['PCA · '+fit.solver+' · '+t(transformLabels[options.transform]),
    item('Divisor',fit.divisor),item('GeoDa suggested count',fit.recommended),item('First count reaching 95%',fit.reaches95),
    item('Kaiser criterion',fit.kaiser),
    ...tables.flatMap(([label,rows])=>[t(label),[t('Variable'),...fields.map((_,i)=>pc(i))].join('\t'),
      ...rows.map(([name,...values])=>[label==='Variance decomposition'?t(name):name,...values.map(number)].join('\t'))])].join('\n');
}

// Keep just the small printed matrices, never the n-row score arrays.
export function rememberPca(log,fields,options,fit){
  const {solver,divisor,recommended,reaches95,kaiser}=fit;
  log.unshift({fields,options,fit:{solver,divisor,recommended,reaches95,kaiser},tables:reportTables(fields,fit)});
  log.length=Math.min(10,log.length);
}

export const pcaReportFile=reports=>reports.join('\n\n---\n\n');
export function pcaReports(log,t){
  return log.map(({fields,options,fit,tables})=>reportText(fields,fit,options,tables,t));
}

// Derive the calculation in Fig. 2.8 directly from the original features.
// Cache only O(p) summaries. The worksheet never copies an n-by-p matrix.
export function summarizeInput(columns,fields){
  return fields.map(field=>{
    const col=columns[field];
    const mean=col[0]+col.reduce((s,x)=>s+(x-col[0]),0)/col.length;
    const sd=Math.sqrt(col.reduce((s,x)=>s+(x-mean)**2,0)/(col.length-1));
    return {field,mean,sd};
  });
}
export function scoreSteps(columns,stats,result,transform,component,index,reverse=false){
  const sign=reverse?-1:1;
  const rows=stats.map(({field,mean,sd},i)=>{
    const value=columns[field][index];
    const input=(value-(result.pca.offsets?.[i]??mean))/(result.pca.scales?.[i]??(transform==='z'?sd:1));
    const loading=sign*result.pca.loadings[component][i];
    const r2=result.pca.squared[component][i];
    return {field,value,input,loading,product:input*loading,r2};
  });
  const sum=rows.reduce((s,r)=>s+r.product,0);
  const score=sign*(component<2?result.coordinates[index][component]:result.pca.remaining[component-2][index]);
  return {rows,sum,score};
}
