//! Simulation uses the same row order, weight checks, solvers and estimators
//! as fitted studies. A fixed design is shared by all Monte Carlo draws.
use super::{
    advanced, extensions, fit_with_options, lu, request, streams::Stream, Dataset, Matrix,
    SparseRows, Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize, PartialEq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
enum Family {
    Errproc,
    Ols,
    Slx,
    Sperror,
    Slxerror,
    Lag,
    Spdurbin,
    Lagerr,
    Gns,
    Mess,
    Probit,
}
#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Distribution {
    Normal,
    Laplace,
    Cauchy,
    Lognormal,
}
#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Design {
    Uniform,
    Normal,
    Bivnormal,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Generate {
    method: Design,
    mu: Vec<f64>,
    varu: Vec<f64>,
    cor: Option<f64>,
}
#[derive(Deserialize)]
#[serde(tag = "method", rename_all = "lowercase", deny_unknown_fields)]
enum Variance {
    Linear {
        low: f64,
        high: f64,
    },
    Uniform {
        low: f64,
        high: f64,
    },
    Group {
        counts: Vec<usize>,
        levels: Vec<f64>,
    },
}
#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
enum Inverse {
    PowerExp,
    TrueInv,
}
#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Process {
    Sar,
    Ma,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    family: Family,
    #[serde(default)]
    beta: Vec<f64>,
    #[serde(default)]
    gamma: Vec<f64>,
    rho: Option<f64>,
    lam: Option<f64>,
    process: Option<Process>,
    imethod: Option<Inverse>,
    #[serde(default)]
    ybin: bool,
    seed: Option<u64>,
    rng: Option<String>,
    innovations: Option<String>,
    distribution: Option<Distribution>,
    varu: Option<f64>,
    mu: Option<f64>,
    variance: Option<Variance>,
    generate_x: Option<Generate>,
    replications: Option<usize>,
    estimator: Option<String>,
}

mod numpy;
enum Draws {
    Original(Stream),
    Numpy(Box<numpy::Generator>),
}
impl Draws {
    fn position(&mut self, seed: u64, offset: usize) {
        if let Self::Original(rng) = self {
            *rng = Stream::at(seed, offset);
        }
    }
    // Midpoints keep both endpoints out of log and inverse CDF samples.
    fn uniform(&mut self) -> f64 {
        match self {
            Self::Original(s) => ((s.next() >> 12) as f64 + 0.5) / (1u64 << 52) as f64,
            Self::Numpy(g) => g.uniform(),
        }
    }
    fn normal(&mut self) -> f64 {
        if let Self::Numpy(g) = self {
            return g.normal();
        }
        libm::sqrt(-2. * libm::log(self.uniform()))
            * libm::cos(std::f64::consts::TAU * self.uniform())
    }
    fn error(&mut self, dist: &Distribution, mu: f64, variance: f64) -> f64 {
        match dist {
            Distribution::Normal => mu + variance.sqrt() * self.normal(),
            Distribution::Lognormal => libm::exp(mu + variance.sqrt() * self.normal()),
            Distribution::Cauchy if matches!(self, Self::Numpy(_)) => self.normal() / self.normal(),
            Distribution::Cauchy => libm::tan(std::f64::consts::PI * (self.uniform() - 0.5)),
            Distribution::Laplace => {
                let p = self.uniform() - 0.5;
                mu - (variance / 2.).sqrt() * p.signum() * libm::log(1. - 2. * p.abs())
            }
        }
    }
}
// NumPy multivariate_normal applies U sqrt(S) to consecutive draws.
// Reproduce the sign and pivot choices of the two-column bidiagonal SVD.
fn numpy_bivariate(a: f64, b: f64, cor: f64) -> [[f64; 2]; 2] {
    let c = cor * a.sqrt() * b.sqrt();
    if c == 0. {
        return if a >= b {
            [[a.sqrt(), 0.], [0., b.sqrt()]]
        } else {
            [[0., a.sqrt()], [b.sqrt(), 0.]]
        };
    }
    let angle = 0.5 * (2. * c.abs()).atan2(a - b);
    let (s, t) = angle.sin_cos();
    let high = (0.5 * (a + b + (a - b).hypot(2. * c))).sqrt();
    let low = (a * b * (1. - cor * cor)).sqrt() / high;
    let sign = c.signum();
    if a * a + c * c < a * b - c * c {
        [[sign * t * high, s * low], [s * high, -sign * t * low]]
    } else {
        [[-t * high, -sign * s * low], [-sign * s * high, t * low]]
    }
}

