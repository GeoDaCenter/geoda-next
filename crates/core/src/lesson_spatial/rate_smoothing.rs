//! Vol. I §6. Raw and smoothed rates share a single calculation for
//! the map, Save Rates and Table → Calculator → Rates.
use super::{column, group, matching, mean, Options};
use crate::{
    dataset::{Dataset, Geometry},
    theme::Theme,
    weights::{Contiguity, Weights},
};
use serde_json::{json, Value};

struct Sample {
    events: Vec<f64>,
    base: Vec<f64>,
    raw: Vec<f64>,
}

// §6.4.2.2. Expose both terms before clipping. This makes the zero-variance
// case distinguishable from a prior inferred from genuinely constant rates.
#[derive(Clone, Copy)]
struct Prior {
    mean: f64,
    dispersion: f64,
    correction: f64,
}
impl Prior {
    fn variance(self) -> f64 {
        (self.dispersion - self.correction).max(0.)
    }
}
impl Sample {
    fn read(ds: &Dataset, fields: &[String], table: bool) -> Result<Self, String> {
        let read = |name: &str| {
            if table && ds.numeric_buffer(name).is_some() {
                Ok(ds.numeric(name))
            } else {
                column(ds, name)
            }
        };
        let events = read(&fields[0])?;
        let base = read(&fields[1])?;
        let mut raw = Vec::with_capacity(events.len());
        for (i, (&e, &d)) in events.iter().zip(&base).enumerate() {
            // Table output retains every source slot. Maps require a complete sample.
            if table && (!e.is_finite() || !d.is_finite() || d == 0.) {
                raw.push(f64::NAN);
                continue;
            }
            if e < 0. || d <= 0. {
                return Err(format!(
                    "Row {} needs nonnegative events and a positive denominator",
                    ds.keys[i]
                ));
            }
            raw.push(e / d);
        }
        Ok(Self { events, base, raw })
    }
    fn scaled(&self, scale: f64) -> Result<Vec<f64>, String> {
        let rates: Vec<_> = self.raw.iter().map(|&x| x * scale).collect();
        if rates.iter().all(|v| !v.is_infinite()) {
            Ok(rates)
        } else {
            Err("Rate outside numeric range".into())
        }
    }

    // Poisson-Gamma empirical Bayes. Never scale the raw rate before
    // estimating the between-area variance. Small negative estimates clip to 0.
    fn moments(&self, rows: &[usize]) -> Result<Prior, String> {
        let total = rows.iter().map(|&i| self.base[i]).sum::<f64>();
        let mu = rows.iter().map(|&i| self.events[i]).sum::<f64>() / total;
        let ss = rows
            .iter()
            .map(|&i| self.base[i] * (self.raw[i] - mu) * (self.raw[i] - mu))
            .sum::<f64>();
        let dispersion = ss / total;
        let correction = mu / (total / rows.len() as f64);
        if !total.is_finite()
            || !mu.is_finite()
            || !dispersion.is_finite()
            || !correction.is_finite()
        {
            return Err("Pooled rate or variance outside numeric range".into());
        }
        Ok(Prior {
            mean: mu,
            dispersion,
            correction,
        })
    }
}

pub(super) fn rates(
    method: &str,
    ds: &Dataset,
    fields: &[String],
    options: &Options,
) -> Result<Value, String> {
    smooth(method, ds, fields, options, None)
}

// Compare a mapped rate with the crude one, retaining source slots so a
// click on a range endpoint is a normal linked selection. Correlation is
// undefined for a constant series, including a completely pooled estimate.
fn comparison(raw: &[f64], mapped: &[f64]) -> Value {
    let extrema = |x: &[f64]| {
        let mut min = 0;
        let mut max = 0;
        for (i, &value) in x.iter().enumerate() {
            if value < x[min] {
                min = i;
            }
            if value > x[max] {
                max = i;
            }
        }
        [min, max]
    };
    let (a, b) = (mean(raw), mean(mapped));
    let (mut aa, mut bb, mut cross) = (0., 0., 0.);
    for (&x, &y) in raw.iter().zip(mapped) {
        let (dx, dy) = (x - a, y - b);
        aa += dx * dx;
        bb += dy * dy;
        cross += dx * dy;
    }
    let r = cross / (aa.sqrt() * bb.sqrt());
    json!({"raw":extrema(raw),"mapped":extrema(mapped),"correlation":r.is_finite().then(||r.clamp(-1.,1.))})
}

