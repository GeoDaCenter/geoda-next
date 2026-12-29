//! Vol I ch. 11. Searches operate in source-slot order. Arc distances
//! use the 6371 km sphere and statute mile used in GeoDa's GenGeomAlgs.
use crate::{
    dataset::{
        planar_geometry::{center, project_geometry, voronoi},
        Dataset, Geometry,
    },
    weights_manager::{Entry, Matrix, LINKS},
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    cmp::Ordering,
    collections::{BTreeMap, BTreeSet, BinaryHeap},
};

type Graph = Vec<Vec<(usize, f64)>>;

#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Options {
    method: String,
    fields: Vec<String>,
    embedding: Option<Value>,
    transform: String,
    metric: String,
    epsg: Option<u32>,
    center: String,
    k: Option<usize>,
    threshold: Option<f64>,
    block: String,
    block_fields: Vec<String>,
    left: String,
    right: String,
    additional: Vec<String>,
    ties: Ties,
    tie_seed: Option<u32>,
}
fn parse(v: &Value) -> Result<Options, String> {
    serde_json::from_value(v.clone()).map_err(|e| e.to_string())
}

#[derive(PartialEq, Debug)]
struct Candidate(f64, usize);
impl Eq for Candidate {}
impl Ord for Candidate {
    fn cmp(&self, b: &Self) -> Ordering {
        self.0.total_cmp(&b.0).then(self.1.cmp(&b.1))
    }
}
impl PartialOrd for Candidate {
    fn partial_cmp(&self, b: &Self) -> Option<Ordering> {
        Some(self.cmp(b))
    }
}

// A coordinate snapshot must match every source slot. Do not project screen
// coordinates, or accept a stale embedding after a row reorder.
pub(crate) fn embedding_columns(ds: &Dataset, options: &Value) -> Result<Vec<Vec<f64>>, String> {
    let n = ds.keys.len();
    if !(2..=5000).contains(&n) {
        return Err("Embedding weights require 2 to 5000 rows".into());
    }
    let keys = options["keys"].as_array().ok_or("Missing embedding keys")?;
    if keys.len() != n
        || !keys
            .iter()
            .zip(&ds.keys)
            .all(|(a, b)| a.as_str() == Some(b.as_str()))
    {
        return Err("Embedding keys do not match this layer".into());
    }
    let rows = options["points"]
        .as_array()
        .filter(|v| v.len() == n)
        .ok_or("Supply one coordinate per observation")?;
    let d = rows
        .first()
        .and_then(Value::as_array)
        .map(Vec::len)
        .filter(|d| matches!(d, 2 | 3))
        .ok_or("Choose two or three embedding dimensions")?;
    let mut coords = vec![Vec::with_capacity(n); d];
    for row in rows {
        let values = row
            .as_array()
            .filter(|v| v.len() == d)
            .ok_or("Inconsistent embedding dimensions")?;
        for (col, v) in coords.iter_mut().zip(values) {
            // Squared Euclidean distances must stay finite on all three axes.
            let x = v
                .as_f64()
                .filter(|x| x.abs() <= (f64::MAX / 12.).sqrt())
                .ok_or("Invalid embedding coordinate")?;
            col.push(x)
        }
    }
    Ok(coords)
}

