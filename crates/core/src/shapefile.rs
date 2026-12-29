//! Sequential XY Shapefile reader for native and Wasm. No filesystem access.
//! See https://www.esri.com/library/whitepapers/pdfs/shapefile.pdf (tables 1–3, 7).
//! A record must have exactly one DBF row. Never truncate or realign either stream.
use crate::dataset::{column_edits::Input, Dataset};
use serde::Serialize;
use serde_json::Value;
use std::{collections::BTreeMap, str::from_utf8};

type Result<T> = std::result::Result<T, String>;
type Ring = Vec<[f64; 2]>;
const MAX_BYTES: usize = 64 * 1024 * 1024;

fn take<'a>(input: &mut &'a [u8], n: usize) -> Result<&'a [u8]> {
    let (part, rest) = input
        .split_at_checked(n)
        .ok_or("Truncated Shapefile component")?;
    *input = rest;
    Ok(part)
}
fn le(b: &mut &[u8]) -> Result<usize> {
    Ok(u32::from_le_bytes(take(b, 4)?.try_into().unwrap()) as usize)
}
fn be(b: &mut &[u8]) -> Result<usize> {
    Ok(u32::from_be_bytes(take(b, 4)?.try_into().unwrap()) as usize)
}
fn xy(b: &mut &[u8]) -> Result<[f64; 2]> {
    let x = f64::from_le_bytes(take(b, 8)?.try_into().unwrap());
    let y = f64::from_le_bytes(take(b, 8)?.try_into().unwrap());
    if !x.is_finite() || !y.is_finite() {
        return Err("Non-finite coordinate".into());
    }
    Ok([x, y])
}

fn contains(ring: &Ring, [x, y]: [f64; 2]) -> bool {
    let mut inside = false;
    for e in ring.windows(2) {
        let ([a, b], [c, d]) = (e[0], e[1]);
        if (b > y) != (d > y) && x < a + (c - a) * (y - b) / (d - b) {
            inside = !inside;
        }
    }
    inside
}

#[derive(Serialize)]
#[serde(tag = "type", content = "coordinates")]
enum Shape {
    Point([f64; 2]),
    MultiPolygon(Vec<Vec<Ring>>),
}
fn shape(mut body: &[u8], kind: usize, work: &mut usize) -> Result<Shape> {
    if le(&mut body)? != kind {
        return Err("Null or mixed shape type".into());
    }
    if kind == 1 {
        let point = xy(&mut body)?;
        if !body.is_empty() {
            return Err("Invalid Point length".into());
        }
        return Ok(Shape::Point(point));
    }
    take(&mut body, 32)?; // Ignore cached bounds. Data drives the actual extent.
    let n = le(&mut body)?;
    let count = le(&mut body)?;
    if n == 0 || n > count / 4 || count > 1_000_000 || body.len() != 4 * n + 16 * count {
        return Err("Invalid polygon dimensions or over one million points in a record".into());
    }
    let mut offsets = take(&mut body, 4 * n)?;
    if le(&mut offsets)? != 0 {
        return Err("Invalid first part".into());
    }
    let mut shells = vec![];
    let mut holes = vec![];
    let mut start = 0;
    for i in 0..n {
        let end = if i + 1 == n { count } else { le(&mut offsets)? };
        if end > count || end < start + 4 {
            return Err("Invalid ring offsets".into());
        }
        let ring = (start..end)
            .map(|_| xy(&mut body))
            .collect::<Result<Ring>>()?;
        start = end;
        if ring.first() != ring.last() {
            return Err("Unclosed polygon ring".into());
        }
        let [x, y] = ring[0];
        let area: f64 = ring
            .windows(2)
            .map(|e| {
                let ([a, b], [c, d]) = (e[0], e[1]);
                (a - x) * (d - y) - (b - y) * (c - x)
            })
            .sum();
        if !area.is_finite() || area == 0. {
            return Err("Invalid polygon area".into());
        }
        if area < 0. {
            shells.push((-area, vec![ring]))
        } else {
            holes.push(ring)
        }
    }
    // Shapefile rings can appear in any order. Clockwise shells contain
    // counterclockwise holes. Pick the smallest containing shell for islands.
    if !holes.is_empty() {
        shells.sort_by(|a, b| a.0.total_cmp(&b.0));
        for hole in holes {
            let mut owner = None;
            for (_, poly) in &mut shells {
                *work = work
                    .checked_sub(poly[0].len())
                    .ok_or("Excessive ring containment work")?;
                if contains(&poly[0], hole[0]) {
                    owner = Some(poly);
                    break;
                }
            }
            owner
                .ok_or("Polygon hole outside any clockwise exterior")?
                .push(hole);
        }
    }
    Ok(Shape::MultiPolygon(
        shells.into_iter().map(|(_, p)| p).collect(),
    ))
}

