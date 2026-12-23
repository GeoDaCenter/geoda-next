//! Distance correlograms and smoothed pair scatter. Pair IDs remain source
//! slots even after listwise deletion, distance sorting, or sampling.
use crate::{dataset::Dataset, distance22::Search};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::BTreeSet;
mod loess;
mod sampling80;

const MAX_PLOT: usize = 200_000;
const MAX_SCAN: u64 = 40_000_000;
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
struct Config {
    bins: Option<usize>,
    cutoff: Option<f64>,
    half: bool,
    sample: Option<usize>,
    sampling: String,
    diagonal: bool,
    seed: Option<u64>,
    span: Option<f64>,
    bandwidth: Option<f64>,
    iterations: Option<usize>,
    delta: Option<f64>,
    family: String,
    degree: Option<usize>,
    variable_distance: String,
    spatial: Value,
}
#[derive(Clone, Copy)]
struct Pair {
    i: usize,
    j: usize,
    d: f64,
    y: f64,
}
#[derive(Serialize)]
struct Bin {
    lower: f64,
    upper: f64,
    count: usize,
    avg: Option<f64>,
    slots: Vec<usize>,
}

// Floyd sampling of unique unordered pairs. Integer arithmetic avoids
// materializing the complete pair matrix for a small random sample.
fn sample(total: u64, size: usize, mut seed: u64) -> Vec<u64> {
    let mut keys = BTreeSet::new();
    for j in total - size as u64..total {
        seed = seed.wrapping_add(0x9e3779b97f4a7c15);
        let mut z = seed;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        z ^= z >> 31;
        let k = ((z as u128 * (j + 1) as u128) >> 64) as u64;
        if !keys.insert(k) {
            keys.insert(j);
        }
    }
    keys.into_iter().collect()
}
fn pair_index(k: u64) -> (usize, usize) {
    let mut j = (((8. * k as f64 + 1.).sqrt() + 1.) * 0.5) as u64;
    let base = |j: u64| j * (j - 1) / 2;
    while base(j) > k {
        j -= 1
    }
    while base(j + 1) <= k {
        j += 1
    }
    ((k - base(j)) as usize, j as usize)
}
fn crossing(bins: &[Bin]) -> Option<Value> {
    for (i, b) in bins.iter().enumerate() {
        let Some(y) = b.avg else { continue };
        let mid = 0.5 * (b.lower + b.upper);
        if y == 0. {
            return Some(json!({"estimate":mid,"lower":b.lower,"upper":b.upper}));
        }
        let Some(a) = i.checked_sub(1).map(|j| &bins[j]) else {
            continue;
        };
        let Some(x) = a.avg else { continue };
        if (x > 0.) != (y > 0.) {
            let c = if x.abs() < y.abs() { a } else { b };
            let distance = mid - (mid - 0.5 * (a.lower + a.upper)) * y / (y - x);
            return Some(json!({"estimate":distance,"lower":c.lower,"upper":c.upper}));
        }
    }
    None
}
// GeoDa fits one value per occupied bin at its distance midpoint. Empty
// bins remain unobserved. Refitting this trace should not enumerate pairs.
fn lowess(bound: f64, avg: &[Option<f64>], o: &Config) -> Result<Vec<Option<f64>>, String> {
    if !(2..=200).contains(&avg.len()) || !bound.is_finite() || bound <= 0. {
        return Err("Expected 2 to 200 equal bins and a positive distance limit".into());
    }
    if avg.iter().flatten().count() < 2 {
        return Ok(vec![None; avg.len()]);
    }
    let width = bound / avg.len() as f64;
    let x: Vec<_> = (0..avg.len()).map(|i| (i as f64 + 0.5) * width).collect();
    let y: Vec<_> = avg.iter().map(|v| v.unwrap_or(f64::NAN)).collect();
    crate::lowess::fit_values(
        &x,
        &y,
        o.bandwidth.unwrap_or(0.2),
        o.iterations.unwrap_or(5),
        o.delta.unwrap_or(0.02),
    )
}
pub fn run(
    ds: &Dataset,
    method: &str,
    fields: &[String],
    options: &Value,
) -> Result<Value, String> {
    let scatter = match method {
        "refit" => {
            #[derive(Deserialize)]
            struct Trace {
                bound: f64,
                averages: Vec<Option<f64>>,
            }
            let Trace { bound, averages } =
                serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
            let params = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
            return Ok(json!(lowess(bound, &averages, &params)?));
        }
        "scatter" => true,
        "correlogram" => false,
        _ => return Err("Pick a distance plot".into()),
    };
    let o: Config = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let bins = o.bins.unwrap_or(10);
    if !(2..=200).contains(&bins) {
        return Err("Choose 2 to 200 bins".into());
    }
    if o.diagonal && (o.half || o.cutoff.is_some()) {
        return Err("Choose only one distance limit".into());
    }
    if o.cutoff.is_some_and(|d| !d.is_finite() || d <= 0.) || (o.cutoff.is_some() && o.half) {
        return Err("Choose either a positive cutoff or the half-distance option".into());
    }
    let attrs = fields.len();
    if !(1..=32).contains(&attrs)
        || !scatter && attrs != 1
        || fields.iter().collect::<BTreeSet<_>>().len() != attrs
    {
        return Err(
            "Use one numeric variable for correlation, or up to 32 distinct variables for distance"
                .into(),
        );
    }
    if !matches!(
        o.variable_distance.as_str(),
        "" | "euclidean" | "cityblock" | "rootL1"
    ) || !matches!(o.family.as_str(), "" | "gaussian" | "symmetric")
    {
        return Err("Invalid distance or family".into());
    }
    let mut x = fields
        .iter()
        .map(|f| {
            ds.numeric_buffer(f)
                .map(|v| v.to_vec())
                .ok_or_else(|| format!("No numeric field {f}"))
        })
        .collect::<Result<Vec<_>, _>>()?;
    let rows = ds.keys.len();
    let slots = (0..rows)
        .filter(|&i| x.iter().all(|v| v[i].is_finite()))
        .collect::<Vec<_>>();
    let n = slots.len();
    if n < 2 {
        return Err("At least two complete observations are needed".into());
    }
    for (f, col) in x.iter_mut().enumerate() {
        let mean = slots.iter().map(|&i| col[i]).sum::<f64>() / n as f64;
        let sd = (slots.iter().map(|&i| (col[i] - mean).powi(2)).sum::<f64>()
            / (n - usize::from(scatter)) as f64)
            .sqrt();
        if !sd.is_finite() || sd <= 0. {
            return Err(format!("{} has no usable variation", fields[f]));
        }
        for &i in &slots {
            col[i] = (col[i] - mean) / sd
        }
    }
    let geo = Search::geographic(ds, &o.spatial)?;
    let total = (n as u64) * (n as u64 - 1) / 2;
    if o.sample.is_none() && total > MAX_SCAN {
        return Err(format!(
            "{total} potential pairs. Choose Random Sample for large datasets."
        ));
    }
    let seed = o.seed.unwrap_or(123456789);
    let legacy = match o.sampling.as_str() {
        "" | "distinct" => false,
        "legacy" if !scatter && o.sample.is_some() => true,
        _ => return Err("Original GeoDa sampling is for random correlograms only".into()),
    };
    if legacy && (rows != n || n < 3) {
        return Err("Original GeoDa draws require at least three complete observations and no missing values. Choose distinct pairs for incomplete data.".into());
    }
    if legacy && seed > u32::MAX as u64 {
        return Err("Choose a 32-bit seed for GeoDa sampling".into());
    }
    let max_draws = if scatter { MAX_PLOT } else { 1_000_000 };
    if let Some(size) = o.sample {
        if !(1..=max_draws).contains(&size) {
            return Err(format!("Choose 1 to {max_draws} random pairs"));
        }
    }
    let sampled = o
        .sample
        .filter(|&size| !legacy && (size as u64) < total)
        .map(|size| sample(total, size, seed));
    let legacy_draws = o.sample.filter(|_| legacy).unwrap_or(0);
    let visit =
        |step: &mut dyn FnMut(usize, usize, f64) -> Result<(), String>| -> Result<(), String> {
            if legacy {
                let mut rng = sampling80::LegacyDraws::new(seed, n);
                for _ in 0..legacy_draws {
                    let (i, j) = (rng.slot(), rng.slot());
                    step(i, j, geo.distance(i, j))?;
                }
            } else if let Some(keys) = &sampled {
                for &k in keys {
                    let (i, j) = pair_index(k);
                    let (a, b) = (slots[i], slots[j]);
                    step(a, b, geo.distance(a, b))?;
                }
            } else {
                for (idx, &i) in slots.iter().enumerate() {
                    for &j in &slots[idx + 1..] {
                        step(i, j, geo.distance(i, j))?;
                    }
                }
            }
            Ok(())
        };
    let mut maximum = 0_f64;
    if o.diagonal {
        maximum = geo.diagonal(ds)? * 0.5;
    } else if o.cutoff.is_none() {
        if legacy {
            // The original distance limit comes from all sites, including
            // the site omitted by the historical sampling convention.
            if total > MAX_SCAN {
                return Err(
                    "Specify a distance cutoff for legacy sampling of large datasets".into(),
                );
            }
            for j in 1..n {
                for i in 0..j {
                    maximum = maximum.max(geo.distance(i, j))
                }
            }
        } else {
            visit(&mut |_, _, d| {
                maximum = maximum.max(d);
                Ok(())
            })?;
        }
    }
    let bound = o
        .cutoff
        .unwrap_or(if o.half { maximum * 0.5 } else { maximum });
    let width = bound / bins as f64;
    if !width.is_finite() || width <= 0. {
        return Err("Use a non-zero geographic distance range".into());
    }
    let mut selected = Vec::new();
    let mut ranges = (0..bins)
        .map(|k| Bin {
            lower: k as f64 * width,
            upper: (k + 1) as f64 * width,
            count: 0,
            avg: None,
            slots: Vec::new(),
        })
        .collect::<Vec<_>>();
    let mut members = vec![BTreeSet::new(); bins];
    let mut size = 0;
    let mut count = 0;
    let mut self_pairs = 0;
    let (mut min, mut max) = (f64::INFINITY, 0_f64);
    visit(&mut |i, j, d| {
        if (legacy || o.cutoff.is_some() || o.half || o.diagonal) && d >= bound {
            return Ok(());
        }
        min = min.min(d);
        max = max.max(d);
        count += 1;
        self_pairs += usize::from(i == j);
        if scatter {
            if selected.len() >= MAX_PLOT {
                return Err(format!(
                    "More than {MAX_PLOT} points. Reduce Max Distance or choose Random Sample."
                ));
            }
            let delta = x.iter().map(|v| v[i] - v[j]);
            let y = match o.variable_distance.as_str() {
                "cityblock" => delta.map(f64::abs).sum::<f64>(),
                "rootL1" => delta.map(f64::abs).sum::<f64>().sqrt(),
                _ => delta.map(|a| a * a).sum::<f64>().sqrt(),
            };
            selected.push(Pair { i, j, d, y });
        } else {
            let k = ((d / width) as usize).min(bins - 1);
            ranges[k].count += 1;
            *ranges[k].avg.get_or_insert(0.) += x[0][i] * x[0][j];
            let group = &mut members[k];
            size += usize::from(group.insert(i)) + usize::from(group.insert(j));
            if size > 2_000_000 {
                return Err("Too many linked observations. Use fewer bins or Random Sample".into());
            }
        }
        Ok(())
    })?;
    if count == 0 {
        return Err("No pairs in range. Increase Max Distance".into());
    }
    let mut result = json!({"n":n,"omitted":rows-n,"total":total,"count":count,"units":geo.units,
        "evaluated":if legacy {legacy_draws as u64} else {sampled.as_ref().map_or(total,|v|v.len() as u64)},"min":min,"max":max,"bound":bound});
    if let Some(size) = o.sample {
        result["draws"] = json!({"seed":seed,"requested":size,"legacy":legacy,"selfPairs":self_pairs,
          "sampleMaximum":sampled.is_some()&&o.cutoff.is_none()&&!o.diagonal});
    }
    if scatter {
        selected.sort_by(|a, b| a.d.total_cmp(&b.d).then(a.i.cmp(&b.i)).then(a.j.cmp(&b.j)));
        result["curve"] = json!(loess::fit(
            &selected,
            o.span.unwrap_or(0.75),
            o.degree.unwrap_or(2),
            o.family == "symmetric"
        )?);
        result["pairs"] = Value::Array(
            selected
                .iter()
                .map(|p| json!([p.i, p.j, p.d, p.y]))
                .collect(),
        );
    } else {
        for (bin, group) in ranges.iter_mut().zip(members) {
            bin.avg = bin.avg.map(|avg| avg / bin.count as f64);
            bin.slots = group.into_iter().collect();
        }
        let avg: Vec<_> = ranges.iter().map(|b| b.avg).collect();
        result["lowess"] = json!(lowess(bound, &avg, &o)?);
        result["range"] = json!(crossing(&ranges));
        result["bins"] = json!(ranges);
    }
    Ok(result)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn refitting_handles_gaps_and_rejects_invalid_settings() {
        let avg = [Some(0.4), None, Some(-0.1)];
        let o = Config::default();
        assert_eq!(lowess(150., &avg, &o).unwrap(), avg);
        assert_eq!(lowess(100., &[None, Some(1.)], &o).unwrap(), [None, None]);
        assert!(lowess(0., &avg, &o).is_err());
        assert!(lowess(15., &[None; 201], &o).is_err());
        for params in [
            json!({"bandwidth":0}),
            json!({"iterations":11}),
            json!({"delta":0.0}),
        ] {
            assert!(lowess(150., &avg, &serde_json::from_value(params).unwrap()).is_err());
        }
    }
    #[test]
    fn random_correlogram_and_distance_limits() {
        let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/ItalyBanks.geojson"))
            .unwrap();
        let fields = ["LLP_16".to_string()];
        let raw = json!({"spatial":{"fields":["COORD_X","COORD_Y"]},"sample":1000000,"bins":15,"cutoff":150000});
        let calc = |o: &Value| run(&ds, "correlogram", &fields, o);
        let a = calc(&raw).unwrap();
        assert_eq!(a["evaluated"], 33930);
        assert_eq!(a["count"], 6579);
        assert_eq!(a["draws"]["selfPairs"], 0);
        let reference: Value =
            serde_json::from_str(include_str!("../../../tests/reference/sampling80.json")).unwrap();
        let mut params = raw.clone();
        params["sampling"] = json!("legacy");
        for example in reference["cases"].as_array().unwrap() {
            if example["size"] != 10000 {
                continue;
            }
            params["sample"] = example["size"].clone();
            params["seed"] = example["seed"].clone();
            let out = calc(&params).unwrap();
            assert_eq!(out["count"], example["count"]);
            for (i, bin) in out["bins"].as_array().unwrap().iter().enumerate() {
                assert_eq!(bin["count"], example["counts"][i]);
                assert!(
                    (bin["avg"].as_f64().unwrap() - example["avg"][i].as_f64().unwrap()).abs()
                        < 1e-12
                );
                assert!(!bin["slots"].as_array().unwrap().contains(&json!(260)));
            }
        }
        params["seed"] = json!(4294967296u64);
        assert!(calc(&params).is_err());
        params["diagonal"] = json!(true);
        assert!(calc(&params).is_err());
        let mut params = json!({"diagonal":true,"spatial":{"fields":["COORD_X","COORD_Y"]}});
        let a = calc(&params).unwrap();
        assert!(a["bound"].as_f64().unwrap() > 597000.);
        params["spatial"] = json!({"metric":"km"});
        assert!(calc(&params).unwrap()["bound"].as_f64().unwrap() > 597.);
    }
    #[test]
    fn sampled_indices() {
        let mut index = 0;
        for j in 1..100 {
            for i in 0..j {
                assert_eq!(pair_index(index), (i, j));
                index += 1;
            }
        }
        for size in [1, 20, 100] {
            let v = sample(100, size, 15);
            assert_eq!(v.len(), size);
            assert_eq!(v, sample(100, size, 15));
            assert!(v.windows(2).all(|w| w[0] < w[1]) && v[size - 1] < 100);
        }
    }
    #[test]
    fn missing_and_boundaries() {
        let ds=Dataset::from_geojson(&serde_json::to_vec(&json!({"type":"FeatureCollection",
           "features":(0..8).map(|i|json!({"type":"Feature","properties":{"v":(i!=4).then_some(i),"same":1},
               "geometry":{"type":"Point","coordinates":[i,0]}})).collect::<Vec<_>>()})).unwrap()).unwrap();
        let query = |f: &str, o: Value| run(&ds, "correlogram", &[f.to_owned()], &o);
        let all = query("v", json!({"bins":7})).unwrap();
        assert_eq!(all["omitted"], 1);
        assert_eq!(all["count"], 21);
        assert_eq!(all["bins"][0]["avg"], Value::Null);
        assert_eq!(all["bins"][6]["count"], 3);
        let cut = query("v", json!({"cutoff":2,"bins":2})).unwrap();
        assert_eq!(cut["count"], 5);
        assert!(query("same", json!({})).is_err());
        for p in [
            json!({"bins":0}),
            json!({"sample":0}),
            json!({"cutoff":-2}),
            json!({"cutoff":0.2}),
        ] {
            assert!(query("v", p).is_err());
        }
    }
}
