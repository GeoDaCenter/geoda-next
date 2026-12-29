//! Single-variable distributions (GeoDa vol. I §7.2).
//! The returned slots always refer to input order, including across missing cells.
use crate::{
    classification_profiles::{Boundary, Definition},
    dataset::Dataset,
    theme::box_breaks,
};
use serde::Deserialize;
use serde_json::{json, Value};

const MAX_INTERVALS: usize = 200;

#[derive(Deserialize)]
#[serde(rename_all = "lowercase", tag = "method", deny_unknown_fields)]
enum Method {
    Histogram { bins: usize },
    Unique {},
    Custom { definition: Definition },
    Box {},
}

#[derive(Deserialize)]
struct Request {
    field: String,
    #[serde(flatten)]
    method: Method,
}

// Shared equal-width boundaries for ordinary and conditional histograms.
pub(crate) fn intervals(min: f64, max: f64, n: usize, bins: usize) -> Result<Vec<f64>, String> {
    if !(1..=MAX_INTERVALS).contains(&bins) {
        return Err("Choose between 1 and 200 intervals".into());
    }
    let k = if min == max { 1 } else { bins.min(n) };
    let width = (max - min) / k as f64;
    Ok((1..k).map(|i| min + width * i as f64).collect())
}

// HistogramView::InitIntervals compares strings by sign, length and then
// spelling (reversed for negatives). Keep original slots for linked brushing.
fn text_bins(ds: &Dataset, field: &str) -> Result<Value, String> {
    use std::cmp::Ordering;
    use std::collections::HashMap;
    let index = ds
        .columns
        .iter()
        .position(|f| f == field)
        .ok_or("Unknown field")?;
    if ds.variable_info()[index]["format"]["kind"] != "text" {
        return Err("Choose a numeric or text field.".into());
    }
    let mut groups: HashMap<String, Vec<usize>> = HashMap::new();
    let mut missing = 0;
    for row in 0..ds.keys.len() {
        let cell = ds.cell(row, index);
        if let Some(label) = cell.as_str() {
            groups.entry(label.to_owned()).or_default().push(row);
            if groups.len() > MAX_INTERVALS {
                return Err("Choose a field with at most 200 distinct text values.".into());
            }
        } else {
            missing += 1;
        }
    }
    if groups.is_empty() {
        return Err("No non-missing observations for this variable.".into());
    }
    let mut groups = groups.into_iter().collect::<Vec<_>>();
    groups.sort_unstable_by(|(a, _), (b, _)| {
        let order = || {
            a.chars()
                .count()
                .cmp(&b.chars().count())
                .then_with(|| a.cmp(b))
        };
        match (a.starts_with('-'), b.starts_with('-')) {
            (true, false) => Ordering::Less,
            (false, true) => Ordering::Greater,
            (true, true) => order().reverse(),
            _ => order(),
        }
    });
    let bins: Vec<_> = groups
        .into_iter()
        .map(|(label, slots)| {
            let count = slots.len();
            json!({"label":label,"count":count,"slots":slots,
            "percent":100.*count as f64/ds.keys.len() as f64})
        })
        .collect();
    Ok(
        json!({"field":field,"summary":{"text":true,"n":ds.keys.len()-missing,"missing":missing},"bins":bins}),
    )
}

