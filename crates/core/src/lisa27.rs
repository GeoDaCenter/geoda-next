//! GeoDa I Chapters 16–18. Conditional randomization in immutable row order.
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

// The reference GeoDa build contracts the observed subtract and product.
// Keep the division in each simulated score after the product. A single ULP
// determines ties in the permutation tail, including Oaxaca rows 35 and 461.
fn geary_score(z: f64, sum: f64, square: f64, k: f64, permutation: bool) -> f64 {
    let base = if permutation {
        z * z - 2. * z * sum / k
    } else {
        (-2. * z).mul_add(sum / k, z * z)
    };
    base + square / k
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
            Statistic::Geary => geary_score(self.z, sum, square, self.k, permutation),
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

fn standardize(
    raw: &[f64],
    eligible: &[bool],
    pool: usize,
    total: f64,
) -> Result<Vec<f64>, String> {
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
    Ok(z)
}

// A single permutation moves entire attribute tuples, preserving correlation.
// Use the same operation order as LocalGearyCoordinator for exact tail ties.
fn multivariate(
    i: usize,
    row: &[usize],
    first: &[f64],
    others: &[Vec<f64>],
    permutation: bool,
) -> (f64, f64) {
    let mut score = 0.;
    let mut lag = 0.;
    let k = row.len() as f64;
    for column in std::iter::once(first).chain(others.iter().map(Vec::as_slice)) {
        let mut sum = 0.;
        let mut square = 0.;
        for &j in row {
            let x = column[j];
            sum += x;
            square += x * x;
        }
        score += geary_score(column[i], sum, square, k, permutation);
        lag += sum / k;
    }
    let p = (others.len() + 1) as f64;
    (score / p, lag / p)
}

fn graph(w: &Weights, raw: &[f64]) -> (Vec<Vec<usize>>, Vec<bool>) {
    let n = raw.len();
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
    (rows, eligible)
}

/// Use the Local Moran graph (including asymmetric links and missing-value
/// exclusions) for the lag, but the full finite map column for box hinges.
pub(crate) fn box_map(ds: &Dataset, w: &Weights, params: &Value) -> Result<Value,String> {
    let field = params["field"].as_str().ok_or("Choose a field.")?;
    let style = match params["method"].as_str() {
        Some("box15") => "box15",
        Some("box30") => "box30",
        _ => return Err("Choose a 1.5 or 3.0 hinge.".into()),
    };
    let theme = crate::theme::Theme::new(ds, field, field, field, style, 6)?;
    let classes = theme.assignments();
    let raw = ds.numeric(field);
    let (rows, eligible) = graph(w, &raw);
    let pool = eligible.iter().filter(|&&v| v).count();
    if pool < 2 {
        return Err("At least two locations with valid neighbors are required.".into());
    }
    let avg = raw.iter().zip(eligible).filter(|(_,ok)| *ok).map(|(&v,_)| v).sum::<f64>() / pool as f64;
    let mut counts = Vec::with_capacity(raw.len());
    let mut lag = Vec::with_capacity(raw.len());
    for row in &rows {
        let mut bins = [0u32;6];
        for &j in row {
            bins[classes[j] as usize] += 1;
        }
        counts.push(bins);
        lag.push((!row.is_empty()).then(|| row.iter().map(|&j| raw[j]).sum::<f64>() / row.len() as f64));
    }
    Ok(json!({"theme":theme.metadata(),"classes":classes,"lag":lag,"counts":counts,"mean":avg,"pool":pool}))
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
    let mut others = Vec::new();
    let multi = kind == "gearyMulti";
    let bi = kind == "localBi";
    let (statistic, raw) = match kind {
        "gearyMulti" | "localBi" => {
            if fields.len() < 2
                || (bi && fields.len() != 2)
                || fields
                    .iter()
                    .collect::<std::collections::HashSet<_>>()
                    .len()
                    != fields.len()
                || fields
                    .iter()
                    .any(|field| ds.numeric_buffer(field).is_none())
            {
                return Err("Select distinct numeric variables.".into());
            }
            let mut first = ds.numeric(&fields[0]);
            for field in &fields[1..] {
                let column = ds.numeric(field);
                for (x, &y) in first.iter_mut().zip(&column) {
                    if !y.is_finite() {
                        *x = f64::NAN
                    }
                }
                others.push(column);
            }
            (
                if multi {
                    Statistic::Geary
                } else {
                    Statistic::Moran
                },
                first,
            )
        }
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
    let (rows, eligible) = graph(w, &raw);
    let pool = eligible.iter().filter(|&&valid| valid).count();
    if pool < 2 {
        return Err("At least two locations with valid neighbors are required".into());
    }
    let draws = rows.iter().map(Vec::len).sum::<usize>();
    // Chicago SDOH Queen, 5,186 links × 99,999 draws. Keep the rejection
    // budget above this limit, and cap the additional multivariate work.
    let width = if multi { fields.len() } else { 1 };
    if draws > 530_000_000 / permutations || draws > 1_590_000_000 / width / permutations {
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
    let z = standardize(&raw, &eligible, pool, total)?;
    let mut standardized = Vec::new();
    for column in others {
        let total = column
            .iter()
            .zip(&eligible)
            .filter_map(|(&x, &valid)| valid.then_some(x))
            .sum();
        standardized.push(standardize(&column, &eligible, pool, total)?);
    }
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
        let values = if getis {
            &raw
        } else if bi {
            &standardized[0]
        } else {
            &z
        };
        let sum = row.iter().map(|&j| values[j]).sum::<f64>();
        let square = row.iter().map(|&j| values[j] * values[j]).sum::<f64>();
        buffer.clear();
        if mid {
            buffer.extend(row.iter().map(|&j| values[j]))
        }
        if multi {
            (local[i], lag[i]) = multivariate(i, row, &z, &standardized, false);
        } else {
            local[i] = site.score(sum, square, &mut buffer, false);
            lag[i] = if mid {
                median(&mut buffer)
            } else if getis {
                row.iter().map(|&j| z[j]).sum::<f64>() / k
            } else {
                sum / k
            };
        }
        if !local[i].is_finite() {
            continue;
        }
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
            if multi {
                sample.reverse();
                let (score, _) = multivariate(i, &sample, &z, &standardized, true);
                for &j in &sample {
                    seen[j] = false
                }
                sample.clear();
                score_sum += score;
                larger += usize::from(score <= local[i]);
                continue;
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
            cluster[i] = if multi {
                if positive {
                    1
                } else {
                    2
                }
            } else if !positive {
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
    } else if multi {
        (
            json!(["Not Significant", "Positive", "Negative"]),
            json!(["#dedede", "#bf412f", "#2767ba"]),
            json!(["Geary_I", "Geary_CL", "Geary_P"]),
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
