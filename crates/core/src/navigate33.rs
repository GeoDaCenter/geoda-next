//! Map handling for both hosts (Vol I §4.5.2). Clients pass endpoints in
//! normalized world coordinates, not canvas pixels or device coordinates.
use crate::model::Data;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum MapTool {
    #[default]
    Select,
    ZoomIn,
    ZoomOut,
    Pan,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Gesture {
    pub tool: MapTool,
    pub a: [f32; 2],
    pub b: [f32; 2],
    pub click: bool,
}

impl Data {
    /// Express Web Mercator's world edges in the project's normalized coordinates.
    /// Share the same limits with both renderers, project loading and automation.
    pub fn camera_bounds(&self) -> [[f32; 2]; 2] {
        use std::f64::consts::PI;
        std::array::from_fn(|axis| {
            let origin = self.extent[axis];
            let span = self.extent[axis + 2];
            if self.table.dataset().epsg == 0 || !span.is_finite() || span <= 0. {
                return [0., 1.];
            }
            let lo = ((-PI - origin) / span).min(0.) as f32;
            let hi = ((PI - origin) / span).max(1.) as f32;
            [lo, hi]
        })
    }

    pub fn valid_camera(&self, [x, y, z]: [f32; 3]) -> bool {
        let [[l, r], [t, b]] = self.camera_bounds();
        (l..=r).contains(&x) && (t..=b).contains(&y) && (1.0..=24.0).contains(&z)
    }

    pub fn navigate(&mut self, g: Gesture) -> Result<(), String> {
        if self.table.store.is_active()
            || g.tool != self.map_tool
            || !self.map_selectable()
            || !g.a.iter().chain(&g.b).all(|p| p.is_finite())
        {
            return Err("Choose a visible map and finish the active selection.".into());
        }
        let [x, y, z] = self.camera;
        let dx = g.b[0] - g.a[0];
        let dy = g.b[1] - g.a[1];
        let [cx, cy, next] = match g.tool {
            MapTool::Select => return Err("Switch to Zoom or Pan before navigating.".into()),
            MapTool::ZoomIn if g.click => [g.b[0], g.b[1], z * 2.],
            MapTool::ZoomIn => [
                g.a[0].midpoint(g.b[0]),
                g.a[1].midpoint(g.b[1]),
                1. / dx.abs().max(dy.abs()).max(1. / 24.),
            ],
            MapTool::ZoomOut => [g.b[0], g.b[1], z / 2.],
            MapTool::Pan => [x - dx, y - dy, z],
        };
        let zoom = next.clamp(1., 24.);
        // Fit is an explicit action. A pan can reveal the area outside
        // the data even when the scale is still 1:1.
        self.camera = if g.tool == MapTool::ZoomOut && zoom == 1. {
            [0.5, 0.5, 1.]
        } else {
            let [[l,r],[t,b]] = self.camera_bounds();
            [cx.clamp(l, r), cy.clamp(t, b), zoom]
        };
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dataset::Dataset;
    #[test]
    fn navigation_preserves_keys_and_stale_gestures_are_rejected() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap();
        let mut d = Data::new("Ceara".into(), ds).unwrap();
        let keys = d.table.dataset().keys.clone();
        d.table.rows("0", "replace", &keys[..8]).unwrap();
        let mask = d.table.store.bits().to_owned();
        let rev = d.table.store.revision();
        let mut g = Gesture {
            tool: MapTool::ZoomIn,
            a: [0.25, 0.25],
            b: [0.75, 0.75],
            click: false,
        };
        assert!(d.navigate(g).is_err());
        d.map_tool = g.tool;
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [0.5, 0.5, 2.]);
        g.tool = MapTool::Pan;
        d.map_tool = g.tool;
        g.b = [0.125, 0.375];
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [0.625, 0.375, 2.]);
        g.b = [1., 0.];
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [-0.125, 0.625, 2.]);
        let restored = Data::from_project(&d.save().unwrap()).unwrap();
        assert_eq!(restored.camera, d.camera);
        assert!(!restored.valid_camera([restored.camera_bounds()[0][0]-1., 0., 1.]));
        g.tool = MapTool::ZoomOut;
        d.map_tool = g.tool;
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [0.5, 0.5, 1.]);
        g.tool = MapTool::Pan;
        d.map_tool = g.tool;
        g.b = [0.375, 0.125];
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [0.375, 0.625, 1.]);
        assert_eq!(d.table.store.bits(), mask);
        assert_eq!(d.table.store.revision(), rev);
    }
}
