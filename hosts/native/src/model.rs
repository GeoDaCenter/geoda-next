use geoda_plot_core::Plot;
use serde::Deserialize;
use std::{fs, path::Path};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind {
    Map,
    Scatter,
    Histogram,
}
impl Kind {
    pub fn title(self) -> &'static str {
        match self {
            Self::Map => "Map",
            Self::Scatter => "Scatter",
            Self::Histogram => "Histogram",
        }
    }
}
#[derive(Clone, Copy)]
pub struct Layout {
    pub size: [f32; 2],
    pub origin: [f32; 2],
    pub scale: [f32; 2],
}
impl Layout {
    pub fn point(self, [x, y]: [f32; 2]) -> [f32; 2] {
        [
            self.origin[0] + x * self.scale[0],
            self.origin[1] + y * self.scale[1],
        ]
    }
    pub fn bin(self, x: f32) -> usize {
        (((x - self.origin[0]) * 8. / self.scale[0]) as usize).min(7)
    }
}
#[derive(Deserialize)]
struct Collection {
    features: Vec<Item>,
}
#[derive(Deserialize)]
struct Item {
    properties: Properties,
    geometry: Geometry,
}
#[derive(Deserialize)]
struct Properties {
    #[serde(rename = "Litercy")]
    x: f64,
    #[serde(rename = "Crm_prs")]
    y: f64,
}
#[derive(Deserialize)]
struct Geometry {
    coordinates: [f64; 2],
}
pub fn project([lon, lat]: [f64; 2]) -> [f64; 2] {
    [lon.to_radians(), -lat.to_radians().tan().asinh()]
}
pub struct Data {
    pub plot: Plot,
    pub rows: Vec<[f32; 4]>,
    pub extent: [f64; 4],
    pub count: usize,
    pub calls: u32,
}
impl Data {
    pub fn load(path: &Path) -> Self {
        let Collection { features } = serde_json::from_slice(&fs::read(path).unwrap()).unwrap();
        assert_eq!(features.len(), 100000);
        let mut coords = Vec::new();
        let (mut x, mut y) = (Vec::new(), Vec::new());
        let (mut a, mut b, mut c, mut d) = (
            f64::INFINITY,
            f64::INFINITY,
            f64::NEG_INFINITY,
            f64::NEG_INFINITY,
        );
        for item in features {
            x.push(item.properties.x);
            y.push(item.properties.y);
            let [lon, lat] = project(item.geometry.coordinates);
            a = a.min(lon);
            b = b.min(lat);
            c = c.max(lon);
            d = d.max(lat);
            coords.push([lon, lat]);
        }
        let plot = Plot::new(x.clone(), y.clone(), 8);
        let s = plot.statistics();
        let rows = coords
            .into_iter()
            .enumerate()
            .map(|(i, [lon, lat])| {
                [
                    ((lon - a) / (c - a)) as f32,
                    ((lat - b) / (d - b)) as f32,
                    ((x[i] - s[0]) / (s[1] - s[0])) as f32,
                    ((s[3] - y[i]) / (s[3] - s[2])) as f32,
                ]
            })
            .collect();
        Self {
            plot,
            rows,
            extent: [a, b, c - a, d - b],
            count: 0,
            calls: 0,
        }
    }
    pub fn layout(&self, kind: Kind, size: [f32; 2], camera: [f32; 3]) -> Layout {
        let [w, h] = size;
        if kind != Kind::Map {
            return Layout {
                size,
                origin: [52., 32.],
                scale: [(w - 72.).max(1.), (h - 72.).max(1.)],
            };
        }
        let [_, _, dx, dy] = self.extent;
        let k = (w as f64 / dx).min(h as f64 / dy) * 0.87 * camera[2] as f64;
        let (x, y) = ((dx * k) as f32, (dy * k) as f32);
        Layout {
            size,
            origin: [(w - x) * 0.5 + camera[0], (h - y) * 0.5 + camera[1]],
            scale: [x, y],
        }
    }
    pub fn change(&mut self, bits: &[u8]) {
        self.plot.set_selection(bits);
        self.count = bits.iter().map(|&v| v as usize).sum()
    }
    pub fn select(
        &mut self,
        kind: Kind,
        l: Layout,
        a: [f32; 2],
        b: [f32; 2],
        initial: Option<&[u8]>,
        click: bool,
    ) {
        self.calls += 1;
        let mut bits = vec![0; self.rows.len()];
        if let Some(old) = initial {
            bits.copy_from_slice(old)
        }
        let k = if kind == Kind::Map { 0 } else { 2 };
        let (left, right) = (a[0].min(b[0]), a[0].max(b[0]));
        let (top, bottom) = (a[1].min(b[1]), a[1].max(b[1]));
        let (lo, hi) = (l.bin(left), l.bin(right));
        for (i, row) in self.rows.iter().enumerate() {
            let [x, y] = l.point([row[k], row[k + 1]]);
            let hit = if kind == Kind::Histogram {
                let bin = ((row[2] * 8.) as usize).min(7);
                lo <= bin && bin <= hi
            } else if click {
                (x - b[0]).hypot(y - b[1]) <= 6.
            } else {
                left <= x && x <= right && top <= y && y <= bottom
            };
            if hit {
                bits[i] = if click {
                    1 - self.plot.selection()[i]
                } else {
                    1
                }
            }
        }
        self.change(&bits)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn linked_rows_in_both_directions() {
        let mut d = Data {
            plot: Plot::new(vec![0., 0.5, 1.], vec![0., 0.5, 1.], 8),
            rows: vec![[1., 0., 0., 0.], [0.5, 0.5, 0.5, 0.5], [0., 1., 1., 1.]],
            extent: [0., 0., 1., 1.],
            count: 0,
            calls: 0,
        };
        // X increases on the map while scatter X is reversed.
        let l = d.layout(Kind::Scatter, [272., 172.], [0., 0., 1.]);
        let (a, b) = (l.point([0., 0.]), l.point([0.2, 1.]));
        d.select(Kind::Map, l, b, a, None, false);
        assert_eq!(d.plot.selection(), [0, 0, 1]);
        assert_eq!(d.plot.counts().1[7], 1);
        let before = d.plot.selection().to_vec();
        d.select(Kind::Scatter, l, a, b, Some(&before), false);
        assert_eq!(d.plot.selection(), [1, 0, 1]);
        assert_eq!(d.plot.statistics()[6], 1.);
        d.select(Kind::Histogram, l, a, b, None, false);
        assert_eq!(d.plot.selection(), [1, 0, 0]);
    }
    #[test]
    fn histogram_edges_and_transform() {
        let l = Layout {
            origin: [52., 32.],
            scale: [200., 100.],
            size: [272., 172.],
        };
        assert_eq!(l.bin(252.), 7);
        assert_eq!(l.bin(76.), 0);
        assert_eq!(l.bin(77.), 1);
        assert_eq!(l.point([0.5, 0.5]), [152., 82.]);
    }
}
