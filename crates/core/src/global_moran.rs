//! Global Moran and the regimes shown by GeoDa's LisaScatterPlotCanvas.
use crate::{
    dataset::Dataset,
    weights::{Contiguity, Weights},
    weights_manager::Manager,
};
use serde::Deserialize;
use serde_json::{json, Value};

mod inference;

pub struct Inputs {
    pub x: Vec<f64>,
    pub y: Option<Vec<f64>>,
    pub save: Option<(String, Vec<f64>)>,
}
pub fn weights(ds: &Dataset, manager: &Manager, name: &str) -> Result<Weights, String> {
    if let Some(e) = manager.entries.iter().find(|e| e.name == name) {
        return Ok(e.topology(ds));
    }
    match name {
        "" => Weights::build(ds, Contiguity::Queen),
        "@rook" => Weights::build(ds, Contiguity::Rook),
        _ => Err("Choose an existing spatial weight.".into()),
    }
}

// Linked global and local views must resolve the identical neighborhood.
pub fn analysis_weights(
    ds: &Dataset,
    manager: &Manager,
    name: &str,
    knn: Option<&Value>,
) -> Result<Weights, String> {
    match knn {
        None => weights(ds, manager, name),
        Some(spec) if name.is_empty() => crate::lisa::neighbor_match::geographic(ds, spec),
        Some(_) => Err("Specify a named matrix or geographic neighbors.".into()),
    }
}

#[derive(Deserialize, Default)]
#[serde(default, deny_unknown_fields)]
struct Config {
    knn: Option<Value>,
    kind: String,
    fields: Vec<String>,
    selected: Vec<usize>,
    dynamic: Option<bool>,
    standard: Option<bool>,
    analytical: bool,
    lowess: bool,
    span: Option<f64>,
    iterations: Option<usize>,
    delta: Option<f64>,
    permutations: usize,
    seed: Option<u64>,
}
fn standardize(values: &mut [f64], missing: &[bool]) -> Result<(), String> {
    let n = missing.iter().filter(|&&v| !v).count();
    if n < 2 {
        return Err("At least two valid observations with neighbors are required.".into());
    }
    let m = values
        .iter()
        .zip(missing)
        .filter(|&(_, omit)| !*omit)
        .map(|(v, _)| *v)
        .sum::<f64>()
        / n as f64;
    let mut ss = 0.;
    for (x, &omit) in values.iter_mut().zip(missing) {
        if omit {
            *x = f64::NAN;
        } else {
            *x -= m;
            ss += *x * *x;
        }
    }
    let sd = (ss / (n - 1) as f64).sqrt();
    if !sd.is_finite() || sd == 0. {
        return Err("Choose a nonconstant variable with finite variance.".into());
    }
    for x in values {
        *x /= sd;
    }
    Ok(())
}