// A balanced k-d tree over columns. Partial distances bound the far branch
// even for L1. Great-circle ranking is monotone in the 3D unit chord.
pub(crate) struct Search {
    axes: Vec<Vec<f64>>,
    order: Vec<usize>,
    pub(crate) units: &'static str,
    radius: Option<f64>,
    l1: bool,
    extent_epsg: Option<u32>,
}
impl Search {
    fn new(ds: &Dataset, o: &Options) -> Result<Self, String> {
        let n = ds.keys.len();
        if n < 2 {
            return Err("At least two observations are required".into());
        }
        let radius = match o.metric.as_str() {
            "km" => Some(6371.),
            "mi" => Some(6371. / 1.609344),
            "" | "euclidean" | "manhattan" => None,
            _ => return Err("Choose a distance metric".into()),
        };
        let epsg = if radius.is_some() {
            4326
        } else {
            o.epsg.unwrap_or(ds.epsg)
        };
        let mut axes = vec![];
        let mut units = if let Some(snapshot) = &o.embedding {
            if !o.fields.is_empty()
                || !matches!(o.metric.as_str(), "" | "euclidean")
                || !matches!(o.transform.as_str(), "" | "raw")
                || !matches!(o.method.as_str(), "" | "knn" | "band")
            {
                return Err("Use untransformed Euclidean embedding coordinates".into());
            }
            axes = embedding_columns(ds, snapshot)?;
            "embedding units"
        } else if o.fields.is_empty() {
            let mean = match o.center.as_str() {
                "mean" => true,
                "centroid" | "" => false,
                _ => return Err("Unknown center".into()),
            };
            let mut x = Vec::with_capacity(n);
            let mut y = Vec::with_capacity(n);
            for g in &ds.geometries {
                let p = if epsg == 4326 {
                    center(g, mean)?
                } else {
                    center(&project_geometry(g, epsg)?, mean)?
                };
                x.push(p[0]);
                y.push(p[1]);
            }
            axes.extend([x, y]);
            match epsg {
                4326 => "degrees",
                3435 => "US survey feet",
                _ => "m",
            }
        } else {
            let mut seen = BTreeSet::new();
            for name in &o.fields {
                if !seen.insert(name) {
                    return Err("Select distinct distance variables".into());
                }
                let a = ds
                    .numeric_buffer(name)
                    .ok_or("Select numeric distance variables")?;
                if a.iter().any(|v| !v.is_finite()) {
                    return Err(format!("{name} contains missing values"));
                }
                axes.push(a.to_vec());
            }
            "field units"
        };
        if radius.is_some() {
            if axes.len() != 2 || !matches!(o.transform.as_str(), "" | "raw") {
                return Err("Arc distance requires longitude and latitude in degrees".into());
            }
            let (mut x, mut y, mut z) = (
                Vec::with_capacity(n),
                Vec::with_capacity(n),
                Vec::with_capacity(n),
            );
            for i in 0..n {
                let [lon, lat] =
                    crate::projection::longitude_latitude(4326, [axes[0][i], axes[1][i]])?;
                let (s, c) = lat.to_radians().sin_cos();
                let (v, u) = lon.to_radians().sin_cos();
                x.push(c * u);
                y.push(c * v);
                z.push(s);
            }
            axes = vec![x, y, z];
            units = if o.metric == "km" { "km" } else { "mi" };
        } else {
            for axis in &mut axes {
                let mean = axis.iter().sum::<f64>() / n as f64;
                let (lo, hi) = limits(axis);
                let (shift, scale) = match o.transform.as_str() {
                    "" | "raw" => (0., 1.),
                    "demean" => (mean, 1.),
                    "standardize" => {
                        units = "standard deviations";
                        (
                            mean,
                            (axis.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / (n - 1) as f64)
                                .sqrt(),
                        )
                    }
                    "mad" => {
                        units = "mean absolute deviations";
                        (
                            mean,
                            axis.iter().map(|v| (v - mean).abs()).sum::<f64>() / n as f64,
                        )
                    }
                    "range" => {
                        units = "range units";
                        (lo, hi - lo)
                    }
                    "rangesd" => {
                        units = "range units";
                        (mean, hi - lo)
                    }
                    _ => return Err("Choose a valid transformation".into()),
                };
                if !scale.is_finite() || scale == 0. {
                    return Err("Cannot scale a constant or unbounded variable".into());
                }
                for v in axis {
                    *v = (*v - shift) / scale;
                    if !v.is_finite() || v.abs() > 1e145 {
                        return Err("Coordinate out of range".into());
                    }
                }
            }
        }
        fn split(rows: &mut [usize], axes: &[Vec<f64>], depth: usize) {
            if rows.len() < 2 {
                return;
            }
            let a = &axes[depth % axes.len()];
            let (l, _, r) = rows.select_nth_unstable_by(rows.len() / 2, |i, j| {
                a[*i].total_cmp(&a[*j]).then(i.cmp(j))
            });
            split(l, axes, depth + 1);
            split(r, axes, depth + 1);
        }
        let mut order = (0..n).collect::<Vec<_>>();
        split(&mut order, &axes, 0);
        Ok(Self {
            axes,
            order,
            radius,
            units,
            l1: o.metric == "manhattan",
            extent_epsg: (o.fields.is_empty()
                && o.embedding.is_none()
                && matches!(o.transform.as_str(), "" | "raw"))
            .then_some(epsg),
        })
    }

