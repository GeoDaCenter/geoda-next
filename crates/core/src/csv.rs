//! Delimited UTF-8 with a header. Two bounded passes over the source avoid
//! buffering an entire string table just to infer types across all records.
use crate::{
    dataset::{Dataset, Geometry},
    projection,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use crate::dataset::column_edits::Input;
use std::collections::BTreeMap;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Options {
    pub delimiter: Option<char>,
    pub x: Option<String>,
    pub y: Option<String>,
    pub id: Option<String>,
    pub epsg: Option<u32>,
    pub missing: Option<String>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub types: BTreeMap<String,Input>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub dbf: BTreeMap<String, (Input, u8, u8)>,
}

struct Records<'a> {
    bytes: &'a [u8],
    sep: u8,
    row: usize,
}
impl<'a> Records<'a> {
    fn new(bytes: &'a [u8], sep: u8) -> Self {
        Self { bytes, sep, row: 0 }
    }
    fn take(&mut self) -> Result<Vec<String>, String> {
        let bytes = self.bytes;
        let mut fields = vec![];
        let mut pos = 0;
        loop {
            if fields.len() == crate::dataset::MAX_COLUMNS {
                return Err("CSV exceeds 512 columns".into());
            }
            let quoted = bytes.get(pos) == Some(&b'"');
            pos += usize::from(quoted);
            let start = pos;
            while let Some(&ch) = bytes.get(pos) {
                if ch == b'"' {
                    if !quoted {
                        return Err("Unexpected quote in unquoted field".into());
                    }
                    if bytes.get(pos + 1) != Some(&b'"') {
                        break;
                    }
                    pos += 2;
                } else if !quoted && (ch == self.sep || matches!(ch, b'\n' | b'\r')) {
                    break;
                } else {
                    pos += 1;
                }
            }
            if pos - start > 8192 {
                return Err("CSV field exceeds 8192 bytes".into());
            }
            let raw = std::str::from_utf8(&bytes[start..pos]).map_err(|_| "CSV must be UTF-8")?;
            if quoted {
                if pos == bytes.len() {
                    return Err("Unterminated quoted field".into());
                }
                pos += 1;
                fields.push(raw.replace("\"\"", "\""));
            } else {
                fields.push(raw.to_string());
            }
            match bytes.get(pos).copied() {
                Some(c) if c == self.sep => pos += 1,
                Some(b'\n' | b'\r') | None => {
                    self.bytes = &bytes[pos..];
                    return Ok(fields);
                }
                _ => return Err("Unexpected text after quoted field".into()),
            }
        }
    }
}
impl Iterator for Records<'_> {
    type Item = Result<Vec<String>, String>;
    fn next(&mut self) -> Option<Self::Item> {
        // Ignore empty physical lines, never drop a record of empty fields.
        while matches!(self.bytes.first(), Some(b'\n' | b'\r')) {
            self.bytes = &self.bytes[1..];
        }
        if self.bytes.is_empty() {
            return None;
        }
        self.row += 1;
        Some(
            self.take()
                .map_err(|e| format!("CSV record {}: {e}", self.row)),
        )
    }
}
fn delimiter(bytes: &[u8], requested: Option<char>) -> Result<u8, String> {
    const CANDIDATES: [u8; 4] = [b',', b'\t', b';', b'|'];
    match requested {
        Some(c) if c.is_ascii() && CANDIDATES.contains(&(c as u8)) => Ok(c as u8),
        Some(_) => Err("Choose comma, tab, semicolon or pipe".into()),
        None => Ok(CANDIDATES
            .into_iter()
            .filter_map(|sep| {
                let fields = Records::new(bytes, sep).next()?.ok()?;
                (fields.len() > 1).then_some((fields.len(), sep))
            })
            .max_by_key(|&(width, _)| width)
            .map(|(_, sep)| sep)
            // No separator in the header may indicate one variable.
            .unwrap_or(b',')),
    }
}

fn number(field: &str) -> Option<f64> {
    let s = field.trim();
    let x = s.parse::<f64>().ok()?;
    // Keep zero-padded and unsafe integer identifiers as text by default.
    let digits = s.trim_start_matches(['-', '+']);
    if !x.is_finite()
        || (digits.starts_with('0') && digits.as_bytes().get(1).is_some_and(u8::is_ascii_digit))
        || (x.abs() >= 9007199254740992. && digits.bytes().all(|c| c.is_ascii_digit()))
    {
        return None;
    }
    Some(x)
}

