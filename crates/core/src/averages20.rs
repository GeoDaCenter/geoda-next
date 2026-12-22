//! Vol I §§7.5 and 9.4. The interaction is the fourth coefficient of
//! stacked OLS on (1, selected, post, selected × post). We can compute the
//! conventional covariance directly from the four independent cell means.
use crate::{dataset::Dataset, regression::ibeta, scatter19::selection_mask};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashSet;

#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Options {
    selected: Vec<usize>,
    first: usize,
    last: usize,
    groups: Option<[Group; 2]>,
    regression: bool,
}
#[derive(Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Group {
    All,
    Selected,
    Unselected,
}

#[derive(Default, Clone, Copy)]
struct Stats {
    n: usize,
    mean: f64,
    ss: f64,
}
impl Stats {
    fn add(&mut self, x: f64) {
        self.n += 1;
        let delta = x - self.mean;
        self.mean += delta / self.n as f64;
        self.ss += delta * (x - self.mean);
    }
    fn report(self) -> Value {
        let sd = (self.n > 1).then(|| (self.ss / (self.n - 1) as f64).sqrt());
        json!({"n":self.n,"mean":(self.n>0).then_some(self.mean),"sd":sd,
          "sem":sd.map(|s|s/(self.n as f64).sqrt())})
    }
}
#[derive(Default, Clone, Copy)]
struct Period {
    all: Stats,
    selected: Stats,
    other: Stats,
}
impl Period {
    fn for_group(self, g: Group) -> Stats {
        match g {
            Group::All => self.all,
            Group::Selected => self.selected,
            Group::Unselected => self.other,
        }
    }
    fn report(&self) -> Value {
        json!({"all":self.all.report(),"selected":self.selected.report(),"unselected":self.other.report()})
    }
}
fn anova(a: Stats, b: Stats) -> Value {
    let n = a.n + b.n;
    if a.n < 2 || b.n < 2 || a.ss + b.ss <= 0. {
        return Value::Null;
    }
    let df = n - 2;
    let diff = a.mean - b.mean;
    let f = diff * diff * (a.n as f64 * b.n as f64 / n as f64) * df as f64 / (a.ss + b.ss);
    let p = ibeta(df as f64 / 2., 0.5, df as f64 / (df as f64 + f));
    json!({"df":df,"difference":diff,"f":f,"p":p})
}
fn difference(a: Period, b: Period) -> Value {
    ols(
        [a.other, a.selected, b.other, b.selected],
        (a.all.mean + b.all.mean) * 0.5,
        [
            ("CONSTANT", [1., 0., 0., 0.]),
            ("SPACE", [-1., 1., 0., 0.]),
            ("TIME", [-1., 0., 1., 0.]),
            ("INTERACT", [1., -1., -1., 1.]),
        ],
    )
}

// Simple dummy regressions. SPACE is always selected minus unselected,
// regardless of the order chosen in the ANOVA group controls. TIME always
// means period 2 minus period 1, including when the order is reversed.
fn dummy(first: Stats, last: Stats, term: &str) -> Value {
    let n = first.n + last.n;
    if n == 0 {
        return Value::Null;
    }
    let mean = first.mean + (last.mean - first.mean) * last.n as f64 / n as f64;
    ols(
        [first, last],
        mean,
        [("CONSTANT", [1., 0.]), (term, [-1., 1.])],
    )
}

// Conventional OLS covariance for disjoint groups and a saturated model.
// Each parameter is an explicit linear combination of the N cell means.
fn ols<const N: usize>(cells: [Stats; N], mean: f64, contrasts: [(&str, [f64; N]); N]) -> Value {
    let n = cells.iter().map(|g| g.n).sum::<usize>();
    if n <= N || cells.iter().any(|g| g.n == 0) {
        return Value::Null;
    }
    let sse = cells.iter().map(|g| g.ss).sum::<f64>();
    let tss = sse
        + cells
            .iter()
            .map(|g| (g.mean - mean).powi(2) * g.n as f64)
            .sum::<f64>();
    let df = (n - N) as f64;
    let terms = (N - 1) as f64;
    let coef = |term: &str, weights: [f64; N]| {
        let mut estimate = 0.;
        let mut variance = 0.;
        for (w, g) in weights.iter().zip(cells) {
            estimate += w * g.mean;
            variance += w * w / g.n as f64;
        }
        let se = (variance * sse / df).sqrt();
        let t = (se > 0.).then(|| estimate / se);
        let p = t.map(|v| ibeta(df / 2., 0.5, df / (df + v * v)));
        json!({"term":term,"estimate":estimate,"se":se,"t":t,"p":p})
    };
    let coefficients = contrasts
        .into_iter()
        .map(|(term, w)| coef(term, w))
        .collect::<Vec<_>>();
    let r2 = (tss > 0.).then(|| 1. - sse / tss);
    let f = (sse > 0.).then(|| (tss - sse) / terms * df / sse);
    let prob = f.map(|_| ibeta(df / 2., terms / 2., (sse / tss).clamp(0., 1.)));
    let ml_variance = sse / n as f64;
    let log_likelihood = (ml_variance > 0.).then(|| {
        -0.5 * n as f64 * ((2. * std::f64::consts::PI).ln() + 1. + ml_variance.ln())
    });
    // The classic regression report uses population SD for the dependent
    // variable. The group summaries above still use sample SD.
    // In these saturated designs the cell means are the fitted values.
    // Cell order follows the contrasts above (SPACE is the fast index).
    let fitted_cells = cells.iter().map(|c|c.mean).collect::<Vec<_>>();
    json!({"fittedCells":fitted_cells,"mean":mean,"sd":(tss/n as f64).sqrt(),"variance":sse/df,
      "mlVariance":ml_variance,"mlSigma":ml_variance.sqrt(),"logLikelihood":log_likelihood,
      "aic":log_likelihood.map(|ll|2. * (N as f64 - ll)),
      "schwarz":log_likelihood.map(|ll|(n as f64).ln() * N as f64 - 2. * ll),
      "n":n,"df":n-N,"sse":sse,"r2":r2,"adjusted":r2.map(|r|1.-(1.-r)*(n-1)as f64/df),
      "f":f,"p":prob,"sigma":(sse/df).sqrt(),"coefficients":coefficients})
}

