//! Distance correlograms and smoothed pair scatter. Pair IDs remain source
//! slots even after listwise deletion, distance sorting, or sampling.
use crate::{dataset::Dataset, distance22::Search};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::BTreeSet;
mod loess;

const MAX_PLOT: usize = 200_000;
const MAX_SCAN: u64 = 40_000_000;
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
struct Config {
    bins: Option<usize>,
    cutoff: Option<f64>,
    half: bool,
    sample: Option<usize>,
    seed: Option<u64>,
    span: Option<f64>,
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
pub fn run(
    ds: &Dataset,
    method: &str,
    fields: &[String],
    options: &Value,
) -> Result<Value, String> {
    let scatter = match method {
        "scatter" => true,
        "correlogram" => false,
        _ => return Err("Pick a distance plot".into()),
    };
    let o: Config = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let bins = o.bins.unwrap_or(10);
    if !(2..=200).contains(&bins) {
        return Err("Choose 2 to 200 bins".into());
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
    let sampled = if let Some(size) = o.sample {
        if !(1..=MAX_PLOT).contains(&size) {
            return Err(format!("Choose 1 to {MAX_PLOT} random pairs"));
        }
        Some(sample(
            total,
            (size as u64).min(total) as usize,
            o.seed.unwrap_or(123456789),
        ))
    } else {
        None
    };
    let visit =
        |step: &mut dyn FnMut(usize, usize, f64) -> Result<(), String>| -> Result<(), String> {
            if let Some(keys) = &sampled {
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
    if o.cutoff.is_none() {
        visit(&mut |_, _, d| {
            maximum = maximum.max(d);
            Ok(())
        })?;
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
    let (mut min, mut max) = (f64::INFINITY, 0_f64);
    visit(&mut |i, j, d| {
        if (o.cutoff.is_some() || o.half) && d >= bound {
            return Ok(());
        }
        min = min.min(d);
        max = max.max(d);
        count += 1;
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
        "evaluated":sampled.as_ref().map_or(total,|v|v.len() as u64),"min":min,"max":max,"bound":bound});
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
        result["range"] = json!(crossing(&ranges));
        result["bins"] = json!(ranges);
    }
    Ok(result)
}
#[cfg(test)]
mod tests {
    use super::*;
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
