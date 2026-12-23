//! Classic GeoArrow file IPC and scalar tables. Decoding is shared by the
//! native host and Wasm. Normalize geometry before Dataset::from_rows.
use super::{key, Dataset, Geometry, Polygon, Position, MAX_COLUMNS};
use arrow_array::*;
use arrow_ipc::reader::{read_footer_length, FileReader};
use serde_json::Value;
use std::io::Cursor;

const BAD: &str = "Invalid or oversized Arrow file";
const GEOM: &str = "Choose 2D GeoArrow points or polygons";
const CRS: &str = "Missing or unsupported GeoArrow projection";

fn block(data: &[u8], start: i64, len: i64) -> Result<&[u8], String> {
    let start = usize::try_from(start).map_err(|_| BAD)?;
    let len = usize::try_from(len).map_err(|_| BAD)?;
    data.get(start..start.checked_add(len).ok_or(BAD)?)
        .ok_or_else(|| BAD.into())
}

// Check offsets, row counts and decompressed buffer sizes before handing
// the file to Arrow's allocating FileReader. No dictionaries or streams.
fn check(bytes: &[u8]) -> Result<(), String> {
    if !bytes.starts_with(b"ARROW1") || bytes.len() < 18 || bytes.len() > 64 << 20 {
        return Err(BAD.into());
    }
    let end = bytes.len() - 10;
    let size = read_footer_length(bytes[end..].try_into().unwrap()).map_err(|_| BAD)?;
    let start = end.checked_sub(size).ok_or(BAD)?;
    let footer = arrow_ipc::root_as_footer(&bytes[start..end]).map_err(|_| BAD)?;
    let count = footer.schema().and_then(|s| s.fields()).ok_or(BAD)?.len();
    if !(1..=MAX_COLUMNS + 1).contains(&count)
        || footer.dictionaries().is_some_and(|v| !v.is_empty())
    {
        return Err("Choose 1–512 scalar fields without dictionaries".into());
    }
    let mut budget = 128_i64 << 20;
    let mut rows = 0_i64;
    let mut prev = 8;
    for batch in footer.recordBatches().ok_or(BAD)? {
        let len = i64::from(batch.metaDataLength());
        if batch.offset() < prev || len < 8 {
            return Err(BAD.into());
        }
        let meta = block(&bytes[..start], batch.offset(), len)?;
        let body = block(&bytes[..start], batch.offset() + len, batch.bodyLength())?;
        prev = batch.offset() + len + batch.bodyLength();
        let head = if meta[..4] == [255; 4] { 8 } else { 4 };
        let msg = arrow_ipc::root_as_message(&meta[head..]).map_err(|_| BAD)?;
        let data = msg.header_as_record_batch().ok_or(BAD)?;
        rows = rows.checked_add(data.length()).ok_or(BAD)?;
        if data.length() < 0 || rows > 100000 || rows * count as i64 > 8_000_000 {
            return Err(BAD.into());
        }
        for node in data.nodes().ok_or(BAD)? {
            if !(0..=8_000_000).contains(&node.length())
                || !(0..=node.length()).contains(&node.null_count())
            {
                return Err(BAD.into());
            }
        }
        for b in data.buffers().ok_or(BAD)? {
            let slice = block(body, b.offset(), b.length())?;
            let n = if data.compression().is_some() && !slice.is_empty() {
                let declared = i64::from_le_bytes(slice.get(..8).ok_or(BAD)?.try_into().unwrap());
                if declared == -1 {
                    b.length() - 8
                } else {
                    declared
                }
            } else {
                b.length()
            };
            if n < 0 || n > budget {
                return Err(BAD.into());
            }
            budget -= n;
        }
    }
    Ok(())
}

