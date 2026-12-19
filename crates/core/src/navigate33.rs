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
        let half = 0.5 / zoom;
        self.camera = [cx.clamp(half, 1. - half), cy.clamp(half, 1. - half), zoom];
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
        assert_eq!(d.camera, [0.25, 0.625, 2.]);
        g.tool = MapTool::ZoomOut;
        d.map_tool = g.tool;
        d.navigate(g).unwrap();
        assert_eq!(d.camera, [0.5, 0.5, 1.]);
        assert_eq!(d.table.store.bits(), mask);
        assert_eq!(d.table.store.revision(), rev);
    }
}
