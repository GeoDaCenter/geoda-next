//! Persistent per-layer spatial weights in immutable source row order.
mod contiguity_precision;
use crate::{
    dataset::Dataset,
    weights::{Contiguity, Weights},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Matrix {
    pub neighbors: Vec<Vec<usize>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub values: Option<Vec<Vec<f64>>>,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Entry {
    pub name: String,
    pub id: String,
    pub kind: String,
    pub params: Value,
    pub matrix: Matrix,
}
#[derive(Clone, Default, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Manager {
    pub entries: Vec<Entry>,
    pub active: Option<String>,
}

pub fn ids(ds: &Dataset, id: &str) -> Result<Vec<String>, String> {
    let keys = if id == "__geoda_id" {
        ds.keys.clone()
    } else {
        let col = ds
            .columns
            .iter()
            .position(|c| c == id)
            .ok_or("Unknown ID field")?;
        (0..ds.keys.len())
            .map(|i| match ds.cell(i, col) {
                Value::String(s) => Ok(s),
                Value::Number(n)
                    if n.as_f64()
                        .is_some_and(|x| x.fract() == 0. && x.abs() < 9_007_199_254_740_992.) =>
                {
                    Ok((n.as_f64().unwrap() as i64).to_string())
                }
                _ => Err("ID field must contain non-missing integers or strings"),
            })
            .collect::<Result<Vec<_>, _>>()?
    };
    let mut seen = HashSet::new();
    for key in &keys {
        if key.is_empty()
            || key.contains(|c: char| c.is_whitespace() || c.is_control() || c == '"')
            || !seen.insert(key)
        {
            return Err("ID values must be unique and contain no spaces or quotes".into());
        }
    }
    Ok(keys)
}

pub(crate) const LINKS: usize = 8_000_000;
const BYTES: usize = 64 * 1024 * 1024;
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase", deny_unknown_fields)]
pub enum Edit {
    Create {
        name: String,
        id: String,
        kind: String,
        #[serde(default)]
        params: Value,
    },
    Activate {
        name: String,
    },
    Remove {
        name: String,
    },
}
#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Options {
    #[serde(default = "first")]
    order: usize,
    #[serde(default)]
    include_lower: bool,
    #[serde(default)]
    precision: f64,
}
fn first() -> usize {
    1
}

// Check both endpoints of an edge for rook. Searching all adjacent cells
// avoids grid-rounding errors on either side of a bucket boundary.
fn fuzzy(ds: &Dataset, rook: bool, t: f64) -> Result<Vec<Vec<usize>>, String> {
    type Point = [f64; 2];
    type Edge = (usize, Point, Point);
    let cell = |[x, y]: Point| [(x / t).floor() as i64, (y / t).floor() as i64];
    let near = |a: Point, b: Point| (a[0] - b[0]).abs() <= t && (a[1] - b[1]).abs() <= t;
    let mut bins: HashMap<[i64; 2], Vec<Edge>> = HashMap::new();
    let mut pairs = HashSet::new();
    let mut budget = 32_000_000usize;
    let mut edges = 0;
    for (i, g) in ds.geometries.iter().enumerate() {
        let crate::dataset::Geometry::Polygons(parts) = g else {
            return Err("Contiguity requires polygons".into());
        };
        for ring in parts.iter().flatten() {
            for seg in ring.windows(2) {
                if seg[0] == seg[1] {
                    continue;
                }
                edges += 1;
                if edges > 2_000_000 {
                    return Err("Too many boundary segments".into());
                }
                let a = crate::projection::planar(ds.epsg, seg[0])?;
                let b = crate::projection::planar(ds.epsg, seg[1])?;
                let [x, y] = cell(a);
                if x.unsigned_abs() > 1 << 52 || y.unsigned_abs() > 1 << 52 {
                    return Err("Use 0 for exact matching or increase precision threshold".into());
                }
                for dx in -1..=1 {
                    for dy in -1..=1 {
                        if let Some(bucket) = bins.get(&[x + dx, y + dy]) {
                            budget = budget
                                .checked_sub(bucket.len())
                                .ok_or("Reduce precision threshold")?;
                            for &(j, c, d) in bucket {
                                if i != j && near(a, c) && (!rook || near(b, d)) {
                                    pairs.insert((i, j));
                                    if pairs.len() > LINKS / 2 {
                                        return Err("Too many links".into());
                                    }
                                }
                            }
                        }
                    }
                }
                bins.entry([x, y]).or_default().push((i, a, b));
                if rook {
                    bins.entry(cell(b)).or_default().push((i, b, a));
                }
            }
        }
    }
    let mut rows = vec![vec![]; ds.keys.len()];
    for (i, j) in pairs {
        rows[i].push(j);
        rows[j].push(i)
    }
    Ok(rows)
}

