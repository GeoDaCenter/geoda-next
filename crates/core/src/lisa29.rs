//! GeoDa I Chapter 19. Local joins use binary adjacency and a conditional
//! sample of rows, preserving co-occurrence of the input attributes.
use crate::{
    category18::quantile,
    dataset::Dataset,
    lisa::{draw, pseudo_p, range_start},
    weights::Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};

pub fn handles(kind: &str) -> bool {
    matches!(
        kind,
        "joinLocal" | "joinBi" | "joinCo" | "quantileLocal" | "quantileMulti"
    )
}

#[derive(Deserialize)]
struct Bin {
    k: usize,
    at: usize,
    field: Option<String>,
}

fn indicator(x: &mut [f64], bin: &Bin) -> Result<Value, String> {
    let mut sorted: Vec<_> = x.iter().copied().filter(|x| x.is_finite()).collect();
    if !(2..=100).contains(&bin.k) || bin.k > sorted.len() || !(1..=bin.k).contains(&bin.at) {
        return Err(
            "Choose 2–100 quantiles within the observed sample and select a valid quantile.".into(),
        );
    }
    sorted.sort_unstable_by(f64::total_cmp);
    let lower = if bin.at == 1 {
        f64::NEG_INFINITY
    } else {
        quantile(&sorted, bin.at - 1, bin.k)
    };
    let upper = if bin.at == bin.k {
        f64::INFINITY
    } else {
        quantile(&sorted, bin.at, bin.k)
    };
    for v in x.iter_mut().filter(|v| v.is_finite()) {
        *v = f64::from(lower < *v && *v <= upper);
    }
    Ok(
        json!({"lower":lower,"upper":upper,"k":bin.k,"at":bin.at,"count":x.iter().filter(|&&v|v==1.).count()}),
    )
}

