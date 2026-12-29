//! Local join counts for binary and quantile indicators (GeoDa I Chapter 19).
//! Local joins use binary adjacency and a conditional
//! sample of rows, preserving co-occurrence of the input attributes.
use crate::{
    classification_profiles::quantile,
    dataset::Dataset,
    lisa::{permutations::ConditionalSampler, pseudo_p},
    weights::Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};

/// Return whether a saved analysis kind uses the join count engine.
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

/// Count links from each core to the target group, then test those counts
/// against random neighbors drawn from valid observations.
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
    let mut join_population = 0;
    // In a bivariate test the first field marks cores and the second marks
    // targets. Co-location requires all indicators at the same location.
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
                || extra.iter().any(|col: &Value| {
                    col["field"]
                        .as_str()
                        .is_some_and(|s| s.trim().eq_ignore_ascii_case(name.trim()))
                })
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
        if a == 0 {
            // MLJCMapFrame::OnSigFilterSetup uses the first binary column,
            // including locations with no joins, even for co-location maps.
            join_population = x.iter().filter(|&&v| v == 1.).count();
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
    let upper_tail = options
        .get("upperTail")
        .map(|v| v.as_bool().ok_or("Invalid permutation tail."))
        .transpose()?
        .unwrap_or(false);
    let population = valid.iter().filter(|&&v| v).count();
    let positives = target.iter().filter(|&&v| v).count();
    if positives == population {
        return Err("Use an indicator with both zero and one values.".into());
    }
    let mut local = vec![None; n];
    let mut neighbor_counts = vec![None; n];
    let mut p = vec![None; n];
    let mut cluster = vec![-2i8; n];
    let mut sampler = ConditionalSampler::new(&valid, seed, ranges);
    for i in 0..n {
        sampler.begin_row(i);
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
        neighbor_counts[i] = Some(degree);
        if degree == 0 {
            cluster[i] = -1;
            continue;
        }
        if count == 0 {
            cluster[i] = 0;
            continue;
        }
        cluster[i] = 1;
        let mut at_least_observed = 0;
        for _ in 0..permutations {
            let sample = sampler.sample(i, degree).ok_or(
                "Too many random draws. Reduce the permutation count or choose sparser weights.",
            )?;
            let hits = sample.iter().filter(|&&j| target[j]).count();
            at_least_observed += usize::from(hits >= count);
        }
        // Match GeoDa MLJCCoordinator::CalcPseudoP_range, including ties.
        // The textbook's excess-join alternative uses the upper tail alone.
        p[i] = Some(if upper_tail {
            (at_least_observed + 1) as f64 / (permutations + 1) as f64
        } else {
            pseudo_p(at_least_observed, permutations)
        });
    }
    extra.insert(
        0,
        json!({"field":"NN","label":"Number of Neighbors","values":neighbor_counts}),
    );
    Ok(json!({
        "local": local, "p": p, "quadrant": cluster,
        "labels": ["Not Significant", "Significant"],
        "colors": ["#dedede", "#25804a"],
        "save": ["JC", null, "PP_VAL"],
        "extra": extra, "ranges": ranges, "sites": sites,
        "joinPopulation": join_population, "breaks": breaks,
        "noColocation": separate, "upperTail": upper_tail,
        "targetCount": positives, "population": population,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ties_zeroes_and_negatives_remain_in_a_quantile() {
        // Treat the first lower limit as −∞. numeric_limits<double>::min()
        // is positive and silently dropped valid zeros in the wx dialog.
        let values = [-2., 0., 0., 1., 2., 3., f64::NAN];
        let classify = |at| {
            let mut x = values;
            indicator(
                &mut x,
                &Bin {
                    k: 2,
                    at,
                    field: None,
                },
            )
            .unwrap();
            x
        };
        let a = classify(1);
        let b = classify(2);
        assert_eq!(&a[..6], &[1., 1., 1., 0., 0., 0.]);
        for i in 0..6 {
            assert_eq!(a[i] + b[i], 1.)
        }
        assert!(a[6].is_nan() && b[6].is_nan());
    }

    #[test]
    fn conditional_tails_missing_values_islands_and_ineligible_sites() {
        let ds=Dataset::from_geojson(br#"{"type":"FeatureCollection","features":[
        {"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]},"properties":{"x":1,"y":0,"constant":1}},
        {"type":"Feature","geometry":{"type":"Point","coordinates":[1,0]},"properties":{"x":0,"y":1,"constant":1}},
        {"type":"Feature","geometry":{"type":"Point","coordinates":[2,0]},"properties":{"x":0,"y":1,"constant":1}},
        {"type":"Feature","geometry":{"type":"Point","coordinates":[3,0]},"properties":{"x":0,"y":1,"constant":1}},
        {"type":"Feature","geometry":{"type":"Point","coordinates":[4,0]},"properties":{"x":null,"y":0,"constant":1}}
        ]}"#).unwrap();
        let w = Weights::from_gal(&ds, b"5\n1 3\n2 3 5\n2 1\n1\n3 1\n1\n4 0\n\n5 1\n1\n").unwrap();
        let test = |upper| {
            run(
                &ds,
                &w,
                "joinBi",
                &["x".into(), "y".into()],
                99,
                123,
                0.05,
                &json!({"upperTail":upper}),
            )
            .unwrap()
        };
        let a = test(true);
        assert_eq!(a["local"], json!([2, 0, 0, 0, null]));
        assert_eq!(a["extra"][0]["values"], json!([2, 1, 1, 0, null]));
        assert_eq!(a["quadrant"], json!([1, 0, 0, -1, -2]));
        assert_eq!(a["p"], json!([1.0, null, null, null, null]));
        assert_eq!(test(false)["p"][0], 0.01);
        assert!(run(
            &ds,
            &w,
            "joinLocal",
            &["constant".into()],
            99,
            123,
            0.05,
            &json!({})
        )
        .is_err());
    }
}
