//! Volume 1 §§5.3–5.5. Keep slots in source order; the movie is a permutation,
//! co-location is an equality test (not a product), and the cartogram changes
//! screen coordinates only. All three can be brushed by the same IDs.
use super::{
    geometry18::{center, preview, voronoi},
    Dataset,
};
use crate::theme::Theme;
use serde_json::{json, Value};
#[path = "compare34.rs"]
mod compare34;

fn field(ds: &Dataset, name: &str) -> Result<Vec<f64>, String> {
    ds.numeric_buffer(name)
        .map(|v| v.to_vec())
        .ok_or_else(|| format!("Choose a numeric field: {name}"))
}

fn category(ds: &Dataset, fields: &[String]) -> Result<Value, String> {
    if !(2..=16).contains(&fields.len())
        || fields
            .iter()
            .enumerate()
            .any(|(i, k)| fields[..i].contains(k))
    {
        return Err("Choose 2–16 different categorical variables".into());
    }
    let data = fields
        .iter()
        .map(|s| field(ds, s))
        .collect::<Result<Vec<_>, _>>()?;
    if data
        .iter()
        .flatten()
        .any(|x| x.is_finite() && (x.fract() != 0. || x.abs() > 9007199254740991.))
    {
        return Err("Co-location requires integer categories".into());
    }
    let mut levels = std::collections::BTreeSet::<i64>::new();
    let mut include_missing = false;
    for i in 0..ds.keys.len() {
        if data.iter().any(|v| !v[i].is_finite()) {
            include_missing = true;
        } else if data.iter().all(|v| v[i] == data[0][i]) {
            levels.insert(data[0][i] as i64);
        }
    }
    if levels.len() > 64 {
        return Err("Choose categories with at most 64 distinct matches".into());
    }
    let levels: Vec<_> = levels.into_iter().collect();
    let mut mismatch = -1;
    while data.iter().flatten().any(|&v| v == mismatch as f64) {
        mismatch -= 1;
    }
    let mut labels: Vec<_> = levels.iter().map(ToString::to_string).collect();
    labels.push("Mismatch".into());
    if include_missing {
        labels.push("No data".into());
    }
    let mut counts = vec![0; labels.len()];
    let mut slots = vec![];
    let mut values = vec![];
    for i in 0..ds.keys.len() {
        let (index, value) = if data.iter().any(|v| !v[i].is_finite()) {
            (levels.len() + 1, None)
        } else if data.iter().all(|v| v[i] == data[0][i]) {
            let value = data[0][i] as i64;
            (
                levels
                    .binary_search(&value)
                    .map_err(|_| "Invalid category")?,
                Some(value),
            )
        } else {
            (levels.len(), Some(mismatch))
        };
        slots.push(index);
        counts[index] += 1;
        values.push(value);
    }
    Ok(json!({"labels":labels,"classes":slots,"counts":counts,"codes":values,"mismatch":mismatch}))
}

fn classification(ds: &Dataset, name: &str, k: usize, method: &str) -> Result<Value, String> {
    let theme = Theme::new(ds, name, name, name, method, k)?;
    Ok(
        json!({"classes":theme.assignments(),"legend":theme.metadata()["legend"],"values":field(ds,name)?}),
    )
}

fn movie(ds: &Dataset, fields: &[String], descending: bool) -> Result<Value, String> {
    let [source, other] = fields else {
        return Err("Choose a sequence and comparison field".into());
    };
    let values = field(ds, source)?;
    let mut order: Vec<_> = (0..values.len())
        .filter(|&i| values[i].is_finite())
        .collect();
    if order.is_empty() {
        return Err("The movie needs non-missing values".into());
    }
    order.sort_by(|&i, &j| {
        let cmp = values[i].partial_cmp(&values[j]).unwrap();
        if descending {
            cmp.reverse()
        } else {
            cmp
        }
    });
    Ok(
        json!({"order":order,"left":classification(ds,source,5,"geoquantile")?,
        "right":classification(ds,other,5,"geoquantile")?}),
    )
}

// Neighbors share an edge of positive length in the clipped Thiessen diagram.
// Use both endpoints to exclude cells that only meet at one vertex.
fn rook(p: &[[f64; 2]]) -> Result<Vec<Vec<usize>>, String> {
    let cells = voronoi(p)?;
    if cells.duplicates.iter().any(Option::is_some) {
        return Err("Coincident centers: use one record per location.".into());
    }
    let mut list = vec![vec![]; p.len()];
    for (i, ring) in cells.rings.iter().enumerate() {
        for pair in ring.windows(2) {
            if squared(pair[0], pair[1]) <= 1e-22 {
                continue;
            }
            let eq = |q, index| {
                let a = squared(q, p[i]);
                let b = squared(q, p[index]);
                (a - b).abs() <= 1e-9 * a.max(b)
            };
            if let Some(j) = ((i + 1)..p.len()).find(|&j| eq(pair[0], j) && eq(pair[1], j)) {
                list[i].push(j);
                list[j].push(i);
            }
        }
    }
    for row in &mut list {
        row.sort_unstable();
        row.dedup();
    }
    Ok(list)
}
fn squared(a: [f64; 2], b: [f64; 2]) -> f64 {
    (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)
}

fn limits(values: impl Iterator<Item = f64>) -> (f64, f64) {
    values.fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), v| {
        (low.min(v), high.max(v))
    })
}

