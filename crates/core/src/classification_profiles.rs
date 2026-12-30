//! Named classification definitions live alongside a layer's theme, never
//! inside a dataset column. A definition can be applied to another variable
//! without rescaling the cut-offs (GeoDa vol. 1, Figure 4.19).
use crate::{dataset::Dataset, model::Data, theme::Theme};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const LIMIT: usize = 32;
const PREFIX: &str = "custom:";

#[derive(Clone, Copy, Default, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Boundary {
    /// Lower half strict, upper half inclusive (GeoDa user-defined breaks).
    #[default]
    Mixed,
    /// [a, b) as used by equal intervals and natural breaks.
    Lower,
    /// (a, b] matches the original Next v1 codec and unique values.
    Upper,
}
impl Boundary {
    pub fn split(self, count: usize) -> usize {
        match self {
            Self::Mixed => count.div_ceil(2),
            Self::Lower => count,
            Self::Upper => 0,
        }
    }
    pub fn index(self, cuts: &[f64], value: f64) -> usize {
        let split = self.split(cuts.len());
        cuts[..split].partition_point(|&v| v <= value)
            + cuts[split..].partition_point(|&v| v < value)
    }
    pub fn label(self, cuts: &[f64], i: usize) -> String {
        let n = cuts.len();
        if n == 0 {
            return "(-∞, ∞)".into();
        }
        let split = self.split(n);
        if i == 0 {
            return format!("{} {}", if split > 0 { "<" } else { "≤" }, cuts[0]);
        }
        if i == n {
            return format!("{} {}", if split == n { "≥" } else { ">" }, cuts[n - 1]);
        }
        format!(
            "{}{}, {}{}",
            if i <= split { "[" } else { "(" },
            cuts[i - 1],
            cuts[i],
            if i < split { ")" } else { "]" }
        )
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub title: String,
    pub breaks: Vec<f64>,
    pub colors: Vec<String>,
    pub labels: Option<Vec<String>>,
    #[serde(default)]
    pub boundary: Boundary,
}

pub fn rgb(input: &str) -> Result<[u8; 3], String> {
    if input.len() != 7
        || !input.starts_with('#')
        || !input.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
    {
        return Err("Expected a #RRGGBB color".into());
    }
    let mut result = [0; 3];
    for (i, c) in result.iter_mut().enumerate() {
        *c = u8::from_str_radix(&input[1 + i * 2..3 + i * 2], 16)
            .map_err(|_| "Invalid category color")?;
    }
    Ok(result)
}
fn valid(s: &str) -> bool {
    !s.is_empty() && s.trim() == s && s.len() <= 128 && !s.chars().any(char::is_control)
}
impl Definition {
    pub fn validate(&self) -> Result<(), String> {
        if !valid(&self.title) {
            return Err("Enter a categories title of 1 to 128 bytes".into());
        }
        let n = self.breaks.len() + 1;
        if n > 10
            || self.breaks.iter().any(|v| !v.is_finite())
            || self.breaks.windows(2).any(|p| p[0] >= p[1])
        {
            return Err("Enter up to 9 strictly increasing, finite cut-offs".into());
        }
        if self.colors.len() != n
            || self
                .labels
                .as_ref()
                .is_some_and(|labels| labels.len() != n || labels.iter().any(|s| !valid(s)))
        {
            return Err(
                "Provide one color and one name per category, or choose automatic labels".into(),
            );
        }
        for c in &self.colors {
            rgb(c)?;
        }
        Ok(())
    }
    pub fn method(&self) -> String {
        format!("{PREFIX}{}", self.title)
    }
}

pub fn validate_all(profiles: &[Definition]) -> Result<(), String> {
    if profiles.len() > LIMIT {
        return Err(format!("Choose up to {LIMIT} named classifications"));
    }
    for (i, p) in profiles.iter().enumerate() {
        p.validate()?;
        if profiles[..i]
            .iter()
            .any(|d| d.title.eq_ignore_ascii_case(&p.title))
        {
            return Err("Choose a unique categories title".into());
        }
    }
    Ok(())
}

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase", deny_unknown_fields)]
pub enum Edit {
    // Create a named scheme from a secondary window without retheming the base map.
    Store {
        definition: Definition,
    },
    Put {
        prior: Option<String>,
        field: String,
        definition: Definition,
    },
    Set {
        field: String,
        method: String,
        k: usize,
    },
    Remove {
        title: String,
    },
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Save {
    pub name: String,
    pub field: String,
    pub method: String,
    pub k: usize,
    pub breaks: Vec<f64>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Companion {
    name: String,
    kind: String,
    text: String,
    #[serde(default)]
    primary: bool,
}

/// Decoded settings for an explicitly selected GeoJSON and matrix files.
/// No paths, connection strings or other .gda metadata enter the importer.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Classic {
    pub name: String,
    pub field: String,
    pub profiles: Vec<Definition>,
    pub active: Option<usize>,
    #[serde(default)]
    pub time: Option<crate::time_groups::Config>,
    #[serde(default)]
    pub weights: Vec<Companion>,
}

impl Data {
    /// Apply to a newly loaded candidate so validation precedes publication.
    pub fn with_classic(
        mut self,
        transfer: Option<Classic>,
        standalone_geojson: bool,
    ) -> Result<Self, String> {
        if let Some(c) = transfer {
            if !standalone_geojson
                || c.name.trim().is_empty()
                || c.name.len() > 255
                || c.name
                    .chars()
                    .any(|ch| ch.is_control() || matches!(ch, '/' | '\\' | ':'))
            {
                return Err("Select a GeoDa project with its matching GeoJSON.".into());
            }
            if let Some(active) = c.active {
                let selected = c
                    .profiles
                    .get(active)
                    .ok_or("Choose a custom classification.")?;
                if c.profiles.iter().any(|p| p.boundary != Boundary::Mixed) {
                    return Err("GeoDa requires mixed boundaries for user-defined breaks.".into());
                }
                let method = selected.method();
                let k = selected.colors.len();
                self.theme = Theme::build(
                    self.table.dataset(),
                    &self.theme.x,
                    &self.theme.y,
                    &c.field,
                    &method,
                    k,
                    c.profiles,
                )?;
            } else if !c.profiles.is_empty() || !c.field.is_empty() {
                return Err("Choose a custom classification.".into());
            }
            if let Some(time) = c.time {
                self.edit_time(crate::time_groups::Edit::Define {
                    before: None,
                    labels: time.labels,
                    groups: time.groups,
                })?;
            }
            let mut primary = None;
            for companion in c.weights {
                if !matches!(companion.kind.as_str(), "gal" | "gwt") {
                    return Err("Choose a GAL or GWT companion file.".into());
                }
                if companion.primary && primary.replace(companion.name.clone()).is_some() {
                    return Err("The project specifies multiple default weights.".into());
                }
                self.weights_manager.apply(
                    self.table.dataset(),
                    crate::weights_manager::Edit::Create {
                        name: companion.name,
                        id: "__geoda_id".into(),
                        kind: companion.kind,
                        params: serde_json::json!({"text": companion.text}),
                    },
                )?;
            }
            if let Some(name) = primary {
                self.weights_manager.apply(
                    self.table.dataset(),
                    crate::weights_manager::Edit::Activate { name },
                )?;
            }
            self.name = c.name;
        }
        Ok(self)
    }
}

impl Data {
    pub fn edit_categories(&mut self, edit: Edit) -> Result<(), String> {
        if self.table.store.is_active() {
            return Err("Finish the current brush first".into());
        }
        let t = &self.theme;
        let mut profiles = t.profiles.clone();
        let (field, method, k) = match edit {
            Edit::Store { definition } => {
                profiles.push(definition);
                validate_all(&profiles)?;
                self.theme.profiles = profiles;
                return Ok(());
            }
            Edit::Put {
                prior,
                field,
                definition,
            } => {
                let method = definition.method();
                let k = definition.breaks.len() + 1;
                if let Some(prior) = prior {
                    let slot = profiles
                        .iter_mut()
                        .find(|d| d.title == prior)
                        .ok_or("Unknown classification")?;
                    *slot = definition;
                } else {
                    profiles.push(definition);
                }
                (field, method, k)
            }
            Edit::Set { field, method, k } => (field, method, k),
            Edit::Remove { title } => {
                let pos = profiles
                    .iter()
                    .position(|d| d.title == title)
                    .ok_or("Unknown classification")?;
                if profiles.remove(pos).method() == t.method {
                    (t.field.clone(), "geoquantile".to_string(), 5)
                } else {
                    (t.field.clone(), t.method.clone(), t.k)
                }
            }
        };
        let mut next = Theme::build(
            self.table.dataset(),
            &t.x,
            &t.y,
            &field,
            &method,
            k,
            profiles,
        )?;
        next.time = t.time.clone();
        self.theme = next;
        Ok(())
    }
    pub(crate) fn save_categories(&mut self, save: Save) -> Result<(), String> {
        let t = &self.theme;
        if t.field != save.field
            || t.method != save.method
            || t.k != save.k
            || t.breaks != save.breaks
        {
            return Err("The map classification changed. Reopen Save Categories.".into());
        }
        let name = save.name;
        let ds = self.table.dataset();
        if !valid(&name)
            || matches!(
                name.to_ascii_lowercase().as_str(),
                "geometry" | "__geoda_id" | "__geoda_ids"
            )
            || ds
                .columns
                .iter()
                .any(|field| field.eq_ignore_ascii_case(&name))
        {
            return Err("Choose a new, non-reserved field name".into());
        }
        let keys = ds.keys.clone();
        self.table
            .append_fields(keys, vec![(name, t.category_values())])?;
        self.theme.refresh_fields(self.table.dataset());
        Ok(())
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Preview {
    field: String,
    method: String,
    k: usize,
    definition: Option<Definition>,
    #[serde(rename = "derivedValues")]
    derived_values: Option<Vec<f64>>,
    periods: Option<Vec<String>>,
    #[serde(rename = "naturalSeed")]
    natural_seed: Option<u32>,
}
pub fn preview(ds: &Dataset, options: &Value) -> Result<Value, String> {
    let request: Preview = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    // The rate editor previews computed values without adding a temporary
    // column. Preserve source slots so its histogram brushes the same rows.
    let derived;
    let ds = if let Some(values) = request.derived_values {
        if request.periods.is_some()
            || values.len() != ds.keys.len()
            || !values.iter().all(|v| v.is_finite())
        {
            return Err("Expected one finite value per observation".into());
        }
        derived = Dataset::from_rows(
            0,
            vec![request.field.clone()],
            ds.keys
                .iter()
                .zip(values)
                .map(|(key, v)| Ok((key.clone(), crate::dataset::Geometry::Empty, vec![json!(v)]))),
        )?;
        &derived
    } else {
        ds
    };
    let profiles = request.definition.into_iter().collect();
    let column = request.field.as_str();
    if request.natural_seed.is_some() && request.method != "geojenks" {
        return Err("Use a seed only for Natural Breaks".into());
    }
    let result = Theme::classify_with_seed(
        ds,
        (column, column),
        column,
        column,
        &request.method,
        request.k,
        profiles,
        request.natural_seed,
    )?;
    let mut lo = f64::INFINITY;
    let mut hi = f64::NEG_INFINITY;
    for &v in ds
        .numeric_buffer(column)
        .ok_or("Choose a numeric variable")?
        .iter()
    {
        if v.is_finite() {
            lo = lo.min(v);
            hi = hi.max(v);
        }
    }
    let mut result = json!({"theme":result.metadata(),"range":[lo,hi],"classes":result.assignments(),
        "keys":ds.keys,"codes":result.category_values()});
    if let Some(fields) = request.periods {
        if fields.is_empty()
            || fields.len() > ds.columns.len()
            || !fields.contains(&request.field)
            || fields
                .iter()
                .collect::<std::collections::HashSet<_>>()
                .len()
                != fields.len()
        {
            return Err("Select distinct columns from the same time series.".into());
        }
        // Read the Arrow data in place. Never assemble a temporary n × t matrix.
        for field in &fields {
            if field == column {
                continue;
            }
            for &v in ds
                .numeric_buffer(field)
                .ok_or("Unknown time variable")?
                .iter()
            {
                if v.is_finite() {
                    lo = lo.min(v);
                    hi = hi.max(v);
                }
            }
        }
        result["periodRange"] = json!([lo, hi]);
    }
    Ok(result)
}

pub fn sources(ds: &Dataset) -> Value {
    // A table can have many high-cardinality identifiers. Stop scanning a
    // column once the renderer's unique-values limit is exceeded.
    let mut candidates = Vec::new();
    for field in ds.numeric_names() {
        let Some(values) = ds.numeric_buffer(&field) else {
            continue;
        };
        let mut whole = true;
        let mut distinct = std::collections::HashSet::new();
        for &v in values.iter().filter(|v| v.is_finite()) {
            whole &= v.fract() == 0.;
            distinct.insert(if v == 0. { 0 } else { v.to_bits() });
            if distinct.len() > 64 {
                break;
            }
        }
        if (1..=64).contains(&distinct.len()) {
            candidates.push((field, whole, distinct.len()));
        }
    }
    candidates.sort_by_key(|(_, whole, n)| (!*whole, *n == 1));
    let fields: Vec<_> = candidates
        .into_iter()
        .map(|(field, integer, count)| json!({ "field":field,"integer":integer,"count":count }))
        .collect();
    json!(fields)
}

pub use geoda_statistics::quantile;

#[cfg(test)]
mod fixed_periods {
    use super::*;
    #[test]
    fn classic_editor_chicago() {
        let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/ChicagoCCA.geojson"))
            .unwrap();
        let mut o = json!({"field":"TOT_POP","method":"geojenks","k":3,"naturalSeed":123456789});
        let p = preview(&ds, &o).unwrap();
        assert_eq!(p["theme"]["breaks"], json!([29936., 63170.]));
        o["field"] = json!("UND5");
        assert_eq!(
            preview(&ds, &o).unwrap()["theme"]["breaks"],
            json!([2062., 4343.])
        );
        o["method"] = json!("geoequal");
        assert!(preview(&ds, &o).is_err());
    }

    #[test]
    fn car_ownership_ranges() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Oaxaca.geojson")).unwrap();
        let mut o = json!({"field":"p_CAR00","periods":["p_CAR00","p_CAR10","p_CAR20"],"method":"geoequal","k":6});
        let p = preview(&ds, &o).unwrap();
        assert_eq!(p["range"], json!([0., 46.75467547]));
        assert_eq!(p["periodRange"], json!([0., 65.81103222]));
        for bad in [
            json!(["p_CAR00", "absent"]),
            json!(["p_CAR00", "p_CAR00"]),
            json!(["p_CAR20"]),
        ] {
            o["periods"] = bad;
            assert!(preview(&ds, &o).is_err());
        }
    }
}
