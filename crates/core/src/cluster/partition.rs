//! GeoDa-style multi-start partitioning (Vol. 2 Ch. 6–7).
//! Use one restart index per initialization as in KClusterDlg::Run, so
//! platform and worker availability do not change the search order.
mod relocation_steps;
use super::{means, squared, Rows};
use crate::{
    dataset::Dataset,
    lesson_cluster::pca,
    spectral::{transformation, Transform},
};
use serde::Deserialize;
use serde_json::{json, Value};

pub(crate) struct Matrix {
    pub raw: Rows,
    pub scaled: Rows,
    pub names: Vec<String>,
    pub variance: Vec<f64>,
}
pub(crate) fn prepare(
    ds: &Dataset,
    x: &[String],
    pcs: usize,
    mode: &Transform,
) -> Result<Matrix, String> {
    let n = ds.keys.len();
    if x.is_empty()
        || x.len() > 32
        || n > 1_000_000 / x.len()
        || x.iter().enumerate().any(|(i, v)| x[..i].contains(v))
    {
        return Err("Select 1–32 distinct variables and at most one million cells.".into());
    }
    if pcs > x.len() || pcs >= n {
        return Err("Too many principal components.".into());
    }
    let (names, cols, variance) = if pcs > 0 {
        let f = pca::fit(ds, x, &json!({"solver":"SVD","transform":"z"}))?;
        let names = (1..=pcs).map(|i| format!("PC{i}")).collect();
        let shares = f
            .scores
            .iter()
            .take(pcs)
            .map(|s| s.iter().map(|v| v * v).sum::<f64>() / ((n - 1) * x.len()) as f64)
            .collect();
        (
            names,
            f.scores.into_iter().take(pcs).collect::<Rows>(),
            shares,
        )
    } else {
        (
            x.to_vec(),
            x.iter().map(|name| ds.numeric(name)).collect(),
            vec![],
        )
    };
    let mut raw = vec![Vec::with_capacity(names.len()); n];
    let mut scaled = raw.clone();
    for (c, col) in names.iter().zip(cols) {
        let (a, b) = transformation(&col, n, c, mode)?;
        for (i, v) in col.into_iter().enumerate() {
            raw[i].push(v);
            scaled[i].push((v - a) / b);
        }
    }
    Ok(Matrix {
        raw,
        scaled,
        names,
        variance,
    })
}

#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Init {
    #[serde(rename = "kmeans++")]
    Plus,
    Random,
}
#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Distance {
    Euclidean,
    Manhattan,
}
#[derive(Default, Deserialize)]
#[serde(rename_all = "lowercase")]
enum RandomArithmetic {
    #[default]
    Fused,
    Split,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Options {
    #[serde(skip)]
    median: bool,
    init: Init,
    distance: Distance,
    starts: usize,
    #[serde(default)]
    random_arithmetic: RandomArithmetic,
    #[serde(default)]
    inspect_starts: bool,
    iterations: usize,
    transform: Transform,
    #[serde(default)]
    components: usize,
    #[serde(default)]
    bound: f64,
    bound_field: Option<String>,
    #[serde(default)]
    elbow: bool,
    #[serde(default)]
    explain: bool,
    #[serde(default)]
    seed_rows: Vec<usize>,
}

#[cfg(test)]
mod restart_sampling {
    use super::{binomial, Generator, RandomArithmetic};

