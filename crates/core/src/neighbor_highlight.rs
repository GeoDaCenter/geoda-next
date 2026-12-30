//! The map highlights one hop of the *active* matrix. Neighbors are a
//! transient overlay, independent of the selection (and of undo/redo).
use crate::model::Data;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NeighborStyle {
    pub fill: [u8; 3],
    pub outline: [u8; 3],
}

impl NeighborStyle {
    // RGB packed in a u24 is exactly representable in the shared f32 uniform.
    pub fn uniform(self) -> [f32; 2] {
        [self.fill, self.outline].map(|[r, g, b]| u32::from_le_bytes([r, g, b, 0]) as f32)
    }
}

impl Data {
    pub fn neighbor_style(&self) -> Option<NeighborStyle> {
        self.weights_manager.active.as_ref().and(self.neighbors)
    }

    pub fn neighbor_slots(&self) -> Option<Vec<usize>> {
        self.neighbor_style()?;
        let active = self.weights_manager.current()?;
        let selected = &self.table.store;
        if selected.count() == 0 {
            return Some(vec![]);
        }
        let mut flags = selected.bits().to_vec();
        let mut slots = Vec::new();
        for (i, &bit) in selected.bits().iter().enumerate() {
            if bit == 0 {
                continue;
            }
            for &j in &active.matrix.neighbors[i] {
                if flags[j] == 0 {
                    flags[j] = 1;
                    slots.push(j);
                }
            }
        }
        Some(slots)
    }
}
