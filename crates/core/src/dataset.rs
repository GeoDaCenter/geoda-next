//! Host-independent GeoJSON import. Row slots are immutable in source order.
//! Sorting creates a permutation for the table, never a second copy of the data.
use crate::projection;
use serde::{
    de::{Error, SeqAccess, Visitor},
    Deserialize, Deserializer,
};
use serde_json::Value;
use std::{
    cmp::Ordering,
    collections::{BTreeMap, HashMap},
    fmt,
};

type Position = [f64; 2];
type Polygon = Vec<Vec<Position>>;

#[derive(Debug, serde::Serialize, Deserialize)]
pub enum Geometry {
    Empty,
    Point(Position),
    Polygons(Vec<Polygon>),
}

#[derive(Deserialize)]
#[serde(tag = "type", content = "coordinates")]
enum Shape {
    Point(Position),
    Polygon(Polygon),
    MultiPolygon(Vec<Polygon>),
}

impl From<Shape> for Geometry {
    fn from(shape: Shape) -> Self {
        match shape {
            Shape::Point(p) => Self::Point(p),
            Shape::Polygon(p) => Self::Polygons(vec![p]),
            Shape::MultiPolygon(parts) => Self::Polygons(parts),
        }
    }
}

impl Geometry {
    fn normalize(&mut self, source: u32) -> Result<(), String> {
        let polygons = match self {
            Self::Point(p) => {
                *p = projection::longitude_latitude(source, *p)?;
                return Ok(());
            }
            Self::Empty => return Ok(()),
            Self::Polygons(parts) => parts,
        };
        if polygons.is_empty() || polygons.iter().any(Vec::is_empty) {
            return Err("empty polygon".into());
        }
        for ring in polygons.iter_mut().flatten() {
            if ring.len() < 4 || ring.first() != ring.last() {
                return Err(
                    "a polygon ring needs at least four positions and must be closed".into(),
                );
            }
            for point in ring.iter_mut() {
                *point = projection::longitude_latitude(source, *point)?;
            }
            let [x, y] = ring[0];
            let area: f64 = ring
                .windows(2)
                .map(|edge| {
                    let [[a, b], [c, d]] = [edge[0], edge[1]];
                    (a - x) * (d - y) - (b - y) * (c - x)
                })
                .sum();
            if area == 0.0 {
                return Err("zero-area polygon ring".into());
            }
        }
        Ok(())
    }
}

#[derive(Deserialize)]
struct Collection {
    #[serde(rename = "type")]
    kind: String,
    crs: Option<Value>,
    #[serde(deserialize_with = "read_features")]
    features: Dataset,
}

#[derive(Deserialize)]
struct Feature {
    #[serde(rename = "type")]
    kind: String,
    id: Option<Value>,
    properties: Option<BTreeMap<String, Value>>,
    geometry: Shape,
}

fn identifier(s: &str) -> bool {
    !s.trim().is_empty() && s.len() <= 128 && !s.chars().any(char::is_control)
}

fn key(value: Option<&Value>, row: usize) -> Result<String, &'static str> {
    match value {
        Some(Value::String(s)) if identifier(s) => Ok(s.clone()),
        Some(Value::Number(n)) if n.is_i64() || n.is_u64() => Ok(n.to_string()),
        Some(_) => Err("expected an integer key or nonempty text key (at most 128 bytes, no control characters)"),
        None => Ok(format!("row:{}", row+1)),
    }
}

// Scalar type is inferred on the first non-null value. Nulls and omitted
// properties share a validity bitmap. Text such as "01" stays text.
#[derive(Debug, Default)]
enum Values {
    #[default]
    Unknown,
    Number(Vec<f64>),
    Text(Vec<String>),
    Bool(Vec<bool>),
}

#[derive(Debug, Default)]
struct Column {
    valid: Vec<u8>,
    values: Values,
}

impl Column {
    fn fill_to(&mut self, rows: usize) {
        self.valid.resize(rows.div_ceil(8), 0);
        match &mut self.values {
            Values::Unknown => (),
            Values::Number(v) => v.resize(rows, f64::NAN),
            Values::Text(v) => v.resize_with(rows, String::new),
            Values::Bool(v) => v.resize(rows, false),
        }
    }

