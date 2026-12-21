//! GeoDa GAL adjacency lists. IDs on disk identify rows, never array indices.
//! The row and neighbor order on disk may differ from the table's source order.
use crate::{dataset::Dataset, weights::Weights};
use std::{collections::HashMap, fmt::Write};

const MAX_BYTES: usize = 64 * 1024 * 1024;

fn token(s: &str) -> bool {
    !s.is_empty()
        && !s
            .chars()
            .any(|c| c.is_control() || c.is_whitespace() || c == '"')
}

fn number(s: &str) -> Result<usize, String> {
    s.parse()
        .map_err(|_| "Expected a nonnegative GAL count".into())
}

fn header(line: &str) -> Result<(usize, Option<&str>), String> {
    // Legacy files use only a record count. Modern files add a type,
    // possibly quoted layer name, and a field identifying each observation.
    let Some((kind, rest)) = line.split_once(char::is_whitespace) else {
        return Ok((number(line)?, None));
    };
    if kind != "0" {
        return Err("Expected a GAL header starting with 0".into());
    }
    let rest = rest.trim_start();
    let Some((count, rest)) = rest.split_once(char::is_whitespace) else {
        return Ok((number(rest)?, None));
    };
    let (name, field) = rest
        .trim_start()
        .rsplit_once(char::is_whitespace)
        .ok_or("Missing GAL key field")?;
    let name = name.trim_end();
    let valid_name = token(name)
        || name
            .strip_prefix('"')
            .and_then(|s| s.strip_suffix('"'))
            .is_some_and(|s| {
                !s.trim().is_empty() && !s.contains('"') && !s.chars().any(char::is_control)
            });
    if !valid_name || !token(field) {
        return Err("Invalid GAL layer or key field".into());
    }
    Ok((number(count)?, (field != "ogc_fid").then_some(field)))
}

struct Record<'a> {
    key: &'a str,
    degree: usize,
    neighbors: &'a str,
}

