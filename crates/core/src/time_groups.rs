//! One ordered sequence per layer. An empty field is a classic placeholder. Group names are virtual table
//! headings and never replace or duplicate the Arrow source columns.
use crate::{
    dataset::{Dataset, MAX_COLUMNS},
    model::Data,
    scatter_plot::selection_mask,
    weights::Weights,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::fmt::Write;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Group {
    pub name: String,
    pub fields: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    pub labels: Vec<String>,
    pub groups: Vec<Group>,
    pub index: usize,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Series {
    pub before: Config,
    pub name: String,
}

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase", deny_unknown_fields)]
pub enum Edit {
    Define {
        before: Option<Config>,
        labels: Vec<String>,
        groups: Vec<Group>,
    },
    Period {
        before: Config,
        change: PeriodChange,
    },
    Seek {
        index: usize,
    },
}

#[derive(Deserialize)]
#[serde(tag = "operation", rename_all = "lowercase", deny_unknown_fields)]
pub enum PeriodChange {
    Add { label: String, fields: Vec<String> },
    Remove { index: usize },
}

fn valid(s: &str) -> bool {
    !s.is_empty() && s == s.trim() && s.len() <= 128 && !s.chars().any(char::is_control)
}
impl Config {
    pub fn validate(&self, ds: &Dataset) -> Result<(), String> {
        if self.labels.len() < 2
            || self.groups.is_empty()
            || self.index >= self.labels.len()
            || self.labels.len() + self.groups.len() + 4 > MAX_COLUMNS
        {
            return Err(
                "Choose at least two periods and one group with a valid current time".into(),
            );
        }
        let mut headers: HashSet<_> = ["stid", "id", "time", "select"]
            .map(String::from)
            .into_iter()
            .collect();
        for label in &self.labels {
            if !valid(label) || !headers.insert(format!("t_{}", label.to_lowercase())) {
                return Err("Use distinct, nonempty time labels of at most 128 bytes".into());
            }
        }
        let mut used = HashSet::new();
        for group in &self.groups {
            if !valid(&group.name)
                || !headers.insert(group.name.to_lowercase())
                || ds
                    .columns
                    .iter()
                    .any(|s| s.eq_ignore_ascii_case(&group.name))
            {
                return Err(format!(
                    "Choose a new, distinct group name instead of '{}'",
                    group.name
                ));
            }
            if group.fields.len() != self.labels.len() {
                return Err("Every group must have exactly one variable per time period".into());
            }
            if group.fields.iter().all(String::is_empty) {
                return Err("Keep at least one source variable per time group".into());
            }
            for f in group.fields.iter().filter(|f| !f.is_empty()) {
                if ds.numeric_buffer(f).is_none() || !used.insert(f) {
                    return Err(format!(
                        "Variable '{f}' must be numeric and belong to a single period and group"
                    ));
                }
            }
        }
        Ok(())
    }
    pub fn resolve(&self, source: &str) -> String {
        self.groups
            .iter()
            .find(|group| group.fields.iter().any(|f| f == source))
            .map(|g| g.fields[self.index].clone())
            .unwrap_or_else(|| source.to_owned())
    }
    pub(crate) fn renamed(
        &self,
        rename: Option<&(String, String)>,
        ds: &Dataset,
    ) -> Result<Self, String> {
        let mut next = self.clone();
        if let Some((before, after)) = rename {
            for field in next.groups.iter_mut().flat_map(|g| &mut g.fields) {
                if field == before {
                    *field = after.clone();
                }
            }
        }
        next.validate(ds)
            .map_err(|e| format!("Edit the affected group in Time Editor first. {e}"))?;
        Ok(next)
    }
}

impl Data {
    pub fn edit_time(&mut self, edit: Edit) -> Result<(), String> {
        if self.table.store.is_active() {
            return Err("Finish the active brush first".into());
        }
        let time = match edit {
            Edit::Define {
                before,
                labels,
                groups,
            } => {
                let current = self.theme.time.as_ref();
                // Playback may change during editing. Only a structural edit
                // conflicts with a pending variable definition.
                let structure = |v: &Config| (v.labels.clone(), v.groups.clone());
                if before.as_ref().map(structure) != current.map(structure) {
                    return Err(
                        "Time groups changed. Reopen Time Editor to refresh the definition.".into(),
                    );
                }
                if groups.is_empty() {
                    if !labels.is_empty() {
                        return Err("Remove time labels when ungrouping the final variable".into());
                    }
                    self.theme.time = None;
                    return Ok(());
                }
                if current.is_some_and(|v| v.labels.len() != labels.len()) {
                    return Err(
                        "Ungroup the current variables before changing the number of periods"
                            .into(),
                    );
                }
                let index = current.map_or(0, |v| v.index);
                Config {
                    labels,
                    groups,
                    index,
                }
            }
            Edit::Period { before, change } => {
                let mut next = self.theme.time.clone().ok_or("Create a time group first")?;
                if before.labels != next.labels || before.groups != next.groups {
                    return Err("Time groups changed. Review the current periods.".into());
                }
                match change {
                    PeriodChange::Add { label, fields } => {
                        if fields.len() != next.groups.len() {
                            return Err("Choose one new variable per group".into());
                        }
                        next.labels.push(label);
                        for (group, field) in next.groups.iter_mut().zip(fields) {
                            group.fields.push(field);
                        }
                    }
                    PeriodChange::Remove { index } => {
                        if next.labels.len() <= 2 || index >= next.labels.len() {
                            return Err("Choose an existing period and keep at least two".into());
                        }
                        next.labels.remove(index);
                        for group in &mut next.groups {
                            group.fields.remove(index);
                        }
                        // Keep the same displayed period when an earlier slot is removed.
                        if index < next.index || next.index == next.labels.len() {
                            next.index -= 1;
                        }
                    }
                }
                next
            }
            Edit::Seek { index } => {
                let mut current = self
                    .theme
                    .time
                    .clone()
                    .ok_or("Create a group in Time Editor first")?;
                current.index = index;
                current
            }
        };
        time.validate(self.table.dataset())?;
        let t = &self.theme;
        // The removed source column still exists. Resolve the current
        // virtual group by name if that column has just left its series.
        let resolve = |source: &str| {
            if let Some(group) = t.time.as_ref().and_then(|prior| {
                prior
                    .groups
                    .iter()
                    .find(|g| g.fields.iter().any(|f| f == source))
            }) {
                if let Some(next) = time.groups.iter().find(|g| g.name == group.name) {
                    return next.fields[time.index].clone();
                }
            }
            time.resolve(source)
        };
        let y = resolve(&t.y);
        let field = resolve(&t.field);
        // The dependent axis and map follow the player. Independent X
        // remains anchored for the time-lagged scatter in Figure 9.9.
        if y.is_empty() || field.is_empty() {
            return Err("The active map or Y variable is missing at this period. Fill the placeholder first.".into());
        }
        if y != t.y || field != t.field {
            self.set_theme(&t.x.clone(), &y, &field, &t.method.clone(), t.k)?;
        }
        self.theme.time = Some(time);
        Ok(())
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Export {
    time: Config,
    #[serde(default)]
    selected: Vec<usize>,
    start: usize,
    limit: usize,
}

fn text(csv: &mut String, s: &str) {
    if s.contains([',', '"', '\n', '\r']) {
        csv.push('"');
        csv.push_str(&s.replace('"', "\"\""));
        csv.push('"');
    } else {
        csv.push_str(s);
    }
}

// Export one bounded row batch at a time. STID is 1-based and the default
// cross-sectional ID is 0-based in GeoDa VarGroupingEditorDlg.cpp.
pub fn export(ds: &Dataset, active: Option<&Weights>, raw: &Value) -> Result<Value, String> {
    export_with_id(ds, active, raw, None)
}
pub fn export_with_id(
    ds: &Dataset,
    active: Option<&Weights>,
    raw: &Value,
    id: Option<&str>,
) -> Result<Value, String> {
    let request = serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?;
    render(ds, active, request, id, false)
}

impl Data {
    /// Use the live, committed selection and time groups. Neither an export
    /// window nor a tool may provide replacement values for a source row.
    pub(crate) fn time_page(&self, start: usize, limit: usize) -> Result<Value, String> {
        let time = self.theme.time.clone().ok_or("Create a time group first")?;
        if limit == 0
            || limit > 2048
            || limit * (time.groups.len() + time.labels.len() + 4) > 131072
        {
            return Err("Choose a smaller space-time page".into());
        }
        let store = &self.table.store;
        if store.is_active() {
            return Err("Finish the active brush first".into());
        }
        let selected = store
            .bits()
            .iter()
            .enumerate()
            .filter_map(|(i, v)| (*v != 0).then_some(i))
            .collect();
        let ds = self.table.dataset();
        let current = self.weights_manager.current();
        let matrix = current.map(|w| w.topology(ds));
        let active = matrix
            .as_ref()
            .or_else(|| self.analysis.as_ref().map(|a| &a.weights));
        let req = Export {
            time,
            selected,
            start,
            limit,
        };
        let mut page = render(ds, active, req, current.map(|w| w.id.as_str()), true)?;
        page["revision"] = json!(store.revision().to_string());
        page["weights"] = json!(self.weights_manager.active);
        page["time"] = json!(self.theme.time);
        Ok(page)
    }
}

fn render(
    ds: &Dataset,
    active: Option<&Weights>,
    request: Export,
    id: Option<&str>,
    typed: bool,
) -> Result<Value, String> {
    let source = id.filter(|s| *s != "__geoda_id");
    let codes = source
        .map(|field| crate::weights_manager::ids(ds, field))
        .transpose()?;
    let Export {
        time,
        selected,
        start,
        limit,
    } = request;
    time.validate(ds)?;
    let mask = selection_mask(ds.keys.len(), &selected)?;
    let n = ds.keys.len();
    let total = n
        .checked_mul(time.labels.len())
        .ok_or("Too many space-time rows")?;
    if !(1..=4096).contains(&limit) || start >= total || active.is_some_and(|w| w.keys != ds.keys) {
        return Err("Invalid space-time export range or weights".into());
    }
    let mut csv = String::new();
    let mut gal = active.map(|_| String::new());
    let mut names = vec!["STID".to_owned(), source.unwrap_or("ID").to_owned()];
    if !selected.is_empty() {
        names.push("SELECT".into());
    }
    names.push("TIME".into());
    names.extend(time.labels.iter().map(|label| format!("T_{label}")));
    names.extend(time.groups.iter().map(|g| g.name.clone()));
    let mut rows = Vec::new();
    if start == 0 {
        for (i, name) in names.iter().enumerate() {
            if i > 0 {
                csv.push(',');
            }
            text(&mut csv, name);
        }
        csv.push('\n');
        if let Some(out) = gal.as_mut() {
            writeln!(out, "0 {total} SpaceTime STID").unwrap();
        }
    }
    let end = (start + limit).min(total);
    for t in start / n..=(end - 1) / n {
        let offset = t * n;
        let buffers = time
            .groups
            .iter()
            .map(|g| ds.numeric_buffer(&g.fields[t]))
            .collect::<Vec<_>>();
        for i in start.saturating_sub(offset)..n.min(end - offset) {
            let stid = offset + i + 1;
            let key = codes
                .as_ref()
                .map(|ids| &ids[i])
                .or_else(|| active.map(|w| &w.keys[i]));
            let mut row = Vec::with_capacity(names.len());
            if typed {
                row.extend([
                    json!(stid),
                    json!(key.cloned().unwrap_or_else(|| i.to_string())),
                ]);
            }
            write!(csv, "{stid},").unwrap();
            if let Some(key) = key {
                text(&mut csv, key);
            } else {
                write!(csv, "{i}").unwrap();
            }
            if !selected.is_empty() {
                let flag = u8::from(mask[i]);
                write!(csv, ",{flag}").unwrap();
                if typed {
                    row.push(json!(flag));
                }
            }
            csv.push(',');
            text(&mut csv, &time.labels[t]);
            if typed {
                row.push(json!(time.labels[t]));
            }
            for j in 0..time.labels.len() {
                csv.push_str(if t == j { ",1" } else { ",0" });
                if typed {
                    row.push(json!(u8::from(t == j)));
                }
            }
            for v in &buffers {
                csv.push(',');
                let number = v.as_ref().map(|col| col[i]).filter(|v| v.is_finite());
                if let Some(value) = number {
                    write!(csv, "{value}").unwrap();
                }
                if typed {
                    row.push(json!(number));
                }
            }
            if typed {
                rows.push(row);
            }
            csv.push('\n');
            if let (Some(w), Some(out)) = (active, gal.as_mut()) {
                let neighbors = &w.neighbors[i];
                writeln!(out, "{stid} {}", neighbors.len()).unwrap();
                for (j, k) in neighbors.iter().enumerate() {
                    if j > 0 {
                        out.push(' ');
                    }
                    write!(out, "{}", offset + k + 1).unwrap();
                }
                out.push('\n');
            }
        }
    }
    let mut result = json!({"csv":csv,"gal":gal,"total":total,"end":end});
    if typed {
        result["columns"] = json!(names);
        result["rows"] = Value::Array(rows.into_iter().map(Value::Array).collect());
    }
    Ok(result)
}
