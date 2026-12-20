//! Regression-based SKATER on a connected adjacency graph. Kruskal ordering
//! breaks exact distance ties by source and target row, as for a CSR graph.
use super::*;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    n_clusters: usize,
    quorum: usize,
    attributes: Option<Vec<String>>,
}
type Edge = (usize, usize);
fn root(parents: &mut [usize], mut i: usize) -> usize {
    while parents[i] != i {
        parents[i] = parents[parents[i]];
        i = parents[i];
    }
    i
}
fn components(n: usize, tree: &[Edge], cut: usize) -> Vec<Vec<usize>> {
    let mut parents: Vec<_> = (0..n).collect();
    for (k, &(i, j)) in tree.iter().enumerate() {
        if k != cut {
            let a = root(&mut parents, i);
            let b = root(&mut parents, j);
            parents[a] = b;
        }
    }
    let mut indices = vec![usize::MAX; n];
    let mut groups: Vec<Vec<usize>> = vec![];
    for i in 0..n {
        let r = root(&mut parents, i);
        if indices[r] == usize::MAX {
            indices[r] = groups.len();
            groups.push(vec![]);
        }
        groups[indices[r]].push(i);
    }
    groups
}
pub(super) fn run(
    ds: &Dataset,
    w: &Weights,
    y: &str,
    x: &[String],
    options: Value,
) -> Result<Value, String> {
    let o: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let d = request::prepare(
        ds,
        &Request {
            weights: Some(w),
            model: Model::Ols,
            y,
            x,
        },
    )?;
    request::validate(ds, w, true)?;
    let n = d.n;
    if !(2..=32).contains(&o.n_clusters)
        || o.quorum <= d.k
        || o.quorum.saturating_mul(o.n_clusters) >= n
        || o.n_clusters * d.k > 256
    {
        return Err("Choose 2–32 regions, a quorum above the local parameter count and more rows than regions × quorum".into());
    }
    if (n as u64).saturating_pow(2) * o.n_clusters as u64 * (d.k * d.k) as u64 > 300_000_000 {
        return Err("SKATER regression exceeds the exact search limit".into());
    }
    let attributes = o.attributes.unwrap_or_else(|| x.to_vec());
    if !(1..=16).contains(&attributes.len()) {
        return Err("Choose 1–16 distance attributes".into());
    }
    let cols = attributes
        .iter()
        .map(|v| request::column(ds, v))
        .collect::<Result<Matrix, _>>()?;
    let mut edges = vec![];
    for (i, row) in w.neighbors.iter().enumerate() {
        for &j in row {
            if i < j {
                let cost = cols.iter().map(|v| (v[i] - v[j]).powi(2)).sum::<f64>();
                if cost > 0. {
                    edges.push((cost, i, j));
                }
            }
        }
    }
    edges.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut parents: Vec<_> = (0..n).collect();
    let mut tree = vec![];
    for (_, i, j) in edges {
        let a = root(&mut parents, i);
        let b = root(&mut parents, j);
        if a != b {
            tree.push((i, j));
            parents[a] = b;
        }
    }
    if tree.len() != n - 1 {
        return Err(
            "SKATER requires a connected graph after removal of zero-distance edges".into(),
        );
    }
    tree.sort_unstable();
    let score = |rows: &[usize]| -> Result<f64, String> {
        if rows.len() < o.quorum {
            return Err("Below quorum".into());
        }
        let take = |col: &Vec<f64>| rows.iter().map(|&i| col[i]).collect::<Vec<_>>();
        let z: Matrix = d.design.iter().map(take).collect();
        Ok(coefficients(&z, &take(&d.outcome))?.2)
    };
    let mut cuts = vec![];
    for _ in 1..o.n_clusters {
        let mut best = f64::INFINITY;
        let mut index = None;
        for j in 0..tree.len() {
            let groups = components(n, &tree, j);
            if let Ok(v) = groups.iter().map(|r| score(r)).sum::<Result<f64, String>>() {
                if v < best {
                    best = v;
                    index = Some(j);
                }
            }
        }
        let edge = tree.remove(index.ok_or("No full-rank cut meets the regional quorum")?);
        cuts.push(json!({"edge":edge,"sse":best}));
    }
    let mut labels = vec![0; n];
    for (g, rows) in components(n, &tree, usize::MAX).iter().enumerate() {
        for &i in rows {
            labels[i] = g;
        }
    }
    let mut table = numeric_table(&ds.keys, y, &d.outcome, x, &d.design[1..])?;
    let mut field = "region".to_string();
    while table.columns.contains(&field) {
        field.push('_');
    }
    table.append_fields(
        None,
        vec![(field.clone(), labels.iter().map(|v| json!(v)).collect())],
    )?;
    let mut out = regimes::run(&table, None, "ols", y, x, &field, &json!({}))?;
    out["model"] = json!("skater_reg");
    out["links"] = json!(d.links);
    out["regionalization"] =
        json!({"cuts":cuts,"labels":labels,"quorum":o.quorum,"attributes":attributes});
    Ok(out)
}
