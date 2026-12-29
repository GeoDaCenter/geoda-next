//! Vol. 1 §3.8. Each pair joins immutable source slots via a user-selected
//! key. A map selection only visits direct neighbours. No feedback through
//! a shared key or mutating the independent histories of inactive tables.
use crate::{
    dataset::{planar_geometry, Dataset, Geometry},
    model::{project, Data},
    selection::Mode,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;

const MAX_EDGES: usize = 1_000_000;
const MAX_SEGMENTS: usize = 2_000_000;

/// Inactive map layers have independent styling. The current layer is always
/// styled by its thematic legend.
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Appearance {
    pub fill: Option<[u8; 3]>,
    pub outline: [u8; 3],
    pub visible: bool,
    pub boundary: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub radius: Option<u8>,
}

impl Appearance {
    pub(crate) fn validate(&self, d: &Data) -> Result<(), String> {
        if self.boundary && (d.polygons.is_empty() || !self.visible) {
            return Err("A map boundary requires visible polygon outlines.".into());
        }
        if let Some(radius) = self.radius {
            if !(1..=32).contains(&radius)
                || !d.polygons.is_empty()
                || !d.rows.iter().any(|[u, v, _, _]| *u >= 0. && *v >= 0.)
            {
                return Err("Use a point layer and a radius of 1–32 pixels.".into());
            }
        }
        Ok(())
    }
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Config {
    layers: [usize; 2],
    fields: [String; 2],
    lines: bool,
    color: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Choice {
    field: String,
    associated: String,
    lines: bool,
    color: String,
}

pub(crate) struct Association {
    pub config: Config,
    rgb: [f32; 3],
    pairs: Vec<[u32; 2]>,
    unmatched: [Vec<usize>; 2],
    centers: [Vec<Option<[f64; 2]>>; 2],
}

impl Association {
    fn side(&self, layer: usize) -> Option<usize> {
        self.config.layers.iter().position(|&k| k == layer)
    }
    fn joins(&self, source: usize, target: usize) -> bool {
        source != target && self.side(source).is_some() && self.side(target).is_some()
    }
    pub fn move_layer(&mut self, from: usize, to: Option<usize>) {
        for i in &mut self.config.layers {
            if let Some(j) = to {
                if *i == from {
                    *i = j
                } else if *i == j {
                    *i = from
                }
            } else if *i > from {
                *i -= 1
            }
        }
    }
    fn visit(&self, side: usize, bits: &[u8], mut matched: impl FnMut(usize, usize)) {
        for pair in &self.pairs {
            let source = pair[side] as usize;
            if bits[source] != 0 {
                matched(source, pair[1 - side] as usize);
            }
        }
    }
}

fn key(ds: &Dataset, row: usize, col: Option<usize>) -> Option<String> {
    // Classic MapLayer::GetKeyColumnData uses source slots, starting at 0.
    let Some(col) = col else {
        return Some(row.to_string());
    };
    match ds.cell(row, col) {
        Value::String(s) if !s.trim().is_empty() => Some(s.trim().to_owned()),
        Value::Number(n) => n
            .as_f64()
            .map(|v| if v == 0. { "0".into() } else { v.to_string() }),
        Value::Bool(v) => Some(v.to_string()),
        _ => None,
    }
}

fn centers(ds: &Dataset) -> Vec<Option<[f64; 2]>> {
    ds.geometries
        .iter()
        .map(|g| planar_geometry::center(g, false).ok().map(project))
        .collect()
}

impl Data {
    fn linked_data(&self, index: usize) -> &Data {
        self.layers[index].data.as_deref().unwrap_or(self)
    }

    /// Full extents include all rings of all selected features. An association
    /// previews linked rows without overwriting the other table's selection.
    pub(crate) fn fit_layer(&mut self, index: usize, selected: bool) -> Result<(), String> {
        if !self.layers[index].visible {
            return Err("Show this layer before zooming.".into());
        }
        let d = self.linked_data(index);
        let mut flags = d.table.store.bits();
        let mut linked;
        if selected
            && self
                .associations
                .iter()
                .any(|a| a.joins(self.active(), index))
        {
            linked = vec![0; d.rows.len()];
            for slot in self.associated_slots(index)? {
                linked[slot] = 1;
            }
            flags = &linked;
        }
        let include = |slot: usize| !selected || flags[slot] != 0;
        let mut lo = [f32::INFINITY; 2];
        let mut hi = [f32::NEG_INFINITY; 2];
        let mut push = |point: [f32; 2]| {
            for i in 0..2 {
                lo[i] = lo[i].min(point[i]);
                hi[i] = hi[i].max(point[i]);
            }
        };
        for (i, &[u, v, _, _]) in d.rows.iter().enumerate() {
            if u >= 0. && v >= 0. && include(i) {
                push([u, v]);
            }
        }
        for polygon in &d.polygons {
            if include(polygon.slot) {
                for &xy in polygon.rings.iter().flatten() {
                    push(xy);
                }
            }
        }
        if !lo[0].is_finite() {
            return Err("No matching features with geometry to zoom to.".into());
        }
        let span = (hi[0] - lo[0]).max(hi[1] - lo[1]);
        let fraction = if selected { 0.9 } else { 1. };
        let zoom = (fraction / span.max(1e-6)).clamp(1., 24.);
        let half = 0.5 / zoom;
        let center = |i: usize| lo[i].midpoint(hi[i]).clamp(half, 1. - half);
        self.camera = [center(0), center(1), zoom];
        Ok(())
    }

    pub(crate) fn association_config(&self) -> Vec<Config> {
        self.associations.iter().map(|l| l.config.clone()).collect()
    }

    pub(crate) fn install_association(
        &mut self,
        config: Config,
        replace: bool,
    ) -> Result<(), String> {
        let [a, b] = config.layers;
        if a == b || a >= self.layers.len() || b >= self.layers.len() {
            return Err("Select two distinct project layers.".into());
        }
        let mut rgb = [0.; 3];
        if config.color.len() != 7 || !config.color.starts_with('#') || !config.color.is_ascii() {
            return Err("Use a six-digit RGB color.".into());
        }
        for (i, v) in rgb.iter_mut().enumerate() {
            *v = u8::from_str_radix(&config.color[1 + 2 * i..3 + 2 * i], 16)
                .map_err(|_| "Invalid line color")? as f32
                / 255.;
        }
        let mut budget = MAX_EDGES;
        for r in &self.associations {
            if !r.joins(a, b) {
                budget -= r.pairs.len();
            } else if !replace {
                return Err("Duplicate layer association.".into());
            }
        }
        let left = self.linked_data(a).table.dataset();
        let right = self.linked_data(b).table.dataset();
        if left.epsg == 0 || right.epsg == 0 {
            return Err("Highlight associations require two spatial layers.".into());
        }
        let col = |ds: &Dataset, i: usize| {
            // Empty is the classic "(Use Sequences)" key. Real names, including
            // one literally called "(Use Sequences)", remain ordinary columns.
            if config.fields[i].is_empty() {
                return Ok(None);
            }
            ds.columns
                .iter()
                .position(|n| n == &config.fields[i])
                .map(Some)
                .ok_or("Unknown association field.")
        };
        let (ca, cb) = (col(left, 0)?, col(right, 1)?);
        let mut lookup = HashMap::<String, Vec<u32>>::new();
        for i in 0..right.keys.len() {
            if let Some(k) = key(right, i, cb) {
                lookup.entry(k).or_default().push(i as u32);
            }
        }
        let mut pairs = Vec::new();
        for i in 0..left.keys.len() {
            if let Some(matches) = key(left, i, ca).and_then(|k| lookup.get(&k)) {
                if pairs.len() + matches.len() > budget {
                    return Err("Over one million matched pairs. Use a more specific key.".into());
                }
                pairs.extend(matches.iter().map(|&j| [i as u32, j]));
            }
        }
        if pairs.is_empty() {
            return Err("No matching non-empty association keys.".into());
        }
        // Reserve enough GPU instance capacity even if the entire active
        // layer is selected. Reject rather than silently clipping highlights.
        for i in [a, b] {
            let mut target_budget = 0usize;
            for other in 0..self.layers.len() {
                let edges = if (i == a && other == b) || (i == b && other == a) {
                    pairs.len()
                } else if let Some(link) = self.associations.iter().find(|r| r.joins(i, other)) {
                    link.pairs.len()
                } else {
                    continue;
                };
                let d = self.linked_data(other);
                let outline = d
                    .polygons
                    .iter()
                    .flat_map(|p| &p.rings)
                    .map(|ring| ring.len())
                    .sum::<usize>();
                target_budget = target_budget.saturating_add(edges + outline + d.rows.len());
            }
            if target_budget > MAX_SEGMENTS {
                return Err("Association exceeds two million map segments. Simplify geometry or link fewer layers.".into());
            }
        }
        let centers = if config.lines {
            [centers(left), centers(right)]
        } else {
            Default::default()
        };
        let mut matched = [vec![false; left.keys.len()], vec![false; right.keys.len()]];
        for &[l, r] in &pairs {
            matched[0][l as usize] = true;
            matched[1][r as usize] = true;
        }
        let unmatched = matched.map(|side| {
            side.into_iter()
                .enumerate()
                .filter_map(|(i, hit)| (!hit).then_some(i))
                .collect()
        });
        let association = Association {
            unmatched,
            config,
            rgb,
            pairs,
            centers,
        };
        if let Some(old) = self.associations.iter_mut().find(|l| l.joins(a, b)) {
            *old = association;
        } else {
            self.associations.push(association);
        }
        Ok(())
    }

    pub(crate) fn set_association(&mut self, target: usize, value: Value) -> Result<(), String> {
        let request: Choice =
            serde_json::from_value(value).map_err(|_| "Invalid association options.")?;
        self.install_association(
            Config {
                layers: [self.active(), target],
                fields: [request.associated, request.field],
                lines: request.lines,
                color: request.color,
            },
            true,
        )
    }

    pub(crate) fn clear_association(&mut self, target: usize) -> Result<(), String> {
        let source = self.active();
        let pos = self
            .associations
            .iter()
            .position(|r| r.joins(source, target))
            .ok_or("No such association.")?;
        self.associations.remove(pos);
        Ok(())
    }

    pub(crate) fn remove_associated_layer(&mut self, target: usize) {
        self.associations.retain_mut(|r| {
            if r.side(target).is_some() {
                return false;
            }
            r.move_layer(target, None);
            true
        });
    }

    pub(crate) fn validate_associated_field(&self, targets: &[String]) -> Result<(), String> {
        let current = self.active();
        if self.associations.iter().any(|r| {
            r.side(current)
                .is_some_and(|i| targets.contains(&r.config.fields[i]))
        }) {
            return Err("Clear Highlight Association before changing its key field.".into());
        }
        Ok(())
    }

    /// A deliberate transfer is undoable on the destination table. A plain
    /// layer switch leaves both selections intact, including partial groups.
    pub fn associated_slots(&self, target: usize) -> Result<Vec<usize>, String> {
        let source = self.active();
        let link = self
            .associations
            .iter()
            .find(|r| r.joins(source, target))
            .ok_or("No such association.")?;
        let mut slots = vec![false; self.linked_data(target).rows.len()];
        link.visit(
            link.side(source).unwrap(),
            self.table.store.bits(),
            |_, j| slots[j] = true,
        );
        Ok(slots
            .into_iter()
            .enumerate()
            .filter_map(|(i, v)| v.then_some(i))
            .collect())
    }

    pub(crate) fn select_associated(&mut self, target: usize) -> Result<(), String> {
        let slots = self.associated_slots(target)?;
        if slots.is_empty() {
            return Err("Select observations with a matching association key.".into());
        }
        let next = self.layers[target]
            .data
            .as_mut()
            .ok_or("Invalid target layer.")?;
        let store = &mut next.table.store;
        store
            .apply(store.revision(), Mode::Replace, &slots)
            .map_err(|e| e.to_string())?;
        next.plot.set_selection(store.bits());
        Ok(())
    }

    pub(crate) fn select_unmatched(&mut self, target: usize) -> Result<(), String> {
        let source = self.active();
        let link = self
            .associations
            .iter()
            .find(|r| r.joins(source, target))
            .ok_or("No such association.")?;
        let slots = &link.unmatched[link.side(source).unwrap()];
        if slots.is_empty() {
            return Err("All source records have matching keys.".into());
        }
        let store = &mut self.table.store;
        store
            .apply(store.revision(), Mode::Replace, slots)
            .map_err(|e| e.to_string())?;
        self.plot.set_selection(store.bits());
        Ok(())
    }

    pub fn association_counts(&self) -> Value {
        let active = self.active();
        Value::Array(
            self.associations
                .iter()
                .filter_map(|link| {
                    let side = link.side(active)?;
                    let target = link.config.layers[1 - side];
                    let slots = self.associated_slots(target).ok()?;
                    let mut info =
                        json!({"target":target,"related":slots.len(),"pairs":link.pairs.len()});
                    let unmatched = &link.unmatched[side];
                    if !unmatched.is_empty() {
                        let bits = self.table.store.bits();
                        info["unmatched"] = json!(unmatched.len());
                        info["selectedUnmatched"] =
                            json!(unmatched.iter().filter(|&&i| bits[i] != 0).count());
                    }
                    Some(info)
                })
                .collect(),
        )
    }

    // Each WebGPU instance is an anti-aliased line or circular marker:
    // two normalized map endpoints, RGB and logical half-width. Native and
    // Wasm send identical records. Static map textures remain untouched.
    pub fn association_segments(&self) -> Vec<[f32; 8]> {
        let mut segments = Vec::new();
        if self.associations.is_empty() || self.table.store.count() == 0 {
            return segments;
        }
        let active = self.active();
        if !self.layers[active].visible {
            return segments;
        }
        let norm = |[x, y]: [f64; 2]| {
            [
                ((x - self.extent[0]) / self.extent[2]) as f32,
                ((y - self.extent[1]) / self.extent[3]) as f32,
            ]
        };
        for link in &self.associations {
            let Some(side) = link.side(active) else {
                continue;
            };
            let target = link.config.layers[1 - side];
            if !self.layers[target].visible {
                continue;
            }
            let other = self.linked_data(target);
            let mut selected = vec![false; other.rows.len()];
            let [r, g, b] = link.rgb;
            link.visit(side, self.table.store.bits(), |i, j| {
                selected[j] = true;
                if link.config.lines {
                    if let (Some(a), Some(bxy)) = (link.centers[side][i], link.centers[1 - side][j])
                    {
                        let [x, y] = norm(a);
                        let [u, v] = norm(bxy);
                        segments.push([x, y, u, v, r, g, b, 0.75]);
                    }
                }
            });
            for (slot, flag) in selected.iter().enumerate() {
                if !flag {
                    continue;
                }
                if let Geometry::Point(_) = other.table.dataset().geometries[slot] {
                    let [x, y, _, _] = other.rows[slot];
                    let size = other
                        .appearance
                        .as_ref()
                        .and_then(|s| s.radius)
                        .map_or(3.5, |r| (f32::from(r) + 1.).max(3.5));
                    segments.push([x, y, x, y, 1., 0.39, 0.075, size]);
                }
            }
            for poly in &other.polygons {
                if !selected[poly.slot] {
                    continue;
                }
                for ring in &poly.rings {
                    for edge in ring.windows(2) {
                        let [[x, y], [u, v]] = [edge[0], edge[1]];

                        segments.push([x, y, u, v, 1., 0.39, 0.075, 1.25]);
                    }
                }
            }
        }
        segments
    }
}