fn epsg_from(value: &Value) -> Result<u32, String> {
    if value["id"]["authority"] == "EPSG" {
        if let Some(code) = value["id"]["code"]
            .as_u64()
            .and_then(|v| u32::try_from(v).ok())
        {
            if crate::projection::supported(code) {
                return Ok(code);
            }
        }
    }
    let wkt = value.as_str().ok_or(CRS)?;
    if let Ok(code) = crate::shapefile::source_crs(wkt.as_bytes()) {
        return Ok(code);
    }
    // GDAL's original projected test layer omits the top-level EPSG ID.
    // Do not treat the base geographic CRS (4326) as the map projection.
    if wkt.starts_with("PROJCRS[\"WGS 84 / Pseudo-Mercator\",")
        && wkt.contains("METHOD[\"Popular Visualisation Pseudo Mercator\",ID[\"EPSG\",1024]]")
        && wkt.contains("BASEGEOGCRS[\"WGS 84\",")
        && wkt.matches("PARAMETER[").count() == 4
        && [
            "Latitude of natural origin",
            "Longitude of natural origin",
            "False easting",
            "False northing",
        ]
        .iter()
        .all(|p| wkt.contains(&format!("PARAMETER[\"{p}\",0,")))
        && wkt
            .matches("LENGTHUNIT[\"metre\",1,ID[\"EPSG\",9001]]")
            .count()
            == 2
    {
        return Ok(3857);
    }
    if let Some((_, suffix)) = wkt.rsplit_once(",ID[\"EPSG\",") {
        if let Some(code) = suffix.strip_suffix("]]").and_then(|s| s.parse().ok()) {
            if crate::projection::supported(code) {
                return Ok(code);
            }
        }
    }
    Err(CRS.into())
}

struct Wkb<'a>(&'a [u8]);
impl Wkb<'_> {
    fn take<const N: usize>(&mut self) -> Result<[u8; N], String> {
        let (a, b) = self.0.split_at_checked(N).ok_or(GEOM)?;
        self.0 = b;
        Ok(a.try_into().unwrap())
    }
    fn count(&mut self, le: bool) -> Result<u32, String> {
        let n = self.take()?;
        Ok(if le {
            u32::from_le_bytes(n)
        } else {
            u32::from_be_bytes(n)
        })
    }
    fn point(&mut self, le: bool) -> Result<Position, String> {
        let f = if le {
            f64::from_le_bytes
        } else {
            f64::from_be_bytes
        };
        Ok([f(self.take()?), f(self.take()?)])
    }
    fn polygon(&mut self, le: bool) -> Result<Polygon, String> {
        let mut rings = vec![];
        for _ in 0..self.count(le)? {
            let n = self.count(le)?;
            if n < 4 || n as usize > self.0.len() / 16 {
                return Err(GEOM.into());
            }
            rings.push((0..n).map(|_| self.point(le)).collect::<Result<_, _>>()?);
        }
        Ok(rings)
    }
    fn tag(&mut self) -> Result<(bool, u32), String> {
        let le = match self.take()? {
            [1] => true,
            [0] => false,
            _ => return Err(GEOM.into()),
        };
        Ok((le, self.count(le)?))
    }
    fn geometry(mut self) -> Result<Geometry, String> {
        let (le, kind) = self.tag()?;
        let g = match kind {
            1 => Geometry::Point(self.point(le)?),
            3 => Geometry::Polygons(vec![self.polygon(le)?]),
            6 => {
                let mut pieces = vec![];
                for _ in 0..self.count(le)? {
                    let (little, 3) = self.tag()? else {
                        return Err(GEOM.into());
                    };
                    pieces.push(self.polygon(little)?);
                }
                Geometry::Polygons(pieces)
            }
            _ => return Err(GEOM.into()),
        };
        if !self.0.is_empty() {
            return Err(GEOM.into());
        }
        Ok(g)
    }
}
fn point(a: &dyn Array, i: usize) -> Result<Position, String> {
    let xy = |v: &dyn Array, j: usize| -> Result<f64, String> {
        let arr = v.as_any().downcast_ref::<Float64Array>().ok_or(GEOM)?;
        if j >= arr.len() || arr.is_null(j) {
            return Err(GEOM.into());
        }
        Ok(arr.value(j))
    };
    if a.is_null(i) {
        return Err(GEOM.into());
    }
    if let Some(list) = a.as_any().downcast_ref::<FixedSizeListArray>() {
        if list.value_length() != 2 {
            return Err(GEOM.into());
        }
        let p = list.value(i);
        return Ok([xy(p.as_ref(), 0)?, xy(p.as_ref(), 1)?]);
    }
    let p = a.as_any().downcast_ref::<StructArray>().ok_or(GEOM)?;
    Ok([
        xy(p.column_by_name("x").ok_or(GEOM)?.as_ref(), i)?,
        xy(p.column_by_name("y").ok_or(GEOM)?.as_ref(), i)?,
    ])
}
fn list(a: &dyn Array, i: usize) -> Result<ArrayRef, String> {
    if a.is_null(i) {
        return Err(GEOM.into());
    }
    Ok(a.as_any().downcast_ref::<ListArray>().ok_or(GEOM)?.value(i))
}
fn polygon(a: &dyn Array, i: usize) -> Result<Polygon, String> {
    let rings = list(a, i)?;
    (0..rings.len())
        .map(|r| {
            let ring = list(rings.as_ref(), r)?;
            (0..ring.len()).map(|j| point(ring.as_ref(), j)).collect()
        })
        .collect()
}
fn geometry(a: &dyn Array, i: usize, kind: &str) -> Result<Geometry, String> {
    if a.is_null(i) {
        return Err(GEOM.into());
    }
    Ok(match kind.trim_start_matches("geoarrow.") {
        "wkb" | "WKB" => Wkb(a
            .as_any()
            .downcast_ref::<BinaryArray>()
            .ok_or(GEOM)?
            .value(i))
        .geometry()?,
        "point" => Geometry::Point(point(a, i)?),
        "polygon" => Geometry::Polygons(vec![polygon(a, i)?]),
        "multipolygon" => {
            let parts = list(a, i)?;
            Geometry::Polygons(
                (0..parts.len())
                    .map(|j| polygon(parts.as_ref(), j))
                    .collect::<Result<_, _>>()?,
            )
        }
        _ => return Err(GEOM.into()),
    })
}

