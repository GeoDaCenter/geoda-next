import gmm from './gmm.json' with {type:'json'};
import advanced from './advanced-regression.json' with {type:'json'};

type Equation<T> = {y: T; x: T[]; q?: T[]; yend?: T[]};
export type RegressionWeights = {indptr: number[]; indices: number[]; data: number[]};
// Project files refer to columns by index. The runtime uses names instead.
type Recipe<T> = Equation<T> & {
  model: string;
  weights: string;
  weights_transform?: string;
  csr?: RegressionWeights;
  options?: Record<string,unknown>;
};

function finite(n: unknown): n is number {return typeof n==='number'&&Number.isFinite(n)}
function hasKey<T extends object>(obj: T,key: string): key is Extract<keyof T,string> {
  return Object.hasOwn(obj,key);
}

// Store only local regression inputs. All field references use indices in
// view.fields, so project column edits also update nested equation inputs.
const modelsGmm=new Set(Object.keys(gmm));
export const models = new Set(['ols','lag','error','slx','tsls','gm_lag',
  ...modelsGmm, ...Object.keys(advanced)]);
const flags = new Set(['moran','white_test','GM_BSK','lag_q','sig2n_k','vif','spat_diag','dwh','iter','add_wy',
  'time_effects','hausman','full_weights','key_time_suffix','regime_err_sep','regime_lag_sep','hard_bound','step1c','nonspat_diag','vm']);
const choices = {
  A1:['het','hom','hom_sc'], method:['LU','FULL','ORD'], regime_mode:['joint','separate'], model_family:['spreg','statsmodels'], BSK_list:['all','LM1','LM2','LMJ','LMC_RE','LMC_spatial'], constant_regi:['one','many'], robust:['white','hac','classic','ogmm'],
  optim:['newton','ncg','bfgs'], distance_metric:['Arc','Euclidean'],inv_method:['power_exp','true_inv'],
  islands:['reject','increase','ignore'], dissimilarity:['euclidean','chebyshev','manhattan','sqeuclidean'],
  scalem:['phimean','xmean'], transform:['power','exponential'],
  spat_impacts:['none','full','power','simple','all'], estimator:['het','hom','kp98']
};
export const reportModels=new Set(['ols','slx','lag','error','sdm','sdem','tsls','gm_lag','gm_sdm','probit','nslx']);
const intervals = {var_flag:[0,1],slx_lags:[1,8],w_lags:[1,8],max_iter:[1,200],neighbors:[1,4999],
  quorum:[1,2000000],n_clusters:[2,32]};
