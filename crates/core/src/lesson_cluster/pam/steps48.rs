//! Classic single-exchange PAM for the small worked examples of Chapter 7.
//! Enumerate each ADD and SWAP cost so students can check the fast decomposition.
use super::{assign, json, Value};

pub(super) fn run(
    d: &[Vec<f64>],
    k: usize,
    limit: usize,
    seeds: &[usize],
    overrides: &[[usize; 2]],
) -> Result<(Vec<usize>, usize, Value), String> {
    let n = d.len();
    if overrides.len() > limit || n > 32 || limit > 100 || (!seeds.is_empty() && seeds.len() != k) {
        return Err("Show steps requires up to 32 observations, up to 100 updates, and either zero or k starting IDs.".into());
    }
    if seeds
        .iter()
        .enumerate()
        .any(|(i, &h)| h >= n || seeds[..i].iter().any(|&a| d[h][a] == 0.))
    {
        return Err("Starting medoids need distinct rows and locations.".into());
    }
    let mut medoids = vec![];
    let mut build = vec![];
    let mut costs = vec![f64::INFINITY; n];
    for index in 0..k {
        let mut best = f64::INFINITY;
        let mut winner = None;
        let mut trials = vec![];
        for h in 0..n {
            if costs[h] == 0. {
                continue;
            }
            let objective = costs
                .iter()
                .zip(&d[h])
                .map(|(&a, &b)| a.min(b))
                .sum::<f64>();
            if objective < best {
                best = objective;
                winner = Some(h);
            }
            trials.push(json!({"slot":h,"objective":objective}));
        }
        let minimum = winner.ok_or("Choose k distinct locations with finite distances.")?;
        let chosen = seeds.get(index).copied().unwrap_or(minimum);
        build.push(json!({"trials":trials,"minimum":minimum,"chosen":chosen}));
        medoids.push(chosen);
        for (old, &value) in costs.iter_mut().zip(&d[chosen]) {
            *old = old.min(value);
        }
    }
    let mut steps = vec![];
    let mut swaps = 0;
    // A final no-op pass certifies local optimality or exposes a binding limit.
    for _ in 0..=limit {
        let state = assign(d, &medoids);
        let cost = state.iter().map(|s| s.1).sum::<f64>();
        let mut trials = vec![];
        let mut chosen = None;
        let mut manual = None;
        let mut best = -cost * 1e-12;
        for h in 0..n {
            if medoids.contains(&h) {
                continue;
            }
            let mut gain = 0.;
            let mut penalty = vec![0.; k];
            for (&v, &(j, a, b)) in d[h].iter().zip(&state) {
                gain += a.min(v) - a;
                penalty[j] += b.min(v) - a.min(v);
            }
            for (g, &remove) in medoids.iter().enumerate() {
                let delta = gain + penalty[g];
                if overrides.get(swaps) == Some(&[remove, h]) && delta < -cost * 1e-12 {
                    manual = Some((trials.len(), g, h));
                }
                if delta < best {
                    best = delta;
                    chosen = Some((trials.len(), g, h));
                }
                trials.push(json!({"remove":remove,"insert":h,"gain":gain,"penalty":penalty[g],"delta":delta}));
            }
        }
        let minimum = chosen.map(|v| v.0);
        if overrides.get(swaps).is_some() {
            if manual.is_none() {
                return Err("Select an improving swap among the current candidates.".into());
            }
            chosen = manual;
        }
        let assignment = state
            .iter()
            .map(|&(j, _, _)| medoids[j])
            .collect::<Vec<_>>();
        steps.push(json!({"medoids":medoids,"cost":cost,"trials":trials,"choice":chosen.map(|v|v.0),"minimum":minimum,"assignment":assignment}));
        if let Some((_, g, h)) = chosen.filter(|_| swaps < limit) {
            medoids[g] = h;
            swaps += 1;
        } else {
            break;
        }
    }
    Ok((
        medoids,
        swaps,
        json!({"distances":d,"build":build,"steps":steps}),
    ))
}