pub fn read(bytes: &[u8], opts: &Options) -> Result<Dataset, String> {
    if bytes.len() > 64 * 1024 * 1024 || bytes.contains(&0) {
        return Err("Expected a UTF-8 text file up to 64 MiB".into());
    }
    let bytes = bytes.strip_prefix(b"\xef\xbb\xbf").unwrap_or(bytes);
    let sep = delimiter(bytes, opts.delimiter)?;
    let mut records = Records::new(bytes, sep);
    let mut columns = records.next().ok_or("Missing CSV header")??;
    for name in &mut columns {
        *name = name.trim().to_owned();
    }
    let field = |s: &String| {
        columns
            .iter()
            .position(|h| h == s)
            .ok_or_else(|| format!("Unknown CSV field {s}"))
    };
    let id = opts.id.as_ref().map(field).transpose()?;
    let xy = match (&opts.x, &opts.y) {
        (None, None) => None,
        (Some(a), Some(b)) if a != b => Some((field(a)?, field(b)?)),
        _ => return Err("Choose two distinct coordinate fields or neither".into()),
    };
    let mut typed=vec![None; columns.len()];
    for (name,&kind) in &opts.types {
        let i=field(name)?;
        if Some(i)==id && kind!=Input::String {
            return Err("Unique IDs must stay as text".into());
        }
        if xy.is_some_and(|(x,y)| i==x||i==y) && !matches!(kind,Input::Integer|Input::Real) {
            return Err("Coordinate columns must be numeric".into());
        }
        typed[i]=Some(kind);
    }
    let epsg = if xy.is_some() {
        opts.epsg.unwrap_or(4326)
    } else {
        0
    };
    if xy.is_some() && !projection::supported(epsg) {
        return Err(format!("Unsupported EPSG:{epsg}"));
    }
    let marker = opts.missing.as_deref().unwrap_or("").trim();
    if marker.len() > 128 || marker.chars().any(char::is_control) {
        return Err("Invalid missing value marker".into());
    }
    // An identifier is literal text, never a missing-value sentinel.
    let missing = |j: usize, value: &str| {
        let text = value.trim();
        text.is_empty() || (Some(j) != id && text == marker)
    };
    let mut numeric: Vec<bool> = (0..columns.len()).map(|i| Some(i) != id).collect();
    for (i, record) in records.enumerate() {
        let fields = record?;
        if fields.len() != columns.len() {
            return Err(format!(
                "CSV record {}: expected {} fields",
                i + 2,
                columns.len()
            ));
        }
        if i >= 8_000_000 / columns.len() {
            return Err("CSV exceeds eight million cells".into());
        }
        for (j, s) in fields.iter().enumerate() {
            if typed[j].is_none() && !missing(j, s) && numeric[j] && number(s).is_none() {
                numeric[j] = false;
            }
        }
    }
    let rows = Records::new(bytes, sep).skip(1).enumerate().map(|(i, r)| {
        let fields = r?;
        let key = match id {
            Some(j) => fields[j].clone(),
            None => format!("row:{}", i + 1),
        };
        let geometry = if let Some((x, y)) = xy {
            let coord = |j: usize| {
                if missing(j,&fields[j]){
                    return Err(format!("CSV record {}: missing coordinate {}. Open as a table and use Points from Table to skip missing coordinates.",i+2,columns[j]));
                }
                fields[j]
                    .trim()
                    .parse::<f64>()
                    .map_err(|_| format!("CSV record {}: invalid coordinate {}", i + 2,columns[j]))
            };
            Geometry::Point(
                projection::longitude_latitude(epsg, [coord(x)?, coord(y)?])
                    .map_err(|e| format!("CSV record {}: {e}", i + 2))?,
            )
        } else {
            Geometry::Empty
        };
        let values = fields
            .into_iter()
            .enumerate()
            .map(|(j, s)| {
                if missing(j,&s) {
                    Ok(Value::Null)
                } else if let Some(kind)=typed[j] {
                    kind.read(s).map_err(|e|format!("CSV record {}, field {}: {e}",i+2,columns[j]))
                } else if numeric[j] {
                    Ok(Value::from(number(&s).expect("numeric type validated on first pass")))
                } else {
                    Ok(Value::String(s))
                }
            })
            .collect::<Result<Vec<_>,String>>()?;
        Ok((key, geometry, values))
    });
    let mut ds=Dataset::from_rows(epsg, columns.clone(), rows)?;
    ds.input_formats(&opts.types);
    if !opts.dbf.is_empty() {
        ds.dbf_formats(opts.dbf.iter().filter_map(|(name, &(kind, width, decimals))| {
            let selected = if Some(name) == opts.id.as_ref() {
                Some(Input::String)
            } else {
                opts.types.get(name).copied()
            };
            (selected == Some(kind)).then_some((name.as_str(), kind, width, decimals))
        }));
    }
    Ok(ds)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bom_quotes_multiline_mixed_and_ids() {
        let s="\u{feff}id;name;age;score;region;code\r\n01;\"a;\"\"b\"\"\nline\";17;;4;001\r\n02;A;2;3;south;200\r\n";
        let ds = read(
            s.as_bytes(),
            &Options {
                id: Some("id".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(ds.keys, ["01", "02"]);
        assert_eq!(ds.numeric_names(), ["age", "score"]);
        assert_eq!(ds.cell(0, 1), "a;\"b\"\nline");
        assert!(ds.cell(0, 3).is_null());
        assert_eq!(ds.cell(0, 4), "4");
        assert_eq!(ds.cell(0, 5), "001");
        assert_eq!(ds.epsg, 0);
        let snapshot = ds.snapshot();
        assert_eq!(
            Dataset::from_snapshot(snapshot.clone()).unwrap().snapshot(),
            snapshot
        );
    }
    #[test]
    fn projected_attributes_unchanged() {
        let opts = Options {
            x: Some("east".into()),
            y: Some("north".into()),
            epsg: Some(3857),
            ..Default::default()
        };
        let ds = read(b"east\tnorth\na", &opts);
        assert!(ds.is_err());
        let ds = read(b"east\tnorth\n261845.706243938\t6250564.349543124", &opts).unwrap();
        assert_eq!(ds.numeric("east"), [261845.706243938]);
        let Geometry::Point([x, y]) = ds.geometries[0] else {
            panic!()
        };
        assert!((x - 2.3522).abs() < 1e-8 && (y - 48.8566).abs() < 1e-8);
        let snapshot = ds.snapshot();
        assert_eq!(
            Dataset::from_snapshot(snapshot.clone()).unwrap().snapshot(),
            snapshot
        );
    }
    #[test]
    fn single_numeric_field_restores_without_creating_another_column() {
        for (input, columns) in [
            ("score\n3\n5", vec!["score"]),
            ("code|score\n01|3\n02|5", vec!["code", "score"]),
        ] {
            let ds = read(input.as_bytes(), &Options::default()).unwrap();
            assert_eq!(ds.columns, columns);
            assert_eq!(ds.numeric_names(), ["score"]);
            let d = crate::model::Data::new("Single".into(), ds).unwrap();
            let restored = crate::model::Data::from_project(&d.save().unwrap()).unwrap();
            let dataset = restored.table.dataset();
            assert_eq!(dataset.columns, columns);
            assert_eq!(dataset.numeric("score"), [3., 5.]);
            assert_eq!(dataset.x_name, "score");
            assert_eq!(dataset.y_name, "score");
            assert_eq!(restored.theme.x, restored.theme.y);
        }
    }
    #[test]
    fn rejects_malformed_data() {
        for content in [
            "a,b\n1,2,3",
            "a,a\n1,2",
            "a,b\n1,\"2",
            "a,b\n1,\"2\"x",
            "a,b\n\"1,2",
            "a,b\n1,2\"",
            "a,b\ntext,word",
            "a,b\n1,2\n3",
        ] {
            assert!(
                read(content.as_bytes(), &Options::default()).is_err(),
                "{content}"
            );
        }
        assert!(read(
            b"id,a,b\n01,1,2\n01,3,4",
            &Options {
                id: Some("id".into()),
                ..Default::default()
            }
        )
        .is_err());
        assert!(read(
            b"a,b\n181,0",
            &Options {
                x: Some("a".into()),
                y: Some("b".into()),
                ..Default::default()
            }
        )
        .is_err());
    }
}
