//! Offline MapLibre demo MVT country shapes and Natural Earth water/labels.
//! Native and Wasm each use the same normalized Web Mercator coordinates.
//! The decoder is deliberately limited to the embedded z4 country tiles.
use crate::model::project;
use serde::Serialize;
use serde_json::Value;
use std::f64::consts::PI;

// Vol I §4.5.3. Transparency is a display setting, separate from layer
// opacity. Hiding the base map restores the exact original thematic layer.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Earth,
    Atlas,
    Positron,
    Liberty,
    Bright,
    Dark,
    MapLibre,
}

impl Source {
    pub fn online(self) -> bool {
        matches!(
            self,
            Self::Positron | Self::Liberty | Self::Bright | Self::Dark
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BaseStyle {
    pub source: Source,
    pub monochrome: bool,
    pub rivers: bool,
    pub labels: bool,
    transparency: u8,
}
impl Default for BaseStyle {
    fn default() -> Self {
        Self {
            source: Source::Atlas,
            monochrome: false,
            rivers: true,
            labels: true,
            transparency: 0,
        }
    }
}
impl BaseStyle {
    pub fn validate(self) -> Result<Self, String> {
        if self.transparency > 100 {
            return Err("Map transparency must be between 0 and 100 percent.".into());
        }
        Ok(self)
    }
    fn covers(self, extent: [f64; 4]) -> bool {
        self.source != Source::MapLibre || covers(extent)
    }
}
impl crate::model::Data {
    /// Editing the active overlay must not change the source or grant network access.
    pub(crate) fn set_map_transparency(&mut self, transparency: u8) -> Result<(), String> {
        if !self.basemap() {
            return Err("Choose a basemap first.".into());
        }
        let mut style = self.base_style.unwrap_or(BaseStyle {
            // Legacy projects without an explicit style used the regional tiles.
            source: Source::MapLibre,
            ..BaseStyle::default()
        });
        style.transparency = transparency;
        self.base_style = Some(style.validate()?);
        Ok(())
    }
    pub fn tile_view(&self) -> TileView {
        TileView::new(self.extent, self.camera, 0.)
    }
    pub fn tiles(&self) -> Basemap {
        Basemap::in_view(self.extent, self.base_style, self.tile_view())
    }
    pub fn map_opacity(&self) -> f32 {
        let layer = &self.layers[self.active()];
        if !layer.visible {
            return 0.;
        }
        let factor = self
            .base_style
            .filter(|_| self.basemap())
            .map_or(1., |s| f32::from(100 - s.transparency) / 100.);
        layer.opacity * factor
    }
    pub fn coverage(&self) -> bool {
        self.base_style
            .map_or_else(|| covers(self.extent), |s| s.covers(self.extent))
    }
}

// RGB triples are shared by tiny-skia, web canvas, and vector export.
#[derive(Serialize)]
pub struct Palette {
    pub water: [u8; 3],
    pub land: [u8; 3],
    pub river: [u8; 3],
}
impl Default for Palette {
    fn default() -> Self {
        Self {
            water: [193, 221, 237],
            land: [246, 246, 230],
            river: [104, 173, 210],
        }
    }
}

pub type Line = Vec<[f32; 2]>;
#[derive(Default, Serialize)]
pub struct Basemap {
    pub palette: Palette,
    pub land: Vec<Vec<Line>>,
    pub rivers: Vec<Line>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub roads: Vec<Line>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub borders: Vec<Line>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transport: Option<[[u8; 3]; 2]>,
    pub cities: Vec<([f32; 2], String)>,
}

const COUNTRY_TILES: [(u8, u8, &[u8]); 6] = [
    (7, 4, include_bytes!("../../../assets/demo/4/7/4.pbf")),
    (7, 5, include_bytes!("../../../assets/demo/4/7/5.pbf")),
    (7, 6, include_bytes!("../../../assets/demo/4/7/6.pbf")),
    (8, 4, include_bytes!("../../../assets/demo/4/8/4.pbf")),
    (8, 5, include_bytes!("../../../assets/demo/4/8/5.pbf")),
    (8, 6, include_bytes!("../../../assets/demo/4/8/6.pbf")),
];

fn var(bytes: &mut &[u8]) -> Option<u32> {
    let mut n = 0;
    for shift in (0..32).step_by(7) {
        let (&byte, rest) = bytes.split_first()?;
        *bytes = rest;
        if shift == 28 && byte > 15 {
            return None;
        }
        n |= u32::from(byte & 127) << shift;
        if byte < 128 {
            return Some(n);
        }
    }
    None
}

fn fields(mut bytes: &[u8]) -> Option<Vec<(u32, &[u8], u32)>> {
    let mut out = vec![];
    while !bytes.is_empty() {
        let key = var(&mut bytes)?;
        match key & 7 {
            0 => out.push((key >> 3, &[][..], var(&mut bytes)?)),
            2 => {
                let n = var(&mut bytes)? as usize;
                out.push((key >> 3, bytes.get(..n)?, 0));
                bytes = &bytes[n..];
            }
            _ => return None,
        }
    }
    Some(out)
}

fn delta(n: u32) -> i32 {
    ((n >> 1) as i32) ^ -((n & 1) as i32)
}

fn countries(
    tile: &[u8],
    tx: u8,
    ty: u8,
    norm: impl Fn([f64; 2]) -> [f32; 2],
) -> Option<Vec<Vec<Line>>> {
    let mut land = vec![];
    for (_, layer, _) in fields(tile)?.into_iter().filter(|e| e.0 == 3) {
        let f = fields(layer)?;
        if !f.iter().any(|e| e.0 == 1 && e.1 == b"countries") {
            continue;
        }
        let extent = f.iter().find(|e| e.0 == 5).map_or(4096, |e| e.2) as f64;
        if extent <= 0. {
            return None;
        }
        for (_, feature, _) in f.iter().filter(|e| e.0 == 2) {
            for (_, mut geom, _) in fields(feature)?.into_iter().filter(|e| e.0 == 4) {
                let (mut x, mut y) = (0i32, 0i32);
                let mut rings: Vec<Line> = vec![];
                while !geom.is_empty() {
                    let cmd = var(&mut geom)?;
                    if cmd == 15 {
                        // ClosePath, implicitly closed by both renderers.
                        continue;
                    }
                    if !matches!(cmd & 7, 1 | 2) || cmd >> 3 == 0 {
                        return None;
                    }
                    for _ in 0..cmd >> 3 {
                        x = x.checked_add(delta(var(&mut geom)?))?;
                        y = y.checked_add(delta(var(&mut geom)?))?;
                        let point = norm([
                            (f64::from(tx) + f64::from(x) / extent - 8.) * PI / 8.,
                            (f64::from(ty) + f64::from(y) / extent - 8.) * PI / 8.,
                        ]);
                        if cmd & 7 == 1 {
                            rings.push(vec![]);
                        }
                        rings.last_mut()?.push(point);
                    }
                }
                land.push(rings);
            }
        }
    }
    Some(land)
}

pub fn covers([ox, oy, dx, dy]: [f64; 4]) -> bool {
    let t = PI / 8.;
    dx > 0. && dy > 0. && ox >= -t && ox + dx <= t && oy >= -4. * t && oy + dy <= -t
}

/// Projected bounds for choosing background features, independent of the
/// dataset coordinates used to draw them. Snap to half-span cells and load
/// a border so small wheel and drag events reuse the decoded vectors.
#[derive(Clone, Copy, PartialEq)]
pub struct TileView {
    lo: [f64; 2],
    hi: [f64; 2],
    span: f64,
}
impl TileView {
    pub fn new(extent: [f64; 4], camera: [f32; 3], frame_span: f64) -> Self {
        let [x, y, z] = camera.map(f64::from);
        let [ox, oy, w, h] = extent;
        let level = (-z.log2()).ceil();
        let span = w.max(h) * level.exp2();
        let step = span * 0.5;
        let center = [ox + x * w, oy + y * h].map(|p| (p / step).round() * step);
        let radius = (frame_span / span).ceil().max(3.) * step + step;
        Self {
            lo: center.map(|p| p - radius),
            hi: center.map(|p| p + radius),
            span,
        }
    }

    fn intersects(&self, lo: [f64; 2], hi: [f64; 2]) -> bool {
        (0..2).all(|j| lo[j] <= self.hi[j] && hi[j] >= self.lo[j])
    }
}

impl Basemap {
    pub fn for_extent(extent: [f64; 4]) -> Self {
        Self::styled(extent, None)
    }

    pub fn styled(extent: [f64; 4], style: Option<BaseStyle>) -> Self {
        Self::in_view(extent, style, TileView::new(extent, [0.5, 0.5, 1.], 0.))
    }

    pub fn in_view([ox, oy, dx, dy]: [f64; 4], style: Option<BaseStyle>, view: TileView) -> Self {
        let mut out = Self::default();
        let extent = [ox, oy, dx, dy];
        if dx <= 0. || dy <= 0. || !style.map_or_else(|| covers(extent), |s| s.covers(extent)) {
            return out;
        }
        if style.is_some_and(|s| s.monochrome) {
            out.palette = Palette {
                water: [207; 3],
                land: [248; 3],
                river: [140; 3],
            };
        }
        let norm = |[x, y]: [f64; 2]| [((x - ox) / dx) as f32, ((y - oy) / dy) as f32];
        let atlas = style.is_some_and(|s| s.source == Source::Atlas || s.source.online());
        if atlas {
            out.atlas(extent, style.unwrap(), view);
        } else if style.is_some_and(|s| s.source == Source::Earth) {
            let land: Vec<Vec<Vec<[f64; 2]>>> =
                serde_json::from_slice(include_bytes!("../../../assets/demo/ne_110m_land.json"))
                    .expect("embedded Natural Earth coastline");
            for polygon in land {
                // A small viewport can be completely inside a large landmass.
                // Test the bounding box, not just individual vertex inclusion.
                let mut lo = [f64::INFINITY; 2];
                let mut hi = [f64::NEG_INFINITY; 2];
                let rings = polygon
                    .into_iter()
                    .map(|ring| {
                        ring.into_iter()
                            .map(|[lon, lat]| {
                                let p = project([lon, lat.clamp(-85.05112878, 85.05112878)]);
                                for j in 0..2 {
                                    lo[j] = lo[j].min(p[j]);
                                    hi[j] = hi[j].max(p[j]);
                                }
                                norm(p)
                            })
                            .collect()
                    })
                    .collect();
                if view.intersects(lo, hi) {
                    out.land.push(rings);
                }
            }
        } else {
            for (tx, ty, bytes) in COUNTRY_TILES {
                if let Some(land) = countries(bytes, tx, ty, norm) {
                    out.land.extend(land);
                }
            }
        }
        let coord = |p: &Value| project([p[0].as_f64().unwrap(), p[1].as_f64().unwrap()]);
        for (enabled, bytes) in [
            (
                style.map_or(true, |s| s.rivers),
                &include_bytes!("../../../assets/demo/rivers_lake_centerlines.geojson")[..],
            ),
            (
                !atlas && style.map_or(true, |s| s.labels),
                &include_bytes!("../../../assets/demo/populated_places_simple.geojson")[..],
            ),
        ] {
            if !enabled {
                continue;
            }
            let geo: Value = serde_json::from_slice(bytes).expect("embedded Natural Earth data");
            for f in geo["features"].as_array().unwrap() {
                let g = &f["geometry"];
                let c = &g["coordinates"];
                let mut line = |a: &Value| {
                    let mut lo = [f64::INFINITY; 2];
                    let mut hi = [f64::NEG_INFINITY; 2];
                    let points: Line = a.as_array().unwrap().iter().map(coord).map(|p| {
                        for j in 0..2 {
                            lo[j] = lo[j].min(p[j]);
                            hi[j] = hi[j].max(p[j]);
                        }
                        norm(p)
                    }).collect();
                    if view.intersects(lo, hi) {
                        out.rivers.push(points)
                    }
                };
                match g["type"].as_str().unwrap() {
                    "LineString" => line(c),
                    "MultiLineString" => {
                        for a in c.as_array().unwrap() {
                            line(a)
                        }
                    }
                    "Point" => {
                        let p = coord(c);
                        if view.intersects(p, p) {
                            out.cities.push((
                                norm(p),
                                f["properties"]["name"].as_str().unwrap_or("").to_string(),
                            ))
                        }
                    }
                    _ => (),
                }
            }
        }
        out
    }
}

// Trusted, compiled-in Natural Earth records generated by tools/natural_earth.py.
// Skip coordinates outside the shared scene before allocating any projected paths.
impl Basemap {
    fn atlas(&mut self, [x, y, w, h]: [f64; 4], style: BaseStyle, view: TileView) {
        self.transport = Some(if style.monochrome {
            [[187; 3], [115; 3]]
        } else {
            self.palette.land = [248, 247, 241];
            self.palette.water = [201, 227, 238];
            [[222, 175, 118], [132, 142, 155]]
        });
        let mut bytes = &include_bytes!("../../../assets/demo/atlas.ne")[..];
        let coord = |b: &[u8]| i32::from_le_bytes(b[..4].try_into().unwrap()) as f64 / 1e6;
        let mut shell = false;
        let span = view.span;
        while !bytes.is_empty() {
            let (tag, rank) = (bytes[0], bytes[1]);
            let count = u32::from_le_bytes(bytes[2..6].try_into().unwrap()) as usize;
            let visible = view.intersects(
                [coord(&bytes[6..]), coord(&bytes[10..])],
                [coord(&bytes[14..]), coord(&bytes[18..])],
            );
            let (points, rest) = bytes[22..].split_at(count * 8);
            bytes = rest;
            let name = if tag == 4 {
                let len = bytes[0] as usize;
                let s = &bytes[1..1 + len];
                bytes = &bytes[1 + len..];
                s
            } else {
                &[]
            };
            if tag == 0 {
                shell = visible;
            }
            if !visible
                || (tag == 3 && (span > 3. || (span > 1.1 && rank > 3) || (span > 0.25 && rank > 5)))
                || (tag == 4 && (!style.labels || (span > 0.45 && rank > 3)))
            {
                continue;
            }
            let line: Line = points
                .chunks_exact(8)
                .map(|p| {
                    [
                        ((coord(p) - x) / w) as f32,
                        ((coord(&p[4..]) - y) / h) as f32,
                    ]
                })
                .collect();
            match tag {
                0 => self.land.push(vec![line]),
                1 if shell => self.land.last_mut().unwrap().push(line),
                2 => self.borders.push(line),
                3 => self.roads.push(line),
                4 => self
                    .cities
                    .push((line[0], std::str::from_utf8(name).unwrap().into())),
                _ => (),
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn world_atlas_round_trip() {
        use crate::{dataset::Dataset, model::Data, project::Edit};
        let mut d = Data::new(
            "Ceara".into(),
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap(),
        )
        .unwrap();
        d.edit(Edit {
            action: "basemap".into(),
            index: 0,
            value: serde_json::json!({
                "source":"atlas","labels":true,"rivers":false,"transparency":40,"monochrome":false
            }),
        })
        .unwrap();
        let loaded = Data::from_project(&d.save().unwrap()).unwrap();
        assert!(loaded.coverage() && loaded.basemap());
        let t = loaded.tiles();
        assert!(!t.roads.is_empty() && !t.land.is_empty() && t.rivers.is_empty());
        assert!(t.cities.iter().any(|(_, name)| name == "Fortaleza"));
    }
    #[test]
    fn ceara_basemap_is_portable_and_optional() {
        use crate::{dataset::Dataset, model::Data, project::Edit};
        use serde_json::json;
        let mut data = Data::new(
            "Ceara".into(),
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Ceara.geojson")).unwrap(),
        )
        .unwrap();
        let original = data.save().unwrap();
        assert!(!covers(data.extent));
        assert!(data.basemap());
        assert_eq!(data.metadata()["baseMap"]["source"], "atlas");
        assert_eq!(data.metadata()["baseMap"]["transparency"], 0);
        assert_eq!(data.map_opacity(), 1.);
        let mut legacy: Value = serde_json::from_slice(&original).unwrap();
        legacy.as_object_mut().unwrap().remove("base_style");
        let restored = Data::from_project(&serde_json::to_vec(&legacy).unwrap()).unwrap();
        assert!(restored.base_style.is_none() && !restored.basemap());
        assert_eq!(
            Data::from_project(&original).unwrap().save().unwrap(),
            original
        );
        let edit = |n| Edit {
            action: "basemap".into(),
            index: 0,
            value: json!({
            "source":"earth","monochrome":true,"rivers":true,"labels":true,"transparency":n}),
        };
        assert!(data.edit(edit(101)).is_err());
        assert_eq!(data.save().unwrap(), original);
        data.edit(edit(69)).unwrap();
        assert!((data.map_opacity() - 0.31).abs() < 1e-6);
        data.edit(edit(40)).unwrap();
        let saved = data.save().unwrap();
        let mut restored = Data::from_project(&saved).unwrap();
        assert_eq!(restored.save().unwrap(), saved);
        let tiles = restored.tiles();
        assert!(tiles
            .cities
            .iter()
            .any(|(p, name)| name == "Fortaleza" && p.iter().all(|v| (0.0..=1.0).contains(v))));
        assert!(!tiles.land.is_empty());
        assert_eq!(tiles.palette.water, [207; 3]);
        assert!(restored.basemap());
        assert!((restored.map_opacity() - 0.6).abs() < 1e-6);
        restored.edit(edit(100)).unwrap();
        assert!(!restored.map_selectable());
        restored.background = false;
        assert!(restored.map_selectable());
        assert_eq!(restored.map_opacity(), 1.);
        let mut bad: Value = serde_json::from_slice(&saved).unwrap();
        bad["base_style"]["transparency"] = json!(101);
        assert!(Data::from_project(&serde_json::to_vec(&bad).unwrap()).is_err());
    }

    #[test]
    fn decode_bundled_z4_and_reject_truncation() {
        for ((x, y, bytes), count) in COUNTRY_TILES.into_iter().zip([3, 8, 8, 8, 34, 12]) {
            let shapes = countries(bytes, x, y, |[x, y]| [x as f32, y as f32]).unwrap();
            assert_eq!(shapes.len(), count, "{x}/{y}");
            assert!(countries(&bytes[..bytes.len() - 1], x, y, |_| [0.; 2]).is_none());
        }
        for corrupt in [&[0x80][..], &[0xff; 6], &[0x1a, 10, 0]] {
            assert!(countries(corrupt, 7, 4, |_| [0.; 2]).is_none());
        }
    }

    #[test]
    fn paris_and_rivers_are_normalized_to_the_same_extent() {
        let [x0, y0] = project([-5., 52.]);
        let [x1, y1] = project([9., 41.]);
        let scene = Basemap::for_extent([x0, y0, x1 - x0, y1 - y0]);
        let p = scene.cities.iter().find(|(_, n)| n == "Paris").unwrap().0;
        let [x, y] = project([2.35, 48.86]);
        assert!((p[0] as f64 - (x - x0) / (x1 - x0)).abs() < 0.01);
        assert!((p[1] as f64 - (y - y0) / (y1 - y0)).abs() < 0.01);
        assert!(!scene.rivers.is_empty() && !scene.land.is_empty());
        assert!(Basemap::for_extent([-1., -1., 0.1, 0.1]).land.is_empty());
    }
}
