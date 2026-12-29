//! Host-independent GeoJSON import. Row slots are immutable in source order.
//! Sorting creates a permutation for the table, never a second copy of the data.
use crate::projection;
use serde::{
    de::{Error, SeqAccess, Visitor},
    Deserialize, Deserializer,
};
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap},
    fmt,
};

mod arrow;
pub mod geoarrow;
pub(crate) mod planar_geometry;
pub(crate) mod statistical_maps;
pub mod shape_tools;
pub mod column_edits;
pub mod history;

// Compatibility for consumers of the original public module paths.
#[doc(hidden)]
pub use self::{
    column_edits as variable17,
    shape_tools as shape17,
};

// Oaxaca has 411 attributes. Retain the independent cell and row-text budgets.
pub const MAX_COLUMNS: usize = 512;

type Position = [f64; 2];
type Polygon = Vec<Vec<Position>>;

#[derive(Clone, Debug, serde::Serialize, Deserialize)]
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
    features: Parsed,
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
    batch: arrow_array::RecordBatch,
    pub(crate) source_order: bool,
    formats: BTreeMap<String, column_edits::Format>,
}

// Projection metadata can arrive after the features; encode WKB once,
// only after the whole collection has been validated and normalized.
struct Parsed {
    columns: Vec<String>,
    data: Vec<Column>,
    index: HashMap<String, usize>,
    keys: Vec<String>,
    geometries: Vec<Geometry>,
}

