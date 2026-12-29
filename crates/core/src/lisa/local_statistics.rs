//! Local Moran, median, Geary and Getis–Ord statistics (GeoDa I Chapters 16–18).
//!
//! Keep the observed weights separate from the sampling pool. Each trial
//! samples without replacement, excludes the focal observation, and uses
//! the same last-in, first-out order as GeoDaSet.
use crate::{
    dataset::Dataset,
    lisa::{permutations::ConditionalSampler, pseudo_p, quadrant},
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

struct FocalSite {
    statistic: Statistic,
    x: f64,
    z: f64,
    k: f64,
    total: f64,
    standard: bool,
}
impl FocalSite {
    fn permuted_score(&self, values: &[f64], sample: &[usize], buffer: &mut Vec<f64>) -> f64 {
        let mut sum = 0.;
        let mut sum_of_squares = 0.;
        buffer.clear();
        for &slot in sample.iter().rev() {
            let value = values[slot];
            if self.statistic == Statistic::Median {
                buffer.push(value);
            } else {
                sum += value;
                if self.statistic == Statistic::Geary {
                    sum_of_squares += value * value;
                }
            }
        }
        self.score(sum, sum_of_squares, buffer, true)
    }

    fn getis_cluster(&self, observed: f64, pool: usize) -> i8 {
        // G* includes the focal observation in both the row and the population.
        let include_self = self.statistic == Statistic::GStar;
        let weight_sum = if self.standard {
            1.
        } else if include_self {
            self.k + 1.
        } else {
            self.k
        };
        let population = if include_self { pool } else { pool - 1 };
        let expected = weight_sum / population as f64;
        if observed > expected {
            1
        } else {
            2
        }
    }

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
    other_columns: &[Vec<f64>],
    permutation: bool,
) -> (f64, f64) {
    let mut score = 0.;
    let mut lag = 0.;
    let k = row.len() as f64;
    for column in std::iter::once(first).chain(other_columns.iter().map(Vec::as_slice)) {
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
    let p = (other_columns.len() + 1) as f64;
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
pub(crate) fn box_map(ds: &Dataset, w: &Weights, params: &Value) -> Result<Value, String> {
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
    let avg = raw
        .iter()
        .zip(eligible)
        .filter(|(_, ok)| *ok)
        .map(|(&v, _)| v)
        .sum::<f64>()
        / pool as f64;
    let mut counts = Vec::with_capacity(raw.len());
    let mut lag = Vec::with_capacity(raw.len());
    for row in &rows {
        let mut bins = [0u32; 6];
        for &j in row {
            bins[classes[j] as usize] += 1;
        }
        counts.push(bins);
        lag.push(
            (!row.is_empty()).then(|| row.iter().map(|&j| raw[j]).sum::<f64>() / row.len() as f64),
        );
    }
    Ok(
        json!({"theme":theme.metadata(),"classes":classes,"lag":lag,"counts":counts,"mean":avg,"pool":pool}),
    )
}

/// The first column carries the joint missing-value mask. Additional columns
/// use that same mask when standardized and sampled.
struct Input {
    statistic: Statistic,
    raw: Vec<f64>,
    other_columns: Vec<Vec<f64>>,
    extra: Vec<Value>,
}

fn prepare_input(ds: &Dataset, kind: &str, fields: &[String]) -> Result<Input, String> {
    let mut extra = vec![];
    let mut other_columns = Vec::new();
    let multivariate_geary = kind == "gearyMulti";
    let bivariate_moran = kind == "localBi";
    let (statistic, raw) = match kind {
        "gearyMulti" | "localBi" => {
            if fields.len() < 2
                || (bivariate_moran && fields.len() != 2)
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
                other_columns.push(column);
            }
            (
                if multivariate_geary {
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
            let input = crate::moran_variables::values(ds, method, fields)?;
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
    Ok(Input {
        statistic,
        raw,
        other_columns,
        extra,
    })
}

/// Compute per-row statistics and permutation probabilities. Significance
/// thresholds are applied separately so users can refilter the same result.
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
    let Input {
        statistic,
        raw,
        other_columns,
        extra,
    } = prepare_input(ds, kind, fields)?;
    let multivariate_geary = statistic == Statistic::Geary && !other_columns.is_empty();
    let bivariate_moran = statistic == Statistic::Moran && !other_columns.is_empty();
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
    let width = if multivariate_geary { fields.len() } else { 1 };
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
    for column in other_columns {
        let total = column
            .iter()
            .zip(&eligible)
            .filter_map(|(&x, &valid)| valid.then_some(x))
            .sum();
        standardized.push(standardize(&column, &eligible, pool, total)?);
    }
    // A bivariate lag uses the second field. Getis–Ord uses raw values.
    let values = if getis {
        &raw
    } else if bivariate_moran {
        &standardized[0]
    } else {
        &z
    };
    let mut local = vec![f64::NAN; n];
    let mut p = local.clone();
    let mut lag = local.clone();
    let mut cluster = vec![-2i8; n];
    let mut buffer = Vec::new();
    let ranges = options
        .get("ranges")
        .map(|n| {
            n.as_u64()
                .filter(|&r| (1..=256).contains(&r))
                .ok_or("Choose 1–256 permutation ranges")
        })
        .transpose()?
        .unwrap_or(6) as usize;
    let mut sampler = ConditionalSampler::new(&eligible, seed, ranges);
    let use_median = statistic == Statistic::Median;
    let geary = statistic == Statistic::Geary;
    for (i, row) in rows.iter().enumerate() {
        sampler.begin_row(i);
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
        let site = FocalSite {
            statistic,
            x: raw[i],
            z: z[i],
            k,
            total,
            standard,
        };
        let sum = row.iter().map(|&j| values[j]).sum::<f64>();
        let square = row.iter().map(|&j| values[j] * values[j]).sum::<f64>();
        buffer.clear();
        if use_median {
            buffer.extend(row.iter().map(|&j| values[j]))
        }
        if multivariate_geary {
            (local[i], lag[i]) = multivariate(i, row, &z, &standardized, false);
        } else {
            local[i] = site.score(sum, square, &mut buffer, false);
            lag[i] = if use_median {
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
        let mut tail_count = 0usize;
        let mut score_sum = 0.;
        for _ in 0..permutations {
            let sample = sampler
                .sample(i, row.len())
                .ok_or("Too many rejected samples. Reduce the permutation count.")?;
            let score = if multivariate_geary {
                // All columns must consume the same GeoDaSet pop order.
                sample.reverse();
                multivariate(i, sample, &z, &standardized, true).0
            } else {
                site.permuted_score(values, sample, &mut buffer)
            };
            if geary {
                score_sum += score;
                tail_count += usize::from(score <= local[i]);
            } else {
                tail_count += usize::from(score >= local[i]);
            }
        }
        if geary {
            // Geary chooses the tail relative to the simulated mean.
            // An exact tie is classified as positive.
            let positive = local[i] <= score_sum / permutations as f64;
            let count = if positive {
                tail_count
            } else {
                permutations - tail_count
            };
            p[i] = (count + 1) as f64 / (permutations + 1) as f64;
            cluster[i] = geary_cluster(multivariate_geary, positive, z[i], lag[i]);
        } else {
            p[i] = pseudo_p(tail_count, permutations);
            cluster[i] = if getis {
                site.getis_cluster(local[i], pool)
            } else {
                quadrant(z[i], lag[i]) as i8
            };
        }
    }

    let center = if use_median {
        median_quadrants(&z, &lag, &mut cluster, options["medianAxes"] == "separate")
    } else {
        Value::Null
    };
    let (labels, colors, save) = legend_and_fields(statistic, multivariate_geary);
    Ok(json!({
        "local": local, "p": p, "quadrant": cluster,
        "labels": labels, "colors": colors, "save": save,
        "z": z, "lag": lag, "extra": extra, "center": center, "ranges": ranges,
    }))
}

// These codes index the labels and colors returned by legend_and_fields.
fn geary_cluster(multivariate: bool, positive: bool, z: f64, lag: f64) -> i8 {
    match (multivariate, positive) {
        (true, true) => 1,
        (true, false) => 2,
        (false, false) => 4,
        (false, true) if z > 0. && lag > 0. => 1,
        (false, true) if z < 0. && lag < 0. => 2,
        (false, true) => 3,
    }
}

fn median_quadrants(z: &[f64], lag: &[f64], cluster: &mut [i8], separate_axes: bool) -> Value {
    let median_z = finite_median(z);
    let median_lag = finite_median(lag);
    // Classic GeoDa centers both axes on the value median. The textbook
    // plot can instead center the second axis on the lag median.
    let y = if separate_axes { median_lag } else { median_z };
    for (i, code) in cluster.iter_mut().enumerate() {
        if *code > 0 {
            *code = quadrant(z[i] - median_z, lag[i] - y) as i8;
        }
    }
    json!({"z": median_z, "lag": median_lag, "reference": [median_z, y]})
}

fn legend_and_fields(statistic: Statistic, multivariate_geary: bool) -> (Value, Value, Value) {
    if matches!(statistic, Statistic::G | Statistic::GStar) {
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
    } else if multivariate_geary {
        (
            json!(["Not Significant", "Positive", "Negative"]),
            json!(["#dedede", "#bf412f", "#2767ba"]),
            json!(["Geary_I", "Geary_CL", "Geary_P"]),
        )
    } else if statistic == Statistic::Geary {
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
    }
}