pub(super) fn smooth(
    method: &str,
    ds: &Dataset,
    fields: &[String],
    options: &Options,
    saved: Option<&[Vec<usize>]>,
) -> Result<Value, String> {
    let scale = if method == "risk" {
        1.
    } else {
        options.scale.unwrap_or(1000.)
    };
    if scale <= 0. || !scale.is_finite() {
        return Err("Set a positive rate multiplier".into());
    }
    let sample = Sample::read(ds, fields, options.table && method != "change")?;
    let mut first = sample.scaled(scale)?;
    if method == "change" {
        let second = Sample::read(ds, &fields[2..], false)?.scaled(scale)?;
        let delta: Vec<_> = second.iter().zip(&first).map(|(b, a)| b - a).collect();
        let up = matching(&delta, |v| *v > 0.);
        let same = matching(&delta, |v| *v == 0.);
        let down = matching(&delta, |v| *v < 0.);
        let avg = mean(&delta);
        if !avg.is_finite() {
            return Err("Mean change outside numeric range".into());
        }
        return Ok(json!({
            "metrics":{"上升":up.len(),"持平":same.len(),"下降":down.len(),"平均变化":avg},
            "groups":[group("Increase",&up),group("No change",&same),group("Decrease",&down)],
            "values":delta,"periods":[first,second]
        }));
    }
    let valid = matching(&first, |v| v.is_finite());
    if valid.is_empty() {
        return Err("No valid event and base pairs".into());
    }
    let global = sample.moments(&valid)?;
    if method == "risk" && global.mean == 0. {
        return Err("Excess risk requires positive total events".into());
    }
    let fallback;
    let neighbors = if saved.is_some() {
        saved
    } else if matches!(method, "spatialrate" | "spatialeb") {
        fallback = Weights::build(ds, Contiguity::Queen)?;
        Some(fallback.neighbors.as_slice())
    } else {
        None
    };
    let mut weights = Vec::new();
    if method != "rate" {
        for (i, value) in first.iter_mut().enumerate() {
            if value.is_nan() {
                continue;
            }
            let prior = if let Some(graph) = &neighbors {
                // §12.4 GeoDa rate maps use connectivity only, even for
                // continuous weights. Count the focal row exactly once.
                let mut hood = vec![i];
                hood.extend(
                    graph[i]
                        .iter()
                        .copied()
                        .filter(|&j| j != i && sample.raw[j].is_finite()),
                );
                if hood.len() == 1 && options.table {
                    *value = f64::NAN;
                    continue;
                }
                if hood.len() == 1 {
                    return Err(format!("Row {} has no neighbors", ds.keys[i]));
                }
                sample.moments(&hood)?
            } else {
                global
            };
            let (mu, var) = (prior.mean, prior.variance());
            *value = match method {
                "risk" => sample.events[i] / (sample.base[i] * mu),
                "spatialrate" => scale * mu,
                _ => {
                    let denom = var + mu / sample.base[i];
                    let w = if denom > 0. { var / denom } else { 0. };
                    weights.push(w);
                    scale * (w * sample.raw[i] + (1. - w) * mu)
                }
            };
            if !value.is_finite() {
                return Err("Rate outside numeric range".into());
            }
        }
    }
    if options.table {
        return Ok(json!({"keys":ds.keys,"values":first}));
    }
    let (breaks, legend, classes) = classify(method, ds, &first, options)?;
    let mut bins = vec![Vec::new(); legend.len()];
    for (i, &class) in classes.iter().enumerate() {
        bins[class as usize].push(i);
    }
    let groups: Vec<_> = bins
        .iter()
        .zip(&legend)
        .map(|(b, item)| group(item["label"].as_str().unwrap(), b))
        .collect();
    let avg = mean(&first);
    let pooled = if method == "risk" {
        1.
    } else {
        global.mean * scale
    };
    if !avg.is_finite() || !pooled.is_finite() {
        return Err("Mean rate outside numeric range".into());
    }
    Ok(
        json!({"metrics":{"总体率":pooled,"县均值":avg,"断点":breaks},
        "map":{"legend":legend,"classes":classes},
        "rate":{"events":sample.events.iter().sum::<f64>(),"population":sample.base.iter().sum::<f64>(),
          "reference":global.mean,"variance":global.variance(),"dispersion":global.dispersion,"correction":global.correction,"weights":weights,"scale":scale,
          "comparison":comparison(&sample.raw,&first)},
        "groups":groups,"values":first}),
    )
}

