//! GeoDa I Chapter 17. Conditional randomization in immutable row order.
//! Keep the observed weights separate from the sampling pool. Each trial
//! samples without replacement, excludes the focal observation, and uses
//! the same last-in, first-out order as GeoDaSet.
use crate::{
    dataset::Dataset,
    lisa::{draw, pseudo_p, quadrant},
    weights::Weights,
};
use serde_json::{json, Value};

#[derive(Copy, Clone, Eq, PartialEq)]
enum Statistic {
    Moran,
    Median,
    Geary,
    G,
    GStar,
}

fn median(a: &mut [f64]) -> f64 {
    a.sort_unstable_by(f64::total_cmp);
    (a[a.len() / 2] + a[(a.len() - 1) / 2]) / 2.
}

fn finite_median(a: &[f64]) -> f64 {
    median(
        &mut a
            .iter()
            .copied()
            .filter(|x| x.is_finite())
            .collect::<Vec<_>>(),
    )
}

struct Focal {
    statistic: Statistic,
    x: f64,
    z: f64,
    k: f64,
    total: f64,
    standard: bool,
}
impl Focal {
    fn score(&self, sum: f64, square: f64, sample: &mut [f64], permutation: bool) -> f64 {
        match self.statistic {
            Statistic::Moran => self.z * (sum / self.k),
            Statistic::Median => self.z * median(sample),
            Statistic::Geary => {
                // Preserve GeoDa's operation order for ties in the tail.
                let cross = if permutation {
                    2. * self.z * sum / self.k
                } else {
                    2. * self.z * (sum / self.k)
                };
                self.z * self.z - cross + square / self.k
            }
            Statistic::G => {
                let base = self.total - self.x;
                if !self.standard {
                    sum / base
                } else if permutation {
                    sum / (self.k * base)
                } else {
                    (sum / self.k) / base
                }
            }
            Statistic::GStar => {
                (sum + self.x) / (if self.standard { self.k + 1. } else { 1. } * self.total)
            }
        }
    }
}