fn utf8(b: &[u8]) -> Result<&str> {
    from_utf8(b).map_err(|_| "Invalid UTF-8 text. Supply a supported .cpg file".to_owned())
}

#[derive(Clone, Copy)]
enum Encoding {
    Utf8,
    Latin1,
    Windows1252,
}
impl Encoding {
    fn parse(cpg: Option<&[u8]>, driver: u8) -> Result<Self> {
        if let Some(bytes) = cpg {
            return match utf8(bytes)?
                .trim_start_matches('\u{feff}')
                .trim()
                .to_ascii_uppercase()
                .as_str()
            {
                "UTF-8" | "UTF8" | "65001" => Ok(Self::Utf8),
                "1252" | "WINDOWS-1252" | "CP1252" => Ok(Self::Windows1252),
                "88591" | "ISO-8859-1" | "ISO8859-1" | "LATIN1" => Ok(Self::Latin1),
                _ => Err("Expected UTF-8, Windows-1252 or Latin-1 .cpg".into()),
            };
        }
        match driver {
            0 => Ok(Self::Utf8),
            0x57 => Ok(Self::Latin1),
            0x03 | 0x58 => Ok(Self::Windows1252),
            _ => Err("Unknown DBF encoding. Supply a supported .cpg file".into()),
        }
    }
    fn text(self, b: &[u8]) -> Result<String> {
        if matches!(self, Self::Utf8) {
            return Ok(utf8(b)?.to_owned());
        }
        const C1: &str = "€\u{81}‚ƒ„…†‡ˆ‰Š‹Œ\u{8d}Ž\u{8f}\u{90}‘’“”•–—˜™š›œ\u{9d}žŸ";
        Ok(b.iter()
            .map(|&v| {
                if matches!(self, Self::Windows1252) && (128..160).contains(&v) {
                    C1.chars().nth((v - 128) as usize).unwrap()
                } else {
                    char::from(v)
                }
            })
            .collect())
    }
}

struct Field {
    name: String,
    kind: u8,
    width: usize,
    decimals: u8,
}
impl Field {
    fn value(&self, raw: &[u8], enc: Encoding) -> Result<Value> {
        let b = raw.trim_ascii();
        if b.is_empty() || b.iter().all(|&v| v == 0) {
            return Ok(Value::Null);
        }
        match self.kind {
            b'C' => Ok(Value::String(enc.text(b)?)),
            b'D' if b == b"00000000" => Ok(Value::Null),
            b'D' if b.len() == 8 && b.iter().all(u8::is_ascii_digit) => {
                Ok(Value::String(utf8(b)?.to_owned()))
            }
            b'L' => match b {
                b"Y" | b"y" | b"T" | b"t" => Ok(Value::Bool(true)),
                b"N" | b"n" | b"F" | b"f" => Ok(Value::Bool(false)),
                b"?" => Ok(Value::Null),
                _ => Err("Invalid DBF logical value".into()),
            },
            b'N' | b'F' if b.iter().all(|&v| v == b'*') => Ok(Value::Null),
            b'N' if self.decimals == 0 => Ok(Value::from(
                utf8(b)?.parse::<i64>().map_err(|_| "Invalid DBF integer")?,
            )),
            b'N' | b'F' => {
                let number = utf8(b)?.parse::<f64>().map_err(|_| "Invalid DBF number")?;
                if !number.is_finite() {
                    return Err("Non-finite DBF number".into());
                }
                Ok(Value::from(number))
            }
            _ => Err("Unsupported or invalid DBF field".into()),
        }
    }
}