pub fn run(
    ds: &Dataset,
    w: &Weights,
    kind: &str,
    fields: &[String],
    permutations: usize,
    seed: u64,
    alpha: f64,
    options: &Value,
) -> Result<Value, String> {
    let n = ds.keys.len();
    if w.keys != ds.keys || w.neighbors.len() != n {
        return Err("Weights do not match this layer.".into());
    }
    if !handles(kind) {
        return Err("Unknown local join count method.".into());
    }
    let ranges = options
        .get("ranges")
        .map(|v| v.as_u64().ok_or("Invalid range count."))
        .transpose()?
        .unwrap_or(6) as usize;
    if !(9..=99_999).contains(&permutations)
        || seed > 9_007_199_254_740_991
        || !(alpha > 0. && alpha <= 1.)
        || !(1..=256).contains(&ranges)
    {
        return Err(
            "Use 9–99,999 permutations, a safe seed, 1–256 ranges and a valid significance level."
                .into(),
        );
    }
    let quantiles = kind.starts_with("quantile");
    let single = matches!(kind, "joinLocal" | "quantileLocal");
    let separate = kind == "joinBi"
        || (kind == "quantileMulti"
            && options
                .get("noColocation")
                .map(|v| v.as_bool().ok_or("Invalid co-location option."))
                .transpose()?
                .unwrap_or(false));
    if (single && fields.len() != 1)
        || (separate && fields.len() != 2)
        || (!single && !(2..=32).contains(&fields.len()))
    {
        return Err("Choose one variable for univariate analysis, two for no co-location, or 2–32 for co-location.".into());
    }
    let bins: Vec<Bin> = if quantiles {
        let v: Vec<Bin> = serde_json::from_value(options["quantiles"].clone())
            .map_err(|_| "Choose a quantile for every variable.")?;
        if v.len() != fields.len() {
            return Err("Choose a quantile for every variable.".into());
        }
        v
    } else {
        vec![]
    };
    let mut extra = Vec::new();
    let mut breaks = Vec::new();
    let mut valid = vec![true; n];
    let mut core = vec![true; n];
    let mut target = vec![true; n];
    for (a, field) in fields.iter().enumerate() {
        if ds.numeric_buffer(field).is_none() {
            return Err(format!("Choose a numeric variable: {field}"));
        }
        if (0..a).any(|b| {
            fields[b] == *field
                && (!quantiles || (bins[b].k, bins[b].at) == (bins[a].k, bins[a].at))
        }) {
            return Err("Choose different variables or different quantile selections.".into());
        }
        let mut x = ds.numeric(field);
        if quantiles {
            breaks.push(indicator(&mut x, &bins[a])?);
            let name = bins[a].field.clone().unwrap_or_else(|| {
                if single {
                    "QT".to_string()
                } else {
                    format!("QT{}", a + 1)
                }
            });
            if name.trim().is_empty()
                || extra.iter().any(|col: &Value| col["field"] == name)
                || ["JC", "PP_VAL", "NN"]
                    .iter()
                    .any(|s| s.eq_ignore_ascii_case(name.trim()))
            {
                return Err(
                    "Use distinct field names for the quantile selections and the statistic."
                        .into(),
                );
            }
            extra.push(json!({"field":name,"label":format!("{} · quantile {}/{}",field,bins[a].at,bins[a].k),"values":x}));
        } else if x.iter().any(|&v| v.is_finite() && v != 0. && v != 1.) {
            return Err(format!("{field} must contain binary 0/1 values. Use Quantile LISA for continuous measures."));
        }
        for (i, &v) in x.iter().enumerate() {
            valid[i] &= v.is_finite();
            if !separate || a == 0 {
                core[i] &= v == 1.;
            }
            if !separate || a == 1 {
                target[i] &= v == 1.;
            }
        }
    }
    let mut sites = 0;
    let mut overlap = 0;
    for i in 0..n {
        core[i] &= valid[i];
        target[i] &= valid[i];
        sites += usize::from(core[i]);
        overlap += usize::from(core[i] && target[i]);
    }
    if separate && overlap > 0 {
        return Err(format!(
            "{overlap} locations overlap. Choose co-location or use mutually exclusive indicators."
        ));
    }
    if sites == 0 || !target.contains(&true) {
        return Err(
            "No eligible locations. For no co-location, select two non-overlapping variables."
                .into(),
        );
    }
    let mut local = vec![None; n];
    let mut nn = vec![None; n];
    let mut p = vec![None; n];
    let mut cluster = vec![-2i8; n];
    let mut seen = vec![false; n];
    let mut sample = Vec::new();
    let mut budget = 600_000_000usize;
    let mut counter = seed;
    for i in 0..n {
        if range_start(i, n, ranges) {
            counter = seed.wrapping_add(i as u64)
        }
        if !valid[i] {
            continue;
        }
        let mut count = 0;
        let mut degree = 0;
        for &j in &w.neighbors[i] {
            if i != j && valid[j] {
                degree += 1;
                count += usize::from(core[i] && target[j]);
            }
        }
        local[i] = Some(count);
        nn[i] = Some(degree);
        if degree == 0 {
            cluster[i] = -1;
            continue;
        }
        if count == 0 {
            cluster[i] = 0;
            continue;
        }
        cluster[i] = 1;
        let mut larger = 0;
        for _ in 0..permutations {
            let mut hits = 0;
            while sample.len() < degree {
                budget=budget.checked_sub(1).ok_or("Too many random draws. Reduce the permutation count or choose sparser weights.")?;
                let j = draw(counter, n);
                counter = counter.wrapping_add(1);
                if j != i && !seen[j] && valid[j] {
                    seen[j] = true;
                    sample.push(j);
                    hits += usize::from(target[j]);
                }
            }
            for j in sample.drain(..) {
                seen[j] = false
            }
            larger += usize::from(hits >= count);
        }
        // Match GeoDa MLJCCoordinator::CalcPseudoP_range, including ties.
        p[i] = Some(pseudo_p(larger, permutations));
    }
    extra.insert(
        0,
        json!({"field":"NN","label":"Number of Neighbors","values":nn}),
    );
    Ok(json!({
        "local":local,"p":p,"quadrant":cluster,"labels":["Not Significant","Significant"],
        "colors":["#dedede","#25804a"],"save":["JC",null,"PP_VAL"],"extra":extra,
        "ranges":ranges,"sites":sites,"breaks":breaks,"noColocation":separate
    }))
}
