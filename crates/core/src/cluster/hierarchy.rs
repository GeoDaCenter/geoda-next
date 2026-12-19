//! Hierarchical Clustering Settings (Vol. 2, Ch. 5). Ward retains the
//! linear-space engine. The other methods use packed dissimilarities and
//! a reciprocal-nearest-neighbor chain. Every branch ID addresses source
//! slots (0..n) or a prior merge (n..2n-1). Costs are squared for the
//! shared dendrogram renderer, which draws distance rather than variance.
use super::{squared, ward, Merge, Rows};
use crate::{
    dataset::Dataset,
    spectral::{transform, Transform},
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Linkage {
    Ward,
    Single,
    Complete,
    Average,
}
#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Distance {
    Euclidean,
    Manhattan,
}
#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Order {
    Size,
    Source,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    linkage: Linkage,
    distance: Option<Distance>,
    transform: Option<Transform>,
    order: Option<Order>,
    #[serde(default)]
    explain: bool,
    #[serde(default)]
    legacy_ward: bool,
    #[serde(default)]
    dissimilarity: bool,
}

fn slot(i: usize, j: usize) -> usize {
    debug_assert_ne!(i, j);
    let a = i.max(j);
    a * (a - 1) / 2 + i.min(j)
}

fn linkage(rows: &Rows, method: Linkage, city: bool) -> Result<Vec<Merge>, String> {
    let n = rows.len();
    let mut dist = Vec::with_capacity(n * (n - 1) / 2);
    for (i, a) in rows.iter().enumerate() {
        for b in &rows[..i] {
            let d = if method == Linkage::Ward {
                squared(a, b)
            } else if city {
                a.iter().zip(b).map(|(x, y)| (x - y).abs()).sum()
            } else {
                squared(a, b).sqrt()
            };
            if !d.is_finite() || (method != Linkage::Ward && !(d * d).is_finite()) {
                return Err("Pairwise distance overflow. Standardize the variables.".into());
            }
            dist.push(d);
        }
    }
    let mut sizes = vec![1usize; n];
    let mut chain = Vec::new();
    let mut joins = Vec::with_capacity(n - 1);
    while joins.len() < n - 1 {
        if chain.is_empty() {
            chain.push(sizes.iter().position(|s| *s > 0).unwrap());
        }
        let a = *chain.last().unwrap();
        // Preserve the previous endpoint on a tie. This guarantees the
        // chain terminates even for identical or equidistant rows.
        let prev = chain.iter().rev().nth(1).copied();
        let mut b = prev.unwrap_or_else(|| {
            sizes
                .iter()
                .enumerate()
                .position(|(i, s)| *s > 0 && i != a)
                .unwrap()
        });
        for (i, s) in sizes.iter().enumerate() {
            if *s > 0 && i != a && dist[slot(a, i)] < dist[slot(a, b)] {
                b = i;
            }
        }
        if Some(b) != prev {
            chain.push(b);
            continue;
        }
        chain.truncate(chain.len() - 2);
        // fastcluster Ward keeps the higher active index and starts a fresh
        // reciprocal path when only one point remains on the chain.
        let (a, b) = if method == Linkage::Ward {
            if chain.len() == 1 {
                chain.clear();
            }
            (a.max(b), a.min(b))
        } else {
            (a, b)
        };
        let height = dist[slot(a, b)];
        joins.push((
            a,
            b,
            if method == Linkage::Ward {
                height
            } else {
                height * height
            },
        ));
        for i in 0..n {
            if i == a || i == b || sizes[i] == 0 {
                continue;
            }
            let (x, y) = (dist[slot(a, i)], dist[slot(b, i)]);
            dist[slot(a, i)] = match method {
                Linkage::Single => x.min(y),
                Linkage::Complete => x.max(y),
                Linkage::Average => {
                    // Preserve monotonicity under roundoff for tied distances.
                    ((x * sizes[a] as f64 + y * sizes[b] as f64) / (sizes[a] + sizes[b]) as f64)
                        .clamp(x.min(y), x.max(y))
                }
                Linkage::Ward => {
                    let (s, t, v) = (sizes[b] as f64, sizes[a] as f64, sizes[i] as f64);
                    let d = ((v + s) * y - v * height + (v + t) * x) / (s + t + v);
                    if !d.is_finite() {
                        return Err("Ward distance overflow. Standardize the variables.".into());
                    }
                    d.max(0.)
                }
            };
        }
        sizes[a] += sizes[b];
        sizes[b] = 0;
    }
    // Disjoint branches can finish out of height order. A stable sort
    // keeps children before their parents when merge distances are equal.
    joins.sort_by(|a, b| a.2.total_cmp(&b.2));
    let mut roots: Vec<_> = (0..n).collect();
    for (i, (a, b, _)) in joins.iter_mut().enumerate() {
        let (u, v) = (roots[*a], roots[*b]);
        roots[*a] = n + i;
        *a = u.min(v);
        *b = u.max(v);
    }
    Ok(joins)
}

