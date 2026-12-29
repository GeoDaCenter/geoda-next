//! Contiguity-constrained hierarchy and spanning-tree regionalization (Vol. 2 Ch. 10).
use super::{
    spatial_clustering::{adjacency, report},
    squared, Rows,
};
use crate::{
    dataset::Dataset,
    spectral::{transform, Transform},
    weights::Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Method {
    Schc,
    Skater,
    Redcap,
}
#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Linkage {
    Ward,
    Complete,
    Average,
    Single,
    First,
}
#[derive(Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
struct Options {
    method: Method,
    linkage: Linkage,
    k: usize,
    weights: String,
    distance: String,
    transform: Transform,
    min_size: usize,
    bound: f64,
    bound_field: String,
    explain: bool,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            method: Method::Schc,
            linkage: Linkage::Ward,
            k: 12,
            weights: "queen".into(),
            distance: "euclidean".into(),
            transform: Transform::Zscore,
            min_size: 1,
            bound: 0.,
            bound_field: String::new(),
            explain: false,
        }
    }
}

#[derive(Clone, Copy)]
struct Edge {
    a: usize,
    b: usize,
    cost: f64,
}
type Merge = (usize, usize, usize);

// Snapshots are optional on small datasets. Store the actual linkage
// matrix before each update, including pairs excluded by contiguity.
fn merge_snapshot(group: &[usize], costs: &Rows, edges: &[Edge], a: usize, b: usize) -> Value {
    let mut ids = group.to_vec();
    ids.sort_unstable();
    ids.dedup();
    let ix = |id| ids.binary_search(&id).unwrap();
    let mut available = vec![vec![false; ids.len()]; ids.len()];
    let mut members = vec![vec![]; ids.len()];
    for (i, &id) in group.iter().enumerate() {
        members[ix(id)].push(i);
    }
    for edge in edges {
        let (u, v) = (ix(group[edge.a]), ix(group[edge.b]));
        if u != v {
            available[u][v] = true;
            available[v][u] = true;
        }
    }
    let matrix = ids
        .iter()
        .map(|&u| ids.iter().map(|&v| costs[u][v]).collect::<Vec<_>>())
        .collect::<Rows>();
    json!({"groups":members,"costs":matrix,"available":available,"pair":[ix(a),ix(b)]})
}

fn cut_snapshot(
    rows: &Rows,
    edges: &[Edge],
    keep: &[bool],
    controls: &[f64],
    o: &Options,
) -> Value {
    // Calculate both sums of squares explicitly for the instructional
    // table, independent of the post-order gain used to choose the split.
    let ss = |slots: &[usize]| {
        (0..rows[0].len())
            .map(|j| {
                let mean = slots.iter().map(|&i| rows[i][j]).sum::<f64>() / slots.len() as f64;
                slots
                    .iter()
                    .map(|&i| (rows[i][j] - mean).powi(2))
                    .sum::<f64>()
            })
            .sum::<f64>()
    };
    let eligible = |slots: &[usize]| {
        slots.len() >= o.min_size && slots.iter().map(|&i| controls[i]).sum::<f64>() >= o.bound
    };
    let mut candidates = vec![];
    for (index, e) in edges.iter().enumerate().filter(|(i, _)| keep[*i]) {
        let mut mask = keep.to_vec();
        mask[index] = false;
        let (groups, _) = labels(&forest(rows.len(), edges, &mask));
        let side = |v: usize| {
            (0..rows.len())
                .filter(|&i| groups[i] == groups[v])
                .collect::<Vec<_>>()
        };
        let (a, b) = (side(e.a), side(e.b));
        let (sa, sb) = (ss(&a), ss(&b));
        let before = ss(&[a.as_slice(), b.as_slice()].concat());
        candidates.push(json!({"edge":index,"a":a,"b":b,"sa":sa,"sb":sb,"reduction":before-sa-sb,"eligible":eligible(&a)&&eligible(&b)}));
    }
    Value::Array(candidates)
}