function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid regression settings in project');
}
const name = (s: unknown): s is string=>typeof s==='string' && s.length>0 && s.length<=1024;
const object = (v: unknown): v is Record<string,unknown>=>v!==null && typeof v==='object' && !Array.isArray(v);
function list<T>(a: unknown,min: number,max: number,map: (value: unknown,index: number)=>T): T[] {
  check(Array.isArray(a) && a.length>=min && a.length<=max);
  return a.map(map);
}
function normalize<T extends string|number>(spec: unknown,field: (value: unknown)=>T): Recipe<T> {
  check(object(spec) && typeof spec.model==='string' && models.has(spec.model) && typeof spec.weights==='string' && ['none','queen','rook','active','csr'].includes(spec.weights));
  check(Object.keys(spec).every(k=>['model','y','x','weights','options','csr','weights_transform'].includes(k)));
  function equation(v: Record<string,unknown>) {
    const y=field(v.y), x=list(v.x,1,16,field);
    check(!x.includes(y) && new Set(x).size===x.length);
    const result: Equation<T>={y,x};
    for (const k of ['q','yend'] as const) if (Object.hasOwn(v,k)) result[k]=list(v[k],0,128,field);
    return result;
  }
  const {y,x}=equation(spec);
  const result: Recipe<T>={model:spec.model,y,x,weights:spec.weights};
  if(Object.hasOwn(spec,'weights_transform')){
    check(typeof spec.weights_transform==='string'&&spec.weights!=='none'&&['row','original','binary'].includes(spec.weights_transform));
    result.weights_transform=spec.weights_transform;
  }
  check((spec.weights==='csr')===Object.hasOwn(spec,'csr'));
  if(spec.weights==='csr'){
    const c=spec.csr;
    check(object(c)&&Object.keys(c).length===3);
    const {indptr,indices,data}=c;
    check(Array.isArray(indptr)&&indptr.length>=2&&indptr.length<=2000001&&indptr[0]===0);
    const n=indptr.length-1;
    check(Array.isArray(indices)&&indices.length<=1000000&&Array.isArray(data)&&data.length===indices.length&&indptr[n]===data.length);
    for(let i=0;i<n;i++){
      check(Number.isSafeInteger(indptr[i+1])&&indptr[i+1]>=indptr[i]&&indptr[i+1]<=data.length);
      for(let p=indptr[i];p<indptr[i+1];p++){
        const j=indices[p];
        check(Number.isSafeInteger(j)&&j>=0&&j<n&&j!==i&&(p===indptr[i]||indices[p-1]<j)&&Number.isFinite(data[p])&&data[p]>=0);
      }
    }
    result.csr=structuredClone({indptr,indices,data});
  }
  if (!Object.hasOwn(spec,'options')) return result;
  check(object(spec.options));
  const o: Record<string, unknown>={};
  for (const [k,v] of Object.entries(spec.options)) {
    if (k==='regime_lag_sep'&&spec.model==='error')check(v===false&&spec.options.regimes!=null);
    else if (flags.has(k)) check(typeof v==='boolean');
    else if ((k==='spat_impacts'||k==='BSK_list')&&Array.isArray(v)){
      check(v.length>0&&new Set(v).size===v.length&&v.every(m=>choices[k].includes(m)&&!['none','all'].includes(m)));
    }else if(k==='legacy_tsls')check(spec.model==='tsls'&&spec.options.regimes!=null&&spec.options.regime_err_sep===true&&typeof v==='boolean');
    else if(k==='strict_rho')check((spec.model.startsWith('gm_combo')||spec.model==='gns'||(spec.model==='gmm_error'&&spec.options.add_wy))&&typeof v==='boolean');
    else if(k==='lm_tests')check(['ols','slx'].includes(spec.model)&&!spec.options.regimes&&typeof v==='boolean'&&(!v||spec.options.spat_diag==null));
    else if(k==='return_last'){
      const iterativeGmm=spec.model==='panel_gm_error_pool'||(modelsGmm.has(spec.model)&&/_(hom|het)$/.test(spec.model))||
        (spec.model==='gmm_error'&&spec.options.estimator!=='kp98');
      check((['probit','nslx'].includes(spec.model)||iterativeGmm)&&typeof v==='boolean');
    }
    else if(k==='legacy_optimizer')check(['probit','nslx'].includes(spec.model)&&typeof v==='boolean');
    else if(k==='ogmm_mode')check(['tsls','gm_lag','gm_sdm'].includes(spec.model)&&spec.options.regimes==null&&
      typeof spec.options.robust==='string'&&spec.options.robust.toLowerCase()==='ogmm'&&typeof v==='string'&&['spreg','optimal'].includes(v));
    else if(['name_y','name_x','name_ds','name_w','name_coords','latex'].includes(k)){
      check(reportModels.has(spec.model)&&spec.options.regimes==null);
      const label=(s: unknown)=>name(s)&&s.trim().length>0&&!/[\x00-\x1f\x7f-\x9f]/.test(s);
      if(k==='latex')check(typeof v==='boolean');
      else if(k==='name_x'||k==='name_coords'){
        check(k!=='name_coords'||spec.model==='nslx');
        check(Array.isArray(v)&&v.length===(k==='name_x'?x.length:2)&&v.every(label));
        o[k]=v.slice();continue;
      }else check(label(v)&&(k!=='name_w'||spec.model!=='nslx'));
    }
    else if(k==='cores')check(v===false&&spec.options.regimes!=null);
    else if(k==='cols2regi'&&typeof v==='string')check(spec.options.regimes!=null&&v.toLowerCase()==='all');
    else if(k==='robust'&&typeof v==='string')check(choices.robust.includes(v.toLowerCase()));
    else if(k==='distance_metric'&&typeof v==='string')check(['arc','euclidean'].includes(v.toLowerCase()));
    else if(k==='verbose')check(spec.model==='nslx'&&typeof v==='boolean');
    else if(k==='gradient')check(spec.model==='nslx'&&typeof v==='string'&&['analytic','forward','stable_forward'].includes(v)&&!(v==='analytic'&&object(spec.options.options)&&spec.options.options.eps!=null));
    else if(k==='legacy_scoring')check(spec.model==='skater_reg'&&spec.options.criterion==='attributes'&&typeof v==='boolean');
    else if(k==='slx_vars'&&typeof v==='string'&&v.toLowerCase()==='all')check(['ols','lag','error','slx','sdm','sdem','tsls','gm_lag','gm_sdm','gns','probit','nslx','gmm_error'].includes(spec.model)||modelsGmm.has(spec.model)||spec.model.startsWith('panel_'));
    else if(k==='slx_lags'&&v===0)check((['ols','lag','error','tsls','gm_lag','probit','gmm_error'].includes(spec.model)||modelsGmm.has(spec.model)||spec.model.startsWith('panel_')));
    else if(k==='neighbors'&&v===1)check(spec.model==='nslx'&&spec.options.transform!=='power');
    else if(k==='predflag')check(spec.model==='probit'&&typeof v==='boolean');
    else if(k==='conv_flag')check(spec.model==='nslx'&&(typeof v==='boolean'||v===0||v===1));
    else if(k==='criterion')check(spec.model==='skater_reg'&&typeof v==='string'&&['attributes','regression'].includes(v)&&
      (v!=='attributes'||(spec.options.model_family==null&&spec.options.scorer==null)));
    else if(k==='attributes'){
      check(spec.model==='skater_reg');
      o[k]=list(v,1,16,field);continue;
    }else if(k==='attribute_weights'){
      check(spec.model==='skater_reg'&&spec.options.affinity==null&&spec.options.distances==null&&
        Array.isArray(v)&&v.length===(Array.isArray(spec.options.attributes)?spec.options.attributes:x).length&&v.some(n=>n>0)&&v.every(n=>Number.isFinite(n)&&n>=0));
      o[k]=v.slice();continue;
    }else if(k==='center'||k==='reduction'){
      check(spec.model==='skater_reg'&&spec.options.criterion==='attributes'&&
        typeof v==='string'&&(k==='center'?['mean','median','midrange']:['sum','mean','median','max']).includes(v));
    }
    else if(k==='leafsize')check(spec.model==='nslx'&&typeof v==='number'&&Number.isSafeInteger(v)&&v>0);
    else if(k==='scorer')check(spec.model==='skater_reg'&&typeof v==='string'&&['ols','tsls','gm_lag'].includes(v)&&spec.options.criterion!=='attributes'&&spec.options.model_family!=='statsmodels');
    else if(k==='maxiter')check(spec.model==='probit'&&typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=10000);
    else if(k==='affinity'||k==='distances'){
      check(spec.model==='skater_reg'&&!(Object.hasOwn(spec.options,'affinity')&&Object.hasOwn(spec.options,'distances')));
      check(Array.isArray(v)&&v.length>0&&v.length<=5000&&v.every(row=>Array.isArray(row)&&row.length===v.length));
      check(v.every((row,i)=>row.every((n: number,j: number)=>Number.isFinite(n)&&n>=0&&n===v[j][i]&&(k!=='affinity'||(n>0&&n<=1)))));
      o[k]=structuredClone(v);continue;
    }
    else if(k==='mtol')check(finite(v)&&v>0);
    else if(k==='observation_weights'){
      check(spec.model==='wls');
      if(Array.isArray(v))check(v.length>0&&v.length<=2000000&&v.every(n=>Number.isFinite(n)&&n>=0));
      else {o[k]=field(v);continue;}
    }else if(k==='legacy_profile'||k==='legacy_portable'){
      const {legacy_spectrum,legacy_profile,legacy_portable,legacy_state}=spec.options;
      check(spec.model==='panel_error_re_legacy'&&typeof v==='boolean');
      if(v)check(!legacy_state&&!(legacy_profile&&(legacy_spectrum||legacy_portable)));
    }else if(k==='legacy_spectrum'){
      check(spec.model==='panel_error_re_legacy'&&object(v)&&Object.keys(v).length===2&&!spec.options.legacy_state);
      const eigenvalues=list(v.eigenvalues,2,128,n=>check(finite(n)&&Math.abs(n)<=1+1e-12));
      list(v.eigenvectors,eigenvalues.length,eigenvalues.length,row=>
        check(Array.isArray(row)&&row.length===eigenvalues.length&&row.every(Number.isFinite)));
    }else if(k==='legacy_state'){
      check(spec.model==='panel_error_re_legacy'&&object(v)&&Object.keys(v).every(key=>['lambda','phi','eigenvectors','source'].includes(key)));
      if(Object.hasOwn(v,'source'))check(typeof v.source==='string'&&/^v1-[0-9a-f]{16}$/.test(v.source));
      check(finite(v.lambda)&&Math.abs(v.lambda)<1&&finite(v.phi)&&v.phi>=0&&v.phi<=10000);
      const vectors=v.eigenvectors;
      check(Array.isArray(vectors));
      list(vectors,2,128,row=>check(Array.isArray(row)&&row.length===vectors.length&&row.every(Number.isFinite)));
    }else if(k==='options'){
      check(spec.model==='nslx'&&object(v));
      const width=x.length+1+(Array.isArray(spec.options.slx_vars)?spec.options.slx_vars.filter(Boolean).length:x.length);
      for(const [key,n] of Object.entries(v)){
        if(key==='return_all'||key==='disp') check(typeof n==='boolean');
        else if(['eps','finite_diff_rel_step'].includes(key)&&Array.isArray(n)) check(n.length===width&&n.every(a=>Number.isFinite(a)&&a>0));
        else if(key==='hess_inv0'){
          check(Array.isArray(n)&&n.length===width&&n.every(row=>Array.isArray(row)&&row.length===width&&row.every(Number.isFinite)));
          check(n.every((row,i)=>row[i]>0&&row.every((z: number,j: number)=>z===n[j][i])));
        }else check(['eps','finite_diff_rel_step','gtol','maxiter','c1','c2','xrtol','norm'].includes(key)&&finite(n)&&(key==='xrtol'?n>=0:n>0));
      }
      check(v.norm==null||finite(v.norm)&&v.norm>=1);
      check(v.maxiter==null||(finite(v.maxiter)&&Number.isInteger(v.maxiter)&&v.maxiter<=10000));
      const c1=v.c1??1e-4,c2=v.c2??0.9;
      check(finite(c1)&&finite(c2)&&c1<c2&&c2<1);
      o[k]=structuredClone(v);continue;
    }
    else if (hasKey(choices,k)) check(typeof v==='string'&&choices[k].includes(v));
    else if (hasKey(intervals,k)) check(finite(v) && Number.isInteger(v) && v>=intervals[k][0]! && v<=intervals[k][1]!);
    else if (k==='p_value' || k==='epsilon') check(finite(v) && v>0 && v<1);
    else if (['time','unit','regimes'].includes(k)) {o[k]=field(v);continue;}
    else if (k==='yend'||k==='q') {o[k]=list(v,0,128,field);continue;}
    else if (k==='coords') {o[k]=list(v,2,2,field);continue;}
    else if (k==='slx_vars'||k==='cols2regi') {
      const order=spec.options.slx_lags??(['slx','sdm','sdem','gm_sdm'].includes(spec.model)?1:0);
      const lagged=Array.isArray(spec.options.slx_vars)?spec.options.slx_vars.filter(Boolean).length:x.length;
      check(finite(order));
      const length=k==='cols2regi'&&!spec.model.endsWith('_endog_regimes')?x.length+order*lagged+(Array.isArray(spec.options.yend)?spec.options.yend.length:0):x.length;
      check(Array.isArray(v)&&v.length===length&&v.every(b=>typeof b==='boolean'));
    } else if (k==='equations') {
      o[k]=list(v,1,7,e=>{
        check(object(e) && Object.keys(e).every(t=>['y','x','yend','q'].includes(t)));
        return equation(e);
      });
      continue;
    } else if (k==='kernel') {
      check(object(v));
      if(Object.hasOwn(v,'gwk')){
        check(Object.keys(v).length===1);
        o[k]={gwk:list(v.gwk,0,1000000,e=>{
          check(Array.isArray(e)&&e.length===3&&Number.isSafeInteger(e[0])&&Number.isSafeInteger(e[1])&&
            e[0]>=0&&e[0]<e[1]&&Number.isFinite(e[2])&&e[2]>=0&&e[2]<=1);
          return [...e];
        })};
      }else{
        check(Object.keys(v).every(t=>['x','y','bandwidth','function'].includes(t))&&finite(v.bandwidth)&&v.bandwidth>0);
        if(Object.hasOwn(v,'function'))check(typeof v.function==='string'&&['triangular','quadratic','quartic','gaussian','uniform'].includes(v.function));
        o[k]={...v,x:field(v.x),y:field(v.y)};
      }
      continue;
    } else if(k==='bstart'&&v===false){check(spec.model==='probit');
    } else if(k==='bstart'){
      check(Array.isArray(v)&&v.length>0&&v.length<=64&&v.every(Number.isFinite));
    } else if(k==='params'){
      list(v,1,16,t=>check(Array.isArray(t)&&t.length===3&&Number.isInteger(t[0])&&t[0]>=1&&t[0]<=4999&&
        (t[1]===null||(Number.isFinite(t[1])&&t[1]>0))&&typeof t[2]==='string'&&['exponential','power'].includes(t[2].toLowerCase())&&(t[0]>1||t[2].toLowerCase()!=='power')));
    } else if(k==='wald'){
      check(object(v)&&Object.keys(v).length===2&&Array.isArray(v.q)&&v.q.every(Number.isFinite));
      const matrix=v.r;
      check(Array.isArray(matrix)&&Array.isArray(matrix[0]));
      list(matrix,1,256,row=>check(Array.isArray(row)&&row.length>0&&row.length<=256&&row.length===matrix[0].length&&row.every(Number.isFinite)));
      check(matrix.length===v.q.length);
    } else if(k==='multipliers'){
      check(object(v)&&Object.keys(v).length===2&&finite(v.rho)&&Math.abs(v.rho)<1&&typeof v.method==='string'&&['simple','full','power'].includes(v.method));
    } else if (k==='wide') {
      check(object(v)&&Object.keys(v).length===3);
      const periods=list(v.periods,2,1024,(t,i)=>{check(t===i+1);return t});
      const series=(a: unknown)=>list(a,periods.length,periods.length,field);
      const ys=series(v.y), xs=list(v.x,x.length,x.length,series);
      check(ys[0]===y && xs.every((row,i)=>row[0]===x[i]));
      o[k]={periods,y:ys,x:xs};
      continue;
    } else check(false);
    o[k]=v;
  }
  return {...result,options:o};
}

