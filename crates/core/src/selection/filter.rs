//! Selection Tool operates on source rows in a single revision-checked edit.
//! No sort order, SQL session or intermediate row vector crosses the host boundary.
use super::{Mode, SelectionStore};
use crate::brush17::BrushShape;
use crate::model::{Data, Kind, Layout};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "lowercase", deny_unknown_fields)]
enum Filter {
    New { field: String, min: f64, max: f64 },
    Sub { field: String, min: f64, max: f64 },
    Append { field: String, min: f64, max: f64 },
    Missing { field: String },
    Neighbors { weights: Option<String> },
    Spatial {
        shape: BrushShape,
        operation: Mode,
        bounds: [f32; 4],
    },
    Invert {},
    Clear {},
}

impl Data {
    pub fn selection_filter(&mut self, base: &str, options: Value) -> Result<Value, String> {
        let filter: Filter = serde_json::from_value(options).map_err(|e| e.to_string())?;
        let store: &SelectionStore = &self.table.store;
        let revision = store.revision();
        if revision.to_string() != base || store.is_active() {
            return Err("Selection changed during the query. Try again.".into());
        }
        let before = store.count();
        let bits = store.bits();
        let ds = self.table.dataset();
        let numbers = |name: &str| ds.numeric_buffer(name).ok_or("Choose a numeric variable.");
        let mut matched = 0;
        let mut kept = 0;
        let mut slots = Vec::new();
        let mut add = |i: usize, hit: bool| {
            let was = bits[i] != 0;
            matched += usize::from(hit);
            let keep = match filter {
                Filter::Sub { .. } if before != 0 => was && hit,
                Filter::Append { .. } => was || hit,
                Filter::Invert {} => !was,
                _ => hit,
            };
            if keep {
                kept += usize::from(was);
                slots.push(i);
            }
        };
        match &filter {
            Filter::New { field, min, max }
            | Filter::Sub { field, min, max }
            | Filter::Append { field, min, max } => {
                if min > max {
                    return Err("The lower bound must not exceed the upper bound.".into());
                }
                for (i, v) in numbers(field)?.iter().enumerate() {
                    add(i, min <= v && v <= max);
                }
            }
            Filter::Missing { field } => {
                for (i, v) in numbers(field)?.iter().enumerate() {
                    add(i, !v.is_finite());
                }
            }
            Filter::Neighbors { weights } => {
                if before == 0 {
                    return Err("Select observations first".into());
                }
                let entry = self.weights22.entry(weights.as_deref())?;
                let mut expanded = bits.to_vec();
                for (i, &bit) in bits.iter().enumerate() {
                    if bit != 0 {
                        for &j in &entry.matrix.neighbors[i] {
                            expanded[j] = 1;
                        }
                    }
                }
                for (i, bit) in expanded.into_iter().enumerate() {
                    add(i, bit != 0);
                }
            }
            Filter::Spatial { shape, operation, bounds } => {
                if !self.map_selectable() || !bounds.iter().all(|x| (0.0..=1.0).contains(x)) {
                    return Err("Use a visible map and normalized coordinates.".into());
                }
                // Full data extent, independent of window geometry and camera.
                let [_, _, dx, dy] = self.extent;
                let k = 1000. / dx.max(dy);
                let size = [(dx * k) as f32, (dy * k) as f32];
                let layout = Layout { size, origin: [0.; 2], scale: size };
                let [x, y, u, v] = *bounds;
                let a = layout.point([x, y]);
                let b = layout.point([u, v]);
                let click = a == b;
                let hits = self.shape_hits(Kind::Map, layout, a, b, click, *shape);
                let mask = SelectionStore::map_mask(bits, *operation, &hits, click)
                    .map_err(|e| e.to_string())?;
                for (i, bit) in mask.into_iter().enumerate() {
                    add(i, bit != 0);
                }
                matched = hits.len();
            }
            Filter::Invert {} => {
                for i in 0..bits.len() {
                    add(i, false);
                }
            }
            Filter::Clear {} => {}
        }
        let total = slots.len();
        let store = &mut self.table.store;
        store
            .apply(revision, Mode::Replace, &slots)
            .map_err(|e| e.to_string())?;
        Ok(
            json!({"revision":store.revision().to_string(), "before":before,
            "matched":matched,"kept":kept,"added":total-kept,"removed":before-kept,
            "total":total}),
        )
    }
}