type Categories = (Vec<f64>, Vec<Value>, Vec<u8>);
fn classify(
    method: &str,
    ds: &Dataset,
    values: &[f64],
    options: &Options,
) -> Result<Categories, String> {
    if let Some(d) = &options.definition {
        if method == "risk"
            || options.natural_breaks.is_some()
            || options.classification.as_deref() != Some(d.method().as_str())
        {
            return Err("Choose a matching custom rate classification".into());
        }
    }
    if method == "risk" {
        // GeoDa CatClassification.cpp. Equality joins the higher bin for
        // .25, .5 and 1, but the lower bin for 2 and 4.
        let breaks = vec![0.25, 0.5, 1., 2., 4.];
        let labels = [
            "< 0.25",
            "[0.25, 0.50)",
            "[0.50, 1.00)",
            "[1.00, 2.00]",
            "(2.00, 4.00]",
            "> 4.00",
        ];
        let colors = [
            "#2166ac", "#67a9cf", "#d1e5f0", "#fddbc7", "#ef8a62", "#b2182b",
        ];
        let classes: Vec<u8> = values
            .iter()
            .map(|&v| breaks.partition_point(|&b| if b <= 1. { b <= v } else { b < v }) as u8)
            .collect();
        let legend = labels
            .iter()
            .zip(colors)
            .enumerate()
            .map(|(i, (label, color))| {
                let count = classes.iter().filter(|&&c| c as usize == i).count();
                json!({"label":label,"color":color,"count":count})
            })
            .collect();
        return Ok((breaks, legend, classes));
    }
    let table = Dataset::from_rows(
        0,
        vec!["rate".into()],
        ds.keys
            .iter()
            .zip(values)
            .map(|(key, v)| Ok((key.clone(), Geometry::Empty, vec![json!(v)]))),
    )?;
    let seed =
        matches!(options.natural_breaks, Some(super::NaturalBreaks::Classic)).then_some(123456789);
    let theme = Theme::classify_with_seed(
        &table,
        ("rate", "rate"),
        "rate",
        "rate",
        options.classification.as_deref().unwrap_or("quantile"),
        options.classes.unwrap_or(4),
        options.definition.iter().cloned().collect(),
        seed,
    )?;
    let legend = theme.metadata()["legend"].as_array().unwrap().clone();
    Ok((theme.breaks.clone(), legend, theme.assignments().to_vec()))
}

#[cfg(test)]
mod posterior_tests {
    use super::*;
    fn posterior(rows: &[(f64, f64)], scale: f64) -> Value {
        let names = vec!["events".into(), "people".into()];
        let ds = Dataset::from_rows(
            0,
            names.clone(),
            rows.iter()
                .enumerate()
                .map(|(i, (x, y))| Ok((i.to_string(), Geometry::Empty, vec![json!(x), json!(y)]))),
        )
        .unwrap();
        rates(
            "eb",
            &ds,
            &names,
            &Options {
                scale: Some(scale),
                classes: Some(2),
                ..Options::default()
            },
        )
        .unwrap()
    }
    #[test]
    fn rate_custom_boundaries_and_preview_match_the_scaled_result() {
        let fields = vec!["events".into(), "base".into()];
        let ds = Dataset::from_rows(
            0,
            fields.clone(),
            (1..=5).map(|i| Ok((i.to_string(), Geometry::Empty, vec![json!(i), json!(10)]))),
        )
        .unwrap();
        let definition = json!({"title":"Bands", "breaks":[2.,4.],
            "colors":["#aa0000","#00bb00","#0000cc"], "labels":["L","M","H"]});
        let mut options: Options = serde_json::from_value(json!({"classification":"custom:Bands",
            "classes":3,"definition":definition,"scale":10}))
        .unwrap();
        let output = rates("rate", &ds, &fields, &options).unwrap();
        let map = &output["map"];
        assert_eq!(map["classes"], json!([0, 1, 1, 1, 2]));
        let mut request = json!({"field":"rate","method":"custom:Bands","k":3,
            "derivedValues":output["values"],"definition":definition});
        let preview = crate::classification_profiles::preview(&ds, &request).unwrap();
        assert_eq!(preview["classes"], map["classes"]);
        assert_eq!(preview["theme"]["legend"], map["legend"]);
        request["derivedValues"] = json!([0]);
        assert!(crate::classification_profiles::preview(&ds, &request).is_err());
        assert!(rates("risk", &ds, &fields, &options).is_err());
        options.classes = Some(4);
        assert!(rates("rate", &ds, &fields, &options).is_err());
        options.classification = Some("geoquantile".into());
        assert!(rates("rate", &ds, &fields, &options).is_err());
    }