export function saveRegression(config: unknown) {
  const fields: string[]=[];
  const spec=normalize(config,s=>{
    check(name(s));
    if(!fields.includes(s))fields.push(s);
    return fields.indexOf(s);
  });
  check(fields.length<=2048);
  return {fields,options:{version:10,spec}};
}
export function restoreRegression({fields,options}: {fields: unknown;options: unknown}) {
  check(object(options)&&typeof options.version==='number'&&[1,2,3,4,5,6,7,8,9,10].includes(options.version)&&Object.keys(options).length===2);
  check(Array.isArray(fields)&&fields.length<=2048&&fields.every(name)&&new Set(fields).size===fields.length);
  const used=new Set<number>();
  const config=normalize<string>(options.spec,i=>{
    check(finite(i)&&Number.isInteger(i)&&i>=0&&i<fields.length);
    used.add(i);
    return fields[i]!;
  });
  check(used.size===fields.length);
  const o=config.options;
  if(options.version<3 && ['ols','slx'].includes(config.model) && o?.regimes &&
      (o.cols2regi||o.constant_regi) && !Object.hasOwn(o,'regime_err_sep')){
    o.regime_err_sep=false;
  }
  if(options.version===1 && o?.regimes && !['ols','slx','sur','three_sls','sur_lag_iv','sur_error_gm','sur_error_ml'].includes(config.model)
      && !['regime_mode','cols2regi','constant_regi','regime_err_sep','regime_lag_sep'].some(k=>Object.hasOwn(o,k))){
    o.regime_mode='separate';
  }
  // Pin the effective settings of existing projects before adopting new defaults.
  if(options.version<8 && o){
    const wx=Array.isArray(o.slx_vars)?o.slx_vars.filter(Boolean).length:config.x.length;
    if((config.model==='probit'&&typeof o.optim==='string'&&['ncg','bfgs'].includes(o.optim))||
       (config.model==='nslx'&&(wx>1||o.var_flag===0||o.options)))o.legacy_optimizer=true;
  }
  if(options.version<10 && !o?.legacy_optimizer && config.model==='nslx' && object(o?.options)&&o.options.eps!=null){
    o.gradient??='forward';
  }
  if(options.version<9 && o){
    const wx=Array.isArray(o.slx_vars)?o.slx_vars.filter(Boolean).length:config.x.length;
    if(!o.regimes && ['tsls','gm_lag','gm_sdm'].includes(config.model)&&o.robust==='ogmm')o.ogmm_mode??='optimal';
    if(config.model==='nslx'&&!o.legacy_optimizer&&(!object(o.options)||!o.options.eps)&&(wx>1||o.var_flag===0||o.options))o.gradient??='analytic';
    if(config.model==='skater_reg'&&o.criterion==='attributes')o.legacy_scoring=true;
  }
  if(options.version<7 && o && !o.regimes){
    // Older checkboxes used spat_diag for the extra WX scores and
    // panel LM tests only. Preserve independent LM and BSK selections.
    if(o.robust==='hac' && ((config.model==='ols' && o.spat_diag===true) || config.model==='slx')){
      delete o.spat_diag;
      o.lm_tests=true;
    }
    if(o.spat_diag===false && (['ols','slx'].includes(config.model) ||
        (['panel_pool','panel_re'].includes(config.model) && o.BSK_list)))delete o.spat_diag;
    if(config.model==='tsls' && typeof o.robust==='string'&&['white','hac'].includes(o.robust) &&
        o.dwh==null && o.nonspat_diag==null)o.dwh=false;
  }
  if(options.version<6 && o?.regimes && o.regime_err_sep===true){
    if(modelsGmm.has(config.model)||config.model==='gmm_error'){
      // Through v5 explicit independent GMM used the same subgraphs,
      // A1 default and boundary policy as the older separate shorthand.
      check(!o.regime_mode && o.constant_regi!=='one' && !(Array.isArray(o.cols2regi)&&o.cols2regi.includes(false)) &&
        !((config.model.startsWith('gm_combo') || o.add_wy) && o.regime_lag_sep===false));
      delete o.constant_regi;
      delete o.cols2regi;
      delete o.regime_lag_sep;
      delete o.regime_err_sep;
      o.regime_mode='separate';
    }else if(['gm_lag','gm_sdm'].includes(config.model)){
      o.regime_lag_sep??=true;
    }
  }
  if(options.version<5 && config.model==='tsls' && o?.regimes && o.regime_err_sep===true){
    // Version 4 built WX and AK within each subset and used n by default.
    o.legacy_tsls=true;
    o.sig2n_k??=false;
  }
  if(options.version<4 && o){
    if(config.model==='panel_error_re_legacy'&&!o.legacy_state&&!o.legacy_spectrum)o.legacy_profile=true;
    if(o.regimes && (o.cols2regi||o.constant_regi) && !Object.hasOwn(o,'regime_err_sep')){
      if(config.model==='slx' || (config.model==='ols' && o.constant_regi!=='one' && !(Array.isArray(o.cols2regi)&&o.cols2regi.includes(false))))o.regime_err_sep=false;
    }
    if(config.model==='gm_lag' && o.regimes && o.regime_err_sep && !o.robust)o.robust='classic';
    if(['sur','sur_error_ml'].includes(config.model) && !Object.hasOwn(o,'nonspat_diag'))o.nonspat_diag=false;
  }
  return config;
}
export function checkedRegression<T>(fields: unknown,options: T) {
  try { restoreRegression({fields,options}); return structuredClone(options); }
  catch {return null;}
}
export function sameRecipe(a: unknown,b: unknown): boolean {
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  return Object.keys(a).length===Object.keys(b).length &&
    Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameRecipe(Reflect.get(a,k),Reflect.get(b,k)));
}
