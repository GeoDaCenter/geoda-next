//! Variables for the specialized Moran plots in GeoDa I §§14.2–14.3.
use crate::{dataset::Dataset, global_moran::Inputs};

fn pair(ds: &Dataset, fields: &[String]) -> Result<(Vec<f64>, Vec<f64>), String> {
    if fields.len() != 2
        || fields[0] == fields[1]
        || fields.iter().any(|s| ds.numeric_buffer(s).is_none())
    {
        return Err("Choose two different numeric variables or time periods".into());
    }
    Ok((ds.numeric(&fields[0]), ds.numeric(&fields[1])))
}

// Assunção–Reis rate standardization, as in GdaAlgs::RateStandardizeEB.
// It differs from the posterior mean used for an EB rate map.
struct RateSample {
    raw: Vec<f64>,
    beta: f64,
    alpha: f64,
    n: usize,
}

fn rates(events: &[f64], base: &[f64]) -> Result<RateSample, String> {
    let mut e = 0.;
    let mut p = 0.;
    let mut n = 0;
    let mut raw = vec![f64::NAN; events.len()];
    for (i, (&count, &population)) in events.iter().zip(base).enumerate() {
        if !count.is_finite() || !population.is_finite() || population == 0. {
            continue;
        }
        if count < 0. || population < 0. {
            return Err("Events and population cannot be negative".into());
        }
        raw[i] = count / population;
        p += population;
        e += count;
        n += 1;
    }
    if p <= 0. || n < 2 || !p.is_finite() || !e.is_finite() {
        return Err("EB requires at least two valid observations with positive populations".into());
    }
    let rate = e / p;
    let gamma = raw
        .iter()
        .zip(base)
        .filter(|(r, _)| r.is_finite())
        .map(|(r, b)| b * (r - rate).powi(2))
        .sum::<f64>();
    let alpha = gamma / p - rate / (p / n as f64);
    if !rate.is_finite() || !alpha.is_finite() {
        return Err("The EB rate moments exceed the supported numeric range.".into());
    }
    Ok(RateSample {
        raw,
        beta: rate,
        alpha,
        n,
    })
}

// Use exactly the same valid observations and unrounded ratios in both plots.
pub(crate) fn crude(
    ds: &Dataset,
    fields: &[String],
) -> Result<(Inputs, serde_json::Value), String> {
    let (events, base) = pair(ds, fields)?;
    let s = rates(&events, &base)?;
    let moments =
        serde_json::json!({"n":s.n,"alpha":s.alpha,"beta":s.beta,"variance":s.alpha.max(0.)});
    Ok((
        Inputs {
            x: s.raw,
            y: None,
            save: None,
        },
        moments,
    ))
}

pub(crate) fn standardized_rates(events: &[f64], base: &[f64]) -> Result<Vec<f64>, String> {
    let RateSample {
        mut raw,
        beta: rate,
        alpha,
        ..
    } = rates(events, base)?;
    // ShapeOperations/RateSmoothing.cpp::RateStandardizeEB truncates alpha,
    // not the full variance alpha + beta/P_i.
    let variance = alpha.max(0.);
    for (r, b) in raw.iter_mut().zip(base) {
        if r.is_finite() {
            let se = (variance + rate / b).sqrt();
            *r = if se > 0. { (*r - rate) / se } else { 0. };
        }
    }
    Ok(raw)
}

pub fn values(ds: &Dataset, method: &str, fields: &[String]) -> Result<Inputs, String> {
    let (a, b) = pair(ds, fields)?;
    let (x, field) = match method {
        "moranBi" => {
            return Ok(Inputs {
                x: a,
                y: Some(b),
                save: None,
            })
        }
        "moranDiff" => (
            a.into_iter().zip(b).map(|(x, y)| x - y).collect(),
            "DIFF_VAL",
        ),
        "moranEB" => (standardized_rates(&a, &b)?, "MORAN_EB"),
        _ => return Err("Unknown Moran plot".into()),
    };
    Ok(Inputs {
        save: Some((field.into(), x.clone())),
        x,
        y: None,
    })
}

#[cfg(test)]
mod rate_tests {
    use super::*;

    #[test]
    fn zero_and_missing_population_are_omitted_before_estimation() {
        let raw = rates(&[2., 99., f64::NAN, 3.], &[50., 0., 10., 100.]).unwrap();
        assert_eq!(raw.n, 2);
        assert_eq!(raw.beta, 5. / 150.);
        assert!(raw.alpha < 0.);
        assert!(raw.raw[1].is_nan() && raw.raw[2].is_nan());
        let adjusted = standardized_rates(&[2., 99., f64::NAN, 3.], &[50., 0., 10., 100.]).unwrap();
        assert!(adjusted[1].is_nan() && adjusted[2].is_nan());
        assert_eq!(adjusted[0], (0.04 - raw.beta) / (raw.beta / 50.).sqrt());
        assert_eq!(adjusted[3], (0.03 - raw.beta) / (raw.beta / 100.).sqrt());
    }

