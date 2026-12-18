//! DBSCAN* groups only core points. A sorted sweep visits each candidate pair
//! twice, once for neighborhood size and once for core-only connectivity.
//! Boundary points never bridge two clusters. All distances use raw XY units.
use super::{group, json, Value};

fn root(parents: &mut [usize], mut i: usize) -> usize {
    while parents[i] != i {
        parents[i] = parents[parents[i]];
        i = parents[i];
    }
    i
}

pub(super) fn fit(x: &[f64], y: &[f64], radius: f64, min_pts: usize) -> Result<Value, String> {
    let n = x.len();
    if radius <= 0. || !radius.is_finite() || !(1..=n).contains(&min_pts) {
        return Err("Set a positive radius and minimum points between 1 and the row count".into());
    }
    let mut order: Vec<_> = (0..n).collect();
    order.sort_unstable_by(|&i, &j| x[i].total_cmp(&x[j]).then(i.cmp(&j)));
    let pairs = || {
        order.iter().enumerate().flat_map(|(pos, &i)| {
            order[pos + 1..]
                .iter()
                .take_while(move |&&j| x[j] - x[i] <= radius)
                .map(move |&j| (i, j))
        })
    };
    let close = |i: usize, j: usize| (x[i] - x[j]).hypot(y[i] - y[j]) <= radius;
    let mut count = vec![1; n]; // Includes the observation itself.
    for (work, (i, j)) in pairs().enumerate() {
        if work >= 20_000_000 {
            return Err(
                "More than 20 million candidate pairs. Reduce the radius or input size".into(),
            );
        }
        if close(i, j) {
            count[i] += 1;
            count[j] += 1;
        }
    }
    let core = |i: usize| count[i] >= min_pts;
    let mut parents: Vec<_> = (0..n).collect();
    let mut size = vec![1; n];
    for (i, j) in pairs() {
        if !core(i) || !core(j) || !close(i, j) {
            continue;
        }
        let (mut a, mut b) = (root(&mut parents, i), root(&mut parents, j));
        if a == b {
            continue;
        }
        if size[a] < size[b] {
            std::mem::swap(&mut a, &mut b);
        }
        parents[b] = a;
        size[a] += size[b];
    }
    let mut by_root = vec![Vec::new(); n];
    let mut noise = Vec::new();
    for i in 0..n {
        if core(i) {
            by_root[root(&mut parents, i)].push(i);
        } else {
            noise.push(i);
        }
    }
    by_root.retain(|g| !g.is_empty());
    by_root.sort_unstable_by_key(|g| (g.len(), g[0]));
    let mut labels = vec![0; n];
    let mut groups = Vec::new();
    for (i, slots) in by_root.iter().enumerate() {
        for &s in slots {
            labels[s] = i + 1;
        }
        groups.push(group(&format!("Cluster {}", i + 1), slots));
    }
    groups.push(group("Noise", &noise));
    let sizes: Vec<_> = by_root.iter().map(Vec::len).collect();
    Ok(
        json!({"metrics":{"核心点":n-noise.len(),"分组人数":sizes,"未分组":noise.len()},
        "groups":groups,"values":labels}),
    )
}
