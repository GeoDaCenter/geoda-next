//! LAB or BUILD followed by cached FastPAM swaps. Row positions remain dataset slots.
use crate::{
    dataset::Dataset,
    spectral::{transform, Transform},
};
use serde::Deserialize;
use serde_json::{json, Value};

#[path = "sampling23.rs"]
mod sampling;
mod steps48;
type Distance<'a> = dyn Fn(usize, usize) -> f64 + 'a;

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Config {
    k: usize,
    iterations: usize,
    distance: String,
    transform: Transform,
    fast_swap: String,
    centroid: Option<u32>,
    initialization: Option<String>,
    seed: Option<u64>,
    method: Option<String>,
    samples: Option<usize>,
    sampling: Option<f64>,
    keep_medoids: Option<bool>,
    #[serde(default)]
    explain: bool,
    #[serde(default)]
    seed_rows: Vec<usize>,
    #[serde(default)]
    swaps: Vec<[usize; 2]>,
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

// LAB samples 10 + ceil(sqrt(n)) observations on each greedy step.
// GeoDa uses xoroshiro128+ initialized via two xorshift64* draws.
struct Sampler(u64, u64);
impl Sampler {
    fn new(mut seed: u64) -> Self {
        if seed == 0 {
            seed = 4101842887655102017;
        }
        let mut next = || {
            seed ^= seed >> 12;
            seed ^= seed << 25;
            seed ^= seed >> 27;
            seed.wrapping_mul(2685821657736338717)
        };
        Self(next(), next())
    }
    fn below(&mut self, n: usize) -> usize {
        let sum = self.0.wrapping_add(self.1);
        let b = self.0 ^ self.1;
        self.0 = self.0.rotate_left(55) ^ b ^ (b << 14);
        self.1 = b.rotate_left(36);
        if n.is_power_of_two() {
            sum as usize & (n - 1)
        } else {
            (((sum >> 32) * n as u64) >> 32) as usize
        }
    }
}

fn lab(d: &[Vec<f64>], k: usize, rng: &mut Sampler) -> Result<Vec<usize>, String> {
    let n = d.len();
    let mut slots: Vec<_> = (0..n).collect();
    let mut costs = vec![f64::INFINITY; n];
    let mut medoids = vec![];
    for _ in 0..k {
        let remaining = slots.len();
        let m = remaining.min(10 + (n as f64).sqrt().ceil() as usize);
        for i in 1..m {
            slots.swap(i - 1, i + rng.below(remaining - i));
        }
        let best = slots[..m]
            .iter()
            .enumerate()
            .filter(|(_, id)| costs[**id] > 0.)
            .map(|(i, &candidate)| {
                (
                    i,
                    slots[..m]
                        .iter()
                        .map(|&j| d[candidate][j].min(costs[j]))
                        .sum::<f64>(),
                )
            })
            .min_by(|a, b| a.1.total_cmp(&b.1))
            .map(|v| v.0)
            .or_else(|| slots.iter().position(|&j| costs[j] > 0.))
            .ok_or("Choose fewer medoids than distinct observations.")?;
        let chosen = slots.swap_remove(best);
        medoids.push(chosen);
        for (v, &x) in costs.iter_mut().zip(&d[chosen]) {
            *v = v.min(x);
        }
    }
    Ok(medoids)
}

fn summary(
    z: &[Vec<f64>],
    d: &Distance<'_>,
    sets: &[Vec<usize>],
    order: &[usize],
    medoids: &[usize],
    city: bool,
) -> Value {
    let n = z.len();
    let p = z[0].len();
    let first = (0..n)
        .map(|i| (i, (0..n).map(|j| d(i, j)).sum::<f64>()))
        .min_by(|a, b| a.1.total_cmp(&b.1))
        .unwrap()
        .0;
    let distance = |i: usize, j: usize| {
        let v = d(i, j);
        if city {
            v * v
        } else {
            v
        }
    };
    let ss = |ids: &[usize]| {
        (0..p)
            .map(|col| {
                let avg = ids.iter().map(|&i| z[i][col]).sum::<f64>() / ids.len() as f64;
                ids.iter().map(|&i| (z[i][col] - avg).powi(2)).sum::<f64>()
            })
            .sum::<f64>()
    };
    let total_ss = ss(&(0..n).collect::<Vec<_>>());
    // Align with displayed labels, including sampled and reordered fits.
    let group_ss: Vec<_> = order.iter().map(|&g| ss(&sets[g])).collect();
    let within_ss = group_ss.iter().sum::<f64>();
    let groups = order
        .iter()
        .map(|&g| {
            sets[g]
                .iter()
                .map(|&i| distance(i, medoids[g]))
                .sum::<f64>()
        })
        .collect::<Vec<_>>();
    let within = groups.iter().sum::<f64>();
    let total = (0..n).map(|i| distance(i, first)).sum::<f64>();
    json!({"groups":groups,"total":total,"within":within,"ratio":within/total,"first":first,
        "groupSS":group_ss,"totalSS":total_ss,"withinSS":within_ss,"betweenRatio":1.-within_ss/total_ss})
}

fn fit(
    d: &[Vec<f64>],
    k: usize,
    limit: usize,
    fast: bool,
    initial: Option<Vec<usize>>,
) -> Result<(Vec<usize>, f64, usize), String> {
    let n = d.len();
    let mut medoids = initial.unwrap_or_default();
    let mut costs = vec![f64::INFINITY; n];
    for _ in medoids.len()..k {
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
    let sampled = match c.method.as_deref() {
        Some("clara" | "clarans") => true,
        Some("pam") | None
            if c.samples.is_none() && c.sampling.is_none() && c.keep_medoids.is_none() =>
        {
            false
        }
        _ => {
            return Err(
                "Select FastPAM, FastCLARA or FastCLARANS and the corresponding parameters.".into(),
            )
        }
    };
    if (!c.explain && (!c.seed_rows.is_empty() || !c.swaps.is_empty()))
        || (c.explain && (sampled || c.initialization.as_deref() != Some("build")))
    {
        return Err("Use classic PAM with BUILD to inspect steps or choose starting IDs.".into());
    }
    if !(2..=if sampled { 10000 } else { 3000 }).contains(&n)
        || !(2..=n.min(64)).contains(&c.k)
        || !(1..=1000).contains(&c.iterations)
        || (n as u64).pow(2)
            * (if sampled {
                fields.len().max(2)
            } else {
                c.k + c.iterations + fields.len()
            }) as u64
            > 800_000_000
        || !matches!(c.distance.as_str(), "euclidean" | "manhattan")
        || !matches!(c.fast_swap.as_str(), "on" | "off")
    {
        if sampled {
            return Err("Choose 2–10,000 records and 2–64 clusters. Reduce variables if exact global distances exceed the work budget.".into());
        }
        return Err("FastPAM needs 2–3,000 rows, 2–64 clusters and 1–1,000 iterations. Reduce the number of iterations or variables for a large sample.".into());
    }
    let mut coordinates: Vec<[f64; 2]> = Vec::new();
    let z = if let Some(epsg) = c.centroid {
        if !fields.is_empty() {
            return Err("Select centroids alone or choose table variables.".into());
        }
        let mut preview =
            crate::dataset::geometry18::preview(ds, "centroid", &json!({"epsg":epsg}))?;
        coordinates =
            serde_json::from_value(preview["points"].take()).map_err(|e| e.to_string())?;
        let mut z = vec![vec![0.; 2]; n];
        for dim in 0..2 {
            let vals = coordinates.iter().map(|pt| pt[dim]).collect::<Vec<_>>();
            let (a, b) = crate::spectral::transformation(&vals, n, "centroids", &c.transform)?;
            for (r, v) in z.iter_mut().zip(vals) {
                r[dim] = (v - a) / b;
            }
        }
        z
    } else {
        transform(ds, fields, &c.transform)?
    };
    let distance = |i: usize, j: usize| {
        if c.distance == "euclidean" {
            let ss = z[i]
                .iter()
                .zip(&z[j])
                .map(|(a, b)| (a - b) * (a - b))
                .sum::<f64>();
            if c.explain {
                ss.sqrt()
            } else {
                ss
            }
        } else {
            let city = z[i]
                .iter()
                .zip(&z[j])
                .map(|(a, b)| (a - b).abs())
                .sum::<f64>();
            if c.explain {
                city
            } else {
                city.sqrt()
            }
        }
    };
    let (centers, swaps, details) = if sampled {
        sampling::run(&c, n, &distance)?
    } else {
        let mut d = vec![vec![0.; n]; n];
        for i in 0..n {
            for j in 0..i {
                // GeoDa cluster.cpp's two equal-weight dissimilarities.
                let v = distance(i, j);
                if !v.is_finite() {
                    return Err("Choose columns with finite pairwise distances".into());
                }
                d[i][j] = v;
                d[j][i] = v;
            }
        }
        let init = match c.initialization.as_deref() {
            Some("lab") => Some(lab(
                &d,
                c.k,
                &mut Sampler::new(c.seed.unwrap_or(123456789)),
            )?),
            Some("build") | None => None,
            _ => return Err("Select LAB or BUILD initialization.".into()),
        };
        if c.explain {
            steps48::run(&d, c.k, c.iterations, &c.seed_rows, &c.swaps)?
        } else {
            let (centers, _, swaps) = fit(&d, c.k, c.iterations, c.fast_swap == "on", init)?;
            (centers, swaps, Value::Null)
        }
    };
    let groups = sampling::assign(n, &distance, &centers);
    let cost = groups.iter().map(|v| v.1).sum::<f64>();
    if !cost.is_finite() || centers.len() != c.k {
        return Err("Select columns with finite distances.".into());
    }
    let mut sets = vec![vec![]; c.k];
    for (i, (j, _, _)) in groups.into_iter().enumerate() {
        sets[j].push(i);
    }
    if sets.iter().any(Vec::is_empty) {
        return Err("Reduce k or choose another sample to avoid duplicate medoids.".into());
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
    let mut result = json!({"groups":groups,"values":values,"medoids":slots,"metrics":{"sizes":sizes,"cost":cost,"swaps":swaps}});
    if sampled {
        result["sampling"] = details;
    } else if c.explain {
        result["pamSteps"] = details;
    }
    if sampled || c.initialization.is_some() || c.centroid.is_some() {
        result["distances"] = summary(
            &z,
            &distance,
            &sets,
            &order,
            &centers,
            c.distance == "manhattan" && !c.explain,
        );
        if !coordinates.is_empty() {
            result["coordinatesOfMedoids"] =
                json!(slots.iter().map(|&id| coordinates[id]).collect::<Vec<_>>());
        }
    }
    Ok(result)
}

#[test]
fn medoid_swap_is_locally_optimal() {
    let x = [0f64, 1., 2., 4., 12., 13., 15.];
    let d: Vec<Vec<_>> = x
        .iter()
        .map(|v| x.iter().map(|u| (u - v).powi(2)).collect())
        .collect();
    let (m, cost, _) = fit(&d, 2, 50, true, None).unwrap();
    assert!(fit(&vec![vec![0.; 3]; 3], 2, 50, true, None).is_err());
    for i in 0..2 {
        for h in 0..x.len() {
            let mut trial = m.clone();
            trial[i] = h;
            assert!(assign(&d, &trial).iter().map(|s| s.1).sum::<f64>() >= cost);
        }
    }
}