pub fn run(
    ds: &Dataset,
    w: &Weights,
    kind: &str,
    fields: &[String],
    permutations: usize,
    seed: u64,
    alpha: f64,
    options: &Value,
) -> Result<Value, String> {
    if !(9..=99_999).contains(&permutations)
        || seed > 9_007_199_254_740_991
        || !(alpha > 0. && alpha <= 1.)
    {
        return Err(
            "Use 9–99,999 permutations, a safe seed, and a valid significance level".into(),
        );
    }
    let n = ds.keys.len();
    if w.keys != ds.keys || w.neighbors.len() != n {
        return Err("The spatial weights do not match this layer".into());
    }
    let mut extra = vec![];
    let (statistic, raw) = match kind {
        "diffLocal" | "ebLocal" => {
            let (method, label, field) = if kind == "diffLocal" {
                ("moranDiff", "Diff Values", "DIFF_VAL2")
            } else {
                ("moranEB", "EB Rates", "LISA_EB")
            };
            let input = crate::moran24::values(ds, method, fields)?;
            extra.push(json!({"label":label,"field":field,"values":input.x}));
            (Statistic::Moran, input.x)
        }
        "lisa26" | "medianLocal" | "gearyLocal" | "getis" | "getisStar" => {
            if fields.len() != 1 || ds.numeric_buffer(&fields[0]).is_none() {
                return Err("Choose a numeric variable".into());
            }
            let method = match kind {
                "lisa26" => Statistic::Moran,
                "medianLocal" => Statistic::Median,
                "gearyLocal" => Statistic::Geary,
                "getis" => Statistic::G,
                _ => Statistic::GStar,
            };
            (method, ds.numeric(&fields[0]))
        }
        _ => return Err("Unknown local statistic".into()),
    };
    let getis = matches!(statistic, Statistic::G | Statistic::GStar);
    let standard = options
        .get("standard")
        .map(|x| x.as_bool().ok_or("Invalid row standardization"))
        .transpose()?
        .unwrap_or(true);
    let mut rows = Vec::with_capacity(n);
    for (i, row) in w.neighbors.iter().enumerate() {
        let valid = if raw[i].is_finite() {
            row.iter()
                .copied()
                .filter(|&j| i != j && raw[j].is_finite())
                .collect()
        } else {
            vec![]
        };
        rows.push(valid);
    }
    // With asymmetric weights a valid record can be a neighbor even when
    // its own row is empty. Standardize it and retain it in the sample
    // space, while leaving the statistic for the empty row undefined.
    let mut eligible: Vec<_> = rows.iter().map(|r| !r.is_empty()).collect();
    for &j in rows.iter().flatten() {
        eligible[j] = true;
    }
    let pool = eligible.iter().filter(|&&valid| valid).count();
    if pool < 2 {
        return Err("At least two locations with valid neighbors are required".into());
    }
    let draws = rows.iter().map(Vec::len).sum::<usize>();
    if draws > 450_000_000 / permutations {
        return Err("Reduce the permutation count or use sparser weights".into());
    }
    let total = raw
        .iter()
        .enumerate()
        .filter(|(i, _)| eligible[*i])
        .map(|(_, &x)| x)
        .sum::<f64>();
    if !total.is_finite() || (getis && total <= 0.) {
        return Err("Getis-Ord requires a positive finite total".into());
    }
    if getis && raw.iter().any(|v| v.is_finite() && *v < 0.) {
        return Err("Getis-Ord requires nonnegative values".into());
    }
    let mean = total / pool as f64;
    let ss = raw
        .iter()
        .enumerate()
        .filter(|(i, _)| eligible[*i])
        .map(|(_, &x)| (x - mean).powi(2))
        .sum::<f64>();
    let sd = (ss / (pool - 1) as f64).sqrt();
    if sd <= 0. || !sd.is_finite() {
        return Err("Choose a nonconstant numeric variable".into());
    }
    let z: Vec<_> = raw
        .iter()
        .enumerate()
        .map(|(i, &x)| {
            if !eligible[i] {
                f64::NAN
            } else {
                (x - mean) / sd
            }
        })
        .collect();
    let mut local = vec![f64::NAN; n];
    let mut p = local.clone();
    let mut lag = local.clone();
    let mut cluster = vec![-2i8; n];
    let mut seen = vec![false; n];
    let mut sample = Vec::new();
    let mut buffer = Vec::new();
    let mut budget = 600_000_000usize;
    let ranges = options
        .get("ranges")
        .map(|n| {
            n.as_u64()
                .filter(|&r| (1..=256).contains(&r))
                .ok_or("Choose 1–256 permutation ranges")
        })
        .transpose()?
        .unwrap_or(6) as usize;
    let mut counter = seed;
    let mid = statistic == Statistic::Median;
    let geary = statistic == Statistic::Geary;
    for (i, row) in rows.iter().enumerate() {
        if crate::lisa::range_start(i, n, ranges) {
            counter = seed.wrapping_add(i as u64)
        }
        if !raw[i].is_finite() {
            continue;
        }
        if row.is_empty() {
            cluster[i] = -1;
            continue;
        }
        if row.len() >= pool {
            return Err("Too few eligible locations for conditional permutation".into());
        }
        let k = row.len() as f64;
        let site = Focal {
            statistic,
            x: raw[i],
            z: z[i],
            k,
            total,
            standard,
        };
        let values = if getis { &raw } else { &z };
        let sum = row.iter().map(|&j| values[j]).sum::<f64>();
        let square = row.iter().map(|&j| values[j] * values[j]).sum::<f64>();
        buffer.clear();
        if mid {
            buffer.extend(row.iter().map(|&j| values[j]))
        }
        local[i] = site.score(sum, square, &mut buffer, false);
        if !local[i].is_finite() {
            continue;
        }
        lag[i] = if mid {
            median(&mut buffer)
        } else {
            row.iter().map(|&j| z[j]).sum::<f64>() / k
        };
        let mut larger = 0usize;
        let mut score_sum = 0.;
        for _ in 0..permutations {
            while sample.len() < row.len() {
                budget = budget
                    .checked_sub(1)
                    .ok_or("Too many rejected samples. Reduce the permutation count.")?;
                let j = draw(counter, n);
                counter = counter.wrapping_add(1);
                if i != j && !seen[j] && eligible[j] {
                    seen[j] = true;
                    sample.push(j)
                }
            }
            let mut sum = 0.;
            let mut square = 0.;
            buffer.clear();
            while let Some(j) = sample.pop() {
                seen[j] = false;
                let v = values[j];
                if mid {
                    buffer.push(v)
                } else {
                    sum += v;
                    if geary {
                        square += v * v
                    }
                }
            }
            let score = site.score(sum, square, &mut buffer, true);
            if geary {
                score_sum += score;
                larger += usize::from(score <= local[i]);
            } else {
                larger += usize::from(score >= local[i]);
            }
        }
        if geary {
            // Geary uses the side of the simulated mean, not the smaller
            // tail of the distribution. Ties belong to the positive side.
            let positive = local[i] <= score_sum / permutations as f64;
            let count = if positive {
                larger
            } else {
                permutations - larger
            };
            p[i] = (count + 1) as f64 / (permutations + 1) as f64;
            cluster[i] = if !positive {
                4
            } else if z[i] > 0. && lag[i] > 0. {
                1
            } else if z[i] < 0. && lag[i] < 0. {
                2
            } else {
                3
            };
        } else {
            p[i] = pseudo_p(larger, permutations);
            cluster[i] = if getis {
                let star = statistic == Statistic::GStar;
                let wi = if standard {
                    1.
                } else if star {
                    k + 1.
                } else {
                    k
                };
                let expected = wi / if star { pool as f64 } else { (pool - 1) as f64 };
                if local[i] > expected {
                    1
                } else {
                    2
                }
            } else {
                quadrant(z[i], lag[i]) as i8
            };
        }
    }
    let mut center = Value::Null;
    if mid {
        let a = finite_median(&z);
        let b = finite_median(&lag);
        // GeoDa's LisaCoordinator uses a as the threshold for both axes.
        // The separate lag median is what is shown in the textbook plot.
        let y = if options["medianAxes"] == "separate" {
            b
        } else {
            a
        };
        for i in 0..n {
            if cluster[i] > 0 {
                cluster[i] = quadrant(z[i] - a, lag[i] - y) as i8
            }
        }
        center = json!({"z":a,"lag":b,"reference":[a,y]});
    }
    let (labels, colors, save) = if getis {
        (
            json!(["Not Significant", "High-High", "Low-Low"]),
            json!(["#dedede", "#e83e31", "#2767ba"]),
            json!([
                if statistic == Statistic::GStar {
                    "G_STR"
                } else {
                    "G"
                },
                "C_ID",
                "PP_VAL"
            ]),
        )
    } else if geary {
        (
            json!([
                "Not Significant",
                "High-High",
                "Low-Low",
                "Other Positive",
                "Negative"
            ]),
            json!(["#dedede", "#e83e31", "#2767ba", "#af79c8", "#5e365d"]),
            json!(["Geary_I", "Geary_CL", "Geary_P"]),
        )
    } else {
        (
            json!([
                "Not Significant",
                "High-High",
                "Low-Low",
                "Low-High",
                "High-Low"
            ]),
            json!(["#dedede", "#e83e31", "#2767ba", "#95c0ed", "#f4aca4"]),
            json!(["LISA_I", "LISA_CL", "LISA_P"]),
        )
    };
    Ok(
        json!({"local":local,"p":p,"quadrant":cluster,"labels":labels,"colors":colors,"save":save,
         "z":z,"lag":lag,"extra":extra,"center":center,"ranges":ranges}),
    )
}
