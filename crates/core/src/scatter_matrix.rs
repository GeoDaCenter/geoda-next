//! GeoDa I §7.4. A matrix is a set of directed, pairwise regressions.
//! Keep a single immutable selection mask and one Arrow handle per variable.
use crate::{dataset::Dataset, lowess, scatter_plot};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashSet;

#[derive(Deserialize)]
#[serde(tag = "operation", rename_all = "lowercase", deny_unknown_fields)]
enum Options {
    Fit {
        #[serde(default)]
        standard: bool,
        #[serde(default)]
        selected: Vec<usize>,
    },
    Smooth {
        span: f64,
        iterations: usize,
        delta: f64,
    },
}

pub(crate) fn scale(values: &[f64]) -> Option<[f64; 2]> {
    let (mut n, mut mean, mut ss) = (0, 0., 0.);
    for &x in values {
        if !x.is_finite() {
            continue;
        }
        n += 1;
        let diff = x - mean;
        mean += diff / n as f64;
        ss += diff * (x - mean);
    }
    if n < 2 || !ss.is_finite() || ss <= 0. {
        return None;
    }
    Some([mean, (ss / (n - 1) as f64).sqrt()])
}

pub fn run(ds: &Dataset, names: &[String], raw: &Value) -> Result<Value, String> {
    let k = names.len();
    if !(2..=32).contains(&k) || names.iter().collect::<HashSet<_>>().len() != k {
        return Err("Select between 2 and 32 distinct matrix variables".into());
    }
    let options: Options = serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?;
    let columns = names
        .iter()
        .map(|field| {
            ds.numeric_buffer(field)
                .ok_or_else(|| format!("Unknown numeric field {field}"))
        })
        .collect::<Result<Vec<_>, _>>()?;
    let mut cells = Vec::with_capacity(k * (k - 1));
    match options {
        Options::Fit { standard, selected } => {
            let mask = scatter_plot::selection_mask(ds.keys.len(), &selected)?;
            let scales: Vec<_> = columns
                .iter()
                .map(|v| if standard { scale(v) } else { Some([0., 1.]) })
                .collect();
            for (row, y) in columns.iter().enumerate() {
                for (col, x) in columns.iter().enumerate() {
                    if row == col {
                        continue;
                    }
                    match scatter_plot::fit_pair(x, y, standard, &mask) {
                        Ok(fit) => cells.push(json!({"row":row,"col":col,"fit":fit})),
                        Err(error) => cells.push(json!({"row":row,"col":col,"error":error})),
                    }
                }
            }
            Ok(json!({"names":names,"standard":standard,"scales":scales,"cells":cells}))
        }
        Options::Smooth {
            span,
            iterations,
            delta,
        } => {
            if !(0. < span && span <= 1.) || !(0.01..=1.).contains(&delta) || iterations > 10 {
                return Err(
                    "Choose a bandwidth in (0,1], delta in [0.01,1] and 0–10 iterations".into(),
                );
            }
            // Fits do not depend on the linked selection or the axis scale.
            // Order each curve by its own predictor, keeping ties together.
            for (row, y) in names.iter().enumerate() {
                for (col, x) in names.iter().enumerate() {
                    if row == col {
                        continue;
                    }
                    let curve = lowess::fit(ds, &[x.clone(), y.clone()], span, iterations, delta);
                    match curve {
                        Err(error) => cells.push(json!({"row":row,"col":col,"error":error})),
                        Ok(values) => {
                            let mut points = columns[col]
                                .iter()
                                .zip(values)
                                .filter_map(|(&u, v)| v.map(|a| [u, a]))
                                .collect::<Vec<_>>();
                            points.sort_unstable_by(|a, b| a[0].total_cmp(&b[0]));
                            points.dedup_by(|a, b| a[0] == b[0]);
                            // A plot trace is independent of pickable input
                            // marks. Limit IPC to the display resolution.
                            if points.len() > 2048 {
                                points = (0..2048)
                                    .map(|i| points[i * (points.len() - 1) / 2047])
                                    .collect();
                            }
                            cells.push(json!({"row":row,"col":col,"points":points}));
                        }
                    }
                }
            }
            Ok(
                json!({"names":names,"span":span,"iterations":iterations,"delta":delta,"cells":cells}),
            )
        }
    }
}