// The full scatter always uses the complete neighborhood. The side panels
// share the same z-scores, but GeoDa recomputes the lag on each induced graph,
// dropping new islands. In static mode only the fitted sample changes.
struct Sample<'a> {
    z: &'a [f64],
    target: &'a [f64],
    neighbors: &'a [Vec<usize>],
    selected: &'a [bool],
}
struct Fit {
    data: Value,
    slope: f64,
    slots: Vec<usize>,
}
impl Sample<'_> {
    fn fit(&self, group: Option<bool>, o: &Config) -> Result<Option<Fit>, String> {
        let n = self.z.len();
        let mut lag = vec![f64::NAN; n];
        let mut quadrant = vec![0u8; n];
        let mut slots = Vec::new();
        let mut sx = 0.;
        let mut sy = 0.;
        let mut sxx = 0.;
        let mut sxy = 0.;
        let dynamic = o.dynamic.unwrap_or(true);
        for (i, &x) in self.z.iter().enumerate() {
            if !x.is_finite() || group.is_some_and(|g| self.selected[i] != g) {
                continue;
            }
            let (mut sum, mut count) = (0., 0usize);
            for &j in &self.neighbors[i] {
                let v = self.target[j];
                if v.is_finite()
                    && (!dynamic || group.is_none() || self.selected[j] == self.selected[i])
                {
                    sum += v;
                    count += 1;
                }
            }
            if count == 0 {
                continue;
            }
            let y = sum / count as f64;
            lag[i] = y;
            slots.push(i);
            quadrant[i] = crate::lisa::quadrant(x, y);
            sx += x;
            sy += y;
            sxx += x * x;
            sxy += x * y;
        }
        if slots.len() < 2 {
            return Ok(None);
        }
        let m = slots.len() as f64;
        let variance = sxx / m - (sx / m) * (sx / m);
        if variance <= 0. || slots.iter().all(|&i| self.z[i] == self.z[slots[0]]) {
            return Ok(None);
        }
        let slope = (sxy / m - (sx / m) * (sy / m)) / variance;
        let intercept = sy / m - slope * sx / m;
        if !slope.is_finite() || !intercept.is_finite() {
            return Ok(None);
        }
        let curve = if o.lowess {
            crate::lowess::fit_values(
                self.z,
                &lag,
                o.span.unwrap_or(0.2),
                o.iterations.unwrap_or(5),
                o.delta.unwrap_or(0.02),
            )?
        } else {
            Vec::new()
        };
        let data = json!({"i":slope,"intercept":intercept,"n":slots.len(),"slots":slots,
            "z":self.z,"lag":lag,"quadrant":quadrant,"curve":curve});
        Ok(Some(Fit { data, slope, slots }))
    }

    // Count directed links crossing the brush boundary, before applying
    // the regimes filter. A kNN graph need not be symmetric.
    fn boundary(&self, full: &Fit) -> Value {
        let mut links = [0usize; 2];
        let mut endpoints = [Vec::new(), Vec::new()];
        let mut isolated = [Vec::new(), Vec::new()];
        for &i in &full.slots {
            let side = if self.selected[i] { 0 } else { 1 };
            let mut within = false;
            let mut edge = false;
            for &j in &self.neighbors[i] {
                if !self.target[j].is_finite() {
                    continue;
                }
                if self.selected[j] == self.selected[i] {
                    within = true;
                } else {
                    edge = true;
                    links[side] += 1;
                }
            }
            if edge {
                endpoints[side].push(i);
            }
            if !within {
                isolated[side].push(i);
            }
        }
        json!({"links":links,"endpoints":endpoints,"isolated":isolated})
    }

    fn random(&self, fit: &Fit, o: &Config, missing: &[bool]) -> Result<Value, String> {
        if o.permutations == 0 {
            return Ok(Value::Null);
        }
        let seed = o.seed.unwrap_or(123456789);
        if !(9..=99999).contains(&o.permutations) || seed > 9_007_199_254_740_991 {
            return Err("Use 9–99,999 permutations and a nonnegative safe integer seed.".into());
        }
        let n = self.z.len();
        let work = n + self.neighbors.iter().map(Vec::len).sum::<usize>();
        if work > 200_000_000 / o.permutations {
            return Err("Reduce the number of permutations or use sparser weights.".into());
        }
        let m = fit.slots.len() as f64;
        let mut rng = crate::lisa::Randik::new(seed);
        let mut perm = vec![0; n];
        let mut pos = vec![0; n];
        let mut keys = vec![0; n];
        let mut values = Vec::with_capacity(o.permutations);
        let mut le = 0;
        for _ in 0..o.permutations {
            rng.shuffle(&mut perm, &mut keys, missing, &mut pos);
            let mut sum = 0.;
            for &i in &fit.slots {
                let mut count = 0usize;
                let mut lag = 0.;
                for &j in &self.neighbors[i] {
                    if !missing[j] {
                        lag += self.target[perm[j]];
                        count += 1;
                    }
                }
                sum += (lag / count as f64) * self.z[perm[i]];
            }
            let value = sum / (m - 1.);
            if value <= fit.slope {
                le += 1;
            }
            values.push(value);
        }
        // RandomizationPanel::UpdateStatistics uses population variance
        // and the smaller inclusive-left vs exclusive-right permutation tail.
        let count = values.len() as f64;
        let mean = values.iter().sum::<f64>() / count;
        let sd = (values.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / count).sqrt();
        Ok(
            json!({"p":crate::lisa::pseudo_p(le,o.permutations),"seed":seed,"permutations":o.permutations,
            "expected":-1./(m-1.),"mean":mean,"sd":sd,"z":(sd>0.).then(||(fit.slope-mean)/sd),
            "histogram":reference_histogram(&values,fit.slope,le),"values":values,"le":le}),
        )
    }
}

// Classic RandomizationPanel has a fixed [-1, 1] display even for skewed
// weights. Clamp only for drawing. The tail and pseudo-p use unbinned values.
fn reference_histogram(values: &[f64], observed: f64, le: usize) -> Value {
    let bins = match values.len() {
        0..=10 => 10,
        11..=100 => 20,
        101..=1000 => (values.len() + 1) / 4,
        _ => 300,
    };
    let width = 2.0 / bins as f64;
    let index = |x: f64| (((x + 1.) / width).floor() as usize).min(bins - 1);
    let mut counts = vec![0usize; bins];
    for &value in values {
        counts[index(value)] += 1;
    }
    let tail = if le < values.len() - le {
        "left"
    } else {
        "right"
    };
    // Keep the observation separate so counts still sum to permutations.
    json!({"min":-1,"max":1,"counts":counts,"observedBin":index(observed).max(1),"tail":tail})
}

