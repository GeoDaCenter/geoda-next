//! Vol. I §8. Every plot result stays in immutable source row order.
//! A projection, zoom or selection never changes the data used to estimate it.
use crate::{
    classification_profiles, dataset::Dataset, scatter_plot, theme::box_breaks, weights::Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Smoother {
    span: f64,
    iterations: usize,
    delta: f64,
}

#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Options {
    color: Option<Value>,
    horizontal: Option<Value>,
    vertical: Option<Value>,
    facet: Option<String>,
    lowess: Option<Smoother>,
    neighbors: bool,
    distances: bool,
    brush: Option<CubeBrush>,
    intervals: Option<usize>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct CubeBrush {
    center: [f64; 3],
    size: [f64; 3],
}

fn theme(ds: &Dataset, request: Option<Value>) -> Result<Value, String> {
    match request {
        Some(v) => classification_profiles::preview(ds, &v),
        None => Ok(Value::Null),
    }
}

// The original GeoDa bubble plot maps a population z score to area.
// Pi cancels in the conversion from area to radius. Constants use 10px.
fn bubble(ds: &Dataset, fields: &[String], o: Options) -> Result<Value, String> {
    if !(2..=3).contains(&fields.len()) {
        return Err("Select X, Y and optionally a bubble size variable".into());
    }
    let color = theme(ds, o.color)?;
    let columns: Vec<_> = fields.iter().map(|s| ds.numeric(s)).collect();
    let valid: Vec<_> = (0..ds.keys.len())
        .filter(|&i| columns.iter().all(|c| c[i].is_finite()))
        .collect();
    if valid.is_empty() {
        return Err("No complete observations".into());
    }
    let mut radii = vec![None; ds.keys.len()];
    let mut mean = 1.;
    let mut sd = 0.;
    if let Some(c) = columns.get(2) {
        mean = valid.iter().map(|&i| c[i]).sum::<f64>() / valid.len() as f64;
        let (lo, hi) = valid
            .iter()
            .fold((mean, mean), |(a, b), &i| (a.min(c[i]), b.max(c[i])));
        if hi - lo > 1e-8 {
            sd = (valid.iter().map(|&i| (c[i] - mean).powi(2)).sum::<f64>() / valid.len() as f64)
                .sqrt();
        }
        if !mean.is_finite() || !sd.is_finite() {
            return Err("Bubble sizes outside numeric range".into());
        }
    }
    for &i in &valid {
        radii[i] = Some(if sd == 0. {
            10.
        } else {
            (509. + 300. * ((columns[2][i] - mean) / sd)).max(9.).sqrt()
        });
    }
    // Standardized axes use the same complete observations as the plot.
    // The radius calculation above intentionally uses the population SD.
    let scales = columns[..2]
        .iter()
        .map(|column| {
            let values = valid.iter().map(|&i| column[i]).collect::<Vec<_>>();
            crate::scatter_matrix::scale(&values)
        })
        .collect::<Vec<_>>();
    Ok(json!({"color":color,"radii":radii,"mean":mean,"sd":sd,"n":valid.len(),"scales":scales}))
}

// §8.5.1. GeoDa uses the same complete observations for every axis.
// Work directly from shared Arrow buffers. Bessel's correction differs from
// the population SD used for the radius of a bubble.
fn pcp(ds: &Dataset, fields: &[String], o: Options) -> Result<Value, String> {
    let columns = fields
        .iter()
        .map(|f| ds.numeric_buffer(f).ok_or("Choose numeric variables"))
        .collect::<Result<Vec<_>, _>>()?;
    let complete = (0..ds.keys.len())
        .filter(|&i| columns.iter().all(|v| v[i].is_finite()))
        .collect::<Vec<_>>();
    let n = complete.len();
    if n == 0 {
        return Err("No complete observations for these axes".into());
    }
    let mut axes = Vec::with_capacity(fields.len());
    for (v, field) in columns.iter().zip(fields) {
        let (min, max) = complete
            .iter()
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(l, h), &i| {
                (l.min(v[i]), h.max(v[i]))
            });
        let mean = if min == max {
            min
        } else {
            complete.iter().map(|&i| v[i]).sum::<f64>() / n as f64
        };
        let sd = (complete.iter().map(|&i| (v[i] - mean).powi(2)).sum::<f64>()
            / (n - 1).max(1) as f64)
            .sqrt();
        if !mean.is_finite() || !sd.is_finite() {
            return Err(format!("Values outside supported range for {field}"));
        }
        axes.push(json!({"field":field,"min":min,"max":max,"mean":mean,"sd":sd}));
    }
    Ok(json!({"n":n,"axes":axes,"color":theme(ds,o.color)?}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dataset::Geometry;
    #[test]
    fn axis_statistics_are_listwise_and_use_sample_deviation() {
        let fields = vec!["A".into(), "B".into(), "C".into()];
        let rows = [
            [Some(5.), Some(4.), Some(2.)],
            [Some(8.), None, Some(9.)],
            [Some(5.), Some(6.), Some(8.)],
        ];
        let ds = Dataset::from_rows(
            0,
            fields.clone(),
            rows.iter().enumerate().map(|(i, row)| {
                Ok((
                    i.to_string(),
                    Geometry::Empty,
                    row.iter().map(|v| json!(v)).collect(),
                ))
            }),
        )
        .unwrap();
        let a = pcp(&ds, &fields, Options::default()).unwrap();
        assert_eq!(a["n"], 2);
        assert_eq!(a["axes"][0]["sd"], 0.);
        assert_eq!(a["axes"][1]["sd"], 2_f64.sqrt());
        assert_eq!(a["axes"][2]["mean"], 5.);
        assert_eq!(a["axes"][2]["max"], 8.);
    }
}

// Search by the widest attribute, and prune candidates by their lower bound
// in that dimension. No n-by-n distance matrix is needed. The same complete
// cases are used for the 1D, 2D and 3D comparisons.
fn closest(columns: &[Vec<f64>], rows: &[usize]) -> Result<Value, String> {
    let span = |col: &Vec<f64>| {
        let (lo, hi) = rows
            .iter()
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(l, h), &i| {
                (l.min(col[i]), h.max(col[i]))
            });
        hi - lo
    };
    let axis = columns
        .iter()
        .max_by(|a, b| span(a).total_cmp(&span(b)))
        .unwrap();
    let mut sorted = rows.to_vec();
    sorted.sort_unstable_by(|&a, &b| axis[a].total_cmp(&axis[b]).then(a.cmp(&b)));
    let mut best = f64::INFINITY;
    let mut pair = [usize::MAX; 2];
    for (j, &a) in sorted.iter().enumerate() {
        for &b in &sorted[j + 1..] {
            if axis[b] - axis[a] > best {
                break;
            }
            let distance = columns.iter().fold(0_f64, |r, c| r.hypot(c[a] - c[b]));
            let ids = [a.min(b), a.max(b)];
            if distance < best || (distance == best && ids < pair) {
                best = distance;
                pair = ids;
            }
            if best == 0. {
                break;
            }
        }
    }
    if !best.is_finite() {
        return Err("Closest pair distance is outside numeric range".into());
    }
    Ok(
        json!({"dimensions":columns.len(),"slots":pair,"distance":best,"grid":10usize.pow(columns.len() as u32)}),
    )
}

fn cube(
    ds: &Dataset,
    fields: &[String],
    o: Options,
    active: Option<&Weights>,
) -> Result<Value, String> {
    if fields.len() != 3 {
        return Err("Choose X, Y and Z variables".into());
    }
    let c: Vec<_> = fields.iter().map(|f| ds.numeric(f)).collect();
    let rows: Vec<_> = (0..ds.keys.len())
        .filter(|&i| c.iter().all(|col| col[i].is_finite()))
        .collect();
    if rows.is_empty() {
        return Err("No complete observations".into());
    }
    // Each axis uses its own finite range. A hit requires a complete XYZ
    // observation. Camera orientation and projection planes never enter the test.
    let bounds: Vec<[f64; 2]> = c
        .iter()
        .map(|column| {
            let mut lo = f64::INFINITY;
            let mut hi = f64::NEG_INFINITY;
            for &v in column.iter().filter(|v| v.is_finite()) {
                lo = lo.min(v);
                hi = hi.max(v);
            }
            if lo == hi {
                [lo - 1., hi + 1.]
            } else {
                [lo, hi]
            }
        })
        .collect();
    if let Some(brush) = o.brush {
        if brush.center.iter().any(|v| !(-0.5..=0.5).contains(v))
            || brush.size.iter().any(|v| !(0.0001..=1.).contains(v))
        {
            return Err("Invalid normalized 3D selection box".into());
        }
        let keys: Vec<_> = rows
            .iter()
            .filter(|&&i| {
                (0..3).all(|j| {
                    let [lo, hi] = bounds[j];
                    let u = (c[j][i] - lo) / (hi - lo) - 0.5;
                    (u - brush.center[j]).abs() <= brush.size[j] / 2. + 1e-12
                })
            })
            .map(|&i| &ds.keys[i])
            .collect();
        return Ok(json!({"keys":keys,"bounds":bounds}));
    }
    let mut pairs = Vec::new();
    if o.distances {
        if rows.len() < 2 {
            return Err("Closest pairs require at least two complete rows".into());
        }
        for d in 1..=3 {
            pairs.push(closest(&c[..d], &rows)?);
        }
    }
    let neighbors = if o.neighbors {
        let w = active.ok_or("Activate a spatial weights matrix first")?;
        if w.keys != ds.keys {
            return Err("Weights belong to a different layer".into());
        }
        Some(&w.neighbors)
    } else {
        None
    };
    Ok(json!({"n":rows.len(),"pairs":pairs,"neighbors":neighbors,"bounds":bounds}))
}

// GeoDa assigns string categories in source order. Keep a null slot distinct
// from any literal label, including the string "No data".
fn condition(ds: &Dataset, request: Option<Value>, limit: usize) -> Result<Value, String> {
    let Some(spec) = request.as_ref() else {
        return Ok(Value::Null);
    };
    let field = spec["field"]
        .as_str()
        .ok_or("Choose a conditioning variable")?;
    if ds.numeric_buffer(field).is_some() {
        return theme(ds, request);
    }
    let index = ds
        .columns
        .iter()
        .position(|s| s == field)
        .ok_or("Unknown conditioning variable")?;
    if spec["method"] != "unique" || ds.variable_info()[index]["format"]["kind"] != "text" {
        return Err("Text conditions require Unique Values.".into());
    }
    let mut ids = std::collections::HashMap::new();
    let mut classes = Vec::with_capacity(ds.keys.len());
    let mut legend = Vec::new();
    for row in 0..ds.keys.len() {
        let cell = ds.cell(row, index);
        let Some(label) = cell.as_str() else {
            classes.push(None);
            continue;
        };
        let id = *ids.entry(label.to_owned()).or_insert_with(|| {
            legend.push(json!({"label":label}));
            legend.len() - 1
        });
        if id >= limit {
            return Err(format!(
                "Choose conditions with 1 to {limit} axis combinations"
            ));
        }
        classes.push(Some(id));
    }
    Ok(
        json!({"theme":{"method":"unique","field":field,"legend":legend,"text":true},
        "classes":classes}),
    )
}

// Linked LISA windows page large text dimensions. Other conditional plots
// keep their own grid limit and share the same source-order assignments.
pub(crate) fn lisa_text_axis(ds: &Dataset, field: &str) -> Result<Value, String> {
    if ds.numeric_buffer(field).is_some() {
        return Err("Choose a text condition.".into());
    }
    let spec = json!({"field":field, "method":"unique"});
    let result = condition(ds, Some(spec), 1000)?;
    if result["theme"]["legend"]
        .as_array()
        .is_none_or(Vec::is_empty)
    {
        return Err("No non-missing observations for this variable.".into());
    }
    Ok(result)
}

// Classic ConditionalMapView uses CatClassifData::GetBreakVal for the
// displayed divider, without changing the classification cut or membership.
fn axis_dividers(ds: &Dataset, axis: &Value, bins: usize) -> Value {
    let theme = &axis["theme"];
    let Some(field) = theme["field"].as_str() else {
        return Value::Null;
    };
    let method = theme["method"].as_str().unwrap_or_default();
    if method == "unique" {
        return Value::Null;
    }
    if method.starts_with("custom:") {
        return theme["breaks"].clone();
    }
    let mut extrema = vec![(f64::INFINITY, f64::NEG_INFINITY); bins];
    for (i, value) in ds.numeric(field).iter().copied().enumerate() {
        if let Some((min, max)) = axis["classes"][i]
            .as_u64()
            .and_then(|k| extrema.get_mut(k as usize))
            .filter(|_| value.is_finite())
        {
            *min = min.min(value);
            *max = max.max(value);
        }
    }
    Value::Array(
        extrema
            .windows(2)
            .map(|pair| {
                let (lower, upper) = (pair[0].1, pair[1].0);
                match (lower.is_finite(), upper.is_finite()) {
                    (true, true) => json!(lower * 0.5 + upper * 0.5),
                    (true, false) => json!(lower),
                    (false, true) => json!(upper),
                    _ => Value::Null,
                }
            })
            .collect(),
    )
}

fn conditional(ds: &Dataset, fields: &[String], o: Options) -> Result<Value, String> {
    let facet = o.facet.as_deref().unwrap_or("scatter");
    if let Some(p) = &o.lowess {
        if facet != "scatter"
            || !(p.span > 0. && p.span <= 1.)
            || p.iterations > 10
            || !(0.01..=1.).contains(&p.delta)
        {
            return Err("Choose a valid LOWESS smoother for a conditional scatter plot".into());
        }
    }
    if !matches!(facet, "scatter" | "box" | "histogram" | "map")
        || fields.len() != if facet == "scatter" { 2 } else { 1 }
    {
        return Err("Choose a conditional plot type and matching variables".into());
    }
    let horizontal = condition(ds, o.horizontal, 64)?;
    let vertical = condition(ds, o.vertical, 64)?;
    if horizontal.is_null() && vertical.is_null() {
        return Err("Choose at least one condition".into());
    }
    let color = theme(ds, o.color)?;
    let bins = |axis: &Value| -> Vec<usize> {
        axis["theme"]["legend"]
            .as_array()
            .map(|entries| {
                entries
                    .iter()
                    .enumerate()
                    .filter_map(|(i, e)| {
                        // Vol. I Fig. 8.15: the empty outer thirds of a binary
                        // variable remain visible, even when every value ties.
                        (axis["theme"]["text"] == true || e["label"] != "No data").then_some(i)
                    })
                    .collect()
            })
            .unwrap_or_else(|| vec![0])
    };
    let cols = bins(&horizontal);
    let rows = bins(&vertical).into_iter().rev().collect::<Vec<_>>();
    if cols.is_empty() || rows.is_empty() || cols.len() * rows.len() > 100 {
        return Err("Choose conditions with 1 to 100 axis combinations".into());
    }
    let locate = |axis: &Value, levels: &[usize], i: usize| {
        if axis.is_null() {
            return Some(0);
        }
        let class = axis["classes"][i].as_u64()? as usize;
        levels.iter().position(|&k| k == class)
    };
    let values: Vec<_> = fields.iter().map(|f| ds.numeric(f)).collect();
    let mut groups = vec![Vec::new(); cols.len() * rows.len()];
    for i in 0..ds.keys.len() {
        if values.iter().any(|col| !col[i].is_finite()) {
            continue;
        }
        if let (Some(x), Some(y)) = (locate(&horizontal, &cols, i), locate(&vertical, &rows, i)) {
            groups[y * cols.len() + x].push(i);
        }
    }
    // A common domain and frequency scale keep the cells comparable.
    let mut edges = Vec::new();
    let mut peak = 0;
    if facet == "histogram" {
        let k = o.intervals.unwrap_or(7.min(ds.keys.len()));
        if k > ds.keys.len() {
            return Err("Choose no more intervals than observations".into());
        }
        let (min, max) = values[0]
            .iter()
            .filter(|v| v.is_finite())
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(l, h), &x| {
                (l.min(x), h.max(x))
            });
        if !min.is_finite() || !(max - min).is_finite() {
            return Err("Choose a finite histogram range".into());
        }
        edges.push(min);
        edges.extend(crate::distributions::intervals(min, max, ds.keys.len(), k)?);
        edges.push(max);
    }
    let mut panels = Vec::new();
    for ids in &groups {
        let mut panel = json!({"slots":ids});
        if facet == "histogram" {
            let mut bins = vec![Vec::new(); edges.len() - 1];
            for &i in ids {
                let bin = classification_profiles::Boundary::Lower
                    .index(&edges[1..edges.len() - 1], values[0][i]);
                bins[bin].push(i);
                peak = peak.max(bins[bin].len());
            }
            panel["bins"] = json!(bins);
        }
        if !ids.is_empty() {
            if facet == "scatter" {
                // §8.4.1.1. Compute each fit from the complete pairs of
                // *this* panel, independent of the current brush. Avoid
                // visiting the entire dataset again for every cell.
                let x: Vec<_> = ids.iter().map(|&i| values[0][i]).collect();
                let y: Vec<_> = ids.iter().map(|&i| values[1][i]).collect();
                panel["fit"] =
                    scatter_plot::fit_pair(&x, &y, false, &vec![false; x.len()])?["full"].take();
                if let Some(p) = &o.lowess {
                    if ids.len() > 1 {
                        let curve =
                            crate::lowess::fit_conditional(&x, &y, p.span, p.iterations, p.delta)?;
                        panel["curve"] = json!(curve);
                    }
                }
            } else if facet == "box" {
                let mut sorted: Vec<_> = ids.iter().map(|&i| values[0][i]).collect();
                sorted.sort_unstable_by(f64::total_cmp);
                let cuts = box_breaks(&sorted, 1.5)?;
                let mean = sorted.iter().map(|v| v / sorted.len() as f64).sum::<f64>();
                if !mean.is_finite() {
                    return Err("Box plot mean outside supported numeric range".into());
                }
                panel["box"] = json!({"min":sorted[0],"max":sorted.last(),"mean":mean,"q1":cuts[1],
                    "median":cuts[2],"q3":cuts[3],"lower":cuts[0],"upper":cuts[4],
                    "iqr":cuts[3]-cuts[1]});
            }
        }
        panels.push(panel);
    }
    Ok(
        json!({"horizontalDividers":axis_dividers(ds, &horizontal, cols.len()),
            "verticalDividers":axis_dividers(ds, &vertical, rows.len()),
            "horizontal":horizontal,"vertical":vertical,"cols":cols,"rows":rows,"panels":panels,"color":color,"edges":edges,"peak":peak}),
    )
}

pub(super) fn run(
    ds: &Dataset,
    method: &str,
    fields: &[String],
    raw: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    let allowed = ds.numeric_names();
    if fields.iter().any(|f| !allowed.contains(f)) {
        return Err("Choose numeric variables".into());
    }
    let opts: Options = serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?;
    match method {
        "bubble" => bubble(ds, fields, opts),
        "3d" => cube(ds, fields, opts, active),
        "conditional" => conditional(ds, fields, opts),
        "pcp" if fields.len() >= 2 => pcp(ds, fields, opts),
        _ => Err("Choose a multivariate plot and its variables".into()),
    }
}