    #[test]
    fn geoda_arm64_and_split_rounding_match_cpp_seed_one() {
        // Chicago SDOH. At the sixth draw 278 observations remain.
        for (mode, expected) in [
            (RandomArithmetic::Fused, [94, 106, 101, 103, 106, 92, 91]),
            (RandomArithmetic::Split, [94, 106, 101, 103, 106, 91, 90]),
        ] {
            let mut rng = Generator(1, 1);
            for _ in 0..791 {
                rng.next();
            }
            let mut n = 791 - 8;
            for (i, size) in expected.into_iter().enumerate() {
                let count = binomial(&mut rng, n, 1. / (8 - i) as f64, &mode);
                assert_eq!(count + 1, size);
                n -= count;
            }
        }
    }
}

// Combined L'Ecuyer generator. Integer modular arithmetic avoids signed
// overflow and makes the two target platforms produce identical draws.
struct Generator(i64, i64);
impl Generator {
    fn next(&mut self) -> f64 {
        self.0 = self.0 * 40014 % 2147483563;
        self.1 = self.1 * 40692 % 2147483399;
        let z = self.0 - self.1;
        (if z < 1 { z + 2147483562 } else { z }) as f64 * (1. / 2147483563.)
    }
}
fn distance(x: &[f64], y: &[f64], kind: &Distance) -> f64 {
    if *kind == Distance::Manhattan {
        x.iter()
            .zip(y)
            .map(|(a, b)| (a - b).abs())
            .sum::<f64>()
            .sqrt()
    } else {
        squared(x, y)
    }
}

// Binomial mixture (Kachitvichyanukul and Schmeiser). Match the draw
// sequence of GeoDa's cluster.cpp; compare likelihood ratios directly
// rather than using its Stirling squeeze. A group receives one guaranteed
// member in addition to its share of the multinomial draw.
fn binomial(rng: &mut Generator, n: usize, p: f64, arithmetic: &RandomArithmetic) -> usize {
    let q = 1. - p;
    let mean = p * n as f64;
    let odds = p / q;
    let f = odds * (n + 1) as f64;
    if mean < 30. {
        let mut u = rng.next();
        let mut prob = libm::exp(n as f64 * libm::log(q));
        for x in 0..n {
            if u < prob {
                return x;
            }
            u -= prob;
            prob *= f / (x + 1) as f64 - odds;
        }
        return n;
    }
    // cluster.cpp is built with multiply-add contraction on Apple Silicon.
    // e.g. 278*(1/3)+1/3 rounds to 93 in one operation but just below
    // 93 in two. A changed BTPE mode also changes subsequent RNG draws.
    let fm = match arithmetic {
        RandomArithmetic::Fused => (n as f64).mul_add(p, p),
        RandomArithmetic::Split => mean + p,
    };
    let mode = fm as usize;
    let x0 = mode as f64 + 0.5;
    let radius = (2.195 * (mean * q).sqrt() - 4.6 * q).floor() + 0.5;
    let (left, right) = (x0 - radius, x0 + radius);
    let slope = |a: f64| a * (1. + a * 0.5);
    let dl = slope((fm - left) / (fm - left * p));
    let dr = slope((right - fm) / (right * q));
    let c = 0.134 + 20.5 / (15.3 + mode as f64);
    let flat = radius * (1. + 2. * c);
    let tail = flat + c / dl;
    loop {
        let u = rng.next() * (tail + c / dr);
        let mut v = rng.next();
        if u <= radius {
            return (x0 - radius * v + u) as usize;
        }
        let candidate = if u <= flat {
            let a = left + (u - radius) / c;
            v = v * c + 1. - (x0 - a).abs() / radius;
            if v > 1. {
                continue;
            }
            a
        } else if u <= tail {
            let x = left + libm::log(v) / dl;
            v *= (u - flat) * dl;
            x
        } else {
            let x = right - libm::log(v) / dr;
            v *= (u - tail) * dr;
            x
        };
        if candidate <= -1. || candidate >= (n + 1) as f64 {
            continue;
        }
        let y = candidate as usize;
        let mut ratio = 1.;
        for j in mode + 1..=y {
            ratio *= f / j as f64 - odds;
        }
        for j in y + 1..=mode {
            ratio /= f / j as f64 - odds;
        }
        if v <= ratio {
            return y;
        }
    }
}

fn medians(rows: &Rows, labels: &[usize], k: usize) -> (Rows, Vec<usize>) {
    let mut sets = vec![vec![]; k];
    for (&g, r) in labels.iter().zip(rows) {
        sets[g].push(r);
    }
    let sizes = sets.iter().map(Vec::len).collect();
    let centers = sets
        .iter()
        .map(|members| {
            (0..rows[0].len())
                .map(|c| {
                    let mut values = members.iter().map(|r| r[c]).collect::<Vec<_>>();
                    let n = values.len();
                    let (left, mid, _) = values.select_nth_unstable_by(n / 2, f64::total_cmp);
                    if n % 2 == 1 {
                        *mid
                    } else {
                        *mid * 0.5 + left.iter().copied().fold(f64::NEG_INFINITY, f64::max) * 0.5
                    }
                })
                .collect()
        })
        .collect();
    (centers, sizes)
}

fn initialize(
    rows: &Rows,
    k: usize,
    seed: i64,
    o: &Options,
    seeds: &mut Vec<usize>,
) -> Result<Vec<usize>, String> {
    if !o.seed_rows.is_empty() {
        seeds.extend_from_slice(&o.seed_rows);
        return relocation_steps::from_seeds(rows, seeds);
    }
    let n = rows.len();
    let mut rng = Generator(seed, seed);
    for _ in 0..n {
        rng.next();
    }
    if o.init == Init::Random {
        let mut labels = vec![];
        let mut remaining = n - k;
        for group in 0..k - 1 {
            let count = binomial(
                &mut rng,
                remaining,
                1. / (k - group) as f64,
                &o.random_arithmetic,
            );
            labels.extend(std::iter::repeat_n(group, 1 + count));
            remaining -= count;
        }
        labels.resize(n, k - 1);
        for i in 0..n {
            labels.swap(i, i + (rng.next() * (n - i) as f64) as usize);
        }
        return Ok(labels);
    }
    let mut labels = vec![0; n];
    let first = (rng.next() * n as f64) as usize;
    if o.explain {
        seeds.push(first);
    }
    let mut costs: Vec<_> = rows
        .iter()
        .map(|x| distance(x, &rows[first], &o.distance))
        .collect();
    let trials = 2 + libm::log(k as f64) as usize;
    for g in 1..k {
        let potential = costs.iter().sum::<f64>();
        if !potential.is_finite() || potential <= 0. {
            return Err("KMeans++ requires at least k distinct, finite observations.".into());
        }
        let mut best = f64::INFINITY;
        let mut chosen = 0;
        for _ in 0..trials {
            let mut u = rng.next() * potential;
            let candidate = costs
                .iter()
                .position(|v| {
                    u -= v;
                    u <= 0.
                })
                .unwrap_or(n - 1);
            let sum = rows
                .iter()
                .zip(&costs)
                .map(|(x, d)| d.min(distance(x, &rows[candidate], &o.distance)))
                .sum::<f64>();
            if sum < best {
                best = sum;
                chosen = candidate;
            }
        }
        if o.explain {
            seeds.push(chosen);
        }
        for (i, x) in rows.iter().enumerate() {
            let v = distance(x, &rows[chosen], &o.distance);
            if v < costs[i] {
                labels[i] = g;
                costs[i] = v;
            }
        }
    }
    Ok(labels)
}

struct Trial {
    objective: f64,
    labels: Vec<usize>,
    iterations: usize,
    converged: bool,
    seeds: Vec<usize>,
    history: Vec<Vec<usize>>,
}
fn relocate(rows: &Rows, k: usize, seed: i64, o: &Options) -> Result<Trial, String> {
    let mut seeds = Vec::new();
    let mut labels = initialize(rows, k, seed, o, &mut seeds)?;
    let mut history = Vec::new();
    if o.explain {
        history.push(labels.clone());
    }
    let mut previous = f64::INFINITY;
    for it in 1..=o.iterations {
        let (centers, mut sizes) = if o.median {
            medians(rows, &labels, k)
        } else {
            means(rows, &labels, k)
        };
        let mut moved = false;
        let mut cost = 0.;
        for (x, id) in rows.iter().zip(&mut labels) {
            // GeoDa protects singleton clusters during relocation.
            if sizes[*id] == 1 {
                continue;
            }
            let mut best = (*id, distance(x, &centers[*id], &o.distance));
            for (i, c) in centers.iter().enumerate() {
                if i == *id {
                    continue;
                }
                let d = distance(x, c, &o.distance);
                if d < best.1 {
                    best = (i, d);
                }
            }
            if best.0 != *id {
                moved = true;
                sizes[*id] -= 1;
                sizes[best.0] += 1;
                *id = best.0;
            }
            cost += best.1;
        }
        if o.explain {
            history.push(labels.clone());
        }
        let converged = !moved || cost >= previous;
        if converged || it == o.iterations {
            return Ok(Trial {
                objective: cost,
                labels,
                iterations: it,
                converged,
                seeds,
                history,
            });
        }
        previous = cost;
    }
    unreachable!()
}
fn best(
    data: &Matrix,
    k: usize,
    seed: i64,
    o: &Options,
    weights: &[f64],
    total: f64,
) -> Result<Option<Value>, String> {
    let mut winner: Option<Trial> = None;
    let mut accepted = 0;
    let mut best_seed = seed;
    let mut starts = vec![];
    for i in 0..o.starts {
        let trial = relocate(&data.scaled, k, seed + i as i64, o)?;
        let mut feasible = true;
        if !weights.is_empty() {
            let mut sums = vec![0.; k];
            for (&g, &v) in trial.labels.iter().zip(weights) {
                sums[g] += v;
            }
            feasible = sums.iter().all(|&v| v >= o.bound);
        }
        if o.inspect_starts {
            // Keep construction IDs. Compare co-membership, never label
            // numbers, against the sorted (or manually reordered) map.
            starts.push(json!({"seed":seed + i as i64,"labels":trial.labels,
                "iterations":trial.iterations,"cost":trial.objective,
                "feasible":feasible,"converged":trial.converged}));
        }
        if !feasible {
            continue;
        }
        accepted += 1;
        if winner
            .as_ref()
            .is_none_or(|b| trial.objective < b.objective)
        {
            best_seed = seed + i as i64;
            winner = Some(trial);
        }
    }
    let Some(best) = winner else {
        return Ok(None);
    };
    let mut labels = best.labels;
    let mut counts = vec![0; k];
    let mut order = vec![];
    for &i in &labels {
        if counts[i] == 0 {
            order.push(i);
        }
        counts[i] += 1;
    }
    order.sort_by_key(|&i| std::cmp::Reverse(counts[i]));
    for (i, &group) in order.iter().enumerate() {
        counts[group] = i;
    }
    for g in &mut labels {
        *g = counts[*g];
    }
    let (centers, sizes) = if o.median {
        medians(&data.raw, &labels, k)
    } else {
        means(&data.raw, &labels, k)
    };
    let mut distances = Value::Null;
    if o.median {
        let (middle, _) = medians(&data.scaled, &labels, k);
        let (global, _) = medians(&data.scaled, &vec![0; labels.len()], 1);
        let mut parts = vec![0.; k];
        let mut total = 0.;
        for (row, &g) in data.scaled.iter().zip(&labels) {
            for (j, v) in row.iter().enumerate() {
                parts[g] += (v - middle[g][j]).abs();
                total += (v - global[0][j]).abs();
            }
        }
        let within = parts.iter().sum::<f64>();
        distances = json!({"groups":parts,"total":total,"within":within,"ratio":within/total});
    }
    let (z, _) = means(&data.scaled, &labels, k);
    let mut groups = vec![0.; k];
    let mut sums = vec![0.; k];
    for (i, g) in labels.iter_mut().enumerate() {
        groups[*g] += squared(&data.scaled[i], &z[*g]);
        if !weights.is_empty() {
            sums[*g] += weights[i];
        }
        *g += 1;
    }
    let within = groups.iter().sum::<f64>();
    let mut result = json!({"k":k,"labels":labels,"sizes":sizes,"centers":centers,"groups":groups,
        "total":total,"within":within,"between":total-within,"ratio":1.-within/total,
        "accepted":accepted,"bestSeed":best_seed,"iterations":best.iterations,"converged":best.converged});
    if o.inspect_starts {
        result["initializations"] = Value::Array(starts);
    }
    if o.explain {
        result["relocation"] = relocation_steps::summary(
            &data.scaled,
            &best.seeds,
            &best.history,
            !o.seed_rows.is_empty(),
            total,
        );
    }
    if o.median {
        result["distances"] = distances;
    }
    if !weights.is_empty() {
        result["boundSums"] = json!(sums);
    }
    Ok(Some(result))
}

pub(crate) fn run(
    ds: &Dataset,
    x: &[String],
    k: usize,
    seed: u64,
    options: &Value,
    median: bool,
) -> Result<Value, String> {
    let mut o: Options = serde_json::from_value(options.clone())
        .map_err(|e| format!("Invalid partition settings: {e}"))?;
    let n = ds.keys.len();
    o.median = median;
    if median && (o.init != Init::Random || o.distance != Distance::Manhattan || o.elbow) {
        return Err("K Medians requires random initialization and Manhattan distance.".into());
    }
    if !(2..=n.min(20)).contains(&k)
        || !(1..=1000).contains(&o.starts)
        || !(1..=10000).contains(&o.iterations)
        || !(1..=2147480000).contains(&seed)
    {
        return Err(
            "Choose 2–20 clusters, 1–1000 re-runs, 1–10000 iterations and a seed in 1–2147480000."
                .into(),
        );
    }
    if o.inspect_starts && (o.elbow || o.explain || n > 200_000 / o.starts) {
        return Err("Inspect re-runs supports at most 200,000 row × restart assignments. Turn off Elbow plot and Show steps.".into());
    }
    if !o.seed_rows.is_empty() && (!o.explain || o.seed_rows.len() != k) {
        return Err("Choose one seed per cluster and enable Show steps.".into());
    }
    if o.explain
        && (median
            || o.init != Init::Plus
            || o.distance != Distance::Euclidean
            || n > 32
            || o.starts != 1
            || o.iterations > 100
            || o.bound > 0.
            || o.elbow)
    {
        return Err("Show steps requires at most 32 rows, one start, up to 100 iterations, Euclidean KMeans++ or explicit seeds, no bound or elbow plot.".into());
    }
    if o.elbow && (n > 5000 || o.bound > 0.) {
        return Err(
            "Use at most 5,000 observations and disable the bound to draw an elbow plot.".into(),
        );
    }
    let data = prepare(ds, x, o.components, &o.transform)?;
    let center = means(&data.scaled, &vec![0; n], 1).0;
    let total = data
        .scaled
        .iter()
        .map(|row| squared(row, &center[0]))
        .sum::<f64>();
    if !total.is_finite() || total <= 0. {
        return Err("Clustering requires varying finite values.".into());
    }
    if !o.bound.is_finite() || o.bound < 0. {
        return Err("The minimum bound must be nonnegative.".into());
    }
    let weights = if o.bound > 0. {
        let col = ds.numeric(o.bound_field.as_deref().ok_or("Select a bound variable.")?);
        if col.iter().any(|v| !v.is_finite() || *v < 0.)
            || col.iter().sum::<f64>() < o.bound * k as f64
        {
            return Err(
                "Use a complete nonnegative field with a total of at least k times the minimum."
                    .into(),
            );
        }
        col
    } else {
        vec![]
    };
    let mut result=best(&data,k,seed as i64,&o,&weights,total)?.ok_or("None of the initializations satisfied the minimum bound. Increase re-runs or reduce the bound.")?;
    if o.components > 0 {
        result["projected"] = json!((0..o.components.min(2))
            .map(|c| data.raw.iter().map(|r| r[c]).collect::<Vec<_>>())
            .collect::<Rows>());
    }
    if o.elbow {
        let mut plot = vec![json!({"k":1,"within":total,"ratio":0.})];
        for size in 2..=20.min(n) {
            let point = if size == k {
                result.clone()
            } else {
                best(&data, size, seed as i64, &o, &[], total)?.unwrap()
            };
            plot.push(json!({"k":size,"within":point["within"],"ratio":point["ratio"]}));
        }
        result["elbow"] = Value::Array(plot);
    }
    result.as_object_mut().unwrap().extend(json!({"model":if median{"kmedians"}else{"kmeans"},"n":n,"x":data.names,"sourceFields":x,"options":options,"starts":o.starts,"max_iterations":o.iterations,"seed":seed,"proportion":data.variance,"merges":[]}).as_object().unwrap().clone());
    Ok(result)
}
