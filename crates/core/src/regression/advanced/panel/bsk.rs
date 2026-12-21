//! Baltagi, Song and Koh panel score tests. Panel::means and the period
//! blocks keep the statistics independent of input row ordering.
use super::*;

pub(super) fn run(
    ds: &Dataset,
    p: &Panel,
    data: &request::Prepared,
    model: &str,
    y: &str,
    x: &[String],
    o: &Options,
    original: usize,
    graph: &(Weights, PanelBlocks),
    current: &Value,
    list: &Value,
) -> Result<Vec<Value>, String> {
    let (w, blocks) = graph;
    let all = ["LM1", "LM2", "LMJ", "LMC_spatial", "LMC_RE"];
    let ids = if list == "all" {
        all.to_vec()
    } else if let Some(id) = list.as_str() {
        vec![id]
    } else {
        list.as_array()
            .ok_or("Expected BSK test names")?
            .iter()
            .map(|v| v.as_str().ok_or("Invalid BSK name"))
            .collect::<Result<Vec<_>, _>>()?
    };
    if ids.is_empty()
        || ids
            .iter()
            .enumerate()
            .any(|(i, id)| !all.contains(id) || ids[..i].contains(id))
    {
        return Err("Choose distinct BSK tests from LM1, LM2, LMJ, LMC_spatial and LMC_RE".into());
    }
    let mut tests = vec![];
    let mut add =
        |id: &str, label: &str, stat: f64, df: usize, prob: Option<f64>| -> Result<(), String> {
            if !stat.is_finite() {
                return Err(format!("Degenerate BSK {id}"));
            }
            if ids.contains(&id) {
                let p = prob.unwrap_or_else(|| 0.5 * libm::erfc(stat / std::f64::consts::SQRT_2));
                tests.push(json!({"id":id,"name":label,"df":df,"stat":stat,"p":p}));
            }
            Ok(())
        };
    let n = p.rows.len() as f64;
    let t = p.periods as f64;
    let b = diagnostics::trace(&blocks.units, None);
    let auxiliary = |kind: &str| -> Result<(Vec<f64>, f64), String> {
        let fit;
        let result = if kind == model {
            current
        } else {
            // Fit directly on the already expanded design without re-entering BSK.
            let mut aux = o.clone();
            aux.control = Controls::default();
            aux.robust = None;
            if kind != "panel_gm_error_pool" {
                aux.max_iter = None;
                aux.step1c = None
            }
            aux.full_weights = None;
            fit = estimate(ds, p, data, kind, y, x, &aux, original, Some(graph))?;
            &fit
        };
        let beta: Vec<f64> =
            serde_json::from_value(result["beta"].clone()).map_err(|e| e.to_string())?;
        let k = data.design.len();
        if beta.len() < k {
            return Err("Invalid panel coefficient layout".into());
        }
        Ok((
            minus(&data.outcome, 1., &linear(&data.design, &beta[..k])),
            beta.get(k).copied().unwrap_or(0.),
        ))
    };
    if ids.iter().any(|v| all[..3].contains(v)) {
        let u = qr(&data.design, &data.outcome, Details::FitOnly)?.residual;
        let means = p.means(&u);
        let ss = dot(&u, &u);
        let a = (n * t / (2. * (t - 1.))).sqrt() * (t * t * dot(&means, &means) / ss - 1.);
        let s = n * (t / b).sqrt() * dot(&u, &w.lag_vector(&u)) / ss;
        add("LM1", "BSK marginal random effects", a, 1, None)?;
        add("LM2", "BSK marginal spatial error", s, 1, None)?;
        let joint = a.max(0.).powi(2) + s.max(0.).powi(2);
        let prob = if joint == 0. {
            1.
        } else {
            0.5 * chi(joint, 1)
                + if a > 0. && s > 0. {
                    0.25 * chi(joint, 2)
                } else {
                    0.
                }
        };
        add("LMJ", "BSK joint score", joint, 2, Some(prob))?;
    }
    if ids.contains(&"LMC_spatial") {
        let (u, _) = auxiliary("panel_re")?;
        let m = p.means(&u);
        let dev = p.within(&u, 1.);
        let s1 = t * dot(&m, &m) / n;
        let sv = dot(&dev, &dev) / (n * (t - 1.));
        let qm = dot(&m, &blocks.units.lag_vector(&m));
        let d = sv * t * qm / s1.powi(2) + (dot(&u, &w.lag_vector(&u)) - t * qm) / sv;
        add(
            "LMC_spatial",
            "BSK spatial error given random effects",
            d / ((t - 1. + (sv / s1).powi(2)) * b).sqrt(),
            1,
            None,
        )?;
    }
    if ids.contains(&"LMC_RE") {
        let gm = model == "panel_gm_error_pool" || o.gm_bsk && model != "panel_error_pool";
        let (u, l) = auxiliary(if gm {
            "panel_gm_error_pool"
        } else {
            "panel_error_pool"
        })?;
        let v = minus(&u, l, &w.lag_vector(&u));
        let sig = dot(&v, &v) / (n * t);
        let m = p.means(&v);
        let graph = &blocks.units;
        let bm = minus(&m, l, &graph.transpose_lag(&m));
        // For B=I-lW, trace((B'B)^2)=||B'B||_F². Stream sparse rows.
        let mut e = 0.;
        let mut row = vec![0.; graph.keys.len()];
        let mut budget = 50_000_000usize;
        for (i, neighbors) in graph.neighbors.iter().enumerate() {
            row[i] = 1.;
            let mut touched = vec![i];
            for &j in neighbors {
                let a = graph.weight(j, i);
                touched.push(j);
                row[j] -= l * (a + graph.weight(i, j));
                budget = budget
                    .checked_sub(graph.neighbors[j].len())
                    .ok_or("BSK two-hop work limit")?;
                for &k in &graph.neighbors[j] {
                    row[k] += l * l * a * graph.weight(j, k);
                    touched.push(k);
                }
            }
            for j in touched {
                e += row[j] * row[j];
                row[j] = 0.;
            }
        }
        let h = n + l * l * graph.squared_norm();
        let d = -2. * l * graph.squared_norm();
        // The remaining two traces reduce to H+H', H=W B^-1.
        let plan = lu::Plan::new(graph)?;
        let (tr, sum) = plan.spatial(l)?.traces(graph, l)?;
        let (g, c) = (2. * tr, 2. * sum);
        let den = t * n * e * c - n * d * d - t * g * g * e + 2. * g * h * d - h * h * c;
        let score = (t * t * dot(&bm, &bm) / sig - t * h) * 0.5;
        let stat = if den <= 0. {
            0.
        } else {
            score * ((2. / t) * (n * c - g * g).max(0.) / den).sqrt()
        };
        add(
            "LMC_RE",
            "BSK random effects given spatial error",
            stat,
            1,
            None,
        )?;
    }
    Ok(tests)
}
