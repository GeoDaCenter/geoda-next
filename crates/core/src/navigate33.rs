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
    /// Usable frame divided by the dimensions of the data at full extent.
    #[serde(default)]
    pub frame: Option<[f32; 2]>,
    #[serde(default)]
    pub reverse: bool,
}

const REGIONAL_MIN_ZOOM: f32 = 1. / 16.;
pub const MAX_ZOOM: f32 = 24.;

impl Data {
    /// Let a local layer zoom out to the Mercator world. Preserve the
    /// previous range on large datasets and non-geographic tables.
    pub fn min_zoom(&self) -> f32 {
        if self.table.dataset().epsg == 0 {
            return REGIONAL_MIN_ZOOM;
        }
        let span = self.extent[2].max(self.extent[3]);
        ((span / std::f64::consts::TAU) as f32).min(REGIONAL_MIN_ZOOM)
    }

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
        (l..=r).contains(&x) && (t..=b).contains(&y) && (self.min_zoom()..=MAX_ZOOM).contains(&z)
    }

    pub fn navigate(&mut self, g: Gesture) -> Result<(), String> {
        if self.table.store.is_active()
            || g.tool != self.map_tool
            || !self.map_selectable()
            || !g.a.iter().chain(&g.b).all(|p| p.is_finite())
        {
            return Err("Choose a visible map and finish the active selection.".into());
        }
        let [w, h] = g.frame.unwrap_or([1., 1.]);
        if ![w, h].iter().all(|v| v.is_finite() && *v > 0.) {
            return Err("Invalid map frame.".into());
        }
        let [x, y, z] = self.camera;
        let dx = g.b[0] - g.a[0];
        let dy = g.b[1] - g.a[1];
        let [cx, cy, next] = match g.tool {
            MapTool::Select => return Err("Switch to Zoom or Pan before navigating.".into()),
            MapTool::ZoomIn if g.reverse => [x, y, z / 2.],
            MapTool::ZoomIn if g.click => return Ok(()),
            MapTool::ZoomIn => [
                g.a[0].midpoint(g.b[0]),
                g.a[1].midpoint(g.b[1]),
                1. / (dx.abs() / w).max(dy.abs() / h).max(1. / MAX_ZOOM),
            ],
            MapTool::ZoomOut => [x, y, z / 2.],
            MapTool::Pan => [x - dx, y - dy, z],
        };
        // Only Full Extent resets the center. Zoom Out also works below 1x.
        let [[l, r], [t, b]] = self.camera_bounds();
        self.camera = [
            cx.clamp(l, r),
            cy.clamp(t, b),
            next.clamp(self.min_zoom(), MAX_ZOOM),
        ];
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
            reverse: false,
            frame: None,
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
        assert!(!restored.valid_camera([restored.camera_bounds()[0][0] - 1., 0., 1.]));
        g.tool = MapTool::ZoomOut;
        d.map_tool = g.tool;
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [-0.125, 0.625, 1.]);
        g.tool = MapTool::Pan;
        d.map_tool = g.tool;
        g.b = [0.375, 0.125];
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [-0.25, 0.75, 1.]);
        d.map_tool = MapTool::ZoomIn;
        g.tool = d.map_tool;
        g.click = true;
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [-0.25, 0.75, 1.]);
        g.reverse = true;
        for _ in 0..24 {
            d.navigate(g).unwrap();
        }
        assert_eq!(d.camera, [-0.25, 0.75, d.min_zoom()]);
        assert_eq!(
            Data::from_project(&d.save().unwrap()).unwrap().camera,
            d.camera
        );
        g.reverse = false;
        g.click = false;
        g.frame = Some([2., 1.]);
        g.b = [0.75, 0.5];
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [0.5, 0.375, 4.]);
        g.frame = Some([0., 1.]);
        assert!(d.navigate(g).is_err());
        assert_eq!(d.table.store.bits(), mask);
        assert_eq!(d.table.store.revision(), rev);
    }
}