fn axes(
    columns: &[String],
    data: &[Column],
) -> Result<(String, String), String> {
    let numeric: Vec<_> = columns
        .iter()
        .zip(data)
        .filter(|(_, c)| matches!(c.values, Values::Number(_)))
        .map(|(name, _)| name.as_str())
        .collect();
    if numeric.len() == 1 {
        return Ok((numeric[0].to_owned(), numeric[0].to_owned()));
    }
    if numeric.is_empty() {
        return Err("plots need at least one numeric column".into());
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
    #[serde(default)]
    source_order: bool,
    #[serde(default)]
    formats: BTreeMap<String, column_edits::Format>,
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
        if !(1..=MAX_COLUMNS).contains(&columns.len())
            || columns
                .iter()
                .enumerate()
                .any(|(i, c)| !identifier(c) || columns[..i].contains(c))
        {
            return Err(format!(
                "Expected 1–{MAX_COLUMNS} unique, non-empty columns"
            ));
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
        Self::freeze(
            epsg,
            Parsed {
                columns,
                data,
                keys,
                geometries,
                index,
            },
        )
    }

    fn freeze(epsg: u32, parsed: Parsed) -> Result<Self, String> {
        let Parsed {
            columns,
            data,
            keys,
            geometries,
            index,
        } = parsed;
        let (x_name, y_name) = axes(&columns, &data)?;
        let batch = arrow::freeze(&keys, &columns, data, &geometries)?;
        Ok(Self {
            epsg,
            columns,
            keys,
            index,
            batch,
            formats: BTreeMap::new(),
            source_order: false,
            geometries,
            x_name,
            y_name,
        })
    }

    /// Apply a group of columns to one immutable table snapshot. Validate
    /// the permutation once for all fields. None means trusted Rust scores.
    pub(crate) fn append_fields(
        &mut self,
        keys: Option<Vec<String>>,
        fields: Vec<(String, Vec<Value>)>,
    ) -> Result<(), String> {
        self.append_fields_checked(keys, fields, |_| Ok(()))
    }

    fn result_order(&self, keys: &[String]) -> Result<Vec<usize>, String> {
        let n = self.keys.len();
        if keys.len() != n {
            return Err("Expected one result per source row".into());
        }
        let mut seen = vec![false; n];
        let mut order = Vec::with_capacity(n);
        for key in keys {
            let slot = self.index(key).ok_or("Unknown result key")?;
            if std::mem::replace(&mut seen[slot], true) {
                return Err("Repeated result key".into());
            }
            order.push(slot);
        }
        Ok(order)
    }

    fn keyed_values(&self, order: Option<&[usize]>, values: Vec<Value>) -> Result<Vec<Value>, String> {
        let n = self.keys.len();
        if values.len() != n {
            return Err("Expected one result per source row".into());
        }
        let Some(order) = order else { return Ok(values); };
        let mut ordered = vec![Value::Null; n];
        for (&slot, value) in order.iter().zip(values) {
            ordered[slot] = value;
        }
        Ok(ordered)
    }

    /// Keep validation of derived metadata in the same savepoint as its columns.
    pub(crate) fn append_fields_checked(
        &mut self,
        keys: Option<Vec<String>>,
        fields: Vec<(String, Vec<Value>)>,
        validate: impl FnOnce(&Self) -> Result<(), String>,
    ) -> Result<(), String> {
        let n = self.keys.len();
        if fields.is_empty()
            || self.columns.len() + fields.len() > MAX_COLUMNS
            || n > 8_000_000 / (self.columns.len() + fields.len())
        {
            return Err("Field exceeds table limits".into());
        }
        let order = keys.as_deref().map(|keys| self.result_order(keys)).transpose()?;
        // Cloning a RecordBatch shares its immutable Arrow buffers.
        let before = self.batch.clone();
        let count = self.columns.len();
        let result = fields
            .into_iter()
            .try_for_each(|(name, values)| self.append_column(name, order.as_deref(), values))
            .and_then(|()| validate(self));
        if result.is_err() {
            self.batch = before;
            self.columns.truncate(count);
        }
        result
    }

    fn append_column(
        &mut self,
        field: String,
        order: Option<&[usize]>,
        values: Vec<Value>,
    ) -> Result<(), String> {
        let n = self.keys.len();
        let schema = self.batch.schema();
        if !identifier(&field)
            || field.trim() != field
            || field.eq_ignore_ascii_case("__geoda_ids")
            || schema
                .fields()
                .iter()
                .any(|f| f.name().eq_ignore_ascii_case(&field))
            || self.columns.iter().any(|c| c.eq_ignore_ascii_case(&field))
        {
            return Err("Choose a unique non-reserved field name".into());
        }
        let ordered = self.keyed_values(order, values)?;
        let mut data = Column::default();
        for (i, value) in ordered.into_iter().enumerate() {
            if let Some(s) = value.as_str() {
                let bytes: usize = self
                    .batch
                    .columns()
                    .iter()
                    .filter_map(|a| a.as_any().downcast_ref::<arrow_array::StringArray>())
                    .skip(1)
                    .map(|a| a.value(i).len())
                    .sum();
                if bytes + s.len() > 4096 {
                    return Err("Row text exceeds 4096 bytes".into());
                }
            }
            data.insert(i, value)?;
        }
        data.fill_to(n);
        let array = data.freeze(n)?;
        let mut fields = schema.fields().to_vec();
        let mut arrays = self.batch.columns().to_vec();
        let col = self.columns.len() + 1;
        let info = arrow_schema::Field::new(&field, array.data_type().clone(), true)
            .with_metadata(HashMap::from([("geoda:source".into(), field.clone())]));
        fields.insert(col, std::sync::Arc::new(info));
        arrays.insert(col, array);
        let schema = arrow_schema::Schema::new_with_metadata(fields, schema.metadata().clone());
        self.batch = arrow_array::RecordBatch::try_new(std::sync::Arc::new(schema), arrays)
            .map_err(|e| e.to_string())?;
        self.columns.push(field);
        Ok(())
    }

    /// Scores were computed by Rust on this dataset, already in source order.
    /// Stage new columns by sharing the original Arrow buffers and roll back
    /// the entire edit on a name collision or cell-budget failure.
    pub(crate) fn append_components(
        &mut self,
        names: Vec<String>,
        scores: Vec<Vec<f64>>,
    ) -> Result<(), String> {
        if names.is_empty() || names.len() > scores.len() {
            return Err("Invalid component count".into());
        }
        let fields = names
            .into_iter()
            .zip(scores)
            .map(|(name, col)| (name, col.into_iter().map(Value::from).collect()))
            .collect();
        self.append_fields(None, fields)
    }

    /// Preserve logical dates, clocks and display precision when exporting a
    /// standalone copy. Physical Arrow types alone cannot distinguish these.
    pub(crate) fn copy_formats(&mut self, source: &Dataset) -> Result<(), String> {
        if self.columns != source.columns {
            return Err("Field order changed in project copy".into());
        }
        self.formats = source.formats.clone();
        self.validate_formats()
    }

    pub fn snapshot(&self) -> Value {
        let mut value = serde_json::json!({
            "epsg":self.epsg, "keys":self.keys, "columns":self.columns,
            "types":self.types(), "geometries":self.geometries,
        });
        if self.source_order {
            value["source_order"] = Value::Bool(true);
        }
        if !self.formats.is_empty() {
            value["formats"] = serde_json::json!(self.formats);
        }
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
            formats,
            source_order,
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
        let mut dataset = Self::from_rows(epsg, columns, records)?;
        dataset.formats = formats;
        dataset.source_order = source_order;
        dataset.validate_formats()?;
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
        // Administrative WFS and other GeoJSON layers often contain only
        // textual codes. Keep their spelling and feature keys intact. Add a
        // one-based numeric row index for the initial axes only when needed.
        if !ds.data.iter().any(|c| matches!(c.values, Values::Number(_))) {
            let n = ds.keys.len();
            if ds.columns.len() >= MAX_COLUMNS || n > 8_000_000 / (ds.columns.len() + 1) {
                return Err("No room for a numeric GeoJSON row index".into());
            }
            let mut name = "GDA_ROW".to_owned();
            let mut suffix = 1;
            while ds.columns.iter().any(|c| c.eq_ignore_ascii_case(&name)) {
                name = format!("GDA_ROW_{suffix}");
                suffix += 1;
            }
            let mut index = Column::default();
            for i in 0..n {
                index.insert(i, Value::from(i + 1))?;
            }
            ds.columns.push(name);
            ds.data.push(index);
        }
        Self::freeze(source, ds)
    }

    pub fn index(&self, key: &str) -> Option<usize> {
        self.index.get(key).copied()
    }
}

// Stream a single feature at a time, so the 100k point workload doesn't need
// an additional full JSON tree or a second set of geometries.
fn read_features<'de, D: Deserializer<'de>>(d: D) -> Result<Parsed, D::Error> {
    struct Features;
    impl<'de> Visitor<'de> for Features {
        type Value = Parsed;

        fn expecting(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
            write!(f, "an array of GeoJSON features")
        }

        fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Parsed, A::Error> {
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
                if fields.len() > MAX_COLUMNS || row + 1 > 8_000_000 / fields.len().max(1) {
                    return Err(problem("limit of 512 columns or 8 million cells exceeded"));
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
            Ok(Parsed {
                keys,
                index,
                geometries,
                columns,
                data,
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
        assert_eq!(
            d.arrow_batch().column(1).nulls().unwrap().validity(),
            [0x80, 0x01, 0x01]
        );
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

        let doc = json!({"type":"FeatureCollection","features":[first],
            "crs":{"type":"name","properties":{"name":"EPSG:9999"}}});
        assert!(Dataset::from_geojson(&serde_json::to_vec(&doc).unwrap()).is_err());
    }

    #[test]
    fn geojson_text_and_single_numeric_axes() {
        let one = read(vec![point(json!({"a":1}))]).unwrap();
        assert_eq!(one.columns, ["a"]);
        assert_eq!(one.x_name, one.y_name);
        let ds = read(vec![
            point(json!({"code":"001","gda_row":"keep"})),
            point(json!({"code":"002","gda_row":"also keep"})),
        ]).unwrap();
        assert_eq!(ds.columns, ["code", "gda_row", "GDA_ROW_1"]);
        assert_eq!(ds.cell(0, 0), "001");
        assert_eq!(ds.x_name, "GDA_ROW_1");
        assert_eq!(ds.numeric(&ds.y_name), [1., 2.]);
        let empty = read(vec![point(json!({}))]).unwrap();
        assert_eq!(empty.columns, ["GDA_ROW"]);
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