impl Generate {
    fn columns(&self, n: usize, k: usize, rng: &mut Draws) -> Result<Matrix, String> {
        let cor = self.cor.unwrap_or(0.);
        if self.mu.len() != k
            || self.varu.len() != k
            || self.varu.iter().any(|v| *v < 0.)
            || cor.abs() > 1.
            || (matches!(self.method, Design::Bivnormal) && k != 2)
            || (!matches!(self.method, Design::Bivnormal) && self.cor.is_some())
        {
            return Err("Invalid simulated design dimensions, variance or correlation".into());
        }
        let mut cols = vec![vec![0.; n]; k];
        if matches!(self.method, Design::Bivnormal) {
            if matches!(rng, Draws::Numpy(_)) {
                let factor = numpy_bivariate(self.varu[0], self.varu[1], cor);
                for i in 0..n {
                    let z = [rng.normal(), rng.normal()];
                    for j in 0..2 {
                        cols[j][i] = self.mu[j] + factor[j][0] * z[0] + factor[j][1] * z[1];
                    }
                }
                return Ok(cols);
            }
            for i in 0..n {
                let z = rng.normal();
                cols[0][i] = self.mu[0] + self.varu[0].sqrt() * z;
                cols[1][i] = self.mu[1]
                    + self.varu[1].sqrt() * (cor * z + (1. - cor * cor).sqrt() * rng.normal());
            }
        } else {
            for (j, col) in cols.iter_mut().enumerate() {
                for v in col {
                    *v = if matches!(self.method, Design::Uniform) {
                        (12. * self.varu[j]).sqrt() * rng.uniform()
                    } else {
                        self.mu[j] + self.varu[j].sqrt() * rng.normal()
                    };
                }
            }
        }
        Ok(cols)
    }
}
impl Variance {
    fn multipliers(&self, n: usize, rng: &mut Draws) -> Result<Vec<f64>, String> {
        let v: Vec<_> = match self {
            Self::Linear { low, high } => (0..n)
                .map(|i| low + (high - low) / (n - 1) as f64 * i as f64)
                .collect(),
            Self::Uniform { low, high } if high >= low && *low >= 0. => {
                (0..n).map(|_| low + (high - low) * rng.uniform()).collect()
            }
            Self::Group { counts, levels }
                if counts.len() == levels.len()
                    && !counts.contains(&0)
                    && counts.iter().try_fold(0usize, |s, v| s.checked_add(*v)) == Some(n) =>
            {
                counts
                    .iter()
                    .zip(levels)
                    .flat_map(|(&count, &v)| std::iter::repeat_n(v, count))
                    .collect()
            }
            _ => return Err("Invalid variance bounds or group counts".into()),
        };
        if v.iter().any(|x| !x.is_finite() || *x < 0.) {
            return Err("Invalid variance multiplier".into());
        }
        Ok(v)
    }
}

fn inverse(
    w: &Weights,
    factor: Option<&lu::Factor<'_>>,
    x: Vec<f64>,
    a: f64,
) -> Result<Vec<f64>, String> {
    match factor {
        Some(f) => Ok(f.solve(&x, false)),
        None => extensions::reduced(w, x, a).map(|v| v.0),
    }
}

// exp(-log(1-rho) W) x. The row norm of W is one, so the remaining
// infinity norm is bounded by a geometric tail once the ratio is < 1.
fn mess(w: &Weights, x: Vec<f64>, rho: f64) -> Result<Vec<f64>, String> {
    let a = -libm::log1p(-rho);
    let mut sum = x.clone();
    let mut term = x;
    let mut tmp = vec![0.; term.len()];
    for k in 1..=256 {
        w.apply(&term, &mut tmp);
        let mut bound = 0_f64;
        for (s, t) in sum.iter_mut().zip(&mut tmp) {
            *t *= a / (k as f64);
            *s += *t;
            bound = bound.max(t.abs());
        }
        let q = a.abs() / (k + 1) as f64;
        if q < 1. && bound * q <= 1e-13 * (1. - q) {
            return Ok(sum);
        }
        std::mem::swap(&mut term, &mut tmp);
    }
    Err("Matrix exponential did not converge".into())
}

fn finite(v: &[f64]) -> Result<(), String> {
    if v.iter().all(|a| a.is_finite()) {
        Ok(())
    } else {
        Err("Non-finite simulation result".into())
    }
}

