//! Volume 1 §§5.3–5.5. Keep slots in source order; the movie is a permutation,
//! co-location is an equality test (not a product), and the cartogram changes
//! screen coordinates only. All three can be brushed by the same IDs.
use super::{
    planar_geometry::{center, preview, voronoi},
    Dataset,
};
use crate::theme::Theme;
use serde_json::{json, Value};
mod comparison;

fn field(ds: &Dataset, name: &str) -> Result<Vec<f64>, String> {
    ds.numeric_buffer(name)
        .map(|v| v.to_vec())
        .ok_or_else(|| format!("Choose a numeric field: {name}"))
}

fn category(ds: &Dataset, fields: &[String], options: &Value) -> Result<Value, String> {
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
    // Retain the full code domain for the settings panel. Only enabled
    // matches receive their own class, including when saved to the table.
    let mut excluded = std::collections::BTreeSet::new();
    if let Some(raw) = options.get("excludeCodes") {
        for item in raw
            .as_array()
            .ok_or("Expected an array of category codes")?
        {
            let code = item.as_i64().ok_or("Expected an integer category")?;
            if levels.binary_search(&code).is_err() || !excluded.insert(code) {
                return Err("Choose distinct codes present among the co-locations".into());
            }
        }
        if !excluded.is_empty() && excluded.len() == levels.len() {
            return Err("Keep at least one co-location category".into());
        }
    }
    let mut matches = vec![0usize; levels.len()];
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
            let index = levels
                .binary_search(&value)
                .map_err(|_| "Invalid category")?;
            matches[index] += 1;
            if excluded.contains(&value) {
                (levels.len(), Some(mismatch))
            } else {
                (index, Some(value))
            }
        } else {
            (levels.len(), Some(mismatch))
        };
        slots.push(index);
        counts[index] += 1;
        values.push(value);
    }
    Ok(
        json!({"labels":labels,"classes":slots,"counts":counts,"codes":values,
        "mismatch":mismatch,"matches":matches}),
    )
}

fn classification(ds: &Dataset, name: &str, k: usize, method: &str) -> Result<Value, String> {
    let theme = Theme::new(ds, name, name, name, method, k)?;
    Ok(
        json!({"classes":theme.assignments(),"legend":theme.metadata()["legend"],"values":field(ds,name)?}),
    )
}