    #[test]
    fn invalid_rate_inputs_are_rejected() {
        assert!(rates(&[-1., 3.], &[2., 4.]).is_err());
        assert!(rates(&[1., 3.], &[2., 0.]).is_err());
        assert!(rates(&[1., 3.], &[2., -4.]).is_err());
    }
}

// Chapter 14.4 compares four regressions with *different* dependent
// variables. The bivariate Moran scatter plot has the opposite orientation
// from the natural lagged-predictor regression below.
use crate::{dataset::Geometry, scatter_plot::fit_pair, weights::Weights};
use serde_json::{json, Value};

fn standard(mut values: Vec<f64>) -> Result<Vec<f64>, String> {
    let (mut n, mut mean, mut ss) = (0., 0., 0.);
    for &x in &values {
        if !x.is_finite() {
            continue;
        }
        n += 1.;
        let d = x - mean;
        mean += d / n;
        ss += d * (x - mean);
    }
    if n < 4. || ss <= 0. || !ss.is_finite() {
        return Err("Space-time regressions need four complete pairs and varying fields".into());
    }
    let sd = (ss / (n - 1.)).sqrt();
    for x in &mut values {
        *x = (*x - mean) / sd
    }
    Ok(values)
}
fn lag(w: &Weights, x: &[f64]) -> Vec<f64> {
    w.neighbors
        .iter()
        .enumerate()
        .map(|(i, row)| {
            if !x[i].is_finite() {
                return f64::NAN;
            }
            let mut n = 0;
            let mut sum = 0.;
            for &j in row {
                if x[j].is_finite() {
                    sum += x[j];
                    n += 1
                }
            }
            if n == 0 {
                f64::NAN
            } else {
                sum / n as f64
            }
        })
        .collect()
}
fn combined(ds: &Dataset, now: &[f64], past: &[f64], neighbor: &[f64]) -> Result<Value, String> {
    let names = vec![
        "present".to_string(),
        "previous".to_string(),
        "lag_previous".to_string(),
    ];
    let sample = Dataset::from_rows(
        0,
        names.clone(),
        (0..now.len())
            .filter(|&i| neighbor[i].is_finite())
            .map(|i| {
                Ok((
                    ds.keys[i].clone(),
                    Geometry::Empty,
                    vec![json!(now[i]), json!(past[i]), json!(neighbor[i])],
                ))
            }),
    )?;
    let mut fit = crate::ols::fit(&sample, &names[0], &names[1..])?;
    let n = sample.keys.len() as f64;
    let df = n - 3.;
    let mut probabilities = Vec::new();
    for i in 0..3 {
        let coef = fit["beta"][i].as_f64().unwrap();
        let se = fit["se"][i].as_f64().unwrap();
        let t = coef / se;
        probabilities.push(if t.is_finite() {
            Some(crate::regression::ibeta(df / 2., 0.5, df / (df + t * t)))
        } else {
            None
        });
    }
    fit["p"] = json!(probabilities);
    fit["adjusted"] = json!(1. - (1. - fit["r2"].as_f64().unwrap()) * (n - 1.) / df);
    Ok(fit)
}
pub fn serial(ds: &Dataset, w: &Weights, p: &Value) -> Result<Value, String> {
    let fields: Vec<String> =
        serde_json::from_value(p["fields"].clone()).map_err(|e| e.to_string())?;
    let (mut a, mut b) = pair(ds, &fields)?;
    if w.keys != ds.keys || w.neighbors.len() != a.len() {
        return Err("Weights must match the active table".into());
    }
    for (x, y) in a.iter_mut().zip(&mut b) {
        if !x.is_finite() || !y.is_finite() {
            *x = f64::NAN;
            *y = f64::NAN
        }
    }
    let now = standard(a)?;
    let past = standard(b)?;
    let w_now = lag(w, &now);
    let w_past = lag(w, &past);
    let mask = vec![false; now.len()];
    let serial = fit_pair(&past, &now, false, &mask)?;
    let neighbors = fit_pair(&w_past, &w_now, false, &mask)?;
    let space_time = fit_pair(&w_past, &now, false, &mask)?;
    let joint =
        combined(ds, &now, &past, &w_past).unwrap_or_else(|message| json!({"error":message}));
    Ok(
        json!({"fields":fields,"raw":[now,past,w_now,w_past],"serial":serial["full"],
        "neighbors":neighbors["full"],"space_time":space_time["full"],"joint":joint}),
    )
}