fn contiguity(ds: &Dataset, kind: &str, p: &Options) -> Result<Matrix, String> {
    if !(1..=100).contains(&p.order) || p.precision < 0. || !p.precision.is_finite() {
        return Err("Use order 1–100 and a nonnegative precision".into());
    }
    let rook = kind == "rook";
    let rows = if matches!(
        ds.geometries.first(),
        Some(crate::dataset::Geometry::Point(_))
    ) {
        if p.precision != 0. {
            return Err("Precision applies only to polygon contiguity".into());
        }
        crate::distance_search::points(ds, rook)?.neighbors
    } else if p.precision == 0. {
        Weights::build(
            ds,
            if rook {
                Contiguity::Rook
            } else {
                Contiguity::Queen
            },
        )?
        .neighbors
    } else {
        fuzzy(ds, rook, p.precision)?
    };
    if p.order == 1 {
        return Ok(Matrix {
            neighbors: rows,
            values: None,
        });
    }
    // Shortest paths, never powers of W. A row already reached at a
    // smaller order cannot re-enter via a cycle.
    let mut mark = vec![usize::MAX; rows.len()];
    let mut neighbors = vec![vec![]; rows.len()];
    let mut queue = Vec::new();
    let mut work = 200_000_000usize;
    let mut links = LINKS;
    for i in 0..rows.len() {
        queue.clear();
        queue.push(i);
        mark[i] = i;
        let mut start = 0;
        for step in 1..=p.order {
            let end = queue.len();
            for j in start..end {
                let row = &rows[queue[j]];
                work = work
                    .checked_sub(row.len())
                    .ok_or("Reduce the contiguity order")?;
                for &k in row {
                    if mark[k] != i {
                        mark[k] = i;
                        queue.push(k);
                    }
                }
            }
            start = end;
            if start == queue.len() {
                break;
            }
            if step == p.order || p.include_lower {
                links = links
                    .checked_sub(queue.len() - end)
                    .ok_or("Too many links")?;
                neighbors[i].extend_from_slice(&queue[end..]);
            }
        }
    }
    Ok(Matrix {
        neighbors,
        values: None,
    })
}
impl Matrix {
    fn canonicalize(&mut self, n: usize) -> Result<(), String> {
        if self.neighbors.len() != n
            || self.values.as_ref().is_some_and(|rows| rows.len() != n)
            || n == 0
        {
            return Err("Weights do not match the active table".into());
        }
        let mut budget = LINKS;
        for (i, row) in self.neighbors.iter_mut().enumerate() {
            budget = budget
                .checked_sub(row.len())
                .ok_or("Too many weights links")?;
            if let Some(values) = self.values.as_mut() {
                let v = &mut values[i];
                if v.len() != row.len() || v.iter().any(|x| !x.is_finite()) {
                    return Err("Invalid weights values".into());
                }
                if !row.is_sorted() {
                    let mut pairs: Vec<_> = row.iter().copied().zip(v.iter().copied()).collect();
                    pairs.sort_unstable_by_key(|p| p.0);
                    for (k, (j, x)) in pairs.into_iter().enumerate() {
                        row[k] = j;
                        v[k] = x
                    }
                }
            } else {
                row.sort_unstable();
                if row.binary_search(&i).is_ok() {
                    return Err("Binary weights cannot contain self-links".into());
                }
            }
            if row.last().is_some_and(|j| *j >= n) || row.windows(2).any(|p| p[0] == p[1]) {
                return Err("Duplicate or unknown weights destination".into());
            }
        }
        Ok(())
    }
    /// Counts in dataset row order, including a stored kernel diagonal.
    // Kernel diagonals count as stored entries, but a self-link is
    // not evidence that another observation is reachable.
    pub fn isolates(&self) -> impl Iterator<Item = usize> + '_ {
        self.neighbors
            .iter()
            .enumerate()
            .filter_map(|(i, row)| row.iter().all(|&j| j == i).then_some(i))
    }

    pub fn degrees(&self) -> Vec<usize> {
        self.neighbors.iter().map(Vec::len).collect()
    }
    pub fn summary(&self) -> Value {
        let mut counts = self.degrees();
        let n = counts.len();
        if n == 0 {
            return Value::Null;
        }
        let links = counts.iter().sum::<usize>();
        counts.sort_unstable();
        let symmetric = self.neighbors.iter().enumerate().all(|(i, row)| {
            row.iter().all(|&j| {
                self.neighbors
                    .get(j)
                    .is_some_and(|r| r.binary_search(&i).is_ok())
            })
        });
        json!({"n":n,"links":links,"min":counts[0],"max":counts[n-1],"mean":links as f64/n as f64,
            "median":(counts[(n-1)/2]+counts[n/2]) as f64/2.,
            "density":100.*links as f64/(n as f64).powi(2),"islands":self.isolates().count(),
            "symmetric":symmetric,"weighted":self.values.is_some()})
    }
}
#[cfg(test)]
#[test]
fn isolate_slots_ignore_diagonal_but_keep_stored_degrees() {
    let matrix = Matrix {
        neighbors: vec![vec![], vec![1], vec![1, 2], vec![2]],
        values: Some(vec![vec![], vec![1.], vec![0.5, 1.], vec![0.5]]),
    };
    assert_eq!(matrix.isolates().collect::<Vec<_>>(), vec![0, 1]);
    assert_eq!(matrix.summary()["islands"], 2);
    assert_eq!(matrix.degrees(), vec![0, 1, 2, 1]);
    assert_eq!(matrix.summary()["links"], 4);
}