pub fn run(ds: &Dataset, names: &[String], raw: &Value) -> Result<Value, String> {
    let o: Options = serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?;
    if o.first >= names.len()
        || o.last >= names.len()
        || names.iter().collect::<HashSet<_>>().len() != names.len()
    {
        return Err("Choose valid periods with distinct numeric columns".into());
    }
    let [left, right] = o.groups.unwrap_or([Group::Selected, Group::Unselected]);
    let mask = selection_mask(ds.keys.len(), &o.selected)?;
    let columns = names
        .iter()
        .map(|name| ds.numeric_buffer(name).ok_or("Choose numeric variables"))
        .collect::<Result<Vec<_>, _>>()?;
    let mut periods = vec![Period::default(); columns.len()];
    // Balanced panel: one common complete-case mask for all periods.
    for (i, selected) in mask.iter().enumerate() {
        if columns.iter().any(|x| !x[i].is_finite()) {
            continue;
        }
        for (x, stats) in columns.iter().zip(periods.iter_mut()) {
            stats.all.add(x[i]);
            if *selected {
                stats.selected.add(x[i])
            } else {
                stats.other.add(x[i]);
            }
        }
    }
    if periods.iter().any(|p| {
        [p.all, p.selected, p.other]
            .iter()
            .any(|g| !g.ss.is_finite())
    }) {
        return Err("Values exceed numeric range".into());
    }
    let (a, b) = (periods[o.first], periods[o.last]);
    let first = a.for_group(left);
    let last = b.for_group(right);
    let same_group = left == right;
    let same_period = o.first == o.last;
    let comparison = if (same_group && !same_period)
        || (same_period && !same_group && left != Group::All && right != Group::All)
    {
        anova(first, last)
    } else {
        Value::Null
    };
    let interaction = if !same_period && !same_group && left != Group::All && right != Group::All {
        difference(a, b)
    } else {
        Value::Null
    };
    let mut result = json!({"periods":periods.iter().map(Period::report).collect::<Vec<_>>(),
        "omitted":ds.keys.len()-a.all.n,"comparison":comparison,"interaction":interaction});
    if o.regression {
        result["dummy"] = if same_period && !same_group && left != Group::All && right != Group::All
        {
            dummy(a.other, a.selected, "SPACE")
        } else if !same_period && same_group {
            dummy(first, last, "TIME")
        } else {
            Value::Null
        };
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tiny_and_constant() {
        let mut s = Stats::default();
        assert!(s.report()["mean"].is_null());
        s.add(2.);
        assert!(s.report()["sd"].is_null());
        s.add(2.);
        assert_eq!(s.report()["sd"], 0.);
        assert!(anova(s, s).is_null());
        let a = Period {
            all: s,
            selected: s,
            ..Default::default()
        };
        assert!(difference(a, a).is_null());
    }
    #[test]
    fn dummy_direction_and_covariance() {
        let mut groups = [Stats::default(); 2];
        for (j, g) in groups.iter_mut().enumerate() {
            for x in [-1., 0., 1.] {
                g.add(x + 2. * j as f64);
            }
        }
        let [a, b] = groups;
        let forward = dummy(a, b, "SPACE");
        let reverse = dummy(b, a, "TIME");
        assert_eq!(forward["coefficients"][1]["estimate"], 2.);
        assert_eq!(reverse["coefficients"][1]["estimate"], -2.);
        assert_eq!(forward["df"], 4);
        assert_eq!(forward["sse"], 4.);
        assert_eq!(forward["f"], anova(a, b)["f"]);
        assert_eq!(forward["coefficients"][1]["se"], (2.0_f64 / 3.).sqrt());
        assert!(dummy(a, Stats::default(), "SPACE").is_null());
    }

    #[test]
    fn exact_contrast() {
        let mut cells = [Period::default(); 2];
        for (p, delta) in cells.iter_mut().zip([0., 1.]) {
            for x in [-1., 0., 1.] {
                p.other.add(x + delta);
                p.selected.add(x + 3. + 5. * delta);
                p.all.add(x + delta);
                p.all.add(x + 3. + 5. * delta);
            }
        }
        let fit = difference(cells[0], cells[1]);
        assert_eq!(fit["df"], 8);
        assert_eq!(fit["coefficients"][3]["estimate"], 4.);
        assert_eq!(fit["sse"], 8.);
    }
}