fn tree(
    rows: &Rows,
    adj: &[Vec<usize>],
    o: &Options,
    snapshots: &mut Vec<Value>,
) -> Result<(Vec<Edge>, Vec<Merge>), String> {
    let n = rows.len();
    let first = o.linkage == Linkage::First;
    let d = |i: usize, j: usize| {
        if o.distance == "manhattan" {
            rows[i]
                .iter()
                .zip(&rows[j])
                .map(|(a, b)| (a - b).abs())
                .sum::<f64>()
                .sqrt()
        } else {
            let v = squared(&rows[i], &rows[j]);
            if o.linkage == Linkage::Ward || o.method == Method::Skater {
                v
            } else {
                v.sqrt()
            }
        }
    };
    let mut edges = vec![];
    for (i, neighbors) in adj.iter().enumerate() {
        for &j in neighbors {
            if i < j {
                edges.push(Edge {
                    a: i,
                    b: j,
                    cost: d(i, j),
                });
            }
        }
    }
    if edges.iter().any(|e| !e.cost.is_finite()) {
        return Err("Pairwise distance overflow. Standardize the variables.".into());
    }
    edges.sort_by(|a, b| a.cost.total_cmp(&b.cost));
    let mut matrix = if first {
        vec![]
    } else {
        (0..n)
            .map(|i| (0..n).map(|j| d(i, j)).collect::<Vec<_>>())
            .collect::<Rows>()
    };
    let mut sizes = vec![1; n];
    let mut group = (0..n).collect::<Vec<_>>();
    let mut node = group.clone();
    let mut tree = vec![];
    let mut merges = vec![];
    // Among adjacent groups choose the best full-order linkage, then join
    // them by the shortest original boundary edge. First order is Kruskal.
    for step in 1..n {
        let mut min = f64::INFINITY;
        let mut candidate = None;
        for &e in &edges {
            let (a, b) = (group[e.a], group[e.b]);
            if a == b {
                continue;
            }
            let cost = if first { e.cost } else { matrix[a][b] };
            if cost < min {
                candidate = Some(e);
                min = cost;
                if first {
                    break;
                }
            }
        }
        let e = candidate.ok_or("Weights graph is disconnected. Choose a connected graph.")?;
        let (a, b) = (group[e.a], group[e.b]);
        if o.explain && !first {
            snapshots.push(merge_snapshot(&group, &matrix, &edges, a, b));
        }
        merges.push((node[a], node[b], step));
        tree.push(e);
        if !first {
            let (na, nb) = (sizes[a] as f64, sizes[b] as f64);
            for c in 0..n {
                if c == a || c == b || sizes[c] == 0 {
                    continue;
                }
                let (u, v, nc) = (matrix[a][c], matrix[b][c], sizes[c] as f64);
                let cost = match o.linkage {
                    Linkage::Ward => ((na + nc) * u + (nb + nc) * v - nc * min) / (na + nb + nc),
                    Linkage::Average => (na * u + nb * v) / (na + nb),
                    Linkage::Single => u.min(v),
                    Linkage::Complete => u.max(v),
                    Linkage::First => unreachable!(),
                };
                matrix[a][c] = cost;
                matrix[c][a] = cost;
            }
        }
        node[a] = n + step - 1;
        sizes[a] += sizes[b];
        sizes[b] = 0;
        for id in &mut group {
            if *id == b {
                *id = a;
            }
        }
    }
    Ok((tree, merges))
}

fn forest(n: usize, edges: &[Edge], keep: &[bool]) -> Vec<Vec<(usize, usize)>> {
    let mut adj = vec![vec![]; n];
    for (id, e) in edges.iter().enumerate() {
        if keep[id] {
            adj[e.a].push((e.b, id));
            adj[e.b].push((e.a, id));
        }
    }
    adj
}
fn labels(adj: &[Vec<(usize, usize)>]) -> (Vec<usize>, usize) {
    let mut ids = vec![usize::MAX; adj.len()];
    let mut groups = vec![];
    for i in 0..adj.len() {
        if ids[i] != usize::MAX {
            continue;
        }
        let mut slots = vec![i];
        ids[i] = groups.len();
        let mut cursor = 0;
        while cursor < slots.len() {
            for &(j, _) in &adj[slots[cursor]] {
                if ids[j] == usize::MAX {
                    ids[j] = groups.len();
                    slots.push(j);
                }
            }
            cursor += 1;
        }
        groups.push(slots);
    }
    groups.sort_by_key(|g| std::cmp::Reverse(g.len()));
    for (i, slots) in groups.iter().enumerate() {
        for &id in slots {
            ids[id] = i;
        }
    }
    (ids, groups.len())
}

