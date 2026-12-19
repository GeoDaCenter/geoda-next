//! Immutable Arrow snapshot shared by the table, plots and IPC exporter.
//! Geometry is normalized to lon/lat before encoding. The decoded vectors
//! remain available to legacy polygon renderers and contiguity builders.
use super::{Column, Dataset, Geometry, Polygon, Values};
use arrow_array::{
    builder::BinaryBuilder, Array, ArrayRef, BinaryArray, BooleanArray, Float64Array, NullArray,
    RecordBatch, StringArray,
};
use arrow_buffer::{BooleanBuffer, NullBuffer, ScalarBuffer};
use arrow_ipc::writer::StreamWriter;
use arrow_schema::{DataType, Field, Schema};
use std::{cmp::Ordering, collections::HashMap, sync::Arc};

impl Column {
    pub(super) fn freeze(self, n: usize) -> Result<ArrayRef, String> {
        let nulls = NullBuffer::new(BooleanBuffer::new(self.valid.into(), 0, n));
        let nulls = (nulls.null_count() > 0).then_some(nulls);
        Ok(match self.values {
            Values::Unknown => Arc::new(NullArray::new(n)),
            Values::Number(v) => Arc::new(Float64Array::new(v.into(), nulls)),
            Values::Bool(v) => Arc::new(BooleanArray::new(BooleanBuffer::from(v), nulls)),
            Values::Text(v) => {
                let mut bytes = Vec::new();
                let mut offsets = Vec::with_capacity(n + 1);
                offsets.push(0i32);
                for s in v {
                    bytes.extend_from_slice(s.as_bytes());
                    offsets.push(
                        i32::try_from(bytes.len())
                            .map_err(|_| "Text column exceeds Arrow UTF-8 limit")?,
                    );
                }
                Arc::new(StringArray::new(
                    arrow_buffer::OffsetBuffer::new(offsets.into()),
                    bytes.into(),
                    nulls,
                ))
            }
        })
    }
}

// All WKB values are little-endian ISO 2D geometries.
fn header(out: &mut Vec<u8>, kind: u32) {
    out.push(1);
    out.extend_from_slice(&kind.to_le_bytes());
}

fn position(out: &mut Vec<u8>, p: &[f64; 2]) {
    for v in p {
        out.extend_from_slice(&v.to_le_bytes());
    }
}

fn polygon(out: &mut Vec<u8>, part: &Polygon) {
    header(out, 3);
    out.extend_from_slice(&(part.len() as u32).to_le_bytes());
    for ring in part {
        out.extend_from_slice(&(ring.len() as u32).to_le_bytes());
        for p in ring {
            position(out, p);
        }
    }
}

pub(super) fn wkb(geometries: &[Geometry]) -> Result<BinaryArray, String> {
    let mut builder = BinaryBuilder::new();
    let mut bytes = vec![];
    let mut total = 0usize;
    for g in geometries {
        bytes.clear();
        match g {
            Geometry::Empty => {
                builder.append_null();
                continue;
            }
            Geometry::Point(p) => {
                header(&mut bytes, 1);
                position(&mut bytes, p);
            }
            Geometry::Polygons(parts) => {
                if parts.len() != 1 {
                    header(&mut bytes, 6);
                    bytes.extend_from_slice(&(parts.len() as u32).to_le_bytes());
                }
                for part in parts {
                    polygon(&mut bytes, part);
                }
            }
        }
        total += bytes.len();
        if total > i32::MAX as usize {
            return Err("Geometry exceeds Arrow WKB limit".into());
        }
        builder.append_value(&bytes);
    }
    Ok(builder.finish())
}

pub(super) fn freeze(
    keys: &[String],
    columns: &[String],
    data: Vec<Column>,
    geometries: &[Geometry],
) -> Result<RecordBatch, String> {
    let mut fields = vec![Field::new("__geoda_id", DataType::Utf8, false)];
    let mut arrays: Vec<ArrayRef> = vec![Arc::new(StringArray::from_iter_values(keys))];
    for (name, column) in columns.iter().zip(data) {
        let values = column.freeze(keys.len())?;
        // SQL identifiers are case-insensitive. Preserve the original name
        // in metadata if it collides with a reserved or prior column.
        let mut sql_name = name.clone();
        while sql_name.eq_ignore_ascii_case("geometry")
            || sql_name.eq_ignore_ascii_case("__geoda_ids")
            || fields
                .iter()
                .any(|f| f.name().eq_ignore_ascii_case(&sql_name))
        {
            sql_name.insert(0, '_');
        }
        let field = Field::new(sql_name, values.data_type().clone(), true)
            .with_metadata(HashMap::from([("geoda:source".into(), name.clone())]));
        fields.push(field);
        arrays.push(values);
    }
    fields.push(
        Field::new("geometry", DataType::Binary, true).with_metadata(HashMap::from([
            ("ARROW:extension:name".into(), "geoarrow.wkb".into()),
            (
                "ARROW:extension:metadata".into(),
                r#"{"crs_type":"authority_code","crs":"OGC:CRS84"}"#.into(),
            ),
        ])),
    );
    arrays.push(Arc::new(wkb(geometries)?));
    RecordBatch::try_new(Arc::new(Schema::new(fields)), arrays).map_err(|e| e.to_string())
}