struct Dbf<'a> {
    fields: Vec<Field>,
    rows: &'a [u8],
    stride: usize,
    encoding: Encoding,
}
impl<'a> Dbf<'a> {
    fn parse(mut data: &'a [u8], cpg: Option<&[u8]>) -> Result<Self> {
        let header = take(&mut data, 32)?;
        if header[0] != 3 {
            return Err("Expected dBASE III without memo fields".into());
        }
        let encoding = Encoding::parse(cpg, header[29])?;
        let count = le(&mut &header[4..])?;
        let offset = u16::from_le_bytes([header[8], header[9]]) as usize;
        let stride = u16::from_le_bytes([header[10], header[11]]) as usize;
        if offset < 65 || (offset - 33) % 32 != 0 || offset > 33 + 32 * crate::dataset::MAX_COLUMNS || stride == 0 {
            return Err("Invalid DBF header or too many fields".into());
        }
        let descriptors = take(&mut data, offset - 33)?;
        if take(&mut data, 1)? != b"\r" || count > 8_000_000 / (descriptors.len() / 32) {
            return Err("Invalid DBF descriptor terminator or over eight million cells".into());
        }
        let rows = take(
            &mut data,
            count.checked_mul(stride).ok_or("DBF length overflow")?,
        )?;
        if !data.is_empty() && data != b"\x1a" {
            return Err("Unexpected trailing DBF data".into());
        }
        let mut fields: Vec<Field> = vec![];
        let mut width = 1;
        for d in descriptors.chunks_exact(32) {
            let name = encoding.text(d[..11].split(|&v| v == 0).next().unwrap())?;
            let kind = d[11];
            if fields.iter().any(|f| f.name == name)
                || d[16] == 0
                || !matches!(kind, b'C' | b'N' | b'F' | b'D' | b'L')
            {
                return Err(format!("Unsupported or duplicate DBF field {name}"));
            }
            width += d[16] as usize;
            fields.push(Field {
                name,
                kind,
                width: d[16] as usize,
                decimals: d[17],
            });
        }
        if width != stride {
            return Err("DBF columns do not match record size".into());
        }
        Ok(Self {
            fields,
            rows,
            stride,
            encoding,
        })
    }
    fn properties(&self, mut row: &[u8]) -> Result<BTreeMap<&str, Value>> {
        if take(&mut row, 1)? != b" " {
            return Err("Deleted or invalid DBF row. Repack the file first".into());
        }
        self.fields
            .iter()
            .map(|field| {
                let value = field.value(take(&mut row, field.width)?, self.encoding)?;
                Ok((field.name.as_str(), value))
            })
            .collect()
    }
}

