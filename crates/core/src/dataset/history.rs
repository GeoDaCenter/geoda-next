//! Per-layer, session-only table edits. Arrow batches share their unmodified
//! columns. Geometry, selections, time labels and project files stay separate.
use super::{
    column_edits::{Edit, Format},
    Dataset,
};
use crate::{
    table::View,
    theme::{MapStyle, Theme},
    Plot,
};
use arrow_array::RecordBatch;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{collections::BTreeMap, sync::Arc};

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Direction {
    Undo,
    Redo,
}

#[derive(Default)]
pub(crate) struct Journal {
    undo: Vec<Entry>,
    redo: Vec<Entry>,
}

fn axes(t: &Theme) -> [String; 3] {
    [t.x.clone(), t.y.clone(), t.field.clone()]
}

pub(crate) struct Entry {
    label: String,
    targets: Vec<String>,
    rename: Option<(String, String)>,
    batch: RecordBatch,
    names: Vec<String>,
    formats: BTreeMap<String, Format>,
    defaults: [String; 2],
    source_order: bool,
    axes: [String; 3],
    fallback: [String; 3],
    style: Option<MapStyle>,
    classification: (String, usize),
    view: Option<View>,
    bytes: usize,
    unavailable: Vec<String>,
}

impl Entry {
    pub fn before(ds: &Dataset, t: &Theme, edit: &Edit, view: Option<View>) -> Self {
        let mut targets = edit.targets().to_vec();
        let mut rename = None;
        let label = match edit {
            Edit::Cell { field, key, .. } => format!("Edit {field} · {key}"),
            Edit::Set { field, name, .. } if name != field => {
                rename = Some((name.clone(), field.clone()));
                targets.push(name.clone());
                format!("Rename {field} → {name}")
            }
            Edit::Set { field, .. } => format!("Properties · {field}"),
            Edit::Add { name, .. } => {
                targets.push(name.clone());
                format!("Add {name}")
            }
            Edit::Drop { field, .. } => format!("Delete {field}"),
            Edit::DropMany { fields, .. } => format!("Delete {} variables", fields.len()),
            Edit::Undrop { fields } => {
                targets = fields.clone();
                "Restore variables".into()
            }
            Edit::Recode { field, .. } => format!("Encode {field}"),
            Edit::ReplaceSeries { group, .. } => format!("Update {group}"),
            Edit::Restore { field } => format!("Restore {field}"),
            Edit::Assign { field, .. } | Edit::Replace { field, .. } => format!("Update {field}"),
        };
        Self {
            label,
            targets,
            rename,
            batch: ds.batch.clone(),
            names: ds.columns.clone(),
            formats: ds.formats.clone(),
            defaults: [ds.x_name.clone(), ds.y_name.clone()],
            source_order: ds.source_order,
            axes: axes(t),
            fallback: axes(t),
            style: t.style.clone(),
            classification: (t.method.clone(), t.k),
            view,
            bytes: 0,
            unavailable: vec![],
        }
    }
    fn describe(&self) -> Value {
        json!({"label":self.label,"rename":self.rename,"unavailable":self.unavailable})
    }
    fn check_fields(&mut self, ds: &Dataset) {
        self.unavailable.clear();
        for f in &self.targets {
            let mapped = self.mapped(f);
            if ds.numeric_buffer(f).is_some()
                && !self
                    .names
                    .iter()
                    .position(|n| n == mapped)
                    .is_some_and(|i| {
                        self.batch.column(i + 1).data_type() == &arrow_schema::DataType::Float64
                    })
            {
                self.unavailable.push(f.clone());
            }
        }
    }
    fn mapped<'a>(&'a self, field: &'a str) -> &'a str {
        self.rename
            .as_ref()
            .filter(|(a, _)| a == field)
            .map_or(field, |(_, b)| b)
    }
    fn exchange(&mut self, ds: &mut Dataset) {
        use std::mem::swap;
        swap(&mut self.batch, &mut ds.batch);
        swap(&mut self.names, &mut ds.columns);
        swap(&mut self.source_order, &mut ds.source_order);
        swap(&mut self.formats, &mut ds.formats);
        swap(&mut self.defaults[0], &mut ds.x_name);
        swap(&mut self.defaults[1], &mut ds.y_name);
    }
    fn restore(
        &mut self,
        ds: &mut Dataset,
        t: &Theme,
        view: &mut Option<View>,
    ) -> Result<(Theme, Plot), String> {
        self.exchange(ds);
        let result = (|| {
            let time = t
                .time
                .as_ref()
                .map(|cfg| cfg.renamed(self.rename.as_ref(), ds))
                .transpose()?;
            let available = ds.numeric_names();
            let current = axes(t);
            let [x, y, field] = std::array::from_fn(|i| {
                let source = if current[i] == self.fallback[i] {
                    &self.axes[i]
                } else {
                    self.mapped(&current[i])
                };
                available
                    .iter()
                    .find(|v| v.as_str() == source)
                    .unwrap_or(&self.axes[i])
                    .clone()
            });
            let mut next = Theme::build(ds, &x, &y, &field, &t.method, t.k, t.profiles.clone())?;
            // Reuse an intervening manual palette only if its categories still fit.
            // Otherwise recover the original palette for this revision.
            let kept = self.mapped(&t.field) == field && t.style.is_some()
                && next.apply_style(t.style.clone()).is_ok();
            if !kept && self.classification == (t.method.clone(), t.k) && self.axes[2] == field {
                next.apply_style(self.style.clone())?;
            }
            next.time = time;
            let plot = Plot::from_dataset(ds, &x, &y, 8)?;
            Ok((next, plot))
        })();
        if let Ok((next, _)) = &result {
            self.axes = axes(t);
            self.fallback = axes(next);
            self.style = t.style.clone();
            self.classification = (t.method.clone(), t.k);
            if let Some((a, b)) = &mut self.rename {
                std::mem::swap(a, b)
            }
            if self.names.len() != ds.columns.len() {
                std::mem::swap(&mut self.view, view)
            }
            self.check_fields(ds);
        } else {
            self.exchange(ds)
        }
        result
    }
}
impl Journal {
    pub fn describe(&self, info: &mut Value) {
        if let Some(e) = self.undo.last() {
            info["tableUndo"] = e.describe()
        }
        if let Some(e) = self.redo.last() {
            info["tableRedo"] = e.describe()
        }
    }
    pub fn targets(&self, direction: Direction) -> Result<&[String], String> {
        let stack = match direction {
            Direction::Undo => &self.undo,
            Direction::Redo => &self.redo,
        };
        stack
            .last()
            .map(|e| e.targets.as_slice())
            .ok_or_else(|| "No table edit available".into())
    }
    pub fn push(&mut self, mut e: Entry, ds: &Dataset, t: &Theme) {
        self.redo.clear();
        e.fallback = axes(t);
        e.check_fields(ds);
        // Count column buffers changed on either side, including a deleted
        // column or a newly inserted column retained during redo.
        for (batch, names) in [(&ds.batch, &ds.columns), (&e.batch, &e.names)] {
            for (i, f) in names.iter().enumerate() {
                if !e.targets.contains(f) {
                    continue;
                }
                let col = batch.column(i + 1);
                if !ds.batch.columns().iter().any(|c| Arc::ptr_eq(c, col))
                    || !e.batch.columns().iter().any(|c| Arc::ptr_eq(c, col))
                {
                    e.bytes += col.get_array_memory_size();
                }
            }
        }
        self.undo.push(e);
        while self.undo.len() > 1
            && (self.undo.len() > 20
                || self.undo.iter().map(|v| v.bytes).sum::<usize>() > 64 * 1024 * 1024)
        {
            self.undo.remove(0);
        }
    }
    pub fn step(
        &mut self,
        direction: Direction,
        ds: &mut Dataset,
        t: &Theme,
        view: &mut Option<View>,
    ) -> Result<(Theme, Plot), String> {
        let (from, to) = match direction {
            Direction::Undo => (&mut self.undo, &mut self.redo),
            Direction::Redo => (&mut self.redo, &mut self.undo),
        };
        let entry = from.last_mut().ok_or("No table edit available")?;
        let restored = entry.restore(ds, t, view)?;
        to.push(from.pop().unwrap());
        Ok(restored)
    }
}