    fn length(&self, deltas: impl Iterator<Item = f64>) -> f64 {
        if self.l1 {
            deltas.map(f64::abs).sum()
        } else {
            deltas.map(|d| d * d).sum::<f64>().sqrt()
        }
    }
    pub(crate) fn geographic(ds: &Dataset, params: &Value) -> Result<Self, String> {
        let options = if params.is_null() {
            Options::default()
        } else {
            parse(params)?
        };
        if !matches!(options.fields.len(), 0 | 2)
            || !matches!(options.transform.as_str(), "" | "raw")
            || options.metric == "manhattan"
        {
            return Err(
                "Choose geometric centers or two coordinate fields with Euclidean or arc distance"
                    .into(),
            );
        }
        Self::new(ds, &options)
    }
    // Classic DistancePlotDlg uses GetMapExtent for the slider limit.
    // Polygons contribute every vertex to that extent; individual pairs
    // still measure distances between their representative points.
    pub(crate) fn diagonal(&self, ds: &Dataset) -> Result<f64, String> {
        let extent = self
            .extent_epsg
            .map(|epsg| crate::dataset::shape_tools::extent(ds, epsg))
            .transpose()?;
        if let Some(radius) = self.radius {
            let (west, south, east, north) = if let Some(b) = extent {
                let [w, s, e, n] = b.map(f64::to_radians);
                (w, s, e, n)
            } else {
                let mut west = f64::INFINITY;
                let mut east = f64::NEG_INFINITY;
                for (&x, &y) in self.axes[0].iter().zip(&self.axes[1]) {
                    let lon = y.atan2(x);
                    west = west.min(lon);
                    east = east.max(lon);
                }
                let (lo, hi) = limits(&self.axes[2]);
                (west, lo.asin(), east, hi.asin())
            };
            let h = ((north - south) * 0.5).sin().powi(2)
                + south.cos() * north.cos() * ((east - west) * 0.5).sin().powi(2);
            return Ok(2. * radius * h.sqrt().min(1.).asin());
        }
        if let Some([w, s, e, n]) = extent {
            return Ok(self.length([e - w, n - s].into_iter()));
        }
        if self.axes.len() != 2 {
            return Err("Choose two coordinate fields for a bounding box".into());
        }
        Ok(self.length(self.axes.iter().map(|a| {
            let (lo, hi) = limits(a);
            hi - lo
        })))
    }
    pub(crate) fn distance(&self, i: usize, j: usize) -> f64 {
        let d = self.length(self.axes.iter().map(|a| a[i] - a[j]));
        self.radius.map_or(d, |r| 2. * r * (d * 0.5).min(1.).asin())
    }
    fn visit(
        &self,
        ids: &[usize],
        depth: usize,
        i: usize,
        k: usize,
        limit: f64,
        out: &mut BinaryHeap<Candidate>,
    ) -> Result<(), String> {
        if ids.is_empty() {
            return Ok(());
        }
        let m = ids.len() / 2;
        let j = ids[m];
        let a = &self.axes[depth % self.axes.len()];
        let dx = a[i] - a[j];
        if i != j {
            let d = self.distance(i, j);
            let candidate = Candidate(d, j);
            if d <= limit && (out.len() < k || out.peek().is_some_and(|p| candidate < *p)) {
                if out.len() == k {
                    out.pop();
                }
                out.push(candidate);
            }
        }
        let (l, r) = (&ids[..m], &ids[m + 1..]);
        let (near, far) = if dx <= 0. { (l, r) } else { (r, l) };
        self.visit(near, depth + 1, i, k, limit, out)?;
        let bound = if out.len() == k {
            out.peek().unwrap().0
        } else {
            limit
        };
        // The great-circle arc is always at least as long as the chord.
        if dx.abs() * self.radius.unwrap_or(1.) <= bound {
            self.visit(far, depth + 1, i, k, limit, out)?;
        }
        Ok(())
    }
    fn scan(&self, i: usize, k: usize, limit: f64) -> Result<Vec<(usize, f64)>, String> {
        let mut heap = BinaryHeap::new();
        self.visit(&self.order, 0, i, k, limit, &mut heap)?;
        Ok(heap
            .into_sorted_vec()
            .into_iter()
            .map(|Candidate(d, j)| (j, d))
            .collect())
    }
    pub(crate) fn focal_order(
        ds: &Dataset,
        params: &Value,
        slot: usize,
        k: usize,
    ) -> Result<(Self, Vec<(usize, f64)>), String> {
        let n = ds.keys.len();
        if slot >= n || !(1..n).contains(&k) || k > LINKS / n {
            return Err("Choose a valid focal site and neighbor count".into());
        }
        let search = Self::new(ds, &parse(params)?)?;
        // A single inspector needs ranks beyond k. It never builds an n-by-n graph.
        let neighbors = search.scan(slot, n - 1, f64::INFINITY)?;
        Ok((search, neighbors))
    }
    fn nearest(&self) -> Result<(f64, usize, f64), String> {
        let mut minimum = f64::INFINITY;
        let mut threshold = 0_f64;
        let mut duplicates = 0;
        for i in 0..self.order.len() {
            let d = self.scan(i, 1, f64::INFINITY)?[0].1;
            threshold = threshold.max(d);
            minimum = minimum.min(d);
            duplicates += usize::from(d == 0.);
        }
        Ok((threshold, duplicates, minimum))
    }
}
fn limits(a: &[f64]) -> (f64, f64) {
    a.iter()
        .fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), &x| {
            (lo.min(x), hi.max(x))
        })
}
pub fn describe(ds: &Dataset, params: &Value) -> Result<Value, String> {
    let s = Search::new(ds, &parse(params)?)?;
    let (threshold, duplicates, min_distance) = s.nearest()?;
    // A range slider needs an upper bound. Avoid an all-pairs pass for
    // large tables and label the conservative bound explicitly.
    let n = s.order.len();
    let exact = n.saturating_mul(n).saturating_mul(s.axes.len()) <= 16_000_000;
    let max_distance = if exact {
        let mut m = 0_f64;
        for i in 1..n {
            for j in 0..i {
                m = m.max(s.distance(i, j))
            }
        }
        m
    } else if let Some(r) = s.radius {
        r * std::f64::consts::PI
    } else {
        s.length(s.axes.iter().map(|a| {
            let (lo, hi) = limits(a);
            hi - lo
        }))
    };
    Ok(
        json!({"threshold":threshold,"minDistance":min_distance,"maxDistance":max_distance,"halfDiagonal":s.diagonal(ds).ok().map(|d| d*0.5),"exact":exact,"duplicates":duplicates,"units":s.units}),
    )
}