impl Entry {
    fn info(&self) -> Value {
        json!({"name":self.name,"kind":self.kind,"id":self.id,"params":self.params,"summary":self.matrix.summary()})
    }
    pub fn topology(&self, ds: &Dataset) -> Weights {
        Weights {
            numeric: None,
            keys: ds.keys.clone(),
            neighbors: self
                .matrix
                .neighbors
                .iter()
                .enumerate()
                .map(|(i, row)| row.iter().copied().filter(|&j| j != i).collect())
                .collect(),
        }
    }
    fn export(
        &self,
        ds: &Dataset,
        format: &str,
        layer: &str,
        order: bool,
    ) -> Result<String, String> {
        use std::fmt::Write;
        // __key__ is private to Next. Legacy GeoDa can read one-based
        // record numbers when there is no source ID field in the table.
        let keys = if order {
            (1..=ds.keys.len()).map(|i| i.to_string()).collect()
        } else {
            ids(ds, &self.id)?
        };
        let field = if order {
            "ogc_fid"
        } else if self.id == "__geoda_id" {
            "__key__"
        } else {
            &self.id
        };
        if format == "gal" {
            if self.matrix.values.is_some() {
                return Err("Export weighted links as GWT or KWT to preserve values".into());
            }
            return Weights {
                numeric: None,
                keys,
                neighbors: self.matrix.neighbors.clone(),
            }
            .to_gal(layer, field);
        }
        if !matches!(format, "gwt" | "kwt")
            || layer.trim().is_empty()
            || layer.contains(['"', '\n', '\r'])
        {
            return Err("Invalid weights format or layer".into());
        }
        let label = if layer.contains(char::is_whitespace) {
            format!("\"{layer}\"")
        } else {
            layer.to_string()
        };
        let mut text = format!("0 {} {label} {field}\n", keys.len());
        for (i, row) in self.matrix.neighbors.iter().enumerate() {
            for (k, &j) in row.iter().enumerate() {
                let x = self.matrix.values.as_ref().map_or(1., |v| v[i][k]);
                writeln!(text, "{} {} {x}", keys[i], keys[j]).unwrap();
                if text.len() > BYTES {
                    return Err("Weights file exceeds 64 MiB".into());
                }
            }
        }
        Ok(text)
    }
}

