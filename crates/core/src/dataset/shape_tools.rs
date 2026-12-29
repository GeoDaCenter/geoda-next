//! Tools > Shape (GeoDa Volume 1, §§2.3.1–2.3.2). Keep source keys and
//! attributes intact. New geometries are always stored in normalized WGS84.
use super::{arrow, Dataset, Geometry};
use crate::{
    model::Data,
    projection::{longitude_latitude, working_xy},
};
use arrow_array::RecordBatch;
use serde::Deserialize;
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase", deny_unknown_fields)]
pub enum Shape {
    Derived {
        method: String,
        epsg: u32,
    },
    Points {
        x: String,
        y: String,
        epsg: u32,
        #[serde(default)]
        skip_missing: bool,
    },
    Grid {
        rows: usize,
        columns: usize,
        layer: Option<usize>,
        bounds: Option<[f64; 4]>,
        epsg: Option<u32>,
    },
}

/// Stateless Tools > Shape > Create Grid. No project or active layer is required.
pub fn standalone_grid(spec: serde_json::Value) -> Result<serde_json::Value, String> {
    let shape: Shape = serde_json::from_value(spec["shape"].clone()).map_err(|e| e.to_string())?;
    let Shape::Grid {
        rows,
        columns,
        layer: None,
        bounds: Some(bounds),
        epsg: Some(source),
    } = shape
    else {
        return Err("Choose manual bounds or a grid definition".into());
    };
    let epsg = serde_json::from_value(spec["epsg"].clone()).map_err(|_| "Invalid EPSG")?;
    if !crate::projection::supported(source) || !crate::projection::supported(epsg) {
        return Err("Choose a supported output CRS".into());
    }
    let ds = grid(rows, columns, bounds, source)?;
    if let Some(name) = spec["name"].as_str() {
        let data = Data::new(name.to_owned(), ds)?;
        let bytes = data.export_project(name.to_owned(), false, epsg)?;
        return String::from_utf8(bytes)
            .map(serde_json::Value::String)
            .map_err(|e| e.to_string());
    }
    Shape::encode_output(&ds, epsg)
}

impl Shape {
    /// Generate a detached file without activating or adding a project layer.
    /// Output coordinates are explicitly projected, unlike the WGS84 geometry
    /// used by a project snapshot.
    pub(crate) fn output(self, source: &Data, epsg: u32) -> Result<serde_json::Value, String> {
        if !crate::projection::supported(epsg) {
            return Err("Choose a supported output CRS".into());
        }
        let data = self.build(source, "Output".into())?;
        Self::encode_output(data.table.dataset(), epsg)
    }

    fn encode_output(ds: &Dataset, epsg: u32) -> Result<serde_json::Value, String> {
        let mut geometry = Vec::with_capacity(ds.keys.len());
        for item in &ds.geometries {
            let coordinates = match item {
                Geometry::Point(xy) => serde_json::json!(working_xy(epsg, *xy, true)?),
                Geometry::Polygons(parts) if parts.len() == 1 && parts[0].len() == 1 => {
                    let mut ring = parts[0][0]
                        .iter()
                        .map(|xy| working_xy(epsg, *xy, true))
                        .collect::<Result<Vec<_>, _>>()?;
                    // GeoJSON exterior rings are counterclockwise. The Shapefile
                    // writer applies the ESRI winding rule when encoding a ZIP.
                    ring.reverse();
                    serde_json::json!([ring])
                }
                _ => return Err("Expected a point or a single polygon ring".into()),
            };
            geometry.push(coordinates);
        }
        let mut output = serde_json::json!({
            "columns": ds.columns, "keys": ds.keys, "types": ds.types(), "epsg": epsg
        });
        output["coordinates"] = serde_json::Value::Array(geometry);
        output["rows"] = serde_json::Value::Array(
            (0..ds.keys.len())
                .map(|i| {
                    serde_json::Value::Array((0..ds.columns.len()).map(|j| ds.cell(i, j)).collect())
                })
                .collect(),
        );
        Ok(output)
    }

