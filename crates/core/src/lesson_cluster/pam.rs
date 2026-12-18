//! BUILD followed by cached FastPAM swaps. Row positions remain dataset slots.
use crate::{
    dataset::Dataset,
    spectral::{transform, Transform},
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Config {
    k: usize,
    iterations: usize,
    distance: String,
    transform: Transform,
    fast_swap: String,
}

fn assign(d: &[Vec<f64>], medoids: &[usize]) -> Vec<(usize, f64, f64)> {
    d.iter()
        .map(|row| {
            let mut best = (0, f64::INFINITY, f64::INFINITY);
            for (j, &m) in medoids.iter().enumerate() {
                let v = row[m];
                if v < best.1 {
                    best = (j, v, best.1);
                } else {
                    best.2 = best.2.min(v);
                }
            }
            best
        })
        .collect()
}

fn fit(
    d: &[Vec<f64>],
    k: usize,
    limit: usize,
    fast: bool,
) -> Result<(Vec<usize>, f64, usize), String> {
    let n = d.len();
    let mut medoids = Vec::with_capacity(k);
    let mut costs = vec![f64::INFINITY; n];
    for _ in 0..k {
        let (pos, _) = d
            .iter()
            .enumerate()
            .filter(|(i, _)| costs[*i] > 0.)
            .map(|(i, row)| {
                (
                    i,
                    row.iter().zip(&costs).map(|(x, &y)| x.min(y)).sum::<f64>(),
                )
            })
            .min_by(|a, b| a.1.total_cmp(&b.1))
            .ok_or("Choose fewer clusters than distinct observations")?;
        medoids.push(pos);
        for (cost, &v) in costs.iter_mut().zip(&d[pos]) {
            *cost = cost.min(v);
        }
    }
    let mut state = assign(d, &medoids);
    let mut total: f64 = state.iter().map(|v| v.1).sum();
    let mut swaps = 0;
    for _ in 0..limit {
        // For a new candidate, the gain from adding it is common to all k
        // replacements. Only points losing their current medoid need a penalty.
        let mut proposals = vec![(0., 0usize); k];
        let mut penalty = vec![0.; k];
        for (h, row) in d.iter().enumerate() {
            if state[h].1 == 0. {
                continue;
            }
            penalty.fill(0.);
            let mut gain = 0.;
            for (&v, &(j, a, b)) in row.iter().zip(&state) {
                gain += a.min(v) - a;
                penalty[j] += b.min(v) - a.min(v);
            }
            for j in 0..k {
                let delta = gain + penalty[j];
                if delta < proposals[j].0 {
                    proposals[j] = (delta, h);
                }
            }
        }
        let mut order: Vec<_> = (0..k).collect();
        order.sort_by(|&a, &b| proposals[a].0.total_cmp(&proposals[b].0));
        let initial = swaps;
        for j in order {
            let (expected, h) = proposals[j];
            if expected >= -1e-12 * total || state[h].1 == 0. {
                continue;
            }
            let old = medoids[j];
            medoids[j] = h;
            let trial = assign(d, &medoids);
            let next = trial.iter().map(|v| v.1).sum::<f64>();
            if next >= total * (1. - 1e-12)
                || (!fast && initial != swaps && next - total > expected)
            {
                medoids[j] = old;
                continue;
            }
            state = trial;
            total = next;
            swaps += 1;
        }
        if swaps == initial {
            break;
        }
    }
    Ok((medoids, total, swaps))
}

pub(super) fn run(ds: &Dataset, fields: &[String], opts: &Value) -> Result<Value, String> {
    let c: Config = serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    if !(2..=3000).contains(&n)
        || !(2..=n.min(64)).contains(&c.k)
        || !(1..=1000).contains(&c.iterations)
        || n * n * (c.k + c.iterations + fields.len()) > 800_000_000
        || !matches!(c.distance.as_str(), "euclidean" | "manhattan")
        || !matches!(c.fast_swap.as_str(), "on" | "off")
    {
        return Err("FastPAM needs 2–3,000 rows, 2–64 clusters and 1–1,000 iterations. Reduce the number of iterations or variables for a large sample.".into());
    }
    let z = transform(ds, fields, &c.transform)?;
    let mut d = vec![vec![0.; n]; n];
    for i in 0..n {
        for j in 0..i {
            // GeoDa cluster.cpp's two equal-weight dissimilarities.
            let v = if c.distance == "euclidean" {
                z[i].iter()
                    .zip(&z[j])
                    .map(|(a, b)| (a - b) * (a - b))
                    .sum::<f64>()
            } else {
                z[i].iter()
                    .zip(&z[j])
                    .map(|(a, b)| (a - b).abs())
                    .sum::<f64>()
                    .sqrt()
            };
            if !v.is_finite() {
                return Err("Choose columns with finite pairwise distances".into());
            }
            d[i][j] = v;
            d[j][i] = v;
        }
    }
    let (centers, cost, swaps) = fit(&d, c.k, c.iterations, c.fast_swap == "on")?;
    let mut sets = vec![vec![]; c.k];
    for (i, (j, _, _)) in assign(&d, &centers).into_iter().enumerate() {
        sets[j].push(i);
    }
    let mut order: Vec<_> = (0..c.k).collect();
    order.sort_by_key(|&i| std::cmp::Reverse(sets[i].len()));
    let mut values = vec![0; n];
    let mut groups = vec![];
    let mut slots = vec![];
    let mut sizes = vec![];
    for (j, &i) in order.iter().enumerate() {
        sizes.push(sets[i].len());
        slots.push(centers[i]);
        for &slot in &sets[i] {
            values[slot] = j + 1;
        }
        groups.push(json!({"label":format!("Cluster {}",j+1),"slots":sets[i]}));
    }
    groups.push(json!({"label":"Medoids","slots":slots}));
    Ok(
        json!({"groups":groups,"values":values,"medoids":slots,"metrics":{"sizes":sizes,"cost":cost,"swaps":swaps}}),
    )
}

#[test]
fn medoid_swap_is_locally_optimal() {
    let x = [0f64, 1., 2., 4., 12., 13., 15.];
    let d: Vec<Vec<_>> = x
        .iter()
        .map(|v| x.iter().map(|u| (u - v).powi(2)).collect())
        .collect();
    let (m, cost, _) = fit(&d, 2, 50, true).unwrap();
    assert!(fit(&vec![vec![0.; 3]; 3], 2, 50, true).is_err());
    for i in 0..2 {
        for h in 0..x.len() {
            let mut trial = m.clone();
            trial[i] = h;
            assert!(assign(&d, &trial).iter().map(|s| s.1).sum::<f64>() >= cost);
        }
    }
}