fn load(ds: &Dataset, format: &str, id: &mut String, params: &mut Value) -> Result<Matrix, String> {
    let text = params["text"]
        .as_str()
        .ok_or("Choose a weights file")?
        .trim_start_matches('\u{feff}');
    if text.len() > BYTES {
        return Err("Weights file exceeds 64 MiB".into());
    }
    let mut lines = text.lines().map(str::trim).filter(|l| !l.is_empty());
    let header = lines
        .next()
        .ok_or("Missing weights header")?
        .split_whitespace()
        .collect::<Vec<_>>();
    let n = ds.keys.len();
    let identified = header.len() >= 4 && header[0] == "0" && header[1].parse() == Ok(n);
    let field = if identified {
        *header.last().unwrap()
    } else {
        "ogc_fid"
    };
    *id = match field {
        "ogc_fid" | "__key__" => "__geoda_id".into(),
        f => f.to_string(),
    };
    let result = if format == "gal" {
        Matrix {
            neighbors: Weights::from_gal(ds, text.as_bytes())?.neighbors,
            values: None,
        }
    } else {
        if !identified {
            return Err("Expected 0 n layer ID with matching row count".into());
        }
        let map = if field == "ogc_fid" {
            (0..n).map(|i| ((i + 1).to_string(), i)).collect()
        } else {
            crate::gal::keyed_rows(ds, field, "GWT")?
        };
        let mut neighbors = vec![vec![]; n];
        let mut values = vec![vec![]; n];
        for row in lines {
            let mut elem = row.split_whitespace();
            let i = *map
                .get(elem.next().ok_or("Missing weights origin")?)
                .ok_or("Unknown weights origin")?;
            let j = *map
                .get(elem.next().ok_or("Missing weights destination")?)
                .ok_or("Unknown weights destination")?;
            let weight = elem
                .next()
                .and_then(|x| x.parse::<f64>().ok())
                .filter(|v| v.is_finite())
                .ok_or("Expected finite weight")?;
            if elem.next().is_some() {
                return Err("Expected exactly 3 columns".into());
            }
            neighbors[i].push(j);
            values[i].push(weight);
        }
        Matrix {
            neighbors,
            values: Some(values),
        }
    };
    *params = json!({"format":format});
    Ok(result)
}
fn valid_name(name: &str) -> Result<(), String> {
    if name.is_empty()
        || name.trim() != name
        || name.len() > 256
        || name.contains(['"', '/', '\\'])
        || name.chars().any(char::is_control)
    {
        return Err("Choose a weights name without quotes or slashes".into());
    }
    Ok(())
}
/// A table command guards against a changed default. A connectivity window
/// instead follows its own named matrix, even with a different default.
#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum SelectionWeights {
    Active(String),
    Window { matrix: String },
}