// Existing stored settings without an explicit policy retain their old
// source-order tie break. A seeded Randik permutation gives every member
// of a tie at the boundary a chance, without randomizing nearer ranks.
#[derive(Default, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
enum Ties {
    #[default]
    Source,
    Random,
    All,
}
fn tied_row(
    s: &Search,
    i: usize,
    k: usize,
    ties: &Ties,
    rng: &mut crate::lisa::Randik,
    budget: &mut usize,
) -> Result<Vec<(usize, f64)>, String> {
    let mut row = s.scan(i, k + 1, f64::INFINITY)?;
    let cutoff = row[k - 1].1;
    if row.len() <= k || row[k].1 != cutoff {
        row.truncate(k);
        return Ok(row);
    }
    // Only rows with a tie crossing k need a second distance query.
    row = s.scan(i, s.order.len(), cutoff)?;
    *budget = budget
        .checked_sub(row.len())
        .ok_or("Too many coincident points or tied neighbors")?;
    if *ties == Ties::All {
        return Ok(row);
    }
    let first = row.partition_point(|v| v.1 < cutoff);
    let m = row.len() - first;
    let mut permutation = vec![0; m];
    rng.shuffle(
        &mut permutation,
        &mut vec![0; m],
        &vec![false; m],
        &mut vec![0; m],
    );
    let pool = row.split_off(first);
    row.extend(permutation[..k - first].iter().map(|&j| pool[j]));
    Ok(row)
}