// Textbook II §5.2. Count each distinct pair once. Splitting its distance
// equally between the two observations recovers T_i, W_i and B_i without
// allocating a separate distance matrix for every dendrogram cut.
struct PairDistances {
    pairs: Vec<(f64, f64)>,
    city: bool,
}

impl PairDistances {
    fn new(z: &Rows, city: bool) -> Result<Self, String> {
        let n = z.len();
        let mut pairs = Vec::with_capacity(n * (n - 1) / 2);
        for (i, a) in z.iter().enumerate() {
            for b in &z[..i] {
                let sq = squared(a, b);
                let d = if city {
                    a.iter().zip(b).map(|(x, y)| (x - y).abs()).sum::<f64>()
                } else {
                    libm::sqrt(sq)
                };
                if !d.is_finite() || !sq.is_finite() {
                    return Err("Distance overflow. Standardize the variables.".into());
                }
                pairs.push((d, sq));
            }
        }
        Ok(Self { pairs, city })
    }

    fn inspect(&self, labels: &[usize], sizes: &[usize]) -> Result<Value, String> {
        let n = labels.len();
        let mut contributions = vec![[0.; 2]; n];
        let mut nearest = vec![[None; 2]; n];
        let mut counts = [0usize; 2];
        let mut sums = [0.; 2];
        let mut within_ss = 0.;
        for i in 0..n {
            for j in 0..i {
                let (d, sq) = self.pairs[slot(i, j)];
                let part = usize::from(labels[i] != labels[j]);
                counts[part] += 1;
                sums[part] += d;
                if part == 0 {
                    within_ss += sq / sizes[labels[i] - 1] as f64;
                }
                for (a, b) in [(i, j), (j, i)] {
                    contributions[a][part] += d / 2.;
                    let item = &mut nearest[a][part];
                    if item.is_none_or(|(_, distance)| d < distance) {
                        *item = Some((b, d));
                    }
                }
            }
        }
        let total = sums[0] + sums[1];
        if !total.is_finite() || !within_ss.is_finite() {
            return Err("Pair sums overflow. Standardize the variables.".into());
        }
        Ok(json!({"metric":if self.city{"manhattan"}else{"euclidean"},
            "total":total,"within":sums[0],"between":sums[1],"counts":counts,"withinSS":within_ss,
            "contributions":contributions,"nearest":nearest}))
    }
}

fn summary(
    rows: &Rows,
    raw: &Rows,
    merges: &[Merge],
    k: usize,
    size_order: bool,
    total: f64,
    distances: Option<&PairDistances>,
) -> Result<Value, String> {
    let n = rows.len();
    let mut parent: Vec<_> = (0..2 * n).collect();
    for (i, &(a, b, _)) in merges[..n - k].iter().enumerate().rev() {
        parent[a] = parent[n + i];
        parent[b] = parent[n + i];
    }
    let mut sizes = vec![0; 2 * n];
    let mut roots = Vec::with_capacity(k);
    for &node in &parent[..n] {
        if sizes[node] == 0 {
            roots.push(node);
        }
        sizes[node] += 1;
    }
    if size_order {
        roots.sort_by_key(|id| std::cmp::Reverse(sizes[*id]));
    }
    for (i, &node) in roots.iter().enumerate() {
        sizes[node] = i;
    }
    let mut labels: Vec<_> = parent[..n].iter().map(|&node| sizes[node]).collect();
    let (means, sizes) = super::means(rows, &labels, k);
    let (centers, _) = super::means(raw, &labels, k);
    let mut groups = vec![0.; k];
    for (row, id) in rows.iter().zip(&mut labels) {
        groups[*id] += squared(row, &means[*id]);
        *id += 1;
    }
    let within = groups.iter().sum::<f64>();
    let between = total - within;
    let mut cut = json!({"labels":labels,"k":k,"sizes":sizes,"groups":groups,"centers":centers,
        "within":within,"total":total,"between":between,"ratio":between/total});
    if let Some(d) = distances {
        cut["loss"] = d.inspect(&labels, &sizes)?;
    }
    Ok(cut)
}