#[test]
fn reference_histogram_edges() {
    let h = reference_histogram(&[-1.2, -1., 0., 1., 1.3], -1.1, 1);
    assert_eq!(h["counts"], json!([2, 0, 0, 0, 0, 1, 0, 0, 0, 2]));
    assert_eq!(h["observedBin"], 1);
    assert_eq!(h["tail"], "left");
    for (n, bins) in [(99, 20), (199, 50), (499, 125), (999, 250), (99999, 300)] {
        let h = reference_histogram(&vec![0.; n], 1.1, n);
        assert_eq!(h["counts"].as_array().unwrap().len(), bins);
        assert_eq!(h["observedBin"], bins - 1);
        assert_eq!(h["tail"], "right");
    }
}

pub fn run(ds: &Dataset, manager: &Manager, name: &str, params: &Value) -> Result<Value, String> {
    let opts: Config = serde_json::from_value(params.clone())
        .map_err(|e| format!("Invalid Moran options: {e}"))?;
    if opts.standard == Some(false) {
        return Err("Moran scatter plots use standardized data.".into());
    }
    let mut rate_moments = None;
    let Inputs { mut x, mut y, save } = if opts.kind == "moranRaw" {
        let (inputs, moments) = crate::moran_variables::crude(ds, &opts.fields)?;
        rate_moments = Some(moments);
        inputs
    } else if opts.kind == "moran" {
        if opts.fields.len() != 1 || ds.numeric_buffer(&opts.fields[0]).is_none() {
            return Err("Choose one numeric variable.".into());
        }
        Inputs {
            x: ds.numeric(&opts.fields[0]),
            y: None,
            save: None,
        }
    } else {
        crate::moran_variables::values(ds, &opts.kind, &opts.fields)?
    };
    let n = x.len();
    let mut selected = vec![false; n];
    for &i in &opts.selected {
        if i >= n || selected[i] {
            return Err("Invalid or duplicate selected observation.".into());
        }
        selected[i] = true;
    }
    let w = analysis_weights(ds, manager, name, opts.knn.as_ref())?;
    let missing: Vec<_> = (0..n)
        .map(|i| {
            !x[i].is_finite()
                || y.as_ref().is_some_and(|v| !v[i].is_finite())
                || w.neighbors[i].is_empty()
        })
        .collect();
    if opts.analytical {
        if opts.kind != "moran" {
            return Err("Choose Univariate Moran’s I for analytical inference.".into());
        }
        return inference::report(&x, &w.neighbors, &missing);
    }
    standardize(&mut x, &missing)?;
    if let Some(v) = &mut y {
        standardize(v, &missing)?;
    }
    let sample = Sample {
        z: &x,
        target: y.as_deref().unwrap_or(&x),
        neighbors: &w.neighbors,
        selected: &selected,
    };
    let mut full = sample
        .fit(None, &opts)?
        .ok_or("At least two distinct observations with valid neighbors are required.")?;
    let random = sample.random(&full, &opts, &missing)?;
    let mut result = json!({"name":name,"kind":opts.kind,"fields":opts.fields,"save":save,
      "selected":null,"other":null});
    if !opts.selected.is_empty() && opts.selected.len() < n {
        result["boundary"] = sample.boundary(&full);
        for (key, group) in [("selected", true), ("other", false)] {
            if let Some(fit) = sample.fit(Some(group), &opts)? {
                result[key] = fit.data;
            }
        }
    }
    // A valid X without a valid lag cannot appear in the plotted or saved pair.
    for i in 0..n {
        if full.data["lag"][i].is_null() {
            full.data["z"][i] = Value::Null;
        }
    }
    if let Some(moments) = rate_moments {
        result["rateMoments"] = moments;
    }
    // Isolates in the weight topology are distinct from observations
    // excluded by missing variables or an unavailable lag.
    result["isolateSlots"] = json!(w
        .neighbors
        .iter()
        .enumerate()
        .filter_map(|(i, row)| row.is_empty().then_some(i))
        .collect::<Vec<_>>());
    result["full"] = full.data;
    result["random"] = random;
    Ok(result)
}