pub fn distances(ds: &Dataset, params: &Value) -> Result<Graph, String> {
    let o = parse(params)?;
    let s = Search::new(ds, &o)?;
    let n = s.order.len();
    let (k, limit) = match o.method.as_str() {
        "knn" => {
            let k = o.k.unwrap_or(4);
            if k == 0 || k >= n {
                return Err(format!("Choose k between 1 and {}", n - 1));
            }
            if k > LINKS / n {
                return Err("Too many neighbors. Reduce k.".into());
            }
            (k, f64::INFINITY)
        }
        "band" | "" => {
            let d = if let Some(v) = o.threshold {
                v
            } else {
                s.nearest()?.0
            };
            if !d.is_finite() || d < 0. {
                return Err("Enter a nonnegative distance".into());
            }
            (n, d)
        }
        _ => return Err("Choose distance band or k-nearest neighbors".into()),
    };
    let mut budget = LINKS;
    let mut tie_budget = LINKS;
    let mut rng = crate::lisa::Randik::new(o.tie_seed.unwrap_or(123456789) as u64);
    (0..n)
        .map(|i| {
            let row = if o.method == "knn" && o.ties != Ties::Source {
                tied_row(&s, i, k, &o.ties, &mut rng, &mut tie_budget)?
            } else {
                s.scan(i, k, limit)?
            };
            budget = budget
                .checked_sub(row.len())
                .ok_or("Too many links. Reduce the threshold.")?;
            Ok(row)
        })
        .collect()
}

// Only equidistant cells can share a clipped Voronoi vertex. Rook
// adjacency additionally needs an edge of positive length.
fn tessellate(points: &[[f64; 2]], rook: bool) -> Result<Matrix, String> {
    let n = points.len();
    let cells = voronoi(points)?;
    let mut neighbors = vec![Vec::new(); n];
    let mut budget = LINKS;
    let representative = |i: usize| cells.duplicates[i].map_or(i, |v| v - 1);
    let sq = |a: [f64; 2], b: [f64; 2]| (a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2);
    for i in 0..n {
        for j in i + 1..n {
            let a = points[representative(i)];
            let b = points[representative(j)];
            let near = |&v: &[f64; 2]| {
                let (u, w) = (sq(a, v), sq(b, v));
                (u - w).abs() <= 1e-8 * u.max(w)
            };
            let ring = &cells.rings[i];
            if representative(i) == representative(j)
                || if rook {
                    ring.windows(2)
                        .any(|p| near(&p[0]) && near(&p[1]) && sq(p[0], p[1]) > 1e-22)
                } else {
                    ring.iter().any(near)
                }
            {
                budget = budget.checked_sub(2).ok_or("Too many contiguity links")?;
                neighbors[i].push(j);
                neighbors[j].push(i);
            }
        }
    }
    Ok(Matrix {
        neighbors,
        values: None,
    })
}
pub fn points(ds: &Dataset, rook: bool) -> Result<Matrix, String> {
    let pts = ds
        .geometries
        .iter()
        .map(|g| match g {
            Geometry::Point(p) => {
                if ds.epsg == 0 {
                    Ok(*p)
                } else {
                    crate::projection::planar(ds.epsg, *p)
                }
            }
            _ => Err("Select a point layer".into()),
        })
        .collect::<Result<Vec<_>, String>>()?;
    tessellate(&pts, rook)
}