// Keep the explainer independent of the selected clustering engine. Rebuild each
// dissimilarity from the original member sets, only for classroom-sized inputs.
fn worksheet(
    rows: &Rows,
    fields: &[String],
    merges: &[Merge],
    method: Linkage,
    city: bool,
) -> Value {
    let n = rows.len();
    let mut ids: Vec<usize> = (0..n).collect();
    let mut groups: Vec<Vec<usize>> = (0..n).map(|i| vec![i]).collect();
    let mut steps = Vec::new();
    let cost = |a: &[usize], b: &[usize]| {
        if method == Linkage::Ward {
            let mean =
                |g: &[usize], d: usize| g.iter().map(|&i| rows[i][d]).sum::<f64>() / g.len() as f64;
            let d2 = (0..fields.len())
                .map(|i| (mean(a, i) - mean(b, i)).powi(2))
                .sum::<f64>();
            return (2. * a.len() as f64 * b.len() as f64 / (a.len() + b.len()) as f64 * d2).sqrt();
        }
        let mut cost = if method == Linkage::Single {
            f64::INFINITY
        } else {
            0.
        };
        for &u in a {
            for &v in b {
                let d = if city {
                    rows[u]
                        .iter()
                        .zip(&rows[v])
                        .map(|(x, y)| (x - y).abs())
                        .sum()
                } else {
                    squared(&rows[u], &rows[v]).sqrt()
                };
                cost = match method {
                    Linkage::Single => cost.min(d),
                    Linkage::Complete => cost.max(d),
                    Linkage::Average => cost + d / (a.len() * b.len()) as f64,
                    Linkage::Ward => unreachable!(),
                }
            }
        }
        cost
    };
    for (i, &(a, b, _)) in merges.iter().enumerate() {
        let pos = |x| ids.iter().position(|&k| k == x).unwrap();
        let (u, v) = (pos(a), pos(b));
        let (p, q) = (u.min(v), u.max(v));
        let mut costs = vec![vec![0.; groups.len()]; groups.len()];
        for j in 0..groups.len() {
            for k in 0..j {
                let d = cost(&groups[k], &groups[j]);
                costs[k][j] = d;
                costs[j][k] = d;
            }
        }
        steps.push(json!({"groups":groups,"costs":costs,"pair":[p,q]}));
        let members = groups.remove(q);
        groups[p].extend(members);
        groups[p].sort_unstable();
        ids.remove(q);
        ids[p] = n + i;
    }
    json!({"fields":fields,"transformed":rows,"merges":steps})
}

pub(crate) fn run(ds: &Dataset, x: &[String], k: usize, options: &Value) -> Result<Value, String> {
    let o: Options = serde_json::from_value(options.clone())
        .map_err(|e| format!("Invalid hierarchy settings: {e}"))?;
    let n = ds.keys.len();
    if !(2..=n.min(20)).contains(&k) {
        return Err("Choose 2–20 clusters, no more than the row count.".into());
    }
    if x.is_empty() || x.len() > 32 || n > 1_000_000 / x.len() {
        return Err("Select 1–32 variables and at most one million cells.".into());
    }
    if o.dissimilarity && n > 1024 {
        return Err("Pairwise loss tables support up to 1,024 observations.".into());
    }
    if o.explain && n > 32 {
        return Err("Step-by-step linkage tables support up to 32 observations.".into());
    }
    if o.legacy_ward && (o.linkage != Linkage::Ward || n > 5000) {
        return Err(
            "Original GeoDa Ward supports Ward linkage and up to 5000 observations.".into(),
        );
    }
    let city = o.distance == Some(Distance::Manhattan);
    if o.linkage == Linkage::Ward && city {
        return Err("Ward’s method requires Euclidean distance.".into());
    }
    if o.linkage != Linkage::Ward && n > 5000 {
        return Err("Single, complete and average linkage support up to 5000 observations. Choose Ward for larger data.".into());
    }
    let z = transform(ds, x, &o.transform.unwrap_or(Transform::Zscore))?;
    let raw = transform(ds, x, &Transform::Raw)?;
    let center = super::means(&z, &vec![0; n], 1).0;
    let total = z.iter().map(|r| squared(r, &center[0])).sum::<f64>();
    if !total.is_finite() || total <= 0. {
        return Err("Clustering requires nonconstant, finite input.".into());
    }
    let merges = if o.linkage == Linkage::Ward && !o.legacy_ward {
        ward(&z, k).1
    } else {
        linkage(&z, o.linkage, city)?
    };
    let mut result = json!({"model":"ward","x":x,"n":n,"options":options});
    let mut cuts = vec![];
    let distances = o
        .dissimilarity
        .then(|| PairDistances::new(&z, city))
        .transpose()?;
    for at in 2..=20.min(n) {
        if n > 5000 && at != k {
            continue;
        }
        let cut = summary(
            &z,
            &raw,
            &merges,
            at,
            o.order != Some(Order::Source),
            total,
            distances.as_ref(),
        )?;
        if at == k {
            result
                .as_object_mut()
                .unwrap()
                .extend(cut.as_object().unwrap().clone());
        }
        if n <= 5000 {
            cuts.push(cut);
        }
    }
    result["cuts"] = Value::Array(cuts);
    if o.explain {
        result["steps"] = worksheet(&z, x, &merges, o.linkage, city);
    }
    result["merges"] = json!(merges);
    Ok(result)
}