pub(crate) fn run(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    use Family::*;
    let o: Options = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    let k = x.len();
    let mc = model == "monte_carlo";
    let family = o.family;
    let lag = matches!(family, Lag | Spdurbin | Lagerr | Gns);
    let error = matches!(family, Errproc | Sperror | Slxerror | Lagerr | Gns);
    let slx = matches!(family, Slx | Slxerror | Spdurbin | Gns);
    if n < 2
        || k > 16
        || n > 2_000_000 / (k + 1)
        || x.iter()
            .enumerate()
            .any(|(i, name)| name.is_empty() || name == "__sim_y" || x[..i].contains(name))
        || if family == Errproc {
            k != 0 || !o.beta.is_empty()
        } else {
            o.beta.len() != k + 1
        }
    {
        return Err("Check simulation size, column names and intercept-first beta".into());
    }
    if slx && (k == 0 || o.gamma.is_empty() || o.gamma.len() % k != 0 || o.gamma.len() > 8 * k)
        || !slx && !o.gamma.is_empty()
    {
        return Err("Expected one gamma per lagged column in order, up to eight lags".into());
    }
    let order = if slx { o.gamma.len() / k } else { 0 };
    let rho = o.rho.unwrap_or(0.5);
    let lam = o.lam.unwrap_or(if lag { 0.2 } else { 0.5 });
    let ma = o.process == Some(Process::Ma);
    if (!lag && family != Mess && o.rho.is_some())
        || !error && (o.lam.is_some() || o.process.is_some())
        || !lag && (!error || ma) && o.imethod.is_some()
        || rho.abs() >= 1.
        || !ma && lam.abs() >= 1.
        || o.varu.unwrap_or(1.) < 0.
        || o.innovations.is_some()
            && (o.distribution.is_some() || o.mu.is_some() || o.varu.is_some() || mc)
    {
        return Err("Incompatible generator parameters, spatial bounds or innovations".into());
    }
    let reps = o.replications.unwrap_or(1);
    if mc && (!(2..=10_000).contains(&reps) || n > 10_000_000 / reps)
        || !mc && (o.replications.is_some() || o.estimator.is_some())
    {
        return Err("Use 2–10000 Monte Carlo draws and at most 10 million simulated rows".into());
    }
    let exact = o.imethod == Some(Inverse::TrueInv);
    let spatial = lag || error || slx || family == Mess;
    if spatial && weights.is_none() {
        return Err("Spatial DGP requires weights".into());
    }
    if let Some(w) = weights {
        request::validate(ds, w, exact)?
    }
    let plan = if exact {
        Some(lu::Plan::new(weights.unwrap())?)
    } else {
        None
    };
    let factor = |a| plan.as_ref().map(|p| p.spatial(a)).transpose();
    let outer = if lag { factor(rho)? } else { None };
    let inner = if error && !ma { factor(lam)? } else { None };
    let seed = o.seed.unwrap_or(1);
    if seed > (1u64 << 53) - 1 {
        return Err("Use an exactly representable integer seed".into());
    }
    let mut rng = match o.rng.as_deref() {
        None | Some("splitmix64") => Draws::Original(Stream::at(seed, 0)),
        Some("numpy") => Draws::Numpy(Box::new(numpy::Generator::new(seed))),
        _ => return Err("Choose splitmix64 or numpy".into()),
    };
    let cols = match &o.generate_x {
        Some(g) => g.columns(n, k, &mut rng)?,
        None => x
            .iter()
            .map(|name| request::column(ds, name))
            .collect::<Result<Matrix, _>>()?,
    };
    let mut xb = vec![o.beta.first().copied().unwrap_or(0.); n];
    let mut wxg = vec![0.; n];
    for (j, col) in cols.iter().enumerate() {
        for (a, b) in xb.iter_mut().zip(col) {
            *a += o.beta[j + 1] * b
        }
        if slx {
            let mut v = col.clone();
            let mut tmp = vec![0.; n];
            for level in 0..order {
                weights.unwrap().apply(&v, &mut tmp);
                for (a, b) in wxg.iter_mut().zip(&tmp) {
                    *a += o.gamma[level * k + j] * b
                }
                std::mem::swap(&mut tmp, &mut v);
            }
        }
    }
    finite(&xb)?;
    finite(&wxg)?;
    let fixed = o
        .innovations
        .as_ref()
        .map(|name| request::column(ds, name))
        .transpose()?;
    rng.position(seed, 2 * k * n);
    let vmult = match &o.variance {
        Some(v) => v.multipliers(n, &mut rng)?,
        None => vec![1.; n],
    };
    let mut simulate = |index: usize| -> Result<_, String> {
        rng.position(seed, (2 * k + 1 + 2 * index) * n);
        let mut u = fixed.clone().unwrap_or_else(|| {
            (0..n)
                .map(|_| {
                    rng.error(
                        o.distribution.as_ref().unwrap_or(&Distribution::Normal),
                        o.mu.unwrap_or(0.),
                        o.varu.unwrap_or(1.),
                    )
                })
                .collect()
        });
        for (value, v) in u.iter_mut().zip(&vmult) {
            *value *= v.sqrt()
        }
        finite(&u)?;
        let mut y = if error {
            let w = weights.unwrap();
            if ma {
                super::minus(&u, -lam, &w.lag_vector(&u))
            } else {
                inverse(w, inner.as_ref(), u.clone(), lam)?
            }
        } else {
            u.clone()
        };
        for ((yi, a), b) in y.iter_mut().zip(&xb).zip(&wxg) {
            *yi += a + b
        }
        if lag {
            y = inverse(weights.unwrap(), outer.as_ref(), y, rho)?
        }
        if family == Mess {
            y = mess(weights.unwrap(), y, rho)?
        }
        finite(&y)?;
        if family == Probit || o.ybin {
            let mean = y.iter().sum::<f64>() / n as f64;
            finite(&[mean])?;
            for v in &mut y {
                *v = if *v > mean { 1. } else { 0. }
            }
        }
        Ok((y, u))
    };
    if !mc {
        let (y, u) = simulate(0)?;
        return Ok(
            json!({"model":model,"family":options["family"],"seed":seed,"n":n,"x":x,"columns":cols,
            "xb":xb,"wxg":wxg,"u":u,"vmult":vmult,"y":y}),
        );
    }
    // Only pair generators and estimators with the same parameterization.
    // In particular, a thresholded latent response has a different intercept.
    let default = match family {
        Probit => "probit",
        Ols => "ols",
        Slx => "slx",
        Lag => "lag",
        Sperror => "error",
        Slxerror => "sdem",
        Spdurbin => "sdm",
        Lagerr => "gm_combo",
        Gns => "gns",
        _ => return Err("Monte Carlo requires a linear response model".into()),
    };
    let estimator = o.estimator.as_deref().unwrap_or(default);
    if k == 0
        || ma
        || o.ybin
        || family == Probit
            && (o.variance.is_some()
                || o.varu.unwrap_or(1.) <= 0.
                || !matches!(o.distribution, None | Some(Distribution::Normal)))
        || estimator != default
            && !matches!(
                (family, estimator),
                (Lag, "gm_lag")
                    | (Spdurbin, "gm_sdm")
                    | (Sperror, "gm_error" | "gm_error_het" | "gm_error_hom")
                    | (Lagerr, "gm_combo_hom" | "gm_combo_het")
            )
    {
        return Err("Monte Carlo requires matching estimator, design and spatial process".into());
    }
    let fit_opts = if slx {
        json!({"slx_lags":order})
    } else {
        json!({})
    };
    let mut truth = o.beta;
    if family == Probit {
        // spreg thresholds at the sample mean, removing the input constant.
        truth[0] = -cols
            .iter()
            .zip(&truth[1..])
            .map(|(v, b)| v.iter().sum::<f64>() * b / n as f64)
            .sum::<f64>();
        for b in &mut truth {
            *b /= o.varu.unwrap_or(1.).sqrt();
        }
    }
    truth.extend(o.gamma);
    if lag {
        truth.push(rho)
    }
    if error {
        truth.push(lam)
    }
    let mut names = Value::Null;
    let mut draws = Vec::with_capacity(reps);
    for index in 0..reps {
        let fit = (|| {
            let (y, _) = simulate(index)?;
            let table = advanced::numeric_table(&ds.keys, "__sim_y", &y, x, &cols)?;
            fit_with_options(&table, weights, estimator, "__sim_y", x, &fit_opts)
        })()
        .map_err(|e| format!("Monte Carlo draw {}: {e}", index + 1))?;
        let b: Vec<f64> = serde_json::from_value(fit["beta"].clone()).map_err(|e| e.to_string())?;
        if index == 0 {
            names = fit["names"].clone()
        }
        if b.len() != truth.len()
            || names != fit["names"]
            || names.as_array().map(Vec::len) != Some(b.len())
        {
            return Err("Estimator coefficient layout differs from generator".into());
        }
        finite(&b)?;
        draws.push(b);
    }
    let mut mean = vec![];
    let mut bias = vec![];
    let mut sd = vec![];
    let mut rmse = vec![];
    for (j, &target) in truth.iter().enumerate() {
        let average = draws.iter().map(|v| v[j]).sum::<f64>() / reps as f64;
        let ss = |center: f64| draws.iter().map(|v| (v[j] - center).powi(2)).sum::<f64>();
        mean.push(average);
        bias.push(average - target);
        sd.push((ss(average) / (reps - 1) as f64).sqrt());
        rmse.push((ss(target) / reps as f64).sqrt());
    }
    for values in [&mean, &bias, &sd, &rmse] {
        finite(values)?
    }
    Ok(
        json!({"model":model,"family":options["family"],"estimator":estimator,"n":n,"seed":seed,
        "replications":reps,"names":names,"truth":truth,"draws":draws,"mean":mean,"bias":bias,"sd":sd,"rmse":rmse}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::study::Spec;
    fn execute(spec: Value) -> Result<Value, String> {
        let ds = Dataset::from_geojson(include_bytes!(
            "../../../../tests/reference/phase5-grid.geojson"
        ))
        .unwrap();
        Spec::parse(spec)?.run(&ds, None)
    }
    #[test]
    fn rejects_inconsistent_recipes() {
        for opts in [
            json!({"family":"lag","rho":1}),
            json!({"family":"lag","lam":0.2}),
            json!({"family":"slx","gamma":[1]}),
            json!({"family":"ols","varu":-1}),
            json!({"family":"ols","innovations":"a","distribution":"normal"}),
            json!({"family":"ols","variance":{"method":"group","levels":[1],"counts":[71]}}),
            json!({"family":"ols","generate_x":{"method":"bivnormal","mu":[0,0],"varu":[1,1],"cor":1.2}}),
            json!({"family":"ols","rng":"unknown"}),
            json!({"family":"lag","imethod":"other"}),
            json!({"family":"ols","replications":1}),
        ] {
            let mut spec = json!({"model":"dgp","x":["a","b"],"weights":"rook","options":opts});
            spec["options"]["beta"] = json!([1, 2, 3]);
            assert!(execute(spec.clone()).is_err(), "{spec}");
        }
        let mut s = json!({"model":"monte_carlo","x":["a"],"options":{"family":"lag","beta":[1,2],"replications":3}});
        assert!(execute(s.clone()).is_err());
        s["options"]["family"] = json!("ols");
        s["options"]["estimator"] = json!("lag");
        assert!(execute(s.clone()).is_err());
        s["options"]["estimator"] = json!("ols");
        s["options"]["replications"] = json!(10001);
        assert!(execute(s).is_err());
    }
    #[test]
    fn deterministic_replay_and_ols_sampling() {
        let mut s = json!({"model":"monte_carlo","x":["a","b"],"options":{"family":"ols","beta":[1,2,-3],"seed":507,"replications":512}});
        let out = execute(s.clone()).unwrap();
        assert_eq!(out["draws"].as_array().unwrap().len(), 512);
        for i in 0..3 {
            let bias = out["bias"][i].as_f64().unwrap();
            let sd = out["sd"][i].as_f64().unwrap();
            assert!(sd > 0. && bias.abs() < 4. * sd / 512f64.sqrt());
        }
        s["options"]["replications"] = json!(2);
        let replay = execute(s.clone()).unwrap();
        for i in 0..2 {
            assert_eq!(out["draws"][i], replay["draws"][i]);
        }
        s["options"]["seed"] = json!(508);
        assert_ne!(execute(s).unwrap()["draws"], replay["draws"]);
    }
    #[test]
    fn threshold_is_strict_and_errors_are_reported() {
        let mut s =
            json!({"model":"dgp","x":["a"],"options":{"family":"probit","beta":[1,0],"varu":0}});
        assert_eq!(execute(s.clone()).unwrap()["y"], json!(vec![0.; 72]));
        s["model"] = json!("monte_carlo");
        s["options"]["family"] = json!("ols");
        s["options"]["replications"] = json!(3);
        assert!(execute(s).unwrap_err().contains("draw 1"));
    }
}