pub fn run(ds: &Dataset, options: &Value) -> Result<Value, String> {
    let Request { field, method } =
        serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    if matches!(method, Method::Unique {}) && ds.numeric_buffer(&field).is_none() {
        return text_bins(ds, &field);
    }
    let values = ds
        .numeric_buffer(&field)
        .ok_or("Select a numeric variable")?;
    let mut sorted = values
        .iter()
        .copied()
        .filter(|v| v.is_finite())
        .collect::<Vec<_>>();
    let n = sorted.len();
    if n == 0 {
        return Err("No finite observations for this variable".into());
    }
    sorted.sort_unstable_by(f64::total_cmp);
    let min = sorted[0];
    let max = sorted[n - 1];
    let mean = if min == max {
        min
    } else {
        sorted.iter().sum::<f64>() / n as f64
    };
    let sd = (sorted.iter().map(|x| (x - mean) * (x - mean)).sum::<f64>() / (n - 1).max(1) as f64)
        .sqrt();
    if !sd.is_finite() {
        return Err("Standard deviation outside supported numeric range".into());
    }
    let cuts = box_breaks(&sorted, 1.5)?;
    let summary = json!({"n":n,"missing":values.len()-n,"mean":mean,"sd":sd,"min":min,"max":max,
        "q1":cuts[1],"median":cuts[2],"q3":cuts[3],"iqr":cuts[3]-cuts[1]});
    if matches!(method, Method::Box {}) {
        // Both variants are computed once. Changing hinges requires no second
        // column transfer and cannot race with a brush on the new whiskers.
        let classify = |breaks: &[f64]| {
            let mut lower_slots = Vec::new();
            let mut upper_slots = Vec::new();
            for (i, &value) in values.iter().enumerate() {
                if !value.is_finite() {
                    continue;
                }
                if value < breaks[0] {
                    lower_slots.push(i);
                }
                if value > breaks[4] {
                    upper_slots.push(i);
                }
            }
            json!({"lower":breaks[0],"upper":breaks[4],"lowerSlots":lower_slots,"upperSlots":upper_slots})
        };
        return Ok(
            json!({"field":field,"summary":summary,"box15":classify(&cuts),
            "box30":classify(&box_breaks(&sorted,3.)?)}),
        );
    }
    let (breaks, boundary, profile, unique) = match method {
        Method::Histogram { bins } => {
            let breaks = intervals(min, max, n, bins)?;
            (breaks, Boundary::Lower, None, false)
        }
        Method::Unique {} => {
            sorted.dedup();
            if sorted.len() > MAX_INTERVALS {
                return Err("More than 200 unique values. Choose intervals instead.".into());
            }
            (
                sorted[..sorted.len() - 1].to_vec(),
                Boundary::Upper,
                None,
                true,
            )
        }
        Method::Custom { definition } => {
            definition.validate()?;
            (
                definition.breaks.clone(),
                definition.boundary,
                Some(definition),
                false,
            )
        }
        Method::Box {} => unreachable!(),
    };
    let k = breaks.len() + 1;
    let mut groups = vec![Vec::new(); k];
    for (slot, &value) in values.iter().enumerate() {
        if value.is_finite() {
            groups[boundary.index(&breaks, value)].push(slot);
        }
    }
    let bins = groups
        .into_iter()
        .enumerate()
        .map(|(i, slots)| {
            let lo = if unique {
                sorted[i]
            } else if i == 0 {
                min
            } else {
                breaks[i - 1]
            };
            let hi = if unique {
                sorted[i]
            } else if i == k - 1 {
                max
            } else {
                breaks[i]
            };
            let label = profile.as_ref().map(|p| match &p.labels {
                Some(labels) => labels[i].clone(),
                None => boundary.label(&breaks, i),
            });
            let color = profile.as_ref().map(|p| &p.colors[i]);
            let count = slots.len();
            // GeoDa HistogramView::PopulateCanvas reports the signed distance
            // from the mean to the closest boundary, measured in sample SD.
            let distance = if sd == 0. || count == 0 {
                0.
            } else if hi < mean {
                (hi - mean) / sd
            } else if lo > mean {
                (lo - mean) / sd
            } else {
                0.
            };
            json!({"label":label,"color":color,"lo":lo,"hi":hi,"count":count,"slots":slots,
            "percent":100.*count as f64/values.len() as f64,"sdDistance":distance})
        })
        .collect::<Vec<_>>();
    Ok(json!({"field":field,"summary":summary,"bins":bins}))
}
