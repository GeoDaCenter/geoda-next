//! Regression-based SKATER on a connected adjacency graph. Kruskal ordering
//! breaks exact distance ties by source and target row, as for a CSR graph.
use super::*;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    n_clusters: Option<usize>,
    quorum: Option<usize>,
    yend: Option<Vec<String>>,
    q: Option<Vec<String>>,
    attributes: Option<Vec<String>>,
    dissimilarity: Option<String>,
    attribute_weights: Option<Vec<f64>>,
    islands: Option<String>,
    // Precomputed symmetric similarities or dissimilarities replace Python callbacks.
    affinity: Option<Matrix>,
    distances: Option<Matrix>,
    center: Option<String>,
    reduction: Option<String>,
    #[serde(default)]
    legacy_scoring: bool,
    criterion: Option<String>,
    model_family: Option<String>,
    scorer: Option<String>,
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
    model: &str,
    y: &str,
    x: &[String],
    options: Value,
) -> Result<Value, String> {
    let raw = model == "skater_reg";
    let mut options = options;
    let mut final_fit = json!({});
    let mut ignored = false;
    if !raw {
        // SKATER always searches on the original covariates. Only the refit
        // receives the regression switches forwarded by the Python wrappers.
        let obj = options
            .as_object_mut()
            .ok_or("Expected regionalization settings")?;
        let gm = model == "gm_lag_endog_regimes";
        if let Some(v) = obj.remove("constant_regi") {
            if !matches!(v.as_str(), Some("one" | "many")) {
                return Err("Choose one or many intercepts".into());
            }
            ignored |= v != "many";
        }
        if let Some(v) = obj.remove("cols2regi") {
            if v != "all" {
                let _: Vec<bool> = serde_json::from_value(v).map_err(|e| e.to_string())?;
                ignored = true;
            }
        }
        if let Some(v) = obj.remove("regime_err_sep") {
            ignored |= v.as_bool().ok_or("Expected boolean regime_err_sep")? == gm;
        }
        for key in [
            "robust",
            "sig2n_k",
            "spat_diag",
            "slx_lags",
            "slx_vars",
            "w_lags",
            "lag_q",
            "spat_impacts",
            "hard_bound",
            "moran",
            "nonspat_diag",
            "white_test",
        ] {
            if let Some(v) = obj.remove(key) {
                if (!gm && matches!(key, "lag_q" | "w_lags" | "spat_impacts" | "hard_bound"))
                    || (model != "ols_endog_regimes"
                        && matches!(key, "moran" | "nonspat_diag" | "white_test"))
                {
                    return Err(format!("Invalid {model} option: {key}"));
                }
                final_fit[key] = v;
            }
        }
    }
    let o: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let attributes_only = o.criterion.as_deref() == Some("attributes");
    if !matches!(
        o.criterion.as_deref(),
        None | Some("attributes" | "regression")
    ) || (!raw && (o.affinity.is_some() || o.distances.is_some() || o.criterion.is_some()))
        || (!attributes_only && (o.center.is_some() || o.reduction.is_some()))
    {
        return Err(
            "Choose SKATER regression or an attribute criterion with center and reduction".into(),
        );
    }
    let stats = o.model_family.as_deref() == Some("statsmodels");
    if o.model_family.is_some()
        && (!raw
            || attributes_only
            || !matches!(o.model_family.as_deref(), Some("statsmodels" | "spreg")))
    {
        return Err("Select spreg or statsmodels OLS for SKATER regression".into());
    }
    let singletons = raw && o.quorum == Some(1) && attributes_only;
    let d = request::prepare(
        ds,
        &Request {
            weights: (!singletons).then_some(w),
            model: Model::Ols,
            y,
            x,
        },
    )?;
    if !singletons {
        request::validate(ds, w, true)?;
    } else if w.keys != ds.keys
        || w.neighbors.len() != d.n
        || w.neighbors.iter().enumerate().any(|(i, row)| {
            row.iter()
                .any(|&j| j >= d.n || j == i || !w.neighbors[j].contains(&i))
        })
    {
        return Err("SKATER requires symmetric adjacency".into());
    }
    let n = d.n;

    let scorer = o.scorer.as_deref().unwrap_or("ols");
    if o.scorer.is_some()
        && (!raw || attributes_only || stats || !matches!(scorer, "ols" | "tsls" | "gm_lag"))
    {
        return Err("Choose an OLS, TSLS or GM lag scorer for spreg SKATER".into());
    }
    let tsls = model == "tsls_endog_regimes" || scorer == "tsls";
    let gm = model == "gm_lag_endog_regimes" || scorer == "gm_lag";
    if raw && (o.n_clusters.is_none() || o.quorum.is_none())
        || !raw && o.attributes.is_some()
        || !(tsls || (!raw && gm)) && (o.yend.is_some() || o.q.is_some())
    {
        return Err("Invalid regionalization options for this estimator".into());
    }
    let yend = o.yend.unwrap_or_default();
    let q = o.q.unwrap_or_default();
    if (tsls && (yend.is_empty() || q.len() < yend.len()))
        || q.len() > 16
        || yend.len() > 16
        || yend.is_empty() != q.is_empty()
    {
        return Err(
            "Choose endogenous variables and at least as many excluded instruments (up to 16)"
                .into(),
        );
    }
    if gm && x.len() < 2 {
        return Err(
            "GM Lag endogenous regimes require at least two X fields for cut instruments".into(),
        );
    }
    // Extra instruments in GM_Lag_Endog_Regimes affect the refit only.
    if gm && !yend.is_empty() {
        final_fit["yend"] = json!(yend);
        final_fit["q"] = json!(q);
    }
    let mut fields = x.to_vec();
    for name in yend.iter().chain(&q) {
        if name == y || fields.contains(name) {
            return Err("Regression fields must be distinct".into());
        }
        fields.push(name.clone());
    }
    let quorum = o.quorum.unwrap_or((10 * d.k).max(30));
    let max_k = o
        .n_clusters
        .unwrap_or_else(|| (0.7 * n as f64 / quorum.max(1) as f64).floor() as usize);
    let width = d.k + if gm { x.len() } else { q.len() };
    if !(2..=32).contains(&max_k)
        || quorum == 0
        || (!attributes_only && !stats && quorum <= width)
        || quorum.saturating_mul(max_k) >= n
        || max_k * (d.k + yend.len()) + usize::from(gm) > 256
    {
        return Err("Choose 2–32 regions, a quorum above the local design width and more rows than regions × quorum".into());
    }
    if (n as u64)
        .saturating_pow(2)
        .saturating_mul((max_k * width * width) as u64)
        > 300_000_000
    {
        return Err("SKATER regression exceeds the exact search limit".into());
    }
    let attributes = o
        .attributes
        .unwrap_or_else(|| fields[..x.len() + if raw || gm { 0 } else { yend.len() }].to_vec());
    if !(1..=if tsls { 32 } else { 16 }).contains(&attributes.len()) {
        return Err("Choose 1–16 distance attributes".into());
    }
    let cols = attributes
        .iter()
        .map(|v| {
            let col = request::column(ds, v)?;
            if raw {
                Ok(col)
            } else {
                center_scale(col, v).map(|v| v.0)
            }
        })
        .collect::<Result<Matrix, String>>()?;
    let weights = o.attribute_weights.as_deref();
    if let Some(v) = weights {
        if !raw
            || o.affinity.is_some()
            || o.distances.is_some()
            || v.len() != cols.len()
            || !v.iter().any(|&a| a > 0.)
            || v.iter().any(|&a| !a.is_finite() || a < 0.)
        {
            return Err("Choose nonnegative weights for each SKATER attribute with at least one positive weight and no precomputed distances".into());
        }
    }
    let metric = o.dissimilarity.as_deref().unwrap_or("euclidean");
    let islands = o.islands.as_deref().unwrap_or("reject");
    if (!raw && (o.islands.is_some() || o.dissimilarity.is_some()))
        || !matches!(
            metric,
            "euclidean" | "manhattan" | "chebyshev" | "sqeuclidean"
        )
        || !matches!(islands, "reject" | "ignore" | "increase")
    {
        return Err("Unsupported SKATER distance or islands rule".into());
    }
    let center = o.center.as_deref().unwrap_or("mean");
    let reduction = o.reduction.as_deref().unwrap_or("sum");
    if !matches!(center, "mean" | "median" | "midrange")
        || !matches!(reduction, "sum" | "mean" | "max" | "median")
    {
        return Err("Invalid center or reduction".into());
    }
    let affinity = o.affinity.is_some();
    if affinity && o.distances.is_some() {
        return Err("Choose only one pairwise matrix".into());
    }
    let table = o.affinity.or(o.distances);
    if let Some(t) = &table {
        if t.len() != n
            || t.iter().any(|row| row.len() != n)
            || t.iter().enumerate().any(|(i, row)| {
                row.iter().enumerate().any(|(j, &v)| {
                    !v.is_finite() || v < 0. || (affinity && (v == 0. || v > 1.)) || v != t[j][i]
                })
            })
        {
            return Err("Expected finite symmetric pairwise data, affinities in (0,1]".into());
        }
    }
    // Apply the same callback substitute to graph edges and distances
    // from a candidate region's center. Weights multiply each norm term.
    let distance = |i: usize, j: Option<usize>, centers: &[f64]| {
        let terms = cols.iter().enumerate().map(|(k, col)| {
            let d = (col[i] - j.map_or_else(|| centers[k], |r| col[r])).abs();
            let w = weights.map_or(1., |v| v[k]);
            if matches!(metric, "manhattan" | "chebyshev") {
                w * d
            } else {
                w * d * d
            }
        });
        match metric {
            "chebyshev" => terms.fold(0., f64::max),
            "euclidean" if j.is_none() => terms.sum::<f64>().sqrt(),
            _ => terms.sum(),
        }
    };
    let mut edges = vec![];
    for (i, row) in w.neighbors.iter().enumerate() {
        for &j in row {
            if i < j {
                let cost = if let Some(t) = &table {
                    if affinity {
                        -t[i][j].ln()
                    } else {
                        t[i][j]
                    }
                } else {
                    distance(i, Some(j), &[])
                };
                if !cost.is_finite() {
                    return Err("Non-finite SKATER distance".into());
                }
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
    let initial = n - tree.len();
    if initial > 1 && islands == "reject" {
        return Err(
            "SKATER requires a connected graph after removal of zero-distance edges".into(),
        );
    }
    let max_k = if islands == "increase" && initial > 1 {
        max_k + initial
    } else {
        max_k
    };
    if initial > max_k
        || max_k > 32
        || max_k.saturating_mul(quorum) >= n
        || components(n, &tree, usize::MAX)
            .iter()
            .any(|g| g.len() < quorum)
    {
        return Err("Initial components violate the SKATER quorum or region count".into());
    }
    tree.sort_unstable();
    // spreg changes the working graph to binary in Skater_reg.fit.
    // The GM search instruments local Wy with WX excluding the first X.
    // The final joint fit instead uses all WX and one common rho.
    let read = |names: &[String]| {
        names
            .iter()
            .map(|v| request::column(ds, v))
            .collect::<Result<Matrix, _>>()
    };
    let end = if gm {
        vec![binary(w, &d.outcome)]
    } else {
        read(&yend)?
    };
    let instruments = if gm {
        d.design[2..].iter().map(|v| binary(w, v)).collect()
    } else {
        read(&q)?
    };
    let median = |v: &mut [f64]| {
        v.sort_by(f64::total_cmp);
        (v[(v.len() - 1) / 2] + v[v.len() / 2]) * 0.5
    };
    let reduce = |mut values: Vec<f64>| match reduction {
        "median" => median(&mut values),
        "max" => values.into_iter().fold(0., f64::max),
        "mean" => values.iter().sum::<f64>() / values.len() as f64,
        _ => values.iter().sum(),
    };
    let score = |rows: &[usize]| -> Result<f64, String> {
        if rows.len() < quorum {
            return Err("Below quorum".into());
        }
        let take = |col: &Vec<f64>| rows.iter().map(|&i| col[i]).collect::<Vec<_>>();
        if attributes_only {
            let centers: Vec<_> = cols
                .iter()
                .map(|col| {
                    let mut v = take(col);
                    let m = v.len();
                    if center == "median" {
                        median(&mut v)
                    } else if center == "midrange" {
                        0.5 * (v.iter().copied().fold(f64::INFINITY, f64::min)
                            + v.iter().copied().fold(f64::NEG_INFINITY, f64::max))
                    } else {
                        v.iter().sum::<f64>() / m as f64
                    }
                })
                .collect();
            return Ok(reduce(
                rows.iter().map(|&i| distance(i, None, &centers)).collect(),
            ));
        }
        let mut z: Matrix = d.design.iter().map(take).collect();
        let response = take(&d.outcome);
        if end.is_empty() {
            if stats {
                // statsmodels OLS scores the least-squares projection, including
                // rank-deficient subsets. Reorthogonalize before dropping a column.
                let mut basis: Matrix = vec![];
                let mut residual = response;
                for mut col in z {
                    let scale = norm(&col);
                    for _ in 0..2 {
                        for q in &basis {
                            col = minus(&col, dot(&col, q), q);
                        }
                    }
                    let s = norm(&col);
                    if s <= 1e-14 * scale {
                        continue;
                    }
                    for a in &mut col {
                        *a /= s;
                    }
                    residual = minus(&residual, dot(&residual, &col), &col);
                    basis.push(col);
                }
                return Ok(dot(&residual, &residual));
            }
            return Ok(coefficients(&z, &response)?.2);
        }
        let mut first = z.clone();
        first.extend(instruments.iter().map(take));
        let mut projected = z.clone();
        for v in end.iter().map(take) {
            projected.push(linear(&first, &coefficients(&first, &v)?.1));
            z.push(v);
        }
        let beta = coefficients(&projected, &response)?.1;
        let residuals = minus(&response, 1., &linear(&z, &beta));
        Ok(dot(&residuals, &residuals))
    };
    if o.legacy_scoring && !attributes_only {
        return Err("Legacy reduction requires attribute scoring".into());
    }
    let mut cuts = vec![];
    let mut scores = vec![];
    let mut removed = vec![];
    for _ in initial..max_k {
        let mut best = f64::INFINITY;
        let mut index = None;
        for j in 0..tree.len() {
            let groups = components(n, &tree, j);
            if let Ok(parts) = groups
                .iter()
                .map(|r| score(r))
                .collect::<Result<Vec<_>, _>>()
            {
                // Skater_reg reduces the two children, adding back the
                // unchanged tree scores. A global mean/median/max differs
                // as soon as the forest contains more than two trees.
                let v = if attributes_only
                    && !o.legacy_scoring
                    && reduction != "sum"
                    && parts.len() > 2
                {
                    let (u, v) = tree[j];
                    let mut children = Vec::with_capacity(2);
                    let mut unchanged = 0.;
                    for (rows, part) in groups.iter().zip(parts) {
                        if rows.contains(&u) || rows.contains(&v) {
                            children.push(part);
                        } else if !scores.is_empty() {
                            unchanged += part;
                        }
                    }
                    unchanged + reduce(children)
                } else {
                    reduce(parts)
                };
                if v < best {
                    best = v;
                    index = Some(j);
                }
            }
        }
        let edge = tree.remove(index.ok_or("No full-rank cut meets the regional quorum")?);
        if (!raw || (attributes_only && !o.legacy_scoring))
            && scores.last().is_some_and(|&prev| best > prev)
        {
            return Err(if attributes_only {
                "Attribute score increased with the number of regions"
            } else {
                "Residual sum of squares increased with the number of regions"
            }
            .into());
        }
        removed.push(edge);
        scores.push(best);
        cuts.push(if attributes_only {
            json!({"edge":edge,"score":best})
        } else {
            json!({"edge":edge,"sse":best})
        });
    }
    let selected = if raw {
        max_k
    } else {
        o.n_clusters.unwrap_or_else(|| optim_k(&scores))
    };
    if selected < 2 {
        return Err("Automatic selection needs a longer cut trace. Specify the region count or reduce the quorum".into());
    }
    tree.extend_from_slice(&removed[selected - initial..]);
    let groups = components(n, &tree, usize::MAX);
    let mut labels = vec![0; n];
    for (g, rows) in groups.iter().enumerate() {
        for &i in rows {
            labels[i] = g;
        }
    }
    if raw && (gm || tsls) {
        return Ok(
            json!({"model":model,"regionalization":{"labels":labels,"cuts":cuts,"quorum":quorum,"attributes":attributes,"selected":selected,"scorer":scorer}}),
        );
    }
    if stats
        && groups.iter().any(|r| {
            r.len() <= width
                || coefficients(
                    &d.design
                        .iter()
                        .map(|v| r.iter().map(|&i| v[i]).collect())
                        .collect::<Matrix>(),
                    &r.iter().map(|&i| d.outcome[i]).collect::<Vec<_>>(),
                )
                .is_err()
        })
    {
        return Ok(
            json!({"model":model,"regionalization":{"labels":labels,"cuts":cuts,"quorum":quorum,"attributes":attributes,"selected":selected,"model_family":"statsmodels"}}),
        );
    }
    if attributes_only {
        return Ok(
            json!({"model":model,"regionalization":{"labels":labels,"cuts":cuts,"quorum":quorum,"attributes":attributes,"selected":selected,"center":center,"reduction":reduction}}),
        );
    }
    let mut out = if !final_fit.as_object().unwrap().is_empty() {
        let graph = csr::CsrWeights::try_from(w)?.transformed(ds, "binary")?;
        let mut names = fields.clone();
        let mut cols = read(&fields)?;
        let mut predictors = x.to_vec();
        let method = if gm {
            final_fit["regime_err_sep"] = json!(false);
            if final_fit.get("robust") == Some(&Value::Null) {
                final_fit["robust"] = json!("classic");
            }
            "gm_lag"
        } else if tsls {
            final_fit["yend"] = json!(yend);
            final_fit["q"] = json!(q);
            final_fit["regime_err_sep"] = json!(true);
            "tsls"
        } else {
            if final_fit.get("slx_lags").is_some() || final_fit.get("slx_vars").is_some() {
                let obj = final_fit.as_object_mut().unwrap();
                let opts = extensions::SlxOptions {
                    slx_lags: serde_json::from_value(obj.remove("slx_lags").unwrap_or(json!(1)))
                        .map_err(|e| e.to_string())?,
                    slx_vars: serde_json::from_value(obj.remove("slx_vars").unwrap_or(Value::Null))
                        .map_err(|e| e.to_string())?,
                };
                let (data, terms) = extensions::slx_design(ds, &graph, y, x, &opts)?;
                names = terms[1..].to_vec();
                predictors = names.clone();
                cols = data.design[1..].to_vec();
            }
            "ols"
        };
        let mut table = numeric_table(&ds.keys, y, &d.outcome, &names, &cols)?;
        let mut field = "region".to_string();
        while table.columns.contains(&field) {
            field.push('_');
        }
        table.append_fields(
            None,
            vec![(field.clone(), labels.iter().map(|v| json!(v)).collect())],
        )?;
        let mut fit = if method == "ols" {
            regimes::regional_ols(&table, &graph, y, &predictors, &field, &mut final_fit)?
        } else {
            regimes::run(
                &table,
                Some(&graph),
                method,
                y,
                &predictors,
                &field,
                &final_fit,
            )?
        };
        fit["x"] = json!(x);
        fit
    } else if gm {
        common_lag(w, &d, y, x, &groups, &end[0])?
    } else {
        let mut table = numeric_table(&ds.keys, y, &d.outcome, &fields, &read(&fields)?)?;
        let mut field = "region".to_string();
        while table.columns.contains(&field) {
            field.push('_');
        }
        table.append_fields(
            None,
            vec![(field.clone(), labels.iter().map(|v| json!(v)).collect())],
        )?;
        let (method, opts) = if tsls {
            ("tsls", json!({"yend":yend,"q":q,"sig2n_k":true}))
        } else {
            ("ols", json!({}))
        };
        regimes::run(&table, None, method, y, x, &field, &opts)?
    };
    if ignored {
        if !out["warnings"].is_array() {
            out["warnings"] = json!([])
        }
        out["warnings"].as_array_mut().unwrap().push(json!("Endogenous regimes use varying intercepts and slopes, with a common spatial coefficient for GM Lag. Conflicting regime switches were ignored."));
    }
    out["model"] = json!(model);
    out["links"] = json!(d.links);
    out["regionalization"] =
        json!({"cuts":cuts,"labels":labels,"quorum":quorum,"attributes":attributes});
    if !raw {
        out["regionalization"]["selected"] = json!(selected);
        out["regionalization"]["automatic"] = json!(o.n_clusters.is_none());
        out["regionalization"]["score"] = json!(scores[selected - 2]);
    }
    Ok(out)
}

// spreg.utils.optim_k uses the number of scores (not cuts + 1).
fn optim_k(trace: &[f64]) -> usize {
    let n = trace.len();
    let w = n / 4;
    if w < 2 {
        return n;
    }
    let m = w as f64;
    let mut sum = 0.;
    let mut weighted = 0.;
    for i in 0..n - w {
        let window = &trace[i..i + w];
        let mean = window.iter().sum::<f64>() / m;
        let sd = (window.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / m).sqrt();
        sum += window[w - 1];
        weighted += (i + 1) as f64 * window[w - 1];
        let b = 6. / (m * (m * m - 1.)) * (2. * weighted - (m + 1.) * sum);
        if trace[i + w] >= mean - b - (m - 1.) * b / 2. - 2.75 * sd {
            return i + w + 1;
        }
    }
    n
}

fn binary(w: &Weights, col: &[f64]) -> Vec<f64> {
    w.neighbors
        .iter()
        .map(|row| row.iter().map(|&j| col[j]).sum())
        .collect()
}

fn common_lag(
    w: &Weights,
    d: &request::Prepared,
    y: &str,
    x: &[String],
    groups: &[Vec<usize>],
    wy: &[f64],
) -> Result<Value, String> {
    let mut names = vec![];
    let mut terms = vec!["CONSTANT".to_owned()];
    terms.extend_from_slice(x);
    let mut instruments = vec![];
    let mut design = vec![];
    let mut offsets = vec![];
    let mut summaries = vec![];
    let wx: Matrix = d.design[1..].iter().map(|v| binary(w, v)).collect();
    let mut projected_wy = vec![0.; d.n];
    for (g, rows) in groups.iter().enumerate() {
        offsets.push(design.len());
        summaries.push(json!({"label":g.to_string(),"n":rows.len()}));
        let take = |v: &Vec<f64>| rows.iter().map(|&i| v[i]).collect::<Vec<_>>();
        let first: Matrix = d.design.iter().chain(&wx).map(take).collect();
        let beta = coefficients(&first, &rows.iter().map(|&i| wy[i]).collect::<Vec<_>>())?.1;
        for (&i, v) in rows.iter().zip(linear(&first, &beta)) {
            projected_wy[i] = v;
        }
        for (term, col) in terms.iter().zip(&d.design) {
            let mut masked = vec![0.; d.n];
            for &i in rows {
                masked[i] = col[i];
            }
            design.push(masked);
            names.push(format!("{g}_{term}"));
        }
        instruments.extend(x.iter().map(|name| format!("{g}_W_{name}")));
    }
    names.push(format!("W_{y}"));
    design.push(projected_wy);
    let LeastSquares { beta, inverse } = least_squares(&design, &d.outcome)?;
    let influence = inference::influence_columns(&design, &inverse);
    let rho = *beta.last().unwrap();
    design.pop();
    let xb = linear(&design, &beta[..beta.len() - 1]);
    let predy = minus(&xb, -rho, wy);
    let residuals = minus(&d.outcome, 1., &predy);
    let sse = dot(&residuals, &residuals);
    let vm = inference::sandwich(influence, &residuals, None, false)?;
    let mut diagnostics = contrasts(&beta, &vm, &offsets, &terms)?;
    // Symmetric binary W has tr(W'W + WW) = 2 * directed links.
    let wu = binary(w, &residuals);
    let c: Vec<_> = design
        .iter()
        .map(|v| dot(v, &wu))
        .chain(std::iter::once(dot(wy, &wu)))
        .collect();
    let ak = (d.n as f64 * dot(&residuals, &wu) / sse).powi(2)
        / (2. * d.links as f64 + 4. * d.n as f64 * dot(&c, &linear(&inverse, &c)) / sse);
    if !ak.is_finite() || ak < 0. {
        return Err("Invalid binary AK statistic".into());
    }
    diagnostics
        .as_array_mut()
        .unwrap()
        .push(test("ak", "Anselin–Kelejian", 1, ak));
    let mut fitted = xb.clone();
    let mut term = xb;
    let mut steps = 0;
    loop {
        let mut next = binary(w, &term);
        for (v, total) in next.iter_mut().zip(&mut fitted) {
            *v *= rho;
            *total += *v;
        }
        steps += 1;
        let size = norm(&next);
        if !size.is_finite() || size > norm(&term) || steps > (200_000_000 / d.links).min(100_000) {
            return Err("Binary spatial lag reduced-form series did not converge".into());
        }
        if size <= 1e-10 {
            break;
        }
        term = next;
    }
    let mut result = inference_result(&beta, &vm, None)?;
    let extra = json!({"model":"gm_lag_endog_regimes","y":y,"x":x,"n":d.n,"df":d.n-beta.len(),
        "names":names,"vm_names":names,"instruments":instruments,"regimes":"region","groups":summaries,
        "predy":predy,"residuals":residuals,"fitted":fitted,"pred_error":minus(&d.outcome,1.,&fitted),
        "sse":sse,"sigma2":sse/d.n as f64,"rho":rho,"diagnostics":diagnostics,
        "solver":{"method":"Joint regimes","weights":"binary","robust":"white","iterations":steps}});
    result
        .as_object_mut()
        .unwrap()
        .extend(extra.as_object().unwrap().clone());
    Ok(result)
}