fn block(ds: &Dataset, options: &Options) -> Result<Matrix, String> {
    // GeoDa intersects the categorical matrices. The equivalent compound
    // key avoids materializing a dense intermediate matrix for each field.
    let mut columns = BTreeSet::new();
    for name in std::iter::once(&options.block).chain(&options.block_fields) {
        let col = ds
            .columns
            .iter()
            .position(|s| s == name)
            .ok_or("Choose a block field")?;
        if !columns.insert(col) {
            return Err("Choose distinct block fields".into());
        }
    }
    let n = ds.keys.len();
    let mut sets = BTreeMap::new();
    for i in 0..n {
        let mut key = Vec::with_capacity(columns.len());
        for &col in &columns {
            let value = match ds.cell(i, col) {
                Value::String(s) if !s.is_empty() => s,
                Value::Number(v) if v.as_f64().is_some_and(|x| x.fract() == 0.) => v.to_string(),
                _ => {
                    return Err(
                        "Block identifiers require complete integer or string values".into(),
                    )
                }
            };
            key.push(value);
        }
        sets.entry(key).or_insert_with(Vec::new).push(i);
    }
    let mut rows = vec![vec![]; n];
    let mut budget = LINKS;
    for v in sets.values() {
        budget = budget
            .checked_sub(v.len().saturating_mul(v.len() - 1))
            .ok_or("Too many within-block links")?;
        for &i in v {
            rows[i].extend(v.iter().copied().filter(|j| *j != i));
        }
    }
    Ok(Matrix {
        neighbors: rows,
        values: None,
    })
}

fn combine(o: &Options, entries: &[Entry], n: usize) -> Result<Matrix, String> {
    let read = |name: &str| {
        entries
            .iter()
            .find(|e| e.name == name && e.matrix.neighbors.len() == n)
            .ok_or("Choose existing weights on this layer")
    };
    let first = read(&o.left)?;
    let left = &first.matrix.neighbors;
    let mut transpose = vec![];
    let mut matrices = vec![left];
    if matches!(o.method.as_str(), "inclusive" | "mutual" | "average") {
        if !o.additional.is_empty() {
            return Err("Make Symmetric takes a single matrix".into());
        }
        transpose.resize_with(n, Vec::new);
        for (i, row) in left.iter().enumerate() {
            for &j in row {
                transpose.get_mut(j).ok_or("Unknown destination")?.push(i)
            }
        }
        matrices.push(&transpose);
    } else {
        let mut seen = BTreeSet::from([&o.left]);
        for name in std::iter::once(&o.right).chain(&o.additional) {
            if !seen.insert(name) {
                return Err("Choose different weights".into());
            }
            let next = read(name)?;
            if next.id != first.id {
                return Err("Choose matrices with the same ID variable".into());
            }
            matrices.push(&next.matrix.neighbors);
        }
    }
    let take_all = matches!(o.method.as_str(), "inclusive" | "average" | "union");
    let mut values = (o.method == "average").then(|| Vec::with_capacity(n));
    let mut neighbors = Vec::with_capacity(n);
    let mut budget = LINKS;
    for i in 0..n {
        let mut row: Vec<_> = if take_all {
            matrices.iter().flat_map(|m| m[i].iter().copied()).collect()
        } else {
            left[i]
                .iter()
                .filter(|j| matrices[1..].iter().all(|m| m[i].binary_search(j).is_ok()))
                .copied()
                .collect()
        };
        row.retain(|&v| v != i);
        row.sort_unstable();
        row.dedup();
        budget = budget
            .checked_sub(row.len())
            .ok_or("Too many links in combined weights")?;
        if let Some(v) = &mut values {
            v.push(
                row.iter()
                    .map(|j| {
                        if left[i].binary_search(j).is_ok() && transpose[i].binary_search(j).is_ok()
                        {
                            1.
                        } else {
                            0.5
                        }
                    })
                    .collect(),
            );
        }
        neighbors.push(row);
    }
    Ok(Matrix { neighbors, values })
}