    #[test]
    fn chicago_rate_classic_four_groups() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/ChicagoCCA.geojson"))
                .unwrap();
        let fields = ["UND5".to_owned(), "TOT_POP".to_owned()];
        let mut opts: Options = serde_json::from_value(json!({
            "classification":"geojenks","naturalBreaks":"classic","classes":4,"scale":1
        }))
        .unwrap();
        let result = rates("rate", &ds, &fields, &opts).unwrap();
        let counts: Vec<_> = result["map"]["legend"]
            .as_array()
            .unwrap()
            .iter()
            .map(|row| row["count"].as_u64().unwrap())
            .collect();
        assert_eq!(counts, [8, 28, 40, 1]);
        opts.natural_breaks = Some(super::super::NaturalBreaks::Exact);
        let exact = rates("rate", &ds, &fields, &opts).unwrap();
        assert_eq!(exact["values"], result["values"]);
        opts.natural_breaks = None;
        assert_eq!(rates("rate", &ds, &fields, &opts).unwrap(), exact);
    }

    #[test]
    fn tiny_positive_exposure_lends_almost_all_weight_to_prior() {
        let sample = [(0., 1e-12), (1., 1000.), (100., 1000.)];
        let result = posterior(&sample, 1e5);
        let rate = &result["rate"];
        let mu = rate["reference"].as_f64().unwrap();
        let var = rate["variance"].as_f64().unwrap();
        let beta = mu / var;
        assert!(beta.is_finite() && beta > 0.);
        let weight = rate["weights"][0].as_f64().unwrap();
        assert!(weight > 0. && weight < 1e-12);
        for (i, &(observed, base)) in sample.iter().enumerate() {
            let expected = 1e5 * (observed + mu * beta) / (base + beta);
            let estimate = result["values"][i].as_f64().unwrap();
            assert!((expected - estimate).abs() < 1e-10);
        }
        let unscaled = posterior(&sample, 1.);
        for key in [
            "reference",
            "variance",
            "dispersion",
            "correction",
            "weights",
        ] {
            assert_eq!(rate[key], unscaled["rate"][key]);
        }
    }
    #[test]
    fn negative_prior_variance_clips_before_shrinkage() {
        let result = posterior(&[(1., 10.), (3., 20.)], 1.);
        let rate = &result["rate"];
        assert!(rate["dispersion"].as_f64().unwrap() < rate["correction"].as_f64().unwrap());
        assert_eq!(rate["variance"], 0.);
        assert_eq!(rate["weights"], json!([0., 0.]));
        assert_eq!(result["values"], json!([4. / 30., 4. / 30.]));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample(rows: &[(f64, f64)]) -> Dataset {
        Dataset::from_rows(
            0,
            vec!["events".into(), "base".into()],
            rows.iter()
                .enumerate()
                .map(|(i, &(e, p))| Ok((i.to_string(), Geometry::Empty, vec![json!(e), json!(p)]))),
        )
        .unwrap()
    }

    #[test]
    fn excess_risk_joins_exact_boundaries_to_the_original_categories() {
        let data = sample(&[(0., 1.), (1., 1.)]);
        let (_, legend, classes) = classify(
            "risk",
            &data,
            &[0., 0.25, 0.5, 1., 2., 4., 4.00001],
            &Options::default(),
        )
        .unwrap();
        assert_eq!(classes, vec![0, 1, 2, 3, 3, 4, 5]);
        assert_eq!(legend[3]["count"], 2);
    }

    #[test]
    fn zero_events_collapse_the_prior_and_negative_inputs_are_rejected() {
        let data = sample(&[(0., 100.), (0., 300.)]);
        let fields = ["events".into(), "base".into()];
        let opts = Options {
            table: true,
            scale: Some(1.),
            ..Options::default()
        };
        let output = rates("eb", &data, &fields, &opts).unwrap();
        assert_eq!(output, json!({"keys":["0","1"],"values":[0.,0.]}));
        assert!(rates("risk", &data, &fields, &opts).is_err());
        for bad in [(-1., 1.), (1., -1.)] {
            let bad_input = sample(&[(1., 1.), bad]);
            for method in ["rate", "risk", "eb", "spatialrate", "spatialeb"] {
                assert!(rates(method, &bad_input, &fields, &opts).is_err());
            }
        }
    }

    #[test]
    fn zero_denominator_retains_table_slots_but_prevents_mapping() {
        let data = sample(&[(1., 1.), (0., 0.), (1., 1.)]);
        let fields = ["events".into(), "base".into()];
        let table = Options {
            table: true,
            scale: Some(1.),
            ..Options::default()
        };
        let graph = [vec![1, 2], vec![0, 2], vec![0, 1]];
        for method in ["rate", "risk", "eb", "spatialrate", "spatialeb"] {
            let neighbors = method.starts_with("spatial").then_some(graph.as_slice());
            let values = smooth(method, &data, &fields, &table, neighbors).unwrap();
            assert_eq!(values, json!({"keys":["0","1","2"],"values":[1.,null,1.]}));
            let error = smooth(method, &data, &fields, &Options::default(), neighbors).unwrap_err();
            assert!(error.contains("positive denominator"), "{method}: {error}");
            assert!(smooth(method, &sample(&[(0., 0.); 3]), &fields, &table, neighbors).is_err());
        }
    }
}
