use crate::brushing::BrushShape;
use crate::polygon::Polygon;
use crate::theme::Theme;
use crate::Plot;
use crate::{
    dataset::{Dataset, Geometry},
    table::Table,
};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind {
    Map,
    Scatter,
    Histogram,
    Moran,
    Cluster,
    Significance,
}
impl Kind {
    pub fn is_spatial(self) -> bool {
        matches!(self, Self::Moran | Self::Cluster | Self::Significance)
    }
    pub fn is_map(self) -> bool {
        matches!(self, Self::Map | Self::Cluster | Self::Significance)
    }
    pub fn title(self) -> &'static str {
        match self {
            Self::Map => "Map",
            Self::Scatter => "Scatter",
            Self::Histogram => "Histogram",
            Self::Moran => "Moran",
            Self::Cluster => "Cluster",
            Self::Significance => "Significance",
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
pub fn project([lon, lat]: [f64; 2]) -> [f64; 2] {
    [lon.to_radians(), -lat.to_radians().tan().asinh()]
}
pub struct Layer {
    // Stable during one session, even for layers with the same name.
    // On disk, layers and their saved views are indexed in project order.
    pub(crate) view_id: u64,
    pub data: Option<Box<Data>>,
    pub visible: bool,
    pub opacity: f32,
}

pub struct Data {
    pub analysis: Option<crate::analysis::ResultSet>,
    pub weights_manager: crate::weights_manager::Manager,
    pub tsne_jobs: crate::tsne::Jobs,
    pub neighbors: Option<crate::neighbor_highlight::NeighborStyle>,
    pub layers: Vec<Layer>,
    pub appearance: Option<crate::layer_associations::Appearance>,
    pub(crate) mean_centers: bool,
    /// Fraction of available travel in each axis. None docks the legend on the left.
    pub legend_position: Option<[f64; 2]>,
    pub legend_width: Option<u16>,
    pub(crate) associations: Vec<crate::layer_associations::Association>,
    pub background: bool,
    pub base_style: Option<crate::tiles::BaseStyle>,
    pub camera: [f32; 3],
    pub map_tool: crate::map_navigation::MapTool,
    pub bounds: [f64; 4],
    pub name: String,
    pub table: Table,
    pub theme: Theme,
    pub plot: Plot,
    pub rows: Vec<[f32; 4]>,
    pub polygons: Vec<Polygon>,
    pub extent: [f64; 4],
    pub calls: u32,
}

impl Data {
    pub fn new(name: String, dataset: Dataset) -> Result<Self, String> {
        let theme = Theme::new(
            &dataset,
            &dataset.x_name,
            &dataset.y_name,
            &dataset.x_name,
            "geoquantile",
            5,
        )?;
        let plot = Plot::from_dataset(&dataset, &dataset.x_name, &dataset.y_name, 8)?;
        let mut lo = [f64::INFINITY; 2];
        let mut hi = [f64::NEG_INFINITY; 2];
        let mut include = |p: &[f64; 2]| {
            let xy = project(*p);
            for i in 0..2 {
                lo[i] = lo[i].min(xy[i]);
                hi[i] = hi[i].max(xy[i]);
            }
        };
        for g in &dataset.geometries {
            match g {
                Geometry::Empty => (),
                Geometry::Point(p) => include(p),
                Geometry::Polygons(parts) => {
                    parts.iter().flatten().flatten().for_each(&mut include)
                }
            }
        }
        let spatial = dataset.epsg != 0 && lo[0].is_finite();
        if !lo[0].is_finite() {
            lo = [-1., -1.];
            hi = [1., 1.];
        }
        for i in 0..2 {
            if hi[i] - lo[i] < 1e-8 {
                lo[i] -= 0.0001;
                hi[i] += 0.0001;
            }
        }
        let extent = [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]];
        let (rows, polygons) = Self::geometry(&dataset, &plot, extent)?;
        Ok(Self {
            analysis: None,
            weights_manager: Default::default(),
            tsne_jobs: Default::default(),
            neighbors: None,
            associations: Vec::new(),
            appearance: None,
            mean_centers: false,
            legend_position: None,
            legend_width: None,
            layers: vec![Layer {
                view_id: 0,
                data: None,
                visible: true,
                opacity: 1.,
            }],
            background: true,
            base_style: spatial.then(crate::tiles::BaseStyle::default),
            camera: [0.5, 0.5, 1.],
            map_tool: Default::default(),
            bounds: extent,
            name,
            theme,
            table: Table::new(dataset),
            plot,
            rows,
            extent,
            polygons,
            calls: 0,
        })
    }
    fn geometry(
        dataset: &Dataset,
        plot: &Plot,
        extent: [f64; 4],
    ) -> Result<(Vec<[f32; 4]>, Vec<Polygon>), String> {
        let [x0, y0, _, _] = extent;
        let lo = [x0, y0];
        let norm = |p: &[f64; 2]| {
            let [x, y] = project(*p);
            [
                ((x - lo[0]) / extent[2]) as f32,
                ((y - lo[1]) / extent[3]) as f32,
            ]
        };
        let mut polygons = vec![];
        let mut rows = Vec::with_capacity(dataset.keys.len());
        for (slot, g) in dataset.geometries.iter().enumerate() {
            let [x, y] = match g {
                Geometry::Empty => [-1., -1.],
                Geometry::Point(p) => norm(p),
                Geometry::Polygons(parts) => {
                    // GdaShapeAlgs::calculateMeanCenter averages every supplied
                    // vertex (including ring closure) before view projection.
                    let mut n = 0.;
                    let mut center = [0., 0.];
                    for point in parts.iter().flatten().flatten() {
                        center[0] += point[0];
                        center[1] += point[1];
                        n += 1.;
                    }
                    let center = norm(&[center[0] / n, center[1] / n]);
                    for (index, part) in parts.iter().enumerate() {
                        let rings = part
                            .iter()
                            .map(|ring| ring.iter().map(norm).collect())
                            .collect();
                        let mut polygon = Polygon::new(slot, rings);
                        polygon.brush_center = (index == 0).then_some(center);
                        polygons.push(polygon);
                    }
                    [-1., -1.]
                }
            };
            let [u, v] = plot.normalized(slot);
            if u.is_infinite() || v.is_infinite() {
                return Err("Unsupported numeric range".into());
            }
            // Outside the unit square flags a missing value for the GPU.
            rows.push([
                x,
                y,
                if u.is_finite() { u } else { -1. },
                if v.is_finite() { v } else { -1. },
            ]);
        }
        Ok((rows, polygons))
    }
    pub(crate) fn reframe(&mut self, bounds: [f64; 4]) {
        if self.extent == bounds {
            return;
        }
        (self.rows, self.polygons) =
            Self::geometry(self.table.dataset(), &self.plot, bounds).expect("validated plot");
        if let Some(a) = &mut self.analysis {
            for (r, s) in a.moran_rows.iter_mut().zip(&self.rows) {
                r[..2].copy_from_slice(&s[..2]);
            }
        }
        self.extent = bounds;
    }
    pub(crate) fn replace_plot(&mut self, mut plot: Plot) {
        plot.set_selection(self.table.store.bits());
        for (i, row) in self.rows.iter_mut().enumerate() {
            let [u, v] = plot.normalized(i);
            row[2] = if u.is_finite() { u } else { -1. };
            row[3] = if v.is_finite() { v } else { -1. };
        }
        self.plot = plot;
    }

    pub fn set_theme(
        &mut self,
        x: &str,
        y: &str,
        field: &str,
        method: &str,
        k: usize,
    ) -> Result<(), String> {
        if self.table.store.is_active() {
            return Err("Finish the active brush first".into());
        }
        let ds = self.table.dataset();
        let mut theme = Theme::build(ds, x, y, field, method, k, self.theme.profiles.clone())?;
        theme.time = self.theme.time.clone();
        if field == self.theme.field && method == self.theme.method && k == self.theme.k {
            theme.apply_style(self.theme.style.clone())?;
        }
        if x != self.theme.x || y != self.theme.y {
            self.replace_plot(Plot::from_dataset(ds, x, y, 8)?);
        }
        self.theme = theme;
        self.restore_point_border();
        Ok(())
    }
    pub fn layout(&self, kind: Kind, size: [f32; 2], camera: [f32; 3]) -> Layout {
        let [w, h] = size;
        if !kind.is_map() {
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

    pub fn hits(&self, kind: Kind, l: Layout, a: [f32; 2], b: [f32; 2], click: bool) -> Vec<usize> {
        self.shape_hits(kind, l, a, b, click, BrushShape::Rectangle)
    }

    pub fn shape_hits(
        &self,
        kind: Kind,
        l: Layout,
        a: [f32; 2],
        b: [f32; 2],
        click: bool,
        shape: BrushShape,
    ) -> Vec<usize> {
        if kind.is_map() && !self.map_selectable() {
            return vec![];
        }
        if kind.is_spatial() && self.analysis.is_none() {
            return vec![];
        }
        let region = shape.region(a, b);
        let left = a[0].min(b[0]);
        let right = a[0].max(b[0]);
        let top = a[1].min(b[1]);
        let bottom = a[1].max(b[1]);
        // Rectangle drag on a dense scatter is a stable compaction. Keep
        // screen-space f32 comparisons (including both edges) identical to
        // picking. Always writing the candidate avoids an unpredictable
        // branch per row and repeated Vec growth for large selections.
        if !click && kind == Kind::Scatter && shape == BrushShape::Rectangle {
            let mut slots = vec![0; self.rows.len()];
            let mut count = 0;
            for (i, &[_, _, u, v]) in self.rows.iter().enumerate() {
                let [x, y] = l.point([u, v]);
                let hit =
                    (u >= 0.) & (v >= 0.) & (left <= x) & (x <= right) & (top <= y) & (y <= bottom);
                slots[count] = i;
                count += usize::from(hit);
            }
            slots.truncate(count);
            return slots;
        }
        let mut hits = Vec::new();
        let k = if kind.is_map() { 0 } else { 2 };
        if kind.is_map() && !self.polygons.is_empty() {
            let local = |[x, y]: [f32; 2]| {
                [
                    (x - l.origin[0]) / l.scale[0],
                    (y - l.origin[1]) / l.scale[1],
                ]
            };
            let rect = if click {
                [local(b); 2]
            } else {
                [local([left, top]), local([right, bottom])]
            };
            for p in &self.polygons {
                let hit = if click {
                    p.intersects(rect)
                } else if shape != BrushShape::Rectangle {
                    p.brush_center.is_some_and(|center| region.contains(l.point(center)))
                } else {
                    p.brush_center.is_some_and(|[x, y]| {
                        rect[0][0] <= x && x <= rect[1][0] && rect[0][1] <= y && y <= rect[1][1]
                    })
                };
                if hits.last() != Some(&p.slot) && hit {
                    hits.push(p.slot);
                }
            }
        }
        let (lo, hi) = (l.bin(left), l.bin(right));
        // Histogram brushing tests the painted height as well as the bin.
        let total = self.plot.counts().0;
        let peak = if kind == Kind::Histogram {
            total.iter().copied().max().unwrap_or(0).max(1) as f32
        } else {
            1.
        };
        let rows = if kind == Kind::Moran {
            &self.analysis.as_ref().unwrap().moran_rows
        } else {
            &self.rows
        };
        for (i, row) in rows.iter().enumerate() {
            let hit = if kind == Kind::Histogram {
                right >= l.origin[0]
                    && left <= l.origin[0] + l.scale[0]
                    && self.plot.row_bin(i).is_some_and(|bin| {
                        lo <= bin
                            && bin <= hi
                            && bottom >= l.origin[1] + l.scale[1] * (1. - total[bin] as f32 / peak)
                            && top <= l.origin[1] + l.scale[1]
                    })
            } else if row[k] < 0. || row[k + 1] < 0. {
                false
            } else {
                let [x, y] = l.point([row[k], row[k + 1]]);
                if click {
                    (x - b[0]).hypot(y - b[1]) <= 6.
                } else {
                    region.contains([x, y])
                }
            };
            if hit {
                hits.push(i)
            }
        }
        hits
    }
}

impl Data {
    pub fn title(&self, k: Kind, i: usize) -> String {
        if k.is_spatial() {
            if let Some(a) = &self.analysis {
                return format!(
                    "{} · {} · {}",
                    match k {
                        Kind::Moran => "Moran Scatter Plot",
                        Kind::Cluster => "LISA Cluster Map",
                        _ => "LISA Significance Map",
                    },
                    a.config.field,
                    self.name
                );
            }
        }
        format!("{} · {} {:02}", k.title(), self.name, i + 1)
    }
    pub fn basemap(&self) -> bool {
        self.background && self.coverage()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn guerry_real_axes_and_paris() {
        let d = Data::new(
            "Guerry".into(),
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap(),
        )
        .unwrap();
        assert_eq!(&d.plot.statistics()[..4], &[12., 74., 5883., 37014.]);
        let l = d.layout(Kind::Map, [858., 430.], [0., 0., 1.]);
        let [x, y] = project([2.35, 48.855]);
        let [a, b, w, h] = d.extent;
        let p = l.point([((x - a) / w) as f32, ((y - b) / h) as f32]);
        let hits = d.hits(Kind::Map, l, p, p, true);
        assert_eq!(hits, vec![d.table.dataset().index("75").unwrap()]);
        assert_eq!(d.plot.counts().0[2], 12);
    }
    #[test]
    fn rectangle_uses_mean_center_but_clicks_use_geometry() {
        let d = Data::new(
            "Guerry".into(),
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap(),
        )
        .unwrap();
        let l = Layout {
            size: [1.; 2],
            origin: [0.; 2],
            scale: [1.; 2],
        };
        let p = &d.polygons[0];
        let vertex = p.rings[0][0];
        let center = p.brush_center.unwrap();
        assert!(d.hits(Kind::Map, l, vertex, vertex, true).contains(&p.slot));
        assert!(!d
            .hits(Kind::Map, l, vertex, vertex, false)
            .contains(&p.slot));
        assert!(d
            .hits(Kind::Map, l, center, center, false)
            .contains(&p.slot));
        let totals = d.plot.counts().0;
        let j = totals
            .iter()
            .position(|&n| n > 0 && n < *totals.iter().max().unwrap())
            .unwrap();
        let x = (j as f32 + 0.5) / 8.;
        assert!(d
            .hits(Kind::Histogram, l, [x, 0.], [x, 0.001], false)
            .is_empty());
        assert_eq!(
            d.hits(Kind::Histogram, l, [x, 0.9], [x, 1.], false).len(),
            totals[j] as usize
        );
    }
    #[test]
    fn scatter_drag_keeps_source_order_and_inclusive_edges() {
        let mut d = Data::new(
            "Guerry".into(),
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap(),
        )
        .unwrap();
        let l = d.layout(Kind::Scatter, [584., 328.], [0., 0., 1.]);
        d.rows[1][2] = -1.;
        d.rows[7][3] = -1.;
        for row in &d.rows {
            let a = l.point([row[2], row[3]]);
            let b = l.point([0.5, 0.5]);
            let mut expected = vec![];
            for (i, &[_, _, u, v]) in d.rows.iter().enumerate() {
                let [x, y] = l.point([u, v]);
                if u >= 0.
                    && v >= 0.
                    && (a[0].min(b[0])..=a[0].max(b[0])).contains(&x)
                    && (a[1].min(b[1])..=a[1].max(b[1])).contains(&y)
                {
                    expected.push(i);
                }
            }
            assert_eq!(d.hits(Kind::Scatter, l, a, b, false), expected);
            assert_eq!(d.hits(Kind::Scatter, l, b, a, false), expected);
        }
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