    fn insert(&mut self, row: usize, value: Value) -> Result<(), &'static str> {
        if value.is_null() {
            return Ok(());
        }
        if matches!(self.values, Values::Unknown) {
            self.values = match &value {
                Value::Number(_) => Values::Number(Vec::new()),
                Value::String(_) => Values::Text(Vec::new()),
                Value::Bool(_) => Values::Bool(Vec::new()),
                _ => return Err("expected a scalar property"),
            };
        }
        self.fill_to(row);
        match (&mut self.values, value) {
            (Values::Number(v), Value::Number(n)) => {
                let x = n.as_f64().ok_or("not a finite number")?;
                if (n.is_i64() || n.is_u64()) && x.abs() >= (1u64 << 53) as f64 {
                    return Err("use a string for integers outside the safe range");
                }
                v.push(x);
            }
            (Values::Text(v), Value::String(s)) => v.push(s),
            (Values::Bool(v), Value::Bool(b)) => v.push(b),
            _ => return Err("inconsistent column type"),
        }
        if row % 8 == 0 {
            self.valid.push(0);
        }
        self.valid[row / 8] |= 1 << (row % 8);
        Ok(())
    }

    fn present(&self, row: usize) -> bool {
        self.valid
            .get(row / 8)
            .is_some_and(|byte| byte & (1 << (row % 8)) != 0)
    }

    fn compare(&self, a: usize, b: usize, descending: bool) -> Ordering {
        let (has_a, has_b) = (self.present(a), self.present(b));
        if !(has_a && has_b) {
            return has_b.cmp(&has_a);
        }
        let order = match &self.values {
            Values::Unknown => Ordering::Equal,
            Values::Number(v) => v[a].partial_cmp(&v[b]).unwrap(),
            Values::Text(v) => v[a].cmp(&v[b]),
            Values::Bool(v) => v[a].cmp(&v[b]),
        };
        if descending {
            order.reverse()
        } else {
            order
        }
    }
}

#[derive(Debug)]
pub struct Dataset {
    /// Source EPSG (0 for tables without geometry). Stored geometry is always WGS84.
    pub epsg: u32,
    pub keys: Vec<String>,
    pub geometries: Vec<Geometry>,
    pub columns: Vec<String>,
    pub x_name: String,
    pub y_name: String,
    index: HashMap<String, usize>,
    data: Vec<Column>,
}