pub fn build(ds: &Dataset, entries: &[Entry], params: &Value) -> Result<Matrix, String> {
    let o = parse(params)?;
    match o.method.as_str() {
        "block" => block(ds, &o),
        "queen" | "rook" => {
            if o.fields.is_empty() {
                return points(ds, o.method == "rook");
            }
            if o.fields.len() != 2 || !matches!(o.metric.as_str(), "" | "euclidean") {
                return Err("Thiessen polygons need planar X and Y coordinates".into());
            }
            let s = Search::new(ds, &o)?;
            let pts = (0..ds.keys.len())
                .map(|i| [s.axes[0][i], s.axes[1][i]])
                .collect::<Vec<_>>();
            tessellate(&pts, o.method == "rook")
        }
        "intersection" | "union" | "inclusive" | "mutual" | "average" => {
            combine(&o, entries, ds.keys.len())
        }
        _ => {
            let graph = distances(ds, params)?;
            let (neighbors, values) = graph.into_iter().map(|row| row.into_iter().unzip()).unzip();
            Ok(Matrix {
                neighbors,
                values: Some(values),
            })
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> Dataset {
        Dataset::from_geojson(br#"{"type":"FeatureCollection","features":[
    {"type":"Feature","geometry":{"type":"Point","coordinates":[179,0]},"properties":{"x":0,"y":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[-179,0]},"properties":{"x":0,"y":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[1,0]},"properties":{"x":2,"y":2}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[2,0]},"properties":{"x":1,"y":1}}
 ]}"#).unwrap()
    }
    #[test]
    fn ties_arc_and_invalid_k() {
        let ds = fixture();
        let g = distances(&ds, &json!({"method":"knn","k":1,"metric":"km"})).unwrap();
        assert_eq!(g[0][0].0, 1);
        assert!((g[0][0].1 - 222.389853289).abs() < 1e-7);
        let g = distances(&ds, &json!({"method":"knn","k":1,"fields":["x","y"]})).unwrap();
        assert_eq!(g[0], vec![(1, 0.)]);
        assert_eq!(g[3][0].0, 0);
        let g = distances(&ds, &json!({"threshold":0.,"fields":["x","y"]})).unwrap();
        assert_eq!(g[0], vec![(1, 0.)]);
        assert!(g[2].is_empty());
        for p in [
            json!({"method":"knn","k":4}),
            json!({"method":"knn","k":0}),
            json!({"fields":["x","y"],"metric":"km","transform":"range"}),
            json!({"threshold":-1.}),
            json!({"fields":["unknown"]}),
            json!({"fields":["x","x"]}),
        ] {
            assert!(distances(&ds, &p).is_err());
        }
    }
    #[test]
    fn cocircular_and_duplicate_points() {
        let p = [[0., 0.], [0., 1.], [1., 0.], [1., 1.], [1., 1.]];
        let r = tessellate(&p, true).unwrap();
        let q = tessellate(&p, false).unwrap();
        assert_eq!(r.neighbors[0], vec![1, 2]);
        assert_eq!(q.neighbors[0], vec![1, 2, 3, 4]);
        assert_eq!(r.neighbors[3], vec![1, 2, 4]);
    }
}
