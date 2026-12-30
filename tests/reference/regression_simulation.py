"""Compare simulated outcomes and each Monte Carlo draw with a clean spreg checkout."""
import math

import numpy as np
from libpysal.weights import lat2W

from regression_regimes_and_panels import columns
from regression_grid import check_grid


class Stream:
    """Independent scalar implementation of the Rust stream for spreg's rng argument."""
    def __init__(self, seed, offset):
        self.state = seed + offset * 0x9e3779b97f4a7c15

    def sample(self):
        mask = (1 << 64) - 1
        self.state = z = (self.state + 0x9e3779b97f4a7c15) & mask
        z = ((z ^ (z >> 30)) * 0xbf58476d1ce4e5b9) & mask
        z = ((z ^ (z >> 27)) * 0x94d049bb133111eb) & mask
        return (((z ^ (z >> 31)) >> 12) + 0.5) / 2**52

    def uniform(self, low, high, size):
        return np.array([low + (high-low)*self.sample() for _ in range(size)])

    def normal(self, loc, scale, size):
        return np.array([loc + scale*math.sqrt(-2*math.log(self.sample())) *
                         math.cos(math.tau*self.sample()) for _ in range(size)])

    def multivariate_normal(self, mean, cov, size):
        z = self.normal(0, 1, 2*size).reshape(size, 2)
        return z @ np.linalg.cholesky(cov).T + mean

    def lognormal(self, mean, sigma, size):
        return np.exp(self.normal(mean, sigma, size))

    def laplace(self, loc, scale, size):
        p = self.uniform(-.5, .5, size)
        return loc-scale*np.sign(p)*np.log(1-2*np.abs(p))

    def standard_cauchy(self, size):
        return np.tan(np.pi*self.uniform(-.5, .5, size))


def cases():
    # beta, gamma and column order are intentionally asymmetric.
    def spec(family, mc=False, **kw):
        opts = dict(family=family, **kw)
        x = [] if family=='errproc' else ['a','b']
        if x:
            opts['beta'] = [1,.5,-.75]
        if family in ('slx','slxerror','spdurbin','gns'):
            opts.setdefault('gamma',[.1,-.2])
        if mc:
            opts.update(seed=122,replications=6,varu=.04)
            if family in ('lag','lagerr','spdurbin','gns'):
                opts['rho'] = .24
        elif 'distribution' not in kw:
            opts['innovations'] = 'q'
        return dict(model='monte_carlo' if mc else 'dgp', x=x, weights='rook', options=opts)
    for family in ('errproc','ols','slx','sperror','slxerror','lag','spdurbin','lagerr','gns','mess','probit'):
        yield family,spec(family)
    for family in ('errproc','sperror','slxerror','lagerr','gns'):
        yield family+'-ma',spec(family,process='ma',lam=-.35)
        yield family+'-inverse',spec(family,imethod='true_inv',lam=-.32)
    yield 'durbin2',spec('spdurbin',gamma=[-.4,.3,.6,-.17],rho=-.45,imethod='true_inv')
    yield 'bin',spec('slxerror',ybin=True)
    yield 'mess-neg',spec('mess',rho=-.48)
    for i,dist in enumerate(('normal','laplace','cauchy','lognormal')):
        design = dict(method=['uniform','normal','bivnormal','bivnormal'][i],
                      mu=[.2,-.3],varu=[2,.5])
        if i>1:
            design['cor'] = -.55
        variance = [dict(method='linear',low=.1,high=2),
                    dict(method='group',counts=[23,49],levels=[.2,2.5]),
                    dict(method='uniform',low=.5,high=2),None][i]
        yield dist,spec('ols',generate_x=design,variance=variance,distribution=dist,mu=.3,varu=.4,seed=i)
    for family in ('ols','slx','lag','spdurbin','sperror','slxerror','lagerr','gns'):
        yield 'mc-'+family,spec(family,True)
    for family,est in [('lag','gm_lag'),('spdurbin','gm_sdm'),('sperror','gm_error')]:
        yield 'mc-'+est,spec(family,True,estimator=est)


def reference(sp, dgp, data, w, spec):
    o = spec['options']
    family = o['family']
    n, k, seed = w.n, len(spec['x']), o.get('seed',1)
    if 'generate_x' in o:
        x = dgp.make_x(Stream(seed,0), n, **o['generate_x'])
    else:
        x = np.array([data[name] for name in spec['x']]).T if k else np.empty((n,0))
    xb = dgp.make_xb(x,o['beta']) if k else np.zeros((n,1))
    gamma = o.get('gamma',[])
    wxg = dgp.make_wxg(dgp.make_wx(x,w,len(gamma)//k),gamma) if gamma else np.zeros((n,1))
    v = o.get('variance')
    vm = np.ones((n,1))
    if v:
        group = v['method']=='group'
        vm = dgp.make_vmult(n,v['method'],v['counts'] if group else [v['low']],
                            v['levels'] if group else [v['high']],Stream(seed,2*k*n))
    def simulate(i):
        if 'innovations' in o:
            u = data[o['innovations']][:,None]
        else:
            u = dgp.make_error(Stream(seed,(2*k+1+2*i)*n),n,mu=o.get('mu',0),
                               varu=o.get('varu',1),method=o.get('distribution','normal'))
        u = dgp.make_heterror(u,vm)
        args = [u]
        if k:
            args.append(xb)
        if gamma:
            args.append(wxg)
        if family not in ('ols','slx','probit'):
            args.append(w)
        kw = {key:o[key] for key in ('imethod','lam','rho','ybin') if key in o}
        if 'process' in o:
            kw['model'] = o['process']
        return u,getattr(dgp,'dgp_'+family)(*args,**kw)
    if spec['model']=='dgp':
        u,y = simulate(0)
        result = dict(xb=xb.ravel(),wxg=wxg.ravel(),vmult=vm.ravel(),u=u.ravel(),y=y.ravel())
        if k:
            result['columns'] = x.T
        return result
    estimator = o.get('estimator',family)
    cls = dict(ols=sp.OLS,slx=sp.OLS,lag=sp.ML_Lag,spdurbin=sp.ML_Lag,
               sperror=sp.ML_Error,slxerror=sp.ML_Error,gm_lag=sp.GM_Lag,
               gm_sdm=sp.GM_Lag,gm_error=sp.GM_Error,lagerr=sp.GM_Combo,gns=sp.GM_Combo)[estimator]
    opts = dict(w=w)
    if gamma:
        opts['slx_lags'] = 1
    draws = np.array([cls(simulate(i)[1],x,**opts).betas.ravel() for i in range(o['replications'])])
    truth = list(o['beta']) + gamma
    if 'rho' in o:
        truth.append(o['rho'])
    if family in ('lagerr','gns','sperror','slxerror'):
        truth.append(.2 if 'rho' in o else .5)
    return dict(draws=draws,truth=truth,mean=draws.mean(0),bias=draws.mean(0)-truth,
                sd=draws.std(0,ddof=1),rmse=np.sqrt(((draws-truth)**2).mean(0)))


def generate(sp, path):
    from spreg import dgp
    data = columns(path)
    w = lat2W(12, 6)
    w.transform = 'r'
    for key, spec in cases():
        yield key, spec, reference(sp, dgp, data, w, spec)


if __name__ == '__main__':
    check_grid(__doc__, generate, (39, 14274))