fn axes(
    columns: &[String],
    data: &[Column],
    allow_single: bool,
) -> Result<(String, String), String> {
    let numeric: Vec<_> = columns
        .iter()
        .zip(data)
        .filter(|(_, c)| matches!(c.values, Values::Number(_)))
        .map(|(name, _)| name.as_str())
        .collect();
    if allow_single && numeric.len() == 1 {
        return Ok((numeric[0].to_owned(), numeric[0].to_owned()));
    }
    if numeric.len() < 2 {
        return Err(if allow_single {
            "plots need at least one numeric column"
        } else {
            "plots need two numeric columns"
        }
        .into());
    }
    if numeric.contains(&"Litercy") && numeric.contains(&"Crm_prs") {
        Ok(("Litercy".to_owned(), "Crm_prs".to_owned()))
    } else {
        Ok((numeric[0].to_owned(), numeric[1].to_owned()))
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Snapshot {
    epsg: u32,
    keys: Vec<String>,
    columns: Vec<String>,
    types: Vec<String>,
    rows: Vec<Vec<Value>>,
    geometries: Vec<Geometry>,
}

impl Dataset {
    // Import typed CSV rows or persisted rows in their original order.
    // Geometry has already been normalized, so never reproject snapshots.
    pub(crate) fn from_rows(
        epsg: u32,
        columns: Vec<String>,
        rows: impl IntoIterator<Item = Result<(String, Geometry, Vec<Value>), String>>,
    ) -> Result<Self, String> {
        if epsg != 0 && !projection::supported(epsg) {
            return Err("Unsupported source projection".into());
        }
        if !(1..=256).contains(&columns.len())
            || columns
                .iter()
                .enumerate()
                .any(|(i, c)| !identifier(c) || columns[..i].contains(c))
        {
            return Err("Expected 1–256 unique, non-empty columns".into());
        }
        let mut keys = vec![];
        let mut index = HashMap::new();
        let mut geometries = vec![];
        let mut data: Vec<Column> = columns.iter().map(|_| Column::default()).collect();
        for (i, record) in rows.into_iter().enumerate() {
            let (key, mut g, values) = record?;
            if i >= 8_000_000 / columns.len() || values.len() != columns.len() {
                return Err(format!(
                    "Row {}: inconsistent fields or over 8 million cells",
                    i + 1
                ));
            }
            if !identifier(&key) || index.insert(key.clone(), i).is_some() {
                return Err(format!("Row {}: invalid or duplicate identifier", i + 1));
            }
            if values
                .iter()
                .filter_map(Value::as_str)
                .map(str::len)
                .sum::<usize>()
                > 4096
            {
                return Err(format!("Row {}: text exceeds 4096 bytes", i + 1));
            }
            if (epsg == 0) != matches!(g, Geometry::Empty) {
                return Err("Inconsistent geometry and CRS".into());
            }
            g.normalize(4326)?;
            geometries.push(g);
            keys.push(key);
            for (j, value) in values.into_iter().enumerate() {
                data[j]
                    .insert(i, value)
                    .map_err(|e| format!("Row {}, {}: {e}", i + 1, columns[j]))?;
            }
        }
        if keys.is_empty() {
            return Err("No rows".into());
        }
        for col in &mut data {
            col.fill_to(keys.len());
        }
        let (x_name, y_name) = axes(&columns, &data, true)?;
        Ok(Self {
            epsg,
            columns,
            keys,
            index,
            data,
            geometries,
            x_name,
            y_name,
        })
    }

    fn types(&self) -> Vec<&'static str> {
        self.data
            .iter()
            .map(|c| match c.values {
                Values::Number(_) => "number",
                Values::Text(_) => "text",
                Values::Bool(_) => "bool",
                Values::Unknown => "unknown",
            })
            .collect()
    }

    pub fn snapshot(&self) -> Value {
        let mut value = serde_json::json!({
            "epsg":self.epsg, "keys":self.keys, "columns":self.columns,
            "types":self.types(), "geometries":self.geometries,
        });
        value["rows"] = Value::Array(
            (0..self.keys.len())
                .map(|i| Value::Array((0..self.columns.len()).map(|j| self.cell(i, j)).collect()))
                .collect(),
        );
        value
    }

    pub fn from_snapshot(v: Value) -> Result<Self, String> {
        let Snapshot {
            epsg,
            keys,
            columns,
            types,
            rows,
            geometries,
        } = serde_json::from_value(v).map_err(|e| e.to_string())?;
        if keys.len() != rows.len()
            || geometries.len() != rows.len()
            || types.len() != columns.len()
        {
            return Err("Inconsistent dataset dimensions".into());
        }
        let records = keys
            .into_iter()
            .zip(geometries)
            .zip(rows)
            .map(|((k, g), v)| Ok((k, g, v)));
        let dataset = Self::from_rows(epsg, columns, records)?;
        if dataset.types() != types {
            return Err("Column type mismatch".into());
        }
        Ok(dataset)
    }

    pub fn from_geojson(bytes: &[u8]) -> Result<Self, String> {
        Self::with_projection(bytes, None)
    }

    pub(crate) fn with_projection(bytes: &[u8], supplied: Option<u32>) -> Result<Self, String> {
        let collection: Collection = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
        if collection.kind != "FeatureCollection" {
            return Err("expected a GeoJSON FeatureCollection".into());
        }
        // GeoJSON members may be in any order. Defer normalization until
        // the source CRS is known, preserving streaming attribute decoding.
        let source = match collection.crs {
            Some(crs) if crs["type"] == "name" => projection::named(
                crs["properties"]["name"]
                    .as_str()
                    .ok_or("Invalid named CRS")?,
            )?,
            Some(_) => return Err("Expected a named CRS".into()),
            None => supplied.unwrap_or(4326),
        };
        let mut ds = collection.features;
        for (i, g) in ds.geometries.iter_mut().enumerate() {
            g.normalize(source)
                .map_err(|e| format!("feature {}: {e}", i + 1))?;
        }
        ds.epsg = source;
        Ok(ds)
    }

    pub fn index(&self, key: &str) -> Option<usize> {
        self.index.get(key).copied()
    }

    pub fn numeric_names(&self) -> Vec<String> {
        self.columns
            .iter()
            .zip(&self.data)
            .filter(|(_, column)| matches!(column.values, Values::Number(_)))
            .map(|(name, _)| name.clone())
            .collect()
    }

    /// Analysis columns use NaN for unavailable values. The table returns JSON null.
    pub fn numeric(&self, name: &str) -> Vec<f64> {
        if let Some(col) = self.columns.iter().position(|n| n == name) {
            if let Values::Number(values) = &self.data[col].values {
                return values.clone();
            }
        }
        vec![f64::NAN; self.keys.len()]
    }

    pub fn cell(&self, row: usize, col: usize) -> Value {
        let Some(c) = self.data.get(col) else {
            return Value::Null;
        };
        if !c.present(row) {
            return Value::Null;
        }
        match &c.values {
            Values::Unknown => Value::Null,
            Values::Number(v) => Value::from(v[row]),
            Values::Text(v) => Value::from(v[row].as_str()),
            Values::Bool(v) => Value::from(v[row]),
        }
    }

    pub fn sorted(&self, col: usize, descending: bool) -> Vec<usize> {
        let mut order: Vec<_> = (0..self.keys.len()).collect();
        if let Some(c) = self.data.get(col) {
            order.sort_by(|&a, &b| c.compare(a, b, descending));
        }
        order
    }
}

// Stream a single feature at a time, so the 100k point workload doesn't need
// an additional full JSON tree or a second set of geometries.
fn read_features<'de, D: Deserializer<'de>>(d: D) -> Result<Dataset, D::Error> {
    struct Features;
    impl<'de> Visitor<'de> for Features {
        type Value = Dataset;

        fn expecting(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
            write!(f, "an array of GeoJSON features")
        }

        fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Dataset, A::Error> {
            let mut keys = Vec::new();
            let mut index = HashMap::new();
            let mut geometries = Vec::new();
            let mut fields: BTreeMap<String, Column> = BTreeMap::new();
            while let Some(f) = seq.next_element::<Feature>()? {
                let row = keys.len();
                let problem = |msg: &str| A::Error::custom(format!("feature {}: {msg}", row + 1));
                if f.kind != "Feature" {
                    return Err(problem("expected GeoJSON Feature"));
                }
                let props = f.properties.unwrap_or_default();
                let id = key(props.get("CODE_DE").or(f.id.as_ref()), row).map_err(problem)?;
                if index.insert(id.clone(), row).is_some() {
                    return Err(problem("duplicate row key"));
                }
                keys.push(id);
                geometries.push(f.geometry.into());
                for name in props.keys() {
                    if !identifier(name) {
                        return Err(problem("expected a nonempty column name (at most 128 bytes, no control characters)"));
                    }
                    if !fields.contains_key(name) {
                        fields.insert(name.clone(), Column::default());
                    }
                }
                // A late property can expand a sparse file into a dense table.
                if fields.len() > 256 || row + 1 > 8_000_000 / fields.len().max(1) {
                    return Err(problem("limit of 256 columns or 8 million cells exceeded"));
                }
                // Bound text even when a full page is requested in table sort order.
                if props
                    .values()
                    .filter_map(Value::as_str)
                    .map(str::len)
                    .sum::<usize>()
                    > 4096
                {
                    return Err(problem("text fields exceed 4096 bytes per row"));
                }
                for (name, value) in props {
                    fields
                        .get_mut(&name)
                        .unwrap()
                        .insert(row, value)
                        .map_err(|e| problem(&format!("{name}: {e}")))?;
                }
            }
            if keys.is_empty() {
                return Err(A::Error::custom("empty feature collection"));
            }
            let (columns, data): (Vec<_>, Vec<_>) = fields
                .into_iter()
                .map(|(name, mut column)| {
                    column.fill_to(keys.len());
                    (name, column)
                })
                .unzip();
            let (x_name, y_name) = axes(&columns, &data, false).map_err(A::Error::custom)?;
            Ok(Dataset {
                epsg: 4326,
                keys,
                index,
                geometries,
                columns,
                data,
                x_name,
                y_name,
            })
        }
    }
    d.deserialize_seq(Features)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn read(features: Vec<Value>) -> Result<Dataset, String> {
        let doc = json!({"type":"FeatureCollection","features":features});
        Dataset::from_geojson(&serde_json::to_vec(&doc).unwrap())
    }

    fn point(properties: Value) -> Value {
        json!({"type":"Feature","properties":properties,
            "geometry":{"type":"Point","coordinates":[-1.0,45.0]}})
    }

    #[test]
    fn guerry_keys_parts_and_sorted_rows() {
        let bytes = std::fs::read(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../assets/demo/Guerry.geojson"
        ))
        .unwrap();
        let d = Dataset::from_geojson(&bytes).unwrap();
        assert_eq!((d.keys.len(), d.columns.len()), (85, 26));
        let parts: usize = d
            .geometries
            .iter()
            .map(|g| match g {
                Geometry::Polygons(polygons) => polygons.len(),
                Geometry::Empty | Geometry::Point(_) => panic!("expected Guerry district"),
            })
            .sum();
        assert_eq!(parts, 125);
        assert_eq!(d.index("01"), Some(0));
        assert_eq!(d.index("1"), None);
        assert_eq!(d.index("89"), Some(84));
        assert_eq!((&*d.x_name, &*d.y_name), ("Litercy", "Crm_prs"));
        assert_eq!(d.numeric(&d.x_name)[0], 37.);
        assert_eq!(d.numeric(&d.y_name)[0], 28870.);
        let c = d.columns.iter().position(|s| s == "Litercy").unwrap();
        let ordered = d.sorted(c, false);
        let names: Vec<_> = ordered[..4].iter().map(|&i| d.keys[i].as_str()).collect();
        assert_eq!(names, ["19", "03", "18", "87"]);
        assert_eq!(d.keys[d.sorted(c, true)[0]], "55");
        let c = d.columns.iter().position(|s| s == "Dprtmnt").unwrap();
        assert_eq!(d.cell(0, c), "Ain");
    }

    #[test]
    fn nulls_sort_last_both_ways_and_keys_survive_sort() {
        let mut first = point(json!({"a": 0,"b":null}));
        first["id"] = json!(983);
        let d = read(vec![
            first,
            point(json!({"a":1,"b":7,"label":"B"})),
            point(json!({"b":1,"label":"A","extra":false})),
            point(json!({"a":1,"label":"A"})),
        ])
        .unwrap();
        assert_eq!(d.keys, ["983", "row:2", "row:3", "row:4"]);
        assert_eq!(d.columns, ["a", "b", "extra", "label"]);
        assert_eq!((&*d.x_name, &*d.y_name), ("a", "b"));
        assert_eq!(d.sorted(0, false), [0, 1, 3, 2]);
        assert_eq!(d.sorted(0, true), [1, 3, 0, 2]);
        assert_eq!(d.sorted(3, false), [2, 3, 1, 0]);
        assert_eq!(d.cell(0, 1), Value::Null);
        assert_eq!(d.cell(2, 2), false);
        assert_eq!(d.index("983"), Some(0));
        assert_eq!(d.numeric("a")[0], 0.);
        assert!(d.numeric("a")[2].is_nan() && d.numeric("b")[0].is_nan());
    }

    #[test]
    fn sparse_values_span_validity_bytes() {
        let d = read(
            (0..19)
                .map(|i| {
                    let mut f = point(json!({"x":i,"y":-i}));
                    if matches!(i, 7 | 8 | 16) {
                        f["properties"]["flag"] = json!(true);
                    }
                    f
                })
                .collect(),
        )
        .unwrap();
        assert_eq!(d.data[0].valid, [0x80, 0x01, 0x01]);
        assert_eq!(&d.sorted(0, true)[..3], [7, 8, 16]);
        assert!(d.cell(17, 0).is_null());
    }

    #[test]
    fn reject_ambiguous_rows_and_unusable_schemas() {
        let first = point(json!({"CODE_DE":"01","a":1,"b":2}));
        for extra in [
            first.clone(),
            point(json!({"CODE_DE":" "})),
            point(json!({"a":"1"})),
            point(json!({"c":[1,2]})),
            point(json!({"c":"x".repeat(4097)})),
            point(json!({"c":9007199254740993i64})),
        ] {
            assert!(read(vec![first.clone(), extra]).is_err());
        }
        assert!(read(Vec::new()).is_err());
        assert!(read(vec![point(json!({"a":1}))]).is_err());
        let doc = json!({"type":"FeatureCollection","features":[first],
            "crs":{"type":"name","properties":{"name":"EPSG:9999"}}});
        assert!(Dataset::from_geojson(&serde_json::to_vec(&doc).unwrap()).is_err());
    }

    #[test]
    fn metadata_after_features_and_snapshot_validation() {
        let raw=br#"{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[261845.706243938,6250564.349543124]},"properties":{"CODE_DE":"01","a":5,"b":-2,"c":null,"flag":true}}],"crs":{"type":"name","properties":{"name":"EPSG:3857"}}}"#;
        let ds = Dataset::from_geojson(raw).unwrap();
        assert_eq!(ds.epsg, 3857);
        let Geometry::Point([x, y]) = ds.geometries[0] else {
            panic!()
        };
        assert!((x - 2.3522).abs() < 1e-8 && (y - 48.8566).abs() < 1e-8);
        let snap = ds.snapshot();
        let decoded = serde_json::from_slice(&serde_json::to_vec(&snap).unwrap()).unwrap();
        assert_eq!(Dataset::from_snapshot(decoded).unwrap().snapshot(), snap);
        for (path, v) in [
            ("/epsg", json!(0)),
            ("/epsg", json!(22222)),
            ("/types/0", json!("number")),
            ("/columns/1", json!("CODE_DE")),
            ("/keys/0", json!("")),
            ("/geometries/0/Point/0", json!(268.)),
            ("/rows/0", json!([])),
            ("/geometries", json!([])),
        ] {
            let mut invalid = snap.clone();
            *invalid.pointer_mut(path).unwrap() = v;
            assert!(Dataset::from_snapshot(invalid).is_err(), "{path}");
        }
    }

    #[test]
    fn polygon_holes_and_invalid_geometry() {
        let mut f = point(json!({"a":1,"b":2}));
        f["geometry"] = json!({"type":"Polygon","coordinates":[
            [[0,0],[4,0],[4,4],[0,4],[0,0]], [[1,1],[1,2],[2,1],[1,1]]
        ]});
        let d = read(vec![f.clone()]).unwrap();
        assert!(matches!(&d.geometries[0], Geometry::Polygons(v) if v[0].len()==2));
        for g in [
            json!({"type":"Point","coordinates":[181,0]}),
            json!({"type":"Point","coordinates":[0,90]}),
            json!({"type":"MultiPolygon","coordinates":[]}),
            json!({"type":"Polygon","coordinates":[[[0,0],[1,1],[0,1],[1,0]]]}),
            json!({"type":"Polygon","coordinates":[[[0,0],[1,1],[2,2],[0,0]]]}),
            json!({"type":"LineString","coordinates":[[0,1],[0,2]]}),
        ] {
            f["geometry"] = g;
            assert!(read(vec![f.clone()]).is_err());
        }
    }
}