// Classic GeoDa/GDAL writes fixed-width DBF reals as Decimal128. Parse
// the scaled decimal in one step to avoid rounding a large mantissa first.
fn decimal(raw: impl std::fmt::Display, scale: i8) -> Result<Value, String> {
    let exponent = -i16::from(scale);
    let value = format!("{raw}e{exponent}")
        .parse::<f64>()
        .map_err(|_| BAD)?;
    if !value.is_finite() || value.abs() >= (1_u64 << 53) as f64 {
        return Err("Arrow decimal exceeds the safe numeric range".into());
    }
    Ok(if scale <= 0 {
        Value::from(value as i64)
    } else {
        Value::from(value)
    })
}

fn scalar(a: &dyn Array, i: usize) -> Result<Value, String> {
    if a.is_null(i) {
        return Ok(Value::Null);
    }
    macro_rules! values{
        ($($t:ty),*)=>{$(
            if let Some(v)=a.as_any().downcast_ref::<$t>(){
                return Ok(Value::from(v.value(i)))
            }
        )*}
    }
    values!(
        StringArray,
        LargeStringArray,
        BooleanArray,
        Int8Array,
        Int16Array,
        Int32Array,
        Int64Array,
        UInt8Array,
        UInt16Array,
        UInt32Array,
        UInt64Array,
        Float32Array,
        Float64Array
    );
    macro_rules! decimals {
        ($($t:ty),*) => {$(
            if let Some(v) = a.as_any().downcast_ref::<$t>() {
                return decimal(v.value(i), v.scale());
            }
        )*}
    }
    decimals!(
        Decimal32Array,
        Decimal64Array,
        Decimal128Array,
        Decimal256Array
    );
    Err(format!("Unsupported Arrow field type {}", a.data_type()))
}
pub fn read(bytes: &[u8]) -> Result<Dataset, String> {
    check(bytes)?;
    let reader = FileReader::try_new(Cursor::new(bytes), None).map_err(|e| e.to_string())?;
    let schema = reader.schema();
    let json = |raw: &String| serde_json::from_str::<Value>(raw).map_err(|e| e.to_string());
    let geo = schema
        .metadata
        .get("geo")
        .map(json)
        .transpose()?
        .unwrap_or(Value::Null);
    let primary = geo["primary_column"].as_str();
    let mut spatial = None;
    let mut epsg = 0;
    let mut attrs = vec![];
    let mut columns = vec![];
    for (i, field) in schema.fields.iter().enumerate() {
        let name = field.name().as_str();
        let def = &geo["columns"][name];
        let meta = field.metadata();
        let ext = meta
            .get("ARROW:extension:name")
            .filter(|x| x.starts_with("geoarrow."));
        if primary == Some(name) || ext.is_some() {
            if spatial.is_some() {
                return Err(GEOM.into());
            }
            let encoding = ext
                .map(String::as_str)
                .or_else(|| def["encoding"].as_str())
                .ok_or(GEOM)?;
            spatial = Some((i, encoding));
            let data = meta.get("ARROW:extension:metadata").map(json).transpose()?;
            epsg = epsg_from(
                data.as_ref()
                    .and_then(|v| v.get("crs"))
                    .unwrap_or(&def["crs"]),
            )?;
        } else {
            attrs.push(i);
            columns.push(name.to_owned());
        }
    }
    if primary.is_some() && spatial.is_none() {
        return Err(GEOM.into());
    }
    let id = ["CODE_DE", "geoda_id"]
        .iter()
        .find_map(|k| columns.iter().position(|s| s == k));
    let mut records = vec![];
    for result in reader {
        let batch = result.map_err(|e| e.to_string())?;
        for i in 0..batch.num_rows() {
            let values = attrs
                .iter()
                .map(|&c| scalar(batch.column(c).as_ref(), i))
                .collect::<Result<Vec<_>, _>>()?;
            let k = key(id.map(|j| &values[j]), records.len())?;
            let mut g = Geometry::Empty;
            if let Some((c, kind)) = spatial {
                g = geometry(batch.column(c).as_ref(), i, kind)?;
                g.normalize(epsg)?;
            }
            records.push(Ok((k, g, values)));
        }
    }
    Dataset::from_rows(epsg, columns, records)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn decimal_attributes() {
        let a = Decimal128Array::from(vec![Some(39_799_999_999_999_997), None])
            .with_precision_and_scale(20, 15)
            .unwrap();
        assert_eq!(scalar(&a, 0).unwrap(), Value::from(39.8));
        assert_eq!(scalar(&a, 1).unwrap(), Value::Null);
        assert_eq!(decimal(-25, -2).unwrap(), Value::from(-2500));
        assert_eq!(
            decimal(256_272_998_387_i128, 15).unwrap(),
            Value::from(0.000256272998387)
        );
        assert!(decimal(9_007_199_254_740_993_i128, 0).is_err());
        assert!(decimal(1, i8::MIN).is_err());
    }

    #[test]
    fn rings_and_bounds() {
        let g = Geometry::Polygons(vec![vec![vec![[0., 0.], [1., 0.], [0., 1.], [0., 0.]]]]);
        let bytes = super::super::arrow::wkb(std::slice::from_ref(&g)).unwrap();
        let buf = bytes.value(0);
        assert!(matches!(Wkb(buf).geometry(), Ok(Geometry::Polygons(_))));
        for n in 0..buf.len() {
            assert!(Wkb(&buf[..n]).geometry().is_err())
        }
        assert!(Wkb(&[1, 6, 0, 0, 0, 255, 255, 255, 255])
            .geometry()
            .is_err());
        assert!(check(&[0; 16]).is_err());
        assert!(epsg_from(&Value::from(
            "PROJCRS[\"example\",BASEGEOGCRS[\"WGS 84\",ID[\"EPSG\",4326]],CS[Cartesian,2]]"
        ))
        .is_err());
    }
}