// Recognize the bounded WKT1 dialects emitted by ESRI and GDAL. A
// projected definition containing a geographic WGS84 clause is not by
// itself evidence that the coordinates are longitude/latitude.
pub(crate) fn source_crs(prj: &[u8]) -> Result<u32> {
    let raw = utf8(prj)?.trim_start_matches('\u{feff}').trim();
    if raw.to_ascii_uppercase().starts_with("EPSG:") {
        return crate::projection::named(raw);
    }
    let wkt = raw
        .to_ascii_uppercase()
        .replace([' ', '\r', '\n', '\t', '_'], "");
    let error = "Expected WGS84 geographic, Web Mercator, NAD83 Illinois East (ftUS) or WGS84 UTM .prj";
    if !wkt.ends_with("]]")
        || !wkt.contains("UNIT[\"DEGREE\",0.01745329251994")
        || !wkt.contains("PRIMEM[\"GREENWICH\",0")
    {
        return Err(error.into());
    }
    let number = |prefix: &str| -> Option<f64> {
        let mut matches = wkt.split(prefix);
        matches.next()?;
        let value = matches.next()?.split([',', ']']).next()?.parse().ok()?;
        matches.next().is_none().then_some(value)
    };
    if number("PRIMEM[\"GREENWICH\",") != Some(0.) {
        return Err(error.into());
    }
    let param = |name: &str| number(&format!("PARAMETER[\"{name}\","));
    if wkt.starts_with("PROJCS[\"NAD1983STATEPLANEILLINOISEASTFIPS1201FEET\",")
        || wkt.starts_with("PROJCS[\"NAD83/ILLINOISEAST(FTUS)\",")
    {
        // Require the complete Illinois East definition. A similar name
        // can refer to the metric, international-foot or western zone.
        let unit = number("UNIT[\"USSURVEYFOOT\",").or_else(||number("UNIT[\"FOOTUS\","));
        if (wkt.contains("DATUM[\"DNORTHAMERICAN1983\",") ||
            wkt.contains("DATUM[\"NORTHAMERICANDATUM1983\","))
            && wkt.contains("PROJECTION[\"TRANSVERSEMERCATOR\"]")
            && number("SPHEROID[\"GRS1980\",")==Some(6378137.)
            && number("SPHEROID[\"GRS1980\",6378137.0,").or_else(||
                number("SPHEROID[\"GRS1980\",6378137,"))==Some(298.257222101)
            && unit.is_some_and(|v|(v-1200./3937.).abs()<1e-14)
            && wkt.matches("PARAMETER[").count()==5
            && wkt.matches("UNIT[").count()==2
            && !wkt.contains("TOWGS84[")
            && param("CENTRALMERIDIAN").is_some_and(|v|(v+88.+1./3.).abs()<1e-10)
            && param("LATITUDEOFORIGIN").is_some_and(|v|(v-36.-2./3.).abs()<1e-10)
            && param("FALSEEASTING")==Some(984250.)
            && param("FALSENORTHING")==Some(0.)
            && param("SCALEFACTOR")==Some(0.999975)
        {
            return Ok(3435);
        }
        return Err(error.into());
    }
    if !["WGS1984", "WGS84", "WORLDGEODETICSYSTEM1984"]
        .iter().any(|s| wkt.contains(s)) {
        return Err(error.into());
    }
    if ["GEOGCS[", "GEOGCRS[", "GEOGRAPHICCRS["]
        .iter()
        .any(|s| wkt.starts_with(s))
    {
        return Ok(4326);
    }
    if !wkt.starts_with("PROJCS[")
        || number("UNIT[\"METER\",").or_else(|| number("UNIT[\"METRE\",")) != Some(1.)
    {
        return Err(error.into());
    }
    let title = wkt.split('"').nth(1).ok_or(error)?;
    if matches!(
        title,
        "WGS1984WEBMERCATORAUXILIARYSPHERE" | "WGS84/PSEUDO-MERCATOR"
    ) && (wkt.contains("PROJECTION[\"MERCATORAUXILIARYSPHERE\"]")
        || (wkt.contains("PROJECTION[\"MERCATOR1SP\"]")
            && wkt.ends_with("AUTHORITY[\"EPSG\",\"3857\"]]")))
        && param("FALSEEASTING") == Some(0.)
        && param("FALSENORTHING") == Some(0.)
        && param("CENTRALMERIDIAN") == Some(0.)
        && param("SCALEFACTOR").unwrap_or(1.) == 1.
        && param("STANDARDPARALLEL1").unwrap_or(0.) == 0.
        && param("AUXILIARYSPHERETYPE").unwrap_or(0.) == 0.
    {
        return Ok(3857);
    }
    if let Some(zone) = title
        .strip_prefix("WGS1984UTMZONE")
        .or_else(|| title.strip_prefix("WGS84/UTMZONE"))
    {
        let (z, base, northing) = if let Some(z) = zone.strip_suffix('N') {
            (z, 32600, 0.)
        } else if let Some(z) = zone.strip_suffix('S') {
            (z, 32700, 10_000_000.)
        } else {
            return Err(error.into());
        };
        let n = z.parse::<u32>().map_err(|_| error)?;
        if (1..=60).contains(&n)
            && wkt.contains("PROJECTION[\"TRANSVERSEMERCATOR\"]")
            && param("FALSEEASTING") == Some(500_000.)
            && param("FALSENORTHING") == Some(northing)
            && param("CENTRALMERIDIAN") == Some(6. * n as f64 - 183.)
            && param("LATITUDEOFORIGIN") == Some(0.)
            && param("SCALEFACTOR") == Some(0.9996)
        {
            return Ok(base + n);
        }
    }
    Err(error.into())
}

#[derive(Serialize)]
struct Feature<'a> {
    #[serde(rename = "type")]
    kind: &'static str,
    geometry: Shape,
    #[serde(skip_serializing_if = "Option::is_none")]
    id: Option<Value>,
    properties: BTreeMap<&'a str, Value>,
}