    pub(crate) fn build(self, source: &Data, name: String) -> Result<Data, String> {
        match self {
            Self::Derived { method, epsg } => {
                let ds = source.table.dataset();
                let geometries = super::planar_geometry::derive(ds, &method, epsg)?;
                let mut data = Data::new(name, ds.replace_geometry(epsg, geometries)?)?;
                if method == "mean" {
                    // Keep thematic fills. Only initialize the outline on creation.
                    data.mean_centers = true;
                    data.restore_point_border();
                }
                let selected: Vec<_> = source
                    .table
                    .store
                    .bits()
                    .iter()
                    .enumerate()
                    .filter_map(|(i, &bit)| (bit != 0).then_some(i))
                    .collect();
                data.table
                    .store
                    .restore(&selected)
                    .map_err(|e| e.to_string())?;
                data.plot.set_selection(data.table.store.bits());
                Ok(data)
            }
            Self::Points {
                x,
                y,
                epsg,
                skip_missing,
            } => {
                let ds = source.table.dataset();
                let points = ds.points_from_table(&x, &y, epsg, skip_missing)?;
                let mut selected = vec![];
                for (i, key) in points.keys.iter().enumerate() {
                    if source.table.store.bits()[ds.index(key).ok_or("Missing source key")?] != 0 {
                        selected.push(i);
                    }
                }
                let mut data = Data::new(name, points)?;
                data.table
                    .store
                    .restore(&selected)
                    .map_err(|e| e.to_string())?;
                data.plot.set_selection(data.table.store.bits());
                Ok(data)
            }
            Self::Grid {
                rows,
                columns,
                layer,
                bounds,
                epsg,
            } => {
                // Keeping the old default makes existing projects and recipes
                // independent of the source file's original CRS.
                let epsg = epsg.unwrap_or(4326);
                if !crate::projection::supported(epsg) {
                    return Err("Unsupported grid CRS".into());
                }
                let bbox = match (layer, bounds) {
                    (Some(i), None) => {
                        let layer = source.layers.get(i).ok_or("Unknown grid layer")?;
                        extent(
                            layer.data.as_deref().unwrap_or(source).table.dataset(),
                            epsg,
                        )?
                    }
                    (None, Some(b)) => b,
                    _ => return Err("Choose a layer or manual bounds".into()),
                };
                Data::new(name, grid(rows, columns, bbox, epsg)?)
            }
        }
    }
}

impl Dataset {
    fn points_from_table(
        &self,
        x: &str,
        y: &str,
        epsg: u32,
        skip: bool,
    ) -> Result<Dataset, String> {
        if x == y {
            return Err("Choose two distinct numeric coordinates".into());
        }
        let xs = self.numeric_buffer(x).ok_or("Choose a numeric X field")?;
        let ys = self.numeric_buffer(y).ok_or("Choose a numeric Y field")?;
        let mut geometries = Vec::with_capacity(self.keys.len());
        let mut kept = Vec::with_capacity(self.keys.len());
        for (i, (&a, &b)) in xs.iter().zip(ys.iter()).enumerate() {
            if a.is_nan() || b.is_nan() {
                if skip {
                    continue;
                }
                return Err(format!("Row {} ({}): missing coordinate. Check Skip missing coordinates to omit incomplete pairs.",i+1,self.keys[i]));
            }
            let p = longitude_latitude(epsg, [a, b])
                .map_err(|e| format!("Row {} ({}): {e}", i + 1, self.keys[i]))?;
            geometries.push(Geometry::Point(p));
            kept.push(i);
        }
        if kept.is_empty() {
            return Err("No complete coordinate pairs".into());
        }
        if kept.len() != self.keys.len() {
            let rows = kept.into_iter().zip(geometries).map(|(i, geometry)| {
                let values = (0..self.columns.len()).map(|j| self.cell(i, j)).collect();
                Ok((self.keys[i].clone(), geometry, values))
            });
            let mut dataset = Dataset::from_rows(epsg, self.columns.clone(), rows)?;
            dataset.formats = self.formats.clone();
            dataset.source_order = self.source_order;
            dataset.validate_formats()?;
            return Ok(dataset);
        }
        self.replace_geometry(epsg, geometries)
    }
    fn replace_geometry(&self, epsg: u32, geometries: Vec<Geometry>) -> Result<Dataset, String> {
        // No filtering: only WKB is new. The Arrow ID and all attributes
        // reference the same immutable buffers as the original table.
        let mut arrays = self.batch.columns().to_vec();
        *arrays.last_mut().ok_or("Missing geometry column")? = Arc::new(arrow::wkb(&geometries)?);
        let batch = RecordBatch::try_new(self.batch.schema(), arrays).map_err(|e| e.to_string())?;
        Ok(Dataset {
            epsg,
            geometries,
            batch,
            formats: self.formats.clone(),
            source_order: self.source_order,
            index: self.index.clone(),
            keys: self.keys.clone(),
            columns: self.columns.clone(),
            x_name: self.x_name.clone(),
            y_name: self.y_name.clone(),
        })
    }
}

