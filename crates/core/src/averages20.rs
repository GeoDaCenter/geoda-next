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
    let cells = [a.other, a.selected, b.other, b.selected];
    let n = a.all.n + b.all.n;
    if n <= 4 || cells.iter().any(|g| g.n == 0) {
        return Value::Null;
    }
    let sse = cells.iter().map(|g| g.ss).sum::<f64>();
    let mean = (a.all.mean + b.all.mean) * 0.5;
    let tss = sse
        + cells
            .iter()
            .map(|g| (g.mean - mean).powi(2) * g.n as f64)
            .sum::<f64>();
    let df = (n - 4) as f64;
    let coef = |term: &str, weights: [f64; 4]| {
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
    let coefficients = [
        coef("CONSTANT", [1., 0., 0., 0.]),
        coef("SPACE", [-1., 1., 0., 0.]),
        coef("TIME", [-1., 0., 1., 0.]),
        coef("INTERACT", [1., -1., -1., 1.]),
    ];
    let r2 = (tss > 0.).then(|| 1. - sse / tss);
    let f = (sse > 0.).then(|| (tss - sse) / 3. * df / sse);
    let prob = f.map(|_| ibeta(df / 2., 1.5, (sse / tss).clamp(0., 1.)));
    json!({"n":n,"df":n-4,"sse":sse,"r2":r2,"adjusted":r2.map(|r|1.-(1.-r)*(n-1)as f64/df),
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
    Ok(
        json!({"periods":periods.iter().map(Period::report).collect::<Vec<_>>(),
        "omitted":ds.keys.len()-a.all.n,"comparison":comparison,"interaction":interaction}),
    )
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