impl Manager {
    // Read seeds only from the original mask so a directed edge adds exactly one hop.
    pub(crate) fn with_neighbors(
        &self,
        bits: &[u8],
        name: Option<&str>,
    ) -> Result<Vec<u8>, String> {
        let matrix = &self.entry(name)?.matrix;
        let mut expanded = bits.to_vec();
        for (i, &bit) in bits.iter().enumerate() {
            if bit != 0 {
                for &j in &matrix.neighbors[i] {
                    expanded[j] = 1;
                }
            }
        }
        Ok(expanded)
    }
    pub(crate) fn save_mask(
        &self,
        bits: &[u8],
        source: &SelectionWeights,
    ) -> Result<Vec<u8>, String> {
        let name = match source {
            SelectionWeights::Active(name) if self.active.as_ref() != Some(name) => {
                return Err("Active weights changed. Review the selection and retry.".into());
            }
            SelectionWeights::Active(name) | SelectionWeights::Window { matrix: name } => name,
        };
        self.with_neighbors(bits, Some(name))
    }
    pub fn empty(&self) -> bool {
        self.entries.is_empty()
    }
    pub fn current(&self) -> Option<&Entry> {
        self.entries
            .iter()
            .find(|e| Some(&e.name) == self.active.as_ref())
    }
    pub(crate) fn entry(&self, name: Option<&str>) -> Result<&Entry, String> {
        let name = name.or(self.active.as_deref()).ok_or("No active weights")?;
        self.entries
            .iter()
            .find(|e| e.name == name)
            .ok_or_else(|| format!("Unknown weights: {name}"))
    }
    pub fn validate(&mut self, ds: &Dataset) -> Result<(), String> {
        if self.entries.len() > 100
            || self.empty() != self.active.is_none()
            || (!self.empty() && self.current().is_none())
        {
            return Err("Invalid active weights".into());
        }
        let mut seen = HashSet::new();
        for e in &mut self.entries {
            valid_name(&e.name)?;
            if !seen.insert(&e.name)
                || !matches!(
                    e.kind.as_str(),
                    "queen" | "rook" | "advanced" | "distance" | "custom"
                )
                || !e.params.is_object()
            {
                return Err("Invalid weights metadata".into());
            }
            ids(ds, &e.id)?;
            e.matrix.canonicalize(ds.keys.len())?;
        }
        Ok(())
    }
    fn create(
        &self,
        ds: &Dataset,
        name: String,
        mut id: String,
        mut kind: String,
        mut params: Value,
    ) -> Result<Entry, String> {
        valid_name(&name)?;
        if params.is_null() {
            params = json!({})
        }
        if !params.is_object() {
            return Err("Expected weights settings".into());
        }
        let mut matrix = if matches!(kind.as_str(), "gal" | "gwt" | "kwt") {
            let matrix = load(ds, &kind, &mut id, &mut params)?;
            kind = "custom".into();
            matrix
        } else {
            match kind.as_str() {
                "rook" | "queen" => {
                    let options: Options =
                        serde_json::from_value(params).map_err(|e| e.to_string())?;
                    params = json!(options);
                    contiguity(ds, &kind, &options)?
                }
                "distance" => crate::distance_search::build(ds, &self.entries, &params)?,
                "advanced" => crate::spatial_calculations::build(ds, &self.entries, &params)?,
                _ => return Err("Unknown weights method".into()),
            }
        };
        ids(ds, &id)?;
        matrix.canonicalize(ds.keys.len())?;
        // The catalog persists the resulting matrix, not another copy of the
        // embedding coordinates in every entry and project summary.
        if let Some(snapshot) = params.as_object_mut().and_then(|p| p.remove("embedding")) {
            params["dimensions"] = json!(snapshot["points"][0].as_array().map(Vec::len));
            params["source"] = json!("embedding");
        }
        Ok(Entry {
            name,
            id,
            kind,
            params,
            matrix,
        })
    }
    pub fn apply(&mut self, ds: &Dataset, edit: Edit) -> Result<(), String> {
        match edit {
            Edit::Create {
                name,
                id,
                kind,
                params,
            } => {
                if self.entries.len() >= 100 {
                    return Err("At most 100 matrices per layer".into());
                }
                if self.entry(Some(&name)).is_ok() {
                    return Err("Choose a new weights name".into());
                }
                let entry = self.create(ds, name, id, kind, params)?;
                self.active = Some(entry.name.clone());
                self.entries.push(entry);
            }
            Edit::Activate { name } => {
                self.entry(Some(&name))?;
                self.active = Some(name)
            }
            Edit::Remove { name } => {
                self.entry(Some(&name))?;
                self.entries.retain(|e| e.name != name);
                if self.active.as_ref() == Some(&name) {
                    self.active = self.entries.last().map(|e| e.name.clone())
                }
            }
        }
        Ok(())
    }
    pub fn run(&self, ds: &Dataset, options: &Value) -> Result<Value, String> {
        let name = options["name"].as_str();
        let preview;
        let e = match options["action"].as_str().unwrap_or("catalog") {
            "neighborMatch" => return crate::lisa::neighbor_match::run(ds, &options["params"]),
            "lisa" | "lisaGraph" | "lisaSelect" | "lisaFilter" | "lisaGroups" | "lisaBox" => {
                return crate::lisa::actions::run(ds, self, options);
            }
            "moran" => {
                return crate::global_moran::run(
                    ds,
                    self,
                    name.unwrap_or_default(),
                    &options["params"],
                )
            }
            "lagdetail" => {
                return crate::spatial_calculations::lag_detail(ds, self.entry(name)?, options)
            }
            "transform" => {
                return crate::spatial_calculations::transform(
                    ds,
                    self.entry(name)?,
                    &options["params"],
                )
            }
            "expand" => {
                let e = self.entry(name)?;
                let slots = options["slots"]
                    .as_array()
                    .ok_or("Select observations first")?;
                if slots.is_empty() {
                    return Err("Select observations first".into());
                }
                let mut selected = vec![false; ds.keys.len()];
                for slot in slots {
                    let i = slot
                        .as_u64()
                        .filter(|&i| i < (selected.len() as u64))
                        .ok_or("Unknown row")? as usize;
                    selected[i] = true;
                    for &j in &e.matrix.neighbors[i] {
                        selected[j] = true
                    }
                }
                return Ok(
                    json!({"slots":selected.iter().enumerate().filter_map(|(i,&v)|v.then_some(i)).collect::<Vec<_>>()}),
                );
            }
            "serial" => {
                let w = crate::global_moran::weights(ds, self, name.unwrap_or_default())?;
                return crate::moran_variables::serial(ds, &w, &options["params"]);
            }
            "distance" => return crate::distance_search::describe(ds, &options["params"]),
            "degrees" => {
                let values = self.entry(name)?.matrix.degrees();
                if values.len() != ds.keys.len() {
                    return Err("Record order changed.".into());
                }
                return Ok(json!({"keys": ds.keys, "values": values}));
            }
            "connectivity" => {
                let intervals = options["intervals"]
                    .as_u64()
                    .filter(|&k| k <= crate::connectivity::MAX_INTERVALS as u64)
                    .ok_or("Invalid connectivity intervals")?
                    as usize;
                // A second preview need not be installed in the project.
                let degrees: Vec<usize> = if let Some(v) = options.get("degrees") {
                    if v.as_array().map(Vec::len) != Some(ds.keys.len()) {
                        return Err("Record order changed.".into());
                    }
                    serde_json::from_value(v.clone()).map_err(|e| e.to_string())?
                } else {
                    self.entry(name)?.matrix.degrees()
                };
                return Ok(json!(crate::connectivity::histogram(&degrees, intervals)?));
            }
            "precision" => return contiguity_precision::suggest(ds),
            "export" => {
                let e = self.entry(name)?;
                let format = options["format"].as_str().unwrap_or(
                    if e.params["family"] == "kernel" || e.params["format"] == "kwt" {
                        "kwt"
                    } else if e.matrix.values.is_some() {
                        "gwt"
                    } else {
                        "gal"
                    },
                );
                let layer = options["layer"].as_str().unwrap_or(&e.name);
                let order = options["recordOrder"].as_bool().unwrap_or(false);
                return Ok(json!({"text":e.export(ds,format,layer,order)?,"format":format}));
            }
            "preview" => {
                preview = self.create(
                    ds,
                    name.unwrap_or("Preview").into(),
                    options["id"].as_str().unwrap_or("__geoda_id").into(),
                    options["kind"]
                        .as_str()
                        .ok_or("Select weights method")?
                        .into(),
                    options["params"].clone(),
                )?;
                Some(&preview)
            }
            "inspect" => Some(self.entry(name)?),
            "catalog" => None,
            _ => return Err("Unknown weights operation".into()),
        };
        let entries = self.entries.iter().map(Entry::info).collect::<Vec<_>>();
        let mut result = json!({"entries":entries,"active":self.active});
        if let Some(entry) = e {
            result["entry"] = entry.info();
            result["ids"] = json!(ids(ds, &entry.id)?);
            result["matrix"] = json!(entry.matrix);
            result["isolates"] = json!(entry.matrix.isolates().collect::<Vec<_>>());
            if options["sourceKeys"] == true {
                result["sourceKeys"] = json!(ds.keys);
            }
            if let Some(t) = options.get("theme").filter(|v| v.is_object()) {
                let s = |k: &str| t[k].as_str().ok_or("Invalid theme");
                let profiles = t.get("profiles").cloned().unwrap_or(json!([]));
                let theme = crate::theme::Theme::build(
                    ds,
                    s("x")?,
                    s("y")?,
                    s("field")?,
                    s("method")?,
                    t["k"].as_u64().ok_or("Invalid classes")? as usize,
                    serde_json::from_value(profiles).map_err(|e| e.to_string())?,
                )?;
                result["colors"] = json!(theme.colors);
            }
        }
        Ok(result)
    }
}