/// The DBF and SHP must come from the same dataset. No .shx index is needed
/// for a sequential read. An absent .prj assumes WGS84 longitude/latitude.
pub fn read(shp: &[u8], dbf: &[u8], prj: Option<&[u8]>, cpg: Option<&[u8]>) -> Result<Dataset> {
    read_mapped(shp, dbf, prj, cpg, None)
}

pub type FieldMap = BTreeMap<String, String>;

/// A GeoDa Next export stores the row key in the first DBF column and
/// the full names in fields.json. Check the entire mapping before any
/// records are decoded. Ordinary SHP imports do not use a name map.
pub fn read_mapped(
    mut shp: &[u8],
    dbf: &[u8],
    prj: Option<&[u8]>,
    cpg: Option<&[u8]>,
    mapping: Option<FieldMap>,
) -> Result<Dataset> {
    if shp.len() > MAX_BYTES
        || dbf.len() > MAX_BYTES - shp.len()
        || prj.is_some_and(|b| b.len() > 65_536)
        || cpg.is_some_and(|b| b.len() > 128)
    {
        return Err("Shapefile exceeds 64 MiB combined or metadata exceeds limits".into());
    }
    let epsg = prj.map(source_crs).transpose()?.unwrap_or(4326);
    let bytes = shp.len();
    let mut header = take(&mut shp, 100)?;
    if be(&mut header)? != 9994 {
        return Err("Invalid SHP file code".into());
    }
    take(&mut header, 20)?;
    if bytes % 2 != 0 || be(&mut header)? != bytes / 2 || le(&mut header)? != 1000 {
        return Err("Invalid SHP length or version".into());
    }
    let kind = le(&mut header)?;
    if !matches!(kind, 1 | 5) {
        return Err("Only XY Point and Polygon Shapefiles are supported".into());
    }
    let mut table = Dbf::parse(dbf, cpg)?;
    let mut id_name = None;
    if let Some(mut names) = mapping {
        let mut used = std::collections::BTreeSet::new();
        let invalid = "Invalid Shapefile field mapping";
        for field in &mut table.fields {
            let full = names.remove(&field.name).ok_or(invalid)?;
            if full.trim().is_empty()
                || full.len() > 128
                || full.chars().any(char::is_control)
                || !used.insert(full.clone())
            {
                return Err(invalid.into());
            }
            field.name = full;
        }
        let first = &table.fields[0];
        if !names.is_empty()
            || first.kind != b'C'
            || !first.name.trim_start_matches('_').eq_ignore_ascii_case("geoda_id")
        {
            return Err(invalid.into());
        }
        id_name = Some(first.name.as_str());
    }
    let mut budget = 32_000_000;
    // Bound the temporary encoding. Reuse Dataset's type inference, stable
    // keys, validity checks and projection limits for both formats.
    let mut out = br#"{"type":"FeatureCollection","features":["#.to_vec();
    for (i, row) in table.rows.chunks_exact(table.stride).enumerate() {
        if be(&mut shp)? != i + 1 {
            return Err("Unexpected SHP record number".into());
        }
        let length = be(&mut shp)?
            .checked_mul(2)
            .ok_or("SHP record length overflow")?;
        let record = take(&mut shp, length)?;
        let geometry =
            shape(record, kind, &mut budget).map_err(|e| format!("Shape {}: {e}", i + 1))?;
        let mut properties = table
            .properties(row)
            .map_err(|e| format!("DBF row {}: {e}", i + 1))?;
        if i != 0 {
            out.push(b',')
        }
        serde_json::to_writer(
            &mut out,
            &Feature {
                kind: "Feature",
                geometry,
                id: id_name.and_then(|name| properties.remove(name)),
                properties,
            },
        )
        .map_err(|e| e.to_string())?;
        if out.len() > 2 * MAX_BYTES {
            return Err("Decoded Shapefile exceeds 128 MiB".into());
        }
    }
    if !shp.is_empty() {
        return Err("SHP and DBF record counts differ".into());
    }
    out.extend_from_slice(b"]}");
    let mut dataset = Dataset::with_projection(&out, Some(epsg))?;
    dataset.dbf_formats(table.fields.iter().skip(usize::from(id_name.is_some())).filter_map(|f| {
        let input = match f.kind {
            b'C' => Input::String,
            b'N' if f.decimals == 0 => Input::Integer,
            b'N' | b'F' => Input::Real,
            _ => return None,
        };
        Some((f.name.as_str(), input, f.width as u8, f.decimals))
    }));
    Ok(dataset)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dataset::Geometry;
    const SHP: &[u8] = include_bytes!("../../../assets/demo/guerry/Guerry.shp");
    const DBF: &[u8] = include_bytes!("../../../assets/demo/guerry/Guerry.dbf");
    const CPG: &[u8] = include_bytes!("../../../assets/demo/guerry/Guerry.cpg");
    const PRJ: &[u8] = include_bytes!("../../../assets/demo/guerry/Guerry.prj");
    const GEOJSON: &[u8] = include_bytes!("../../../assets/demo/Guerry.geojson");

    #[test]
    fn equivalent_guerry_files() {
        let d = read(SHP, DBF, Some(PRJ), Some(CPG)).unwrap();
        let original = Dataset::from_geojson(GEOJSON).unwrap();
        assert_eq!(d.keys, original.keys);
        assert_eq!(d.columns, original.columns);
        assert_eq!(d.keys.len(), 85);
        assert_eq!(d.columns.len(), 26);
        let mut parts = 0;
        for i in 0..85 {
            for col in 0..26 {
                let (a, b) = (d.cell(i, col), original.cell(i, col));
                if let (Some(n), Some(m)) = (a.as_f64(), b.as_f64()) {
                    assert!(
                        (n - m).abs() < 1e-10,
                        "{} row {i}: {n} vs {m}",
                        d.columns[col]
                    );
                } else {
                    assert_eq!(a, b)
                }
            }
            let (Geometry::Polygons(a), Geometry::Polygons(b)) =
                (&d.geometries[i], &original.geometries[i])
            else {
                panic!()
            };
            parts += a.len();
            assert_eq!(a.len(), b.len());
            for (p, q) in a.iter().zip(b) {
                assert_eq!(p.len(), q.len());
                for (a, b) in p.iter().zip(q) {
                    // OGR can reverse winding to meet Shapefile exterior orientation.
                    assert_eq!(a.len(), b.len());
                    let near = |u: &[f64; 2], v: &[f64; 2]| {
                        (u[0] - v[0]).abs() < 1e-11 && (u[1] - v[1]).abs() < 1e-11
                    };
                    assert!(
                        a.iter().zip(b).all(|(u, v)| near(u, v))
                            || a.iter().zip(b.iter().rev()).all(|(u, v)| near(u, v))
                    );
                }
            }
        }
        assert_eq!(parts, 125);
    }

    fn single_row() -> Vec<u8> {
        let mut dbf = DBF[..865 + 508].to_vec();
        dbf[4..8].copy_from_slice(&1u32.to_le_bytes());
        dbf
    }
    fn point() -> Vec<u8> {
        let mut shp = SHP[..100].to_vec();
        shp[24..28].copy_from_slice(&64u32.to_be_bytes());
        shp[32..36].copy_from_slice(&1u32.to_le_bytes());
        shp.extend_from_slice(&1u32.to_be_bytes());
        shp.extend_from_slice(&10u32.to_be_bytes());
        shp.extend_from_slice(&1u32.to_le_bytes());
        shp.extend_from_slice(&2.3f64.to_le_bytes());
        shp.extend_from_slice(&48.9f64.to_le_bytes());
        shp
    }
    #[test]
    fn projected_point_and_prj_guards() {
        let mut shp = point();
        shp[112..120].copy_from_slice(&452482.532702628_f64.to_le_bytes());
        shp[120..128].copy_from_slice(&5411717.176868899_f64.to_le_bytes());
        let geographic = std::str::from_utf8(PRJ).unwrap();
        let utm = format!(
            r#"PROJCS["WGS_1984_UTM_Zone_31N",{geographic},PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",3.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]"#
        );
        let d = read(&shp, &single_row(), Some(utm.as_bytes()), Some(CPG)).unwrap();
        assert_eq!(d.epsg, 32631);
        let Geometry::Point([x, y]) = d.geometries[0] else {
            panic!()
        };
        assert!((x - 2.3522).abs() < 1e-7 && (y - 48.8566).abs() < 1e-7);
        assert!(source_crs(utm.replace("31N", "30N").as_bytes()).is_err());
        assert!(source_crs(utm.replace("0.9996", "0.999").as_bytes()).is_err());
        let mercator = format!(
            r#"PROJCS["WGS_1984_Web_Mercator_Auxiliary_Sphere",{geographic},PROJECTION["Mercator_Auxiliary_Sphere"],PARAMETER["False_Easting",0.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",0.0],PARAMETER["Standard_Parallel_1",0.0],PARAMETER["Auxiliary_Sphere_Type",0.0],UNIT["Meter",1.0]]"#
        );
        assert_eq!(source_crs(mercator.as_bytes()).unwrap(), 3857);
        assert!(source_crs(mercator.replace("Meter", "Foot").as_bytes()).is_err());
    }
    #[test]
    fn point_nulls_and_character_encoding() {
        let mut dbf = single_row();
        dbf[946..970].fill(b'*'); // COUNT
        dbf[970..994].fill(b' '); // AVE_ID_
        dbf[1083..1086].copy_from_slice(b"C\xf4t"); // Dprtmnt
        assert!(read(&point(), &dbf, None, Some(CPG)).is_err());
        let d = read(&point(), &dbf, None, Some(b"1252")).unwrap();
        assert_eq!(d.keys, ["01"]);
        assert!(matches!(d.geometries[0], Geometry::Point([2.3, 48.9])));
        let cell = |n: &str| d.cell(0, d.columns.iter().position(|s| s == n).unwrap());
        assert_eq!(cell("Dprtmnt"), "Côt");
        assert_eq!(cell("COUNT"), Value::Null);
        assert_eq!(cell("AVE_ID_"), Value::Null);
    }
    #[test]
    fn hole_before_its_shell_and_disconnected_parts() {
        let mut record = vec![0u8; 36];
        record[..4].copy_from_slice(&5u32.to_le_bytes());
        for n in [3u32, 15, 0, 5, 10] {
            record.extend_from_slice(&n.to_le_bytes());
        }
        for (x, y) in [
            (1f64, 1f64),
            (2., 1.),
            (2., 2.),
            (1., 2.),
            (1., 1.),
            (5., 5.),
            (5., 7.),
            (7., 7.),
            (7., 5.),
            (5., 5.),
            (0., 0.),
            (0., 4.),
            (4., 4.),
            (4., 0.),
            (0., 0.),
        ] {
            record.extend_from_slice(&x.to_le_bytes());
            record.extend_from_slice(&y.to_le_bytes());
        }
        let mut budget = 100;
        let Shape::MultiPolygon(p) = shape(&record, 5, &mut budget).unwrap() else {
            panic!()
        };
        assert_eq!(p.len(), 2);
        assert_eq!(p[1].len(), 2);
        assert_eq!(p[1][1][0], [1., 1.]);
        assert!(shape(&record, 5, &mut 0).is_err());
        for offset in [36, 40, 44, 48, 52] {
            let mut bad = record.clone();
            bad[offset..offset + 4].fill(255);
            assert!(shape(&bad, 5, &mut budget).is_err());
        }
    }
    #[test]
    fn rejects_corruption_and_unsupported_files() {
        let p = point();
        let d = single_row();
        assert!(read(&p, &d, Some(b"PROJCS[GEOGCS[WGS_1984]]"), None).is_err());
        assert!(read(&p, &d, Some(&vec![0; 65_537]), None).is_err());
        assert!(read(&p, &d, None, Some(&[0; 129])).is_err());
        assert!(read(&p, &d, None, Some(b"Shift_JIS")).is_err());
        assert!(read(SHP, &d, None, None).is_err());
        assert!(read(&p, DBF, None, None).is_err());
        for i in 0..p.len() {
            assert!(read(&p[..i], &d, None, None).is_err());
        }
        for i in 0..d.len() {
            assert!(read(&p, &d[..i], None, None).is_err());
        }
        for offset in [0, 24, 28, 32, 100, 104, 108, 116] {
            let mut bad = p.clone();
            bad[offset..offset + 4].fill(255);
            assert!(read(&bad, &d, None, None).is_err());
        }
        for offset in [0, 4, 8, 10, 43, 48, 864, 865] {
            let mut bad = d.clone();
            bad[offset] = 255;
            assert!(read(&p, &bad, None, None).is_err());
        }
    }
}