pub(crate) fn extent(source: &Dataset, epsg: u32) -> Result<[f64; 4], String> {
    let mut b = [
        f64::INFINITY,
        f64::INFINITY,
        f64::NEG_INFINITY,
        f64::NEG_INFINITY,
    ];
    let mut add = |xy: &[f64; 2]| -> Result<(), String> {
        let p = working_xy(epsg, *xy, true)?;
        for i in 0..2 {
            b[i] = b[i].min(p[i]);
            b[i + 2] = b[i + 2].max(p[i]);
        }
        Ok(())
    };
    for geometry in &source.geometries {
        match geometry {
            Geometry::Point(p) => add(p)?,
            Geometry::Polygons(parts) => parts.iter().flatten().flatten().try_for_each(&mut add)?,
            Geometry::Empty => return Err("This table has no spatial extent".into()),
        }
    }
    Ok(b)
}

fn grid(
    rows: usize,
    cols: usize,
    [west, south, east, north]: [f64; 4],
    epsg: u32,
) -> Result<Dataset, String> {
    if !(west < east && south < north) {
        return Err("Grid bounds require lower-left and upper-right corners".into());
    }
    longitude_latitude(epsg, [west, south])?;
    longitude_latitude(epsg, [east, north])?;
    // Bound the combined polygon, Arrow, render and project allocations.
    let n = rows
        .checked_mul(cols)
        .filter(|&n| (1..=250_000).contains(&n))
        .ok_or("Choose 1 to 250,000 grid cells")?;
    // GeoDa CreateGridDlg::CreateGrid walks rows from north to south, west
    // to east, and closes each clockwise ring at its north-west corner.
    let edges = |lo: f64, hi: f64, steps: usize| {
        let delta = (hi - lo) / steps as f64;
        let mut axis = vec![lo; steps + 1];
        for i in 1..steps {
            axis[i] = axis[i - 1] + delta;
        }
        axis[steps] = hi;
        axis
    };
    let x = edges(west, east, cols);
    let y = edges(south, north, rows);
    if x.windows(2).chain(y.windows(2)).any(|p| p[0] >= p[1]) {
        return Err("Grid cells are too small to distinguish at this precision".into());
    }
    // Interpolate in source units. Normalize each shared grid vertex once.
    let mut nodes = Vec::with_capacity(x.len() * y.len());
    for &northing in &y {
        for &easting in &x {
            nodes.push(longitude_latitude(epsg, [easting, northing])?);
        }
    }
    let point = |col: usize, row: usize| nodes[row * (cols + 1) + col];
    let cells = (0..n).map(|i| {
        let row = rows - i / cols;
        let col = i % cols;
        let ring = vec![
            point(col, row),
            point(col + 1, row),
            point(col + 1, row - 1),
            point(col, row - 1),
            point(col, row),
        ];
        Ok((
            (i + 1).to_string(),
            Geometry::Polygons(vec![vec![ring]]),
            vec![(i + 1).into(), (i / cols + 1).into(), (col + 1).into()],
        ))
    });
    Dataset::from_rows(
        epsg,
        vec!["POLY_ID".into(), "ROW".into(), "COL".into()],
        cells,
    )
}