impl Dataset {
    pub fn arrow_batch(&self) -> &RecordBatch {
        &self.batch
    }

    /// Includes null positions as NaN, matching numeric(). Clone increments
    /// the buffer's reference count, including across workspace replacement.
    pub fn numeric_buffer(&self, name: &str) -> Option<ScalarBuffer<f64>> {
        let col = self.columns.iter().position(|n| n == name)?;
        let values = self
            .batch
            .column(col + 1)
            .as_any()
            .downcast_ref::<Float64Array>()?;
        Some(values.values().clone())
    }

    /// Bound the transient encoder buffer, including the payload of variable
    /// width fields. Keep a single oversized geometry intact even if it alone
    /// exceeds the target. The immutable source array remains shared.
    pub fn arrow_batch_len(&self, offset: usize) -> Result<usize, String> {
        const MAX_ROWS: usize = 8192;
        const TARGET: usize = 2 * 1024 * 1024;
        let total = self.batch.num_rows();
        if offset >= total {
            return Err("Arrow batch starts outside the layer".into());
        }
        let mut rows = (total - offset).min(MAX_ROWS);
        while rows > 1 {
            // Fixed-width values or offsets, including a byte for validity.
            let mut bytes = rows
                .saturating_mul(self.batch.num_columns())
                .saturating_mul(9);
            for c in self.batch.columns() {
                let offsets = match c.data_type() {
                    DataType::Utf8 => c
                        .as_any()
                        .downcast_ref::<StringArray>()
                        .unwrap()
                        .value_offsets(),
                    DataType::Binary => c
                        .as_any()
                        .downcast_ref::<BinaryArray>()
                        .unwrap()
                        .value_offsets(),
                    _ => continue,
                };
                bytes = bytes.saturating_add((offsets[offset + rows] - offsets[offset]) as usize);
            }
            if bytes <= TARGET {
                break;
            }
            rows /= 2;
        }
        Ok(rows)
    }

    /// Native nanoarrow reads one stream containing many record batches.
    pub fn write_arrow_batches<W: std::io::Write>(&self, output: W) -> Result<usize, String> {
        let mut writer = StreamWriter::try_new(output, self.batch.schema().as_ref())
            .map_err(|e| e.to_string())?;
        let mut offset = 0;
        let mut batches = 0;
        while offset < self.batch.num_rows() {
            let rows = self.arrow_batch_len(offset)?;
            writer
                .write(&self.batch.slice(offset, rows))
                .map_err(|e| e.to_string())?;
            offset += rows;
            batches += 1;
        }
        writer.finish().map_err(|e| e.to_string())?;
        Ok(batches)
    }

    /// One independent IPC stream per Worker transfer. The first four bytes
    /// carry the row count, consumed by the Rust Worker before transfer.
    pub fn arrow_ipc_page(&self, offset: usize) -> Result<Vec<u8>, String> {
        let rows = self.arrow_batch_len(offset)?;
        let mut writer = StreamWriter::try_new(
            (rows as u32).to_le_bytes().to_vec(),
            self.batch.schema().as_ref(),
        )
        .map_err(|e| e.to_string())?;
        writer
            .write(&self.batch.slice(offset, rows))
            .map_err(|e| e.to_string())?;
        writer.into_inner().map_err(|e| e.to_string())
    }

    pub fn arrow_ipc(&self) -> Result<Vec<u8>, String> {
        let mut writer = StreamWriter::try_new(Vec::new(), self.batch.schema().as_ref())
            .map_err(|e| e.to_string())?;
        writer.write(&self.batch).map_err(|e| e.to_string())?;
        writer.into_inner().map_err(|e| e.to_string())
    }

