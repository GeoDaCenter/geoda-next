//! Scatter Plot, Vol I §7.3. Keep one scaling for both regimes, even
//! while brushing. Missing pairs affect neither sample nor denominator.
use crate::{dataset::Dataset, regression::ibeta};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Options {
    selected: Vec<usize>,
    standard: bool,
}
#[derive(Clone, Copy, Default)]
struct Moments {
    n: usize,
    x: f64,
    y: f64,
    xx: f64,
    xy: f64,
    yy: f64,
}
impl Moments {
    fn add(&mut self, x: f64, y: f64) {
        self.n += 1;
        let (u, v) = (x - self.x, y - self.y);
        self.x += u / self.n as f64;
        self.y += v / self.n as f64;
        self.xx += u * (x - self.x);
        self.xy += u * (y - self.y);
        self.yy += v * (y - self.y);
    }
    fn fit(self, scale: [f64; 4]) -> Option<Fit> {
        let Self {
            n,
            x,
            y,
            xx,
            xy,
            yy,
        } = self;
        if n < 2 || xx <= 0. {
            return None;
        }
        let [mx, my, sx, sy] = scale;
        let beta = xy / xx;
        let slope = beta * sx / sy;
        let intercept = ((y - my) - beta * (x - mx)) / sy;
        let residual = (yy - beta * xy).max(0.);
        let sse = residual / (sy * sy);
        let r2 = (yy > 0.).then(|| (1. - residual / yy).clamp(0., 1.));
        let df = n as f64 - 2.;
        let var = (df > 0.).then(|| sse / df);
        Some(Fit {
            n,
            sse,
            r2,
            intercept: coef(
                intercept,
                var.map(|v| v * (1. / n as f64 + (x - mx).powi(2) / xx)),
                df,
            ),
            slope: coef(slope, var.map(|v| v * sx * sx / xx), df),
        })
    }
}

#[derive(Serialize)]
struct Coef {
    value: f64,
    se: Option<f64>,
    t: Option<f64>,
    p: Option<f64>,
}
fn coef(value: f64, var: Option<f64>, df: f64) -> Coef {
    let se = var.map(f64::sqrt);
    let t = se.filter(|s| *s > 0.).map(|s| value / s);
    let p = t.map(|z| ibeta(df / 2., 0.5, df / (df + z * z)));
    Coef { value, se, t, p }
}
#[derive(Serialize)]
struct Fit {
    n: usize,
    sse: f64,
    r2: Option<f64>,
    intercept: Coef,
    slope: Coef,
}

fn summarize(x: &[f64], y: &[f64], o: Options) -> Result<Value, String> {
    let mask = selection_mask(x.len(), &o.selected)?;
    fit_pair(x, y, o.standard, &mask)
}

pub(crate) fn selection_mask(n: usize, selected: &[usize]) -> Result<Vec<bool>, String> {
    let mut mask = vec![false; n];
    for &i in selected {
        if i >= mask.len() || mask[i] {
            return Err("Selection must contain unique row slots".into());
        }
        mask[i] = true;
    }
    Ok(mask)
}

pub(crate) fn fit_pair(
    x: &[f64],
    y: &[f64],
    standard: bool,
    mask: &[bool],
) -> Result<Value, String> {
    if x.len() != y.len() || x.len() != mask.len() {
        return Err("Paired variables and mask must share row order".into());
    }
    let mut all = Moments::default();
    let mut groups = [Moments::default(); 2];
    for ((&a, &b), &is_selected) in x.iter().zip(y).zip(mask) {
        if a.is_finite() && b.is_finite() {
            all.add(a, b);
            groups[is_selected as usize].add(a, b);
        }
    }
    let n = all.n;
    if ![all.xx, all.xy, all.yy].into_iter().all(f64::is_finite) {
        return Err("Values exceed numeric range".into());
    }
    let scale = if standard {
        if n < 2 || all.xx <= 0. || all.yy <= 0. {
            return Err("Standardization requires two varying columns".into());
        }
        let d = (n - 1) as f64;
        [all.x, all.y, (all.xx / d).sqrt(), (all.yy / d).sqrt()]
    } else {
        [0., 0., 1., 1.]
    };
    let full = all.fit(scale);
    let [other, selected] = groups.map(|m| m.fit(scale));
    let chow = match (&full, &selected, &other) {
        (Some(f), Some(a), Some(b)) if n > 4 && a.sse + b.sse > 0. && f.sse > 0. => {
            let residual = a.sse + b.sse;
            let df = n - 4;
            let ratio = (f.sse / residual - 1.).max(0.) * df as f64 / 2.;
            let prob = (residual / f.sse).min(1.).powf(df as f64 / 2.);
            Some(json!({"df":df,"f":ratio,"p":prob}))
        }
        _ => None,
    };
    Ok(
        json!({"n":n,"scale":scale,"full":full,"selected":selected,"other":other,
        "marked":groups[1].n,"chow":chow,"missing":x.len()-n}),
    )
}

pub fn run(ds: &Dataset, names: &[String], raw: &Value) -> Result<Value, String> {
    if names.len() != 2 {
        return Err("Choose numeric X and Y variables".into());
    }
    let options = if raw.is_null() {
        Options::default()
    } else {
        serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?
    };
    let x = ds
        .numeric_buffer(&names[0])
        .ok_or("Choose numeric X and Y variables")?;
    let y = ds
        .numeric_buffer(&names[1])
        .ok_or("Choose numeric X and Y variables")?;
    summarize(&x, &y, options)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn singular_and_empty_regimes() {
        let x = [1., 1., 2., 3., 4., f64::NAN];
        let y = [3., 4., 4., 8., 12., 99.];
        let fit = summarize(
            &x,
            &y,
            Options {
                selected: vec![0, 1, 5],
                standard: false,
            },
        )
        .unwrap();
        assert_eq!(fit["missing"], 1);
        assert_eq!(fit["marked"], 2);
        assert!(fit["chow"].is_null() && fit["selected"].is_null());
        let pair = summarize(
            &x,
            &y,
            Options {
                selected: vec![1, 2],
                standard: true,
            },
        )
        .unwrap();
        assert!(pair["selected"]["slope"]["p"].is_null());
        assert!((pair["full"]["intercept"]["value"].as_f64().unwrap()).abs() < 1e-12);
        for ids in [vec![1, 1], vec![6]] {
            assert!(summarize(
                &x,
                &y,
                Options {
                    selected: ids,
                    standard: false
                }
            )
            .is_err());
        }
        assert!(summarize(
            &x,
            &[1.; 6],
            Options {
                standard: true,
                ..Default::default()
            }
        )
        .is_err());
    }
}