fn movie(ds: &Dataset, fields: &[String], descending: bool) -> Result<Value, String> {
    let source = match fields {
        [name] | [name, _] => name,
        _ => return Err("Choose a sequence field and at most one comparison field".into()),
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
    // Classic Animation drives the existing linked views. Only earlier
    // two-field projects need the extra classified maps.
    if let [_, other] = fields {
        return Ok(
            json!({"order":order,"left":classification(ds,source,5,"geoquantile")?,
            "right":classification(ds,other,5,"geoquantile")?}),
        );
    }
    Ok(json!({"order":order,"left":{"values":values}}))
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

type Points = Vec<[f64; 2]>;
type Edges = Vec<Vec<usize>>;

// Only accept a continuation for the same records and the same size column.
// Sizes, adjacency, positions and momentum stay in raw layout units. SVG
// fitting is presentation only and must never feed back into a later step.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Continuation {
    source: String,
    keys: Vec<String>,
    size: Vec<f64>,
    iterations: u64,
    locations: Points,
    velocity: Points,
    neighbors: Edges,
    radius: Vec<f64>,
}
impl Continuation {
    fn validate(&self, ds: &Dataset, name: &str, sizes: &[f64]) -> Result<(), String> {
        let n = ds.keys.len();
        let invalid = || "Invalid cartogram state. Reset before improving this layout.".to_string();
        if self.source != name
            || self.keys != ds.keys
            || self.size.len() != n
            || self
                .size
                .iter()
                .zip(sizes)
                .any(|(v, w)| (*v - *w).abs() > w.abs().max(1.) * 1e-14)
            || self.iterations == 0
            || self.iterations > u32::MAX as u64
            || self.locations.len() != n
            || self.velocity.len() != n
            || self.radius.len() != n
            || self.neighbors.len() != n
            || self.neighbors.iter().map(Vec::len).sum::<usize>() > 6 * n
            || self
                .locations
                .iter()
                .chain(&self.velocity)
                .flatten()
                .any(|&v| !v.is_finite() || v.abs() > 1e30)
            || self.radius.iter().any(|&v| !(v > 0. && v < 1e30))
        {
            return Err(invalid());
        }
        for (i, row) in self.neighbors.iter().enumerate() {
            if row.is_empty()
                || row.windows(2).any(|p| p[0] >= p[1])
                || row
                    .iter()
                    .any(|&j| j >= n || i == j || self.neighbors[j].binary_search(&i).is_err())
            {
                return Err(invalid());
            }
        }
        Ok(())
    }
}

fn cart_color(ds: &Dataset, color: &str, options: &Value) -> Result<Value, String> {
    let method = options["style"].as_str().unwrap_or("box15");
    if method == "themeless" {
        let mut plain = comparison::single(ds, &[color.to_owned()], &json!({"style":method}))?;
        plain["values"] = json!(field(ds, color)?);
        plain["codes"] = json!(vec![1; ds.keys.len()]);
        return Ok(plain);
    }
    let k = match method {
        "box15" | "box30" | "percentile" | "stddev" => 6,
        "unique" => {
            if field(ds, color)?
                .iter()
                .any(|v| v.is_finite() && v.fract() != 0.)
            {
                return Err("Choose an integer Circle Color field for Unique Values.".into());
            }
            5
        }
        _ => options["k"].as_u64().unwrap_or(5) as usize,
    };
    let theme = comparison::single_theme(ds, color, method, Some(k), options)?;
    Ok(
        json!({"classes":theme.assignments(),"legend":theme.metadata()["legend"],"breaks":theme.breaks,
        "values":field(ds,color)?,"codes":theme.category_values()}),
    )
}

fn cart_start(ds: &Dataset, mut data: Vec<f64>) -> Result<(Points, Edges, Vec<f64>), String> {
    let n = data.len();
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

    Ok((p, neighbors, radius))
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
    let sizes = field(ds, size)?;
    let (mut p, neighbors, radius, mut velocity, prior) = if let Some(raw) = options.get("resume") {
        let state: Continuation = serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?;
        state.validate(ds, size, &sizes)?;
        (
            state.locations,
            state.neighbors,
            state.radius,
            state.velocity,
            state.iterations,
        )
    } else {
        let (p, neighbors, radius) = cart_start(ds, sizes.clone())?;
        (p, neighbors, radius, vec![[0., 0.]; n], 0)
    };
    let widest = radius.iter().copied().fold(0., f64::max);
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

    if p.iter().chain(&velocity).flatten().any(|v| !v.is_finite()) {
        return Err("Non-finite cartogram coordinates. Reset the layout.".into());
    }
    Ok(
        json!({"source":size,"keys":ds.keys,"locations":p,"radius":radius,"velocity":velocity,
        "iterations":prior+iterations,"neighbors":neighbors,"size":sizes,"color":cart_color(ds,color,options)?}),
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
        "basemap" => {
            // The viewport is expressed in Web Mercator radians, as on the main map.
            // Only the bundled vectors are read here. Networking belongs to the UI.
            #[derive(serde::Deserialize)]
            #[serde(deny_unknown_fields)]
            struct Background {
                extent: [f64; 4],
                style: crate::tiles::BaseStyle,
            }
            let Background { extent, style } =
                serde_json::from_value(options.clone()).map_err(|_| "Invalid map background")?;
            let [x, y, width, height] = extent;
            if !extent.iter().all(|v| v.is_finite() && v.abs() <= 16.)
                || width < 1e-9
                || height < 1e-9
                || (x + width / 2.).abs() > std::f64::consts::PI
                || (y + height / 2.).abs() > std::f64::consts::PI
            {
                return Err("Invalid Web Mercator extent".into());
            }
            if style.source == crate::tiles::Source::MapLibre && !crate::tiles::covers(extent) {
                return Err("Outside the offline country tiles".into());
            }
            Ok(json!(crate::tiles::Basemap::styled(
                extent,
                Some(style.validate()?)
            )))
        }
        "outlines" => preview(ds, "centroid", &json!({"epsg":4326})),
        "mapView" => comparison::single(ds, fields, options),
        "compare" => comparison::compare(ds, fields, options),
        "colocation" => category(ds, fields, options),
        "movie" => movie(ds, fields, options["descending"].as_bool().unwrap_or(false)),
        "cartogram" => cartogram(ds, fields, options),
        "cart_color" if fields.len() == 1 => cart_color(ds, &fields[0], options),
        _ => Err("Unknown statistical map".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cartogram_classic_und5() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/ChicagoCCA.geojson"))
                .unwrap();
        let options = json!({"style":"geojenks","k":5,"naturalSeed":123456789});
        let color = cart_color(&ds, "UND5", &options).unwrap();
        let counts: Vec<_> = color["legend"]
            .as_array()
            .unwrap()
            .iter()
            .map(|c| c["count"].as_u64().unwrap())
            .collect();
        assert_eq!(counts, [17, 21, 17, 15, 7]);
        assert_eq!(color["codes"].as_array().unwrap().len(), 77);
        assert!(cart_color(&ds, "UND5", &json!({"style":"box15","naturalSeed":1})).is_err());
    }

    #[test]
    fn animation_matches_classic_oaxaca_steps() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Oaxaca.geojson"))
            .unwrap();
        let fields = ["ppov_10".to_owned()];
        for (descending, expected) in [
            (false, vec![(190, 20.2)]),
            (true, vec![(352, 99.0), (233, 98.9)]),
        ] {
            let result = movie(&ds, &fields, descending).unwrap();
            assert!(result.get("right").is_none());
            for (i, (obs, value)) in expected.into_iter().enumerate() {
                let slot = result["order"][i].as_u64().unwrap() as usize;
                assert_eq!(slot + 1, obs);
                assert!((result["left"]["values"][slot].as_f64().unwrap() - value).abs() < 0.0005);
            }
        }
    }

    #[test]
    fn split_batches_match_one_run_and_class_changes_do_not_move_circles() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../../assets/demo/Ceara.geojson")).unwrap();
        let fields = ["housing".to_owned(), "housing".to_owned()];
        let first = cartogram(&ds, &fields, &json!({"iterations":100})).unwrap();
        let mut state = first.clone();
        state.as_object_mut().unwrap().remove("color");
        let next = cartogram(
            &ds,
            &fields,
            &json!({"resume":state,"iterations":100,"style":"percentile"}),
        )
        .unwrap();
        let once = cartogram(&ds, &fields, &json!({"iterations":200})).unwrap();
        assert_eq!(next["iterations"], 200);
        assert_eq!(next["locations"], once["locations"]);
        assert_eq!(next["velocity"], once["velocity"]);
        assert_eq!(next["radius"], first["radius"]);
        assert_ne!(next["color"]["classes"], first["color"]["classes"]);
        assert_eq!(next["color"]["legend"][0]["count"], 2);
        let mut custom = json!({"iterations":100,"style":"custom:Custom1",
            "profile":{"title":"Custom1","breaks":[0.4,0.6,0.8,0.9],
                "colors":["#ffffd4","#fed98e","#fe9929","#d95f0e","#993404"]}});
        let recolored = cartogram(&ds, &fields, &custom).unwrap();
        for key in ["locations", "radius", "velocity"] {
            assert_eq!(recolored[key], first[key]);
        }
        let bins = cart_color(&ds, "sanitation", &custom).unwrap();
        assert_eq!(bins["legend"][1]["count"], 75);
        assert_eq!(bins["legend"][2]["count"], 95);
        custom["profile"]["title"] = json!("Other");
        assert!(cart_color(&ds, "housing", &custom).is_err());
        let plain = cart_color(&ds, "housing", &json!({"style":"themeless"})).unwrap();
        assert_eq!(plain["legend"][0]["count"], ds.keys.len());
        assert_eq!(plain["codes"], json!(vec![1; ds.keys.len()]));
        let c = cart_color(&ds, "zika_d", &json!({"style":"unique"})).unwrap();
        assert_eq!(c["legend"][1]["count"], 32);
        assert!(cart_color(&ds, "housing", &json!({"style":"unique"})).is_err());
        for (key, value) in [
            ("neighbors", json!(999)),
            ("keys", json!("bad")),
            ("size", json!(6)),
            ("velocity", json!([1e35, 0.])),
            ("radius", json!(-1.0)),
        ] {
            let mut bad = state.clone();
            if key == "neighbors" {
                bad[key][0][0] = value
            } else {
                bad[key][0] = value
            }
            assert!(cartogram(&ds, &fields, &json!({"resume":bad,"iterations":1})).is_err());
        }
    }
}