    pub(super) fn types(&self) -> Vec<&'static str> {
        self.attributes()
            .iter()
            .map(|c| match c.data_type() {
                DataType::Float64 => "number",
                DataType::Utf8 => "text",
                DataType::Boolean => "bool",
                DataType::Null => "unknown",
                _ => unreachable!(),
            })
            .collect()
    }

    fn attributes(&self) -> &[ArrayRef] {
        &self.batch.columns()[1..1 + self.columns.len()]
    }
    pub fn numeric_names(&self) -> Vec<String> {
        self.columns
            .iter()
            .zip(self.attributes())
            .filter(|(_, c)| c.data_type() == &DataType::Float64)
            .map(|(name, _)| name.clone())
            .collect()
    }
    pub fn numeric(&self, name: &str) -> Vec<f64> {
        self.numeric_buffer(name)
            .map(|v| v.to_vec())
            .unwrap_or_else(|| vec![f64::NAN; self.keys.len()])
    }

    pub fn cell(&self, row: usize, col: usize) -> serde_json::Value {
        let Some(c) = self.attributes().get(col) else {
            return serde_json::Value::Null;
        };
        if row >= c.len() || c.is_null(row) {
            return serde_json::Value::Null;
        }
        let a = c.as_any();
        match c.data_type() {
            DataType::Null => serde_json::Value::Null,
            DataType::Float64 => a.downcast_ref::<Float64Array>().unwrap().value(row).into(),
            DataType::Utf8 => a.downcast_ref::<StringArray>().unwrap().value(row).into(),
            DataType::Boolean => a.downcast_ref::<BooleanArray>().unwrap().value(row).into(),
            _ => unreachable!(),
        }
    }

    pub fn sorted(&self, col: usize, desc: bool) -> Vec<usize> {
        let mut order: Vec<_> = (0..self.keys.len()).collect();
        if let Some(c) = self.attributes().get(col) {
            let a = c.as_any();
            let mut sort = |cmp: &dyn Fn(usize, usize) -> Ordering| {
                order.sort_by(|&i, &j| match (c.is_valid(i), c.is_valid(j)) {
                    (true, true) if desc => cmp(j, i),
                    (true, true) => cmp(i, j),
                    (x, y) => y.cmp(&x),
                })
            };
            match c.data_type() {
                DataType::Float64 => {
                    let v = a.downcast_ref::<Float64Array>().unwrap();
                    sort(&|i, j| v.value(i).partial_cmp(&v.value(j)).unwrap());
                }
                DataType::Boolean => {
                    let v = a.downcast_ref::<BooleanArray>().unwrap();
                    sort(&|i, j| v.value(i).cmp(&v.value(j)));
                }
                DataType::Utf8 => {
                    let v = a.downcast_ref::<StringArray>().unwrap();
                    sort(&|i, j| v.value(i).cmp(v.value(j)));
                }
                DataType::Null => (),
                _ => unreachable!(),
            }
        }
        order
    }
}

// Inspect the actual storage identities in the currently open workspace.
// Neither native addresses nor Wasm offsets are exposed to the client.
impl crate::model::Data {
    pub fn arrow_profile(&self) -> serde_json::Value {
        let ds = self.table.dataset();
        let full = ds.arrow_batch();
        let offset = usize::from(full.num_rows() > 1);
        let sliced = full.slice(offset, full.num_rows() - offset);
        let mut shared = 0;
        let mut checked = 0;
        let shared_slices = full
            .columns()
            .iter()
            .zip(sliced.columns())
            .filter(|(whole, view)| {
                let (whole, view) = (whole.to_data(), view.to_data());
                let mut matches = whole.buffers().len() == view.buffers().len();
                for (a, b) in whole.buffers().iter().zip(view.buffers()) {
                    checked += 1;
                    let same = a.data_ptr() == b.data_ptr();
                    shared += usize::from(same);
                    matches &= same;
                }
                if let Some(valid) = whole.nulls() {
                    checked += 1;
                    let same = view
                        .nulls()
                        .is_some_and(|v| v.buffer().data_ptr() == valid.buffer().data_ptr());
                    shared += usize::from(same);
                    matches &= same;
                }
                matches
            })
            .count();
        let axes = [(&self.theme.x, &self.plot.x), (&self.theme.y, &self.plot.y)];
        let shared_axes = axes
            .into_iter()
            .filter(|(name, axis)| {
                ds.numeric_buffer(name)
                    .is_some_and(|values| values.as_ptr() == axis.as_ptr())
            })
            .count();
        serde_json::json!({"rows":full.num_rows(),"columns":full.num_columns(),
            "sharedAxes":shared_axes,"sharedAxisBytes":shared_axes*full.num_rows()*8,
            "sharedSlices":shared_slices,"sharedBuffers":shared,"checkedBuffers":checked})
    }
}