// Reimplement Dorling's force equations using the same sizing transform as
// Explore/CartogramNewView.cpp. Stop at a requested count, not a wall time.
fn cartogram(ds: &Dataset, fields: &[String], options: &Value) -> Result<Value, String> {
    let [size, color] = fields else {
        return Err("Choose Circle Size and Circle Color".into());
    };
    let n = ds.keys.len();
    let iterations = options["iterations"].as_u64().unwrap_or(100);
    if !(2..=4096).contains(&n)
        || !(1..=5000).contains(&iterations)
        || iterations * (n as u64).pow(2) > 500_000_000
    {
        return Err(
            "Use 2–4,096 locations, 1–5,000 iterations and at most 500 million pair steps".into(),
        );
    }
    let mut data = field(ds, size)?;
    if data.iter().any(|v| !v.is_finite()) {
        return Err("Choose a complete Circle Size field.".into());
    }
    let mean = data.iter().sum::<f64>() / n as f64;
    let sd = (data.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / (n - 1) as f64).sqrt();
    if !sd.is_finite() {
        return Err("Circle sizes exceed numeric limits".into());
    }
    for v in &mut data {
        *v = if sd > 0. {
            ((*v - mean) / sd).exp()
        } else {
            1.
        };
    }
    let (lo, hi) = limits(data.iter().copied());
    let range = hi - lo;
    let pad = if lo * 10. < range { range / 10. } else { 0. };
    let mut radius: Vec<_> = data
        .iter()
        .map(|v| {
            ((v + pad) / if range > 0. { range } else { 1. } * 9e6 / std::f64::consts::PI).sqrt()
        })
        .collect();
    let mut p = ds
        .geometries
        .iter()
        .map(|g| center(g, false))
        .collect::<Result<Vec<_>, _>>()?;
    let scale = |a: usize| {
        let (lo, hi) = limits(p.iter().map(|v| v[a]));
        if hi == lo {
            1.
        } else {
            hi - lo
        }
    };
    let extent = scale(0).max(scale(1));
    for point in &mut p {
        for xy in point {
            *xy = *xy / extent * 300000.;
        }
    }
    let neighbors = rook(&p)?;
    let mut distance = 0.;
    let mut widths = 0.;
    for (i, row) in neighbors.iter().enumerate() {
        for &j in row.iter().filter(|&&j| j < i) {
            distance += squared(p[i], p[j]).sqrt();
            widths += radius[i] + radius[j];
        }
    }
    if widths == 0. {
        return Err("No neighboring locations".into());
    }
    for r in &mut radius {
        *r *= distance / widths;
    }
    let widest = radius.iter().copied().fold(0., f64::max);
    let mut velocity = vec![[0., 0.]; n];
    for _ in 0..iterations {
        for i in 0..n {
            let mut near = widest;
            let mut away = [0., 0.];
            let mut toward = [0., 0.];
            for j in 0..n {
                if i == j {
                    continue;
                }
                let limit = radius[i] + radius[j];
                let v = [p[j][0] - p[i][0], p[j][1] - p[i][1]];
                if v[0].abs() > widest + radius[i] || v[1].abs() > widest + radius[i] {
                    continue;
                }
                let d = (v[0] * v[0] + v[1] * v[1]).sqrt();
                near = near.min(d);
                if d > 1. && d < limit {
                    for axis in 0..2 {
                        away[axis] -= (limit - d) * v[axis] / d;
                    }
                }
            }
            for &j in &neighbors[i] {
                let d = squared(p[i], p[j]).sqrt();
                let gap = d - radius[i] - radius[j];
                if gap > 0. {
                    for (axis, value) in toward.iter_mut().enumerate() {
                        *value += gap / (neighbors[i].len() as f64) * (p[j][axis] - p[i][axis]) / d;
                    }
                }
            }
            let a = squared(toward, [0., 0.]).sqrt();
            let r = squared(away, [0., 0.]).sqrt();
            for axis in 0..2 {
                let force = if r > 0. {
                    let clipped = if r > near {
                        near * away[axis] / (r + 1.)
                    } else {
                        away[axis]
                    };
                    0.9 * clipped + 0.1 * (r.min(near) * toward[axis] / (a + 1.))
                } else if a > near {
                    near * toward[axis] / (a + 1.)
                } else {
                    toward[axis]
                };
                velocity[i][axis] = (velocity[i][axis] + force) * 0.25;
            }
        }
        for (point, v) in p.iter_mut().zip(&velocity) {
            point[0] += v[0];
            point[1] += v[1];
        }
    }
    let style = options["style"].as_str().unwrap_or("box15");
    let k = if style.starts_with("box") { 6 } else { 5 };
    Ok(
        json!({"locations":p,"radius":radius,"iterations":iterations,"neighbors":neighbors,
        "size":field(ds,size)?,"color":classification(ds,color,k,style)?}),
    )
}

pub(crate) fn run(
    ds: &Dataset,
    method: &str,
    fields: &[String],
    options: &Value,
) -> Result<Value, String> {
    if ds.keys.len() > 50000 {
        return Err("Select at most 50,000 features for a linked map preview".into());
    }
    match method {
        "metadata" => {
            let numeric = ds.numeric_names();
            let integer: Vec<_> = numeric
                .iter()
                .filter(|n| {
                    ds.numeric_buffer(n).is_some_and(|col| {
                        col.iter().all(|v| v.is_nan() || v.fract() == 0.)
                            && col.iter().any(|v| v.is_finite())
                    })
                })
                .collect();
            Ok(json!({"keys":ds.keys,"fields":numeric,"integer":integer}))
        }
        "outlines" => preview(ds, "centroid", &json!({"epsg":4326})),
        "compare" => compare34::compare(ds, fields, options),
        "colocation" => category(ds, fields),
        "movie" => movie(ds, fields, options["descending"].as_bool().unwrap_or(false)),
        "cartogram" => cartogram(ds, fields, options),
        _ => Err("Unknown statistical map".into()),
    }
}