fn mapping(
    ds: &Dataset,
    field: Option<&str>,
    rows: &[Record<'_>],
) -> Result<HashMap<String, usize>, String> {
    let n = ds.keys.len();
    let Some(field) = field else {
        // Record numbers must span a contiguous range, not necessarily 1..=n.
        let mut min = i64::MAX;
        for row in rows {
            min = min.min(
                row.key
                    .parse()
                    .map_err(|_| "Expected a GAL record number")?,
            );
        }
        min.checked_add((n - 1) as i64)
            .ok_or("Invalid GAL record range")?;
        return Ok((0..n).map(|i| ((min + i as i64).to_string(), i)).collect());
    };
    keyed_rows(ds, field, "GAL")
}

pub(crate) fn keyed_rows(
    ds: &Dataset,
    field: &str,
    format: &str,
) -> Result<HashMap<String, usize>, String> {
    let n = ds.keys.len();
    let column = if field == "__key__" {
        None
    } else {
        Some(
            ds.columns
                .iter()
                .position(|s| s == field)
                .ok_or_else(|| format!("Unknown {format} field {field}"))?,
        )
    };
    let mut map = HashMap::with_capacity(n);
    for i in 0..n {
        let key = match column {
            None => ds.keys[i].clone(),
            Some(j) => {
                let value = ds.cell(i, j);
                if let Some(s) = value.as_str() {
                    s.to_owned()
                } else if let Some(x) = value
                    .as_f64()
                    .filter(|x| x.fract() == 0. && x.abs() < 9_007_199_254_740_992.)
                {
                    (x as i64).to_string()
                } else {
                    return Err(format!(
                        "{format} field {field} needs text or integer IDs in every row"
                    ));
                }
            }
        };
        if !token(&key) || map.insert(key, i).is_some() {
            return Err(format!("Invalid or duplicate ID in {format} field {field}"));
        }
    }
    Ok(map)
}

impl Weights {
    pub fn from_gal(ds: &Dataset, bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() > MAX_BYTES {
            return Err("GAL file exceeds 64 MiB".into());
        }
        let text = std::str::from_utf8(bytes).map_err(|_| "GAL must be UTF-8")?;
        let mut lines = text
            .trim_start_matches('\u{feff}')
            .lines()
            .map(str::trim)
            .filter(|s| !s.is_empty());
        let (n, field) = header(lines.next().ok_or("Missing GAL header")?)?;
        if n == 0 || n != ds.keys.len() {
            return Err("GAL row count does not match dataset".into());
        }
        let mut rows = Vec::new();
        for i in 0..n {
            let mut parts = lines
                .next()
                .ok_or_else(|| format!("Missing GAL record {}", i + 1))?
                .split_whitespace();
            let key = parts.next().ok_or("Missing GAL row ID")?;
            let degree = number(parts.next().ok_or("Missing GAL neighbor count")?)?;
            if degree >= n || parts.next().is_some() {
                return Err(format!("Invalid GAL record {key}"));
            }
            // Some writers omit the empty line after an island.
            let neighbors = if degree == 0 {
                ""
            } else {
                lines.next().ok_or("Missing GAL neighbors")?
            };
            if neighbors.split_whitespace().count() != degree {
                return Err(format!("Incorrect GAL neighbor count for {key}"));
            }
            rows.push(Record {
                key,
                degree,
                neighbors,
            });
        }
        if lines.next().is_some() {
            return Err("Unexpected extra GAL rows".into());
        }
        let map = mapping(ds, field, &rows)?;
        let index = |key: &str| {
            map.get(key)
                .copied()
                .ok_or_else(|| format!("Unknown GAL ID {key}"))
        };
        let mut seen = vec![false; n];
        let mut neighbors = vec![vec![]; n];
        for row in rows {
            let i = index(row.key)?;
            if seen[i] {
                return Err(format!("Duplicate GAL record {}", row.key));
            }
            seen[i] = true;
            let list = &mut neighbors[i];
            list.reserve_exact(row.degree);
            for id in row.neighbors.split_whitespace() {
                let j = index(id)?;
                if i == j {
                    return Err(format!("GAL self-link at {}", row.key));
                }
                list.push(j);
            }
            list.sort_unstable();
            if list.windows(2).any(|w| w[0] == w[1]) {
                return Err(format!("Repeated GAL neighbor at {}", row.key));
            }
        }
        Ok(Self {
            numeric: None,
            keys: ds.keys.clone(),
            neighbors,
        })
    }

    /// For a named field, callers supply the field corresponding to Dataset.keys.
    /// Use __key__ for the dataset's keys when they are not a named column,
    /// or ogc_fid for portable one-based record numbers.
    pub fn to_gal(&self, name: &str, id: &str) -> Result<String, String> {
        if name.trim().is_empty()
            || name.contains('"')
            || name.chars().any(char::is_control)
            || !token(id)
        {
            return Err("Invalid GAL layer or key field".into());
        }
        let n = self.keys.len();
        if n == 0 || n != self.neighbors.len() {
            return Err("Invalid GAL row count".into());
        }
        let ids;
        let keys = if id == "ogc_fid" {
            ids = (1..=n).map(|i| i.to_string()).collect::<Vec<_>>();
            &ids
        } else {
            if !self.keys.iter().all(|k| token(k)) {
                return Err("GAL IDs cannot contain quotes or whitespace".into());
            }
            &self.keys
        };
        let label = if token(name) {
            name.to_owned()
        } else {
            format!("\"{name}\"")
        };
        let mut text = format!("0 {n} {label} {id}\n");
        for (i, row) in self.neighbors.iter().enumerate() {
            writeln!(&mut text, "{} {}", keys[i], row.len()).unwrap();
            for (pos, &j) in row.iter().enumerate() {
                if j >= n || j == i || (pos > 0 && j <= row[pos - 1]) {
                    return Err("Invalid GAL adjacency list".into());
                }
                if pos > 0 {
                    text.push(' ')
                }
                text.push_str(&keys[j]);
                if text.len() > MAX_BYTES {
                    return Err("GAL file exceeds 64 MiB".into());
                }
            }
            text.push('\n');
            if text.len() > MAX_BYTES {
                return Err("GAL file exceeds 64 MiB".into());
            }
        }
        Ok(text)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::csv;

    // Dataset keys deliberately differ from both the GAL string and integer columns.
    fn data() -> Dataset {
        csv::read(
            b"code,dept,score\n01,20,1\n10,30,2\n08,10,3\n04,40,4\n",
            &csv::Options::default(),
        )
        .unwrap()
    }

    #[test]
    fn string_and_integer_ids_preserve_table_order_and_islands() {
        let ds = data();
        let raw="\u{feff}0 4 \"Test layer\" code\r\n08 1\r\n01\r\n04 0\r\n\r\n01 2\r\n08 10\r\n10 1\r\n01\r\n";
        let w = Weights::from_gal(&ds, raw.as_bytes()).unwrap();
        assert_eq!(w.keys, ds.keys);
        assert_eq!(w.neighbors, [vec![1, 2], vec![0], vec![0], vec![]]);
        let numeric = b"0 4 layer dept\n40 0\n20 2\n10 30\n30 1\n20\n10 1\n20";
        assert_eq!(
            Weights::from_gal(&ds, numeric).unwrap().neighbors,
            w.neighbors
        );
        for field in ["__key__", "ogc_fid"] {
            let output = w.to_gal("Test layer", field).unwrap();
            assert!(output.starts_with(&format!("0 4 \"Test layer\" {field}\n")));
            let restored = Weights::from_gal(&ds, output.as_bytes()).unwrap();
            assert_eq!(restored.keys, w.keys);
            assert_eq!(restored.neighbors, w.neighbors);
        }
    }

    #[test]
    fn positional_ids_use_the_contiguous_range_not_file_order() {
        let ds = data();
        for head in ["4", "0 4", "0 4 layer ogc_fid"] {
            let raw = format!("{head}\n11 0\n12 1\n10\n10 2\n13 11\n13 0\n\n");
            let w = Weights::from_gal(&ds, raw.as_bytes()).unwrap();
            assert_eq!(w.neighbors, [vec![1, 3], vec![], vec![0], vec![]]);
        }
        assert!(Weights::from_gal(&ds, b"4\n10 0\n12 0\n13 0\n14 0\n").is_err());
    }

    #[test]
    fn malformed_gal_is_rejected() {
        let ds = data();
        let tail = "10 0\n08 0\n04 0\n";
        for first in [
            "01 1\n01\n",    // self
            "01 2\n10 10\n", // duplicate neighbor
            "01 1\n02\n",    // unknown neighbor
            "1 0\n",         // trimmed leading zero
            "10 0\n",        // duplicate row
            "",              // missing row
            "01 0\n01 0\n",  // extra row
            "01 2\n10\n",    // truncated list
            "01 1\n10 08\n", // extra neighbor
            "01 -1\n",
            "01 4\n",
            "01 0 extra\n",
        ] {
            let raw = format!("0 4 layer code\n{first}{tail}");
            assert!(Weights::from_gal(&ds, raw.as_bytes()).is_err(), "{raw}");
        }
        for head in [
            "0 3 layer code",
            "0 4 missing code extra",
            "0 4 layer missing",
            "0 4 \"layer code",
        ] {
            let raw = format!("{head}\n01 0\n{tail}");
            assert!(Weights::from_gal(&ds, raw.as_bytes()).is_err(), "{head}");
        }
    }

    #[test]
    fn field_must_identify_each_observation() {
        for pair in ["01,1\n01,2", "01,1\n,2", "1.2,1\n2.1,2"] {
            let ds = csv::read(
                format!("code,score\n{pair}").as_bytes(),
                &csv::Options::default(),
            )
            .unwrap();
            assert!(Weights::from_gal(&ds, b"0 2 layer code\n01 0\n02 0\n").is_err());
        }
    }

    #[test]
    fn guerry_keyed_export_uses_original_codes() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
        use crate::weights::Contiguity::{Queen, Rook};
        for rule in [Queen, Rook] {
            let w = Weights::build(&ds, rule).unwrap();
            let output = w.to_gal("Guerry", "CODE_DE").unwrap();
            assert!(output.starts_with("0 85 Guerry CODE_DE\n01 4\n"));
            let restored = Weights::from_gal(&ds, output.as_bytes()).unwrap();
            assert_eq!(restored.keys, ds.keys);
            assert_eq!(restored.neighbors, w.neighbors);
            assert_eq!(
                restored.moran(&ds, "Litercy").unwrap(),
                w.moran(&ds, "Litercy").unwrap()
            );
            assert!(w.to_gal("Guerry\nOther", "CODE_DE").is_err());
            assert!(w.to_gal("Guerry", "CODE DE").is_err());
        }
    }
}