// Each possible split corresponds to a child and the rest of its tree.
// A post-order sum evaluates every eligible edge in O(n*p) per round.
fn prune(rows: &Rows, edges: &[Edge], controls: &[f64], o: &Options) -> (Vec<bool>, Vec<Value>) {
    let n = rows.len();
    let mut keep = vec![true; edges.len()];
    let mut trace = vec![];
    for _ in 1..o.k {
        let adj = forest(n, edges, &keep);
        let mut parent = vec![usize::MAX; n];
        let mut entering = vec![0; n];
        let mut count = vec![1; n];
        let mut sum = rows.clone();
        let mut bound = controls.to_vec();
        let mut best = 0.;
        let mut cut = None;
        for i in 0..n {
            if parent[i] != usize::MAX {
                continue;
            }
            let mut order = vec![i];
            let mut cursor = 0;
            parent[i] = i;
            while cursor < order.len() {
                let u = order[cursor];
                cursor += 1;
                for &(v, id) in &adj[u] {
                    if v == parent[u] {
                        continue;
                    }
                    parent[v] = u;
                    entering[v] = id;
                    order.push(v);
                }
            }
            for &v in order[1..].iter().rev() {
                let u = parent[v];
                count[u] += count[v];
                bound[u] += bound[v];
                for j in 0..rows[0].len() {
                    sum[u][j] += sum[v][j];
                }
            }
            for &v in &order[1..] {
                if count[v] < o.min_size
                    || count[i] - count[v] < o.min_size
                    || bound[v] < o.bound
                    || bound[i] - bound[v] < o.bound
                {
                    continue;
                }
                let (a, b) = (count[v] as f64, (count[i] - count[v]) as f64);
                let gain = sum[v]
                    .iter()
                    .zip(&sum[i])
                    .map(|(part, all)| (part / a - (all - part) / b).powi(2))
                    .sum::<f64>()
                    * a
                    * b
                    / (a + b);
                if gain > best {
                    best = gain;
                    cut = Some(entering[v]);
                }
            }
        }
        let Some(id) = cut else {
            break;
        };
        let mut round = json!({"edge":id,"reduction":best});
        if o.explain {
            round["candidates"] = cut_snapshot(rows, edges, &keep, controls, o);
        }
        keep[id] = false;
        trace.push(round);
    }
    (keep, trace)
}
// A single spanning tree must cover every observation. Check before
// allocating linkage matrices. The adjacency builder enforces symmetry.
fn require_connected(adj: &[Vec<usize>]) -> Result<(), String> {
    let groups = super::spatial_clustering::parts(adj, &vec![0; adj.len()], 1);
    let components = groups[0].len();
    if components > 1 {
        let isolates = groups[0].iter().filter(|part| part.len() == 1).count();
        return Err(format!(
            "Weights graph is disconnected. Components: {components}. Isolates: {isolates}. Choose connected spatial weights."
        ));
    }
    Ok(())
}

#[cfg(test)]
#[test]
fn tree_requires_one_component_even_without_isolates() {
    let mut adj = vec![vec![1], vec![0], vec![3], vec![2]];
    assert!(require_connected(&adj)
        .unwrap_err()
        .contains("Components: 2. Isolates: 0."));
    adj[1].push(2);
    adj[2].push(1);
    assert!(require_connected(&adj).is_ok());
    adj.push(vec![]);
    assert!(require_connected(&adj)
        .unwrap_err()
        .contains("Components: 2. Isolates: 1."));
}

pub(crate) fn run(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    let mut o: Options = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    if o.method == Method::Skater {
        o.linkage = Linkage::First;
    }
    if n < 2
        || n > 4096
        || (o.linkage != Linkage::First && n > 2048)
        || !(2..=n.min(64)).contains(&o.k)
    {
        return Err("Choose 2–64 clusters. Full-order linkage supports 2,048 observations and first order 4,096.".into());
    }
    if !matches!(o.distance.as_str(), "manhattan" | "euclidean")
        || (o.linkage == Linkage::Ward && o.distance != "euclidean")
    {
        return Err("Select Euclidean or Manhattan. Ward requires Euclidean.".into());
    }
    if o.method == Method::Schc
        && (o.linkage == Linkage::First || o.min_size != 1 || o.bound > 0. || o.k > 20)
    {
        return Err("SCHC needs a full-order linkage, 2–20 clusters and no minimum bound.".into());
    }
    if !o.bound.is_finite() || o.bound < 0. || !(1..=n).contains(&o.min_size) {
        return Err("Invalid minimum bound or region size.".into());
    }
    let controls = if o.bound > 0. {
        let values = ds.numeric(&o.bound_field);
        if values.len() != n
            || values.iter().any(|v| !v.is_finite() || *v < 0.)
            || values.iter().sum::<f64>() < o.bound
        {
            return Err(
                "Choose a complete nonnegative bound variable and a feasible minimum.".into(),
            );
        }
        values
    } else {
        vec![0.; n]
    };
    let adj = adjacency(ds, &o.weights, active)?;
    require_connected(&adj)?;
    if adj.iter().map(Vec::len).sum::<usize>() > 100_000_000 / n {
        return Err("Reduce the number of links for tree clustering.".into());
    }
    let rows = transform(ds, x, &o.transform)?;
    let raw = transform(ds, x, &Transform::Raw)?;
    // Recutting SCHC reuses snapshots. Include untransformed means for
    // each cut so the report cannot retain centers from the initial fit.
    let summarize = |labels: &[usize], k| -> Result<Value, String> {
        let mut result = report(&rows, x, labels, k, &adj)?;
        result["statistics"]["rawCenters"] = json!(super::means(&raw, labels, k).0);
        Ok(result)
    };
    if o.explain && n > 32 {
        return Err("Step-by-step matrices support up to 32 observations.".into());
    }
    let mut snapshots = vec![];
    let (edges, merges) = tree(&rows, &adj, &o, &mut snapshots)?;
    let mut cuts = vec![];
    let (keep, trace) = if o.method == Method::Schc {
        // GeoDa's SCHC slider uses merge rank, not the dissimilarity.
        for k in 2..=n.min(20) {
            let (groups, count) = labels(&forest(n, &edges[..n - k], &vec![true; n - k]));
            let mut snap = summarize(&groups, count)?;
            snap["k"] = json!(k);
            cuts.push(snap);
        }
        ((0..n - 1).map(|i| i < n - o.k).collect(), vec![])
    } else {
        prune(&rows, &edges, &controls, &o)
    };
    let (ids, count) = labels(&forest(n, &edges, &keep));
    let mut result = summarize(&ids, count)?;
    result["n"] = json!(n);
    result["k"] = json!(count);
    result["requested"] = json!(o.k);
    result["trace"] = json!(trace);
    if o.explain {
        result["steps"] = json!({"merges":snapshots,"adjacency":adj,"transformed":rows,"fields":x});
    }
    if o.bound > 0. {
        let mut sums = vec![0.; count];
        for (&id, v) in ids.iter().zip(controls) {
            sums[id] += v;
        }
        result["boundSums"] = json!(sums);
    }
    result["edges"] = json!(edges.iter().map(|e| (e.a, e.b, e.cost)).collect::<Vec<_>>());
    if o.method == Method::Schc {
        result["cuts"] = Value::Array(cuts);
        result["merges"] = json!(merges);
    }
    Ok(result)
}
