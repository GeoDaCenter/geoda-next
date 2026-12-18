// Static layers are rebuilt only on resize, pan or zoom. The small MVT
// reader handles the fixed offline countries tiles in the demo fixture.
use crate::model::{project, Data, Kind, Layout};
use fontdue::Font;
use serde_json::Value;
use std::{fs, path::Path};
use tiny_skia::{Color, FillRule, Paint, PathBuilder, Pixmap, Stroke, Transform};
type Line = Vec<[f32; 2]>;
pub struct Base {
    land: Vec<Vec<Line>>,
    rivers: Vec<Line>,
    cities: Vec<([f32; 2], String)>,
    font: Font,
}
fn var(b: &mut &[u8]) -> u64 {
    let mut n = 0;
    for shift in (0..64).step_by(7) {
        let byte = b[0];
        *b = &b[1..];
        n |= ((byte & 127) as u64) << shift;
        if byte < 128 {
            return n;
        }
    }
    panic!("invalid vector tile")
}
fn fields(mut b: &[u8]) -> Vec<(u64, &[u8], u64)> {
    let mut out = vec![];
    while !b.is_empty() {
        let key = var(&mut b);
        match key & 7 {
            0 => out.push((key >> 3, &[][..], var(&mut b))),
            2 => {
                let n = var(&mut b) as usize;
                let (v, rest) = b.split_at(n);
                b = rest;
                out.push((key >> 3, v, 0));
            }
            _ => panic!("unexpected MVT wire type"),
        }
    }
    out
}
fn delta(n: u64) -> i64 {
    ((n >> 1) as i64) ^ -((n & 1) as i64)
}
impl Base {
    pub fn load(dir: &Path, [ox, oy, dx, dy]: [f64; 4]) -> Self {
        let norm = |[x, y]: [f64; 2]| [((x - ox) / dx) as f32, ((y - oy) / dy) as f32];
        let mut land = vec![];
        for tx in 7..=8 {
            for ty in 4..=6 {
                let bytes = fs::read(dir.join(format!("4/{tx}/{ty}.pbf"))).unwrap();
                for (_, layer, _) in fields(&bytes).into_iter().filter(|e| e.0 == 3) {
                    let f = fields(layer);
                    if !f.iter().any(|e| e.0 == 1 && e.1 == b"countries") {
                        continue;
                    }
                    let extent = f.iter().find(|e| e.0 == 5).map_or(4096, |e| e.2) as f64;
                    for (_, feature, _) in f.iter().filter(|e| e.0 == 2) {
                        for (_, mut geom, _) in fields(feature).into_iter().filter(|e| e.0 == 4) {
                            let (mut x, mut y) = (0, 0);
                            let mut rings: Vec<Line> = vec![];
                            while !geom.is_empty() {
                                let cmd = var(&mut geom);
                                if cmd & 7 == 7 {
                                    continue;
                                }
                                assert!(matches!(cmd & 7, 1 | 2));
                                for _ in 0..cmd >> 3 {
                                    x += delta(var(&mut geom));
                                    y += delta(var(&mut geom));
                                    let p = norm([
                                        (tx as f64 + x as f64 / extent - 8.) * std::f64::consts::PI
                                            / 8.,
                                        (ty as f64 + y as f64 / extent - 8.) * std::f64::consts::PI
                                            / 8.,
                                    ]);
                                    if cmd & 7 == 1 {
                                        rings.push(vec![])
                                    }
                                    rings.last_mut().unwrap().push(p)
                                }
                            }
                            land.push(rings);
                        }
                    }
                }
            }
        }
        assert!(!land.is_empty());
        let coord = |p: &Value| norm(project([p[0].as_f64().unwrap(), p[1].as_f64().unwrap()]));
        let mut rivers = vec![];
        let mut cities = vec![];
        let near = |p: &[f32; 2]| p.iter().all(|x| (-2.0..=3.).contains(x));
        for name in ["rivers_lake_centerlines", "populated_places_simple"] {
            let geo: Value =
                serde_json::from_slice(&fs::read(dir.join(format!("{name}.geojson"))).unwrap())
                    .unwrap();
            for f in geo["features"].as_array().unwrap() {
                let g = &f["geometry"];
                let c = &g["coordinates"];
                let mut line = |a: &Value| {
                    let points: Line = a.as_array().unwrap().iter().map(coord).collect();
                    if points.iter().any(near) {
                        rivers.push(points)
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
                        if near(&p) {
                            cities.push((
                                p,
                                f["properties"]["name"].as_str().unwrap_or("").to_string(),
                            ))
                        }
                    }
                    _ => (),
                }
            }
        }
        let font = std::env::var_os("GEODA_FONT")
            .into_iter()
            .chain(
                [
                    "/System/Library/Fonts/Supplemental/Arial.ttf",
                    "/System/Library/Fonts/Helvetica.ttc",
                    "C:/Windows/Fonts/arial.ttf",
                    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                    "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
                ]
                .map(Into::into),
            )
            .find_map(|path| Font::from_bytes(fs::read(path).ok()?, Default::default()).ok())
            .expect("No supported font. Set GEODA_FONT to the path of a TrueType font.");
        Self {
            land,
            rivers,
            cities,
            font,
        }
    }
    pub fn image(&self, k: Kind, l: Layout, dpi: f32, layer: bool, data: &Data) -> Pixmap {
        let max_count = *data.plot.counts().0.iter().max().unwrap();
        let s = data.plot.statistics();
        let number = |a: f64, b: f64, u: f32| {
            let v = a + (b - a) * f64::from(u);
            if v.abs() >= 1e5 || (b - a).abs() < 0.01 {
                format!("{v:.1e}")
            } else if (b - a).abs() > 100. {
                format!("{v:.0}")
            } else {
                format!("{v:.2}")
            }
        };
        let [w, h] = l.size;
        let mut pix = Pixmap::new((w * dpi).round() as u32, (h * dpi).round() as u32).unwrap();
        pix.fill(if k == Kind::Map && layer {
            Color::from_rgba8(193, 221, 237, 255)
        } else {
            Color::WHITE
        });
        let mut labels = vec![];
        let mut draw = |paths: &[Line], land: bool, rgb: [u8; 3]| {
            let mut b = PathBuilder::new();
            for line in paths {
                for (i, p) in line.iter().enumerate() {
                    let [x, y] = if k == Kind::Map { l.point(*p) } else { *p };
                    if i == 0 {
                        b.move_to(x * dpi, y * dpi)
                    } else {
                        b.line_to(x * dpi, y * dpi)
                    }
                }
                if land {
                    b.close()
                }
            }
            let Some(path) = b.finish() else { return };
            let mut paint = Paint::default();
            if land {
                paint.set_color_rgba8(246, 246, 230, 255);
                pix.fill_path(
                    &path,
                    &paint,
                    FillRule::EvenOdd,
                    Transform::identity(),
                    None,
                );
            }
            paint.set_color_rgba8(rgb[0], rgb[1], rgb[2], 255);
            pix.stroke_path(
                &path,
                &paint,
                &Stroke {
                    width: 0.7 * dpi,
                    ..Default::default()
                },
                Transform::identity(),
                None,
            );
        };
        if k == Kind::Map {
            if layer {
                for paths in &self.land {
                    // Tile clipping edges do not represent national borders.
                    draw(paths, true, [246, 246, 230]);
                }
                draw(&self.rivers, false, [104, 173, 210]);
                let mut used: Vec<[f32; 3]> = vec![];
                for (p, name) in &self.cities {
                    let [x, y] = l.point(*p);
                    let right = x + name
                        .chars()
                        .map(|c| self.font.metrics(c, 11. * dpi).advance_width.round() / dpi)
                        .sum::<f32>();
                    if x < 3.
                        || right > w - 3.
                        || y < 18.
                        || y > h - 6.
                        || used.iter().any(|[a, b, end]| {
                            x < end + 7. && right + 7. > *a && (b - y).abs() < 15.
                        })
                    {
                        continue;
                    }
                    labels.push((x, y, name.clone()));
                    used.push([x, y, right]);
                }
            }
        } else {
            for i in 0..=4 {
                let u = i as f32 / 4.;
                let [x, y] = l.point([u, 1. - u]);
                draw(
                    &[vec![[x, 32.], [x, h - 40.]], vec![[52., y], [w - 20., y]]],
                    false,
                    [218, 226, 234],
                );
                labels.push((x - 9., h - 23., number(s[0], s[1], u)));
                if k == Kind::Scatter {
                    labels.push((6., y + 4., number(s[2], s[3], u)))
                } else {
                    labels.push((10., y + 4., format!("{:.0}", u * max_count as f32)))
                }
            }
            draw(
                &[vec![[52., 32.], [52., h - 40.], [w - 20., h - 40.]]],
                false,
                [68, 91, 111],
            );
            labels.push((w / 2. - 6., h - 6., data.theme.x.clone()));
            labels.push((
                16.,
                19.,
                if k == Kind::Scatter {
                    data.theme.y.as_str()
                } else {
                    "Frequency"
                }
                .into(),
            ));
        }
        for (x, y, name) in labels {
            let mut left = (x * dpi) as i32;
            for c in name.chars() {
                let (m, a) = self.font.rasterize(c, 11. * dpi);
                for j in 0..m.height {
                    for i in 0..m.width {
                        let u = left + i as i32 + m.xmin;
                        let v = (y * dpi) as i32 - m.height as i32 - m.ymin + j as i32;
                        let width = pix.width() as i32;
                        if u < 0 || v < 0 || u >= width || v >= pix.height() as i32 {
                            continue;
                        }
                        let idx = ((v * width + u) * 4) as usize;
                        let t = a[j * m.width + i] as u32;
                        for (ch, color) in [38, 61, 79].iter().enumerate() {
                            let z = &mut pix.data_mut()[idx + ch];
                            *z = ((*z as u32 * (255 - t) + color * t) / 255) as u8;
                        }
                    }
                }
                left += m.advance_width.round() as i32;
            }
        }
        pix
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn offline_layers_and_frequency_labels() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let d = crate::model::load(&dir.join("Points.geojson")).unwrap();
        let b = Base::load(&dir, d.extent);
        assert!(!b.cities.is_empty() && !b.land.is_empty() && !b.rivers.is_empty());
        for size in [[285., 199.], [858., 430.]] {
            let layout = |kind| d.layout(kind, size, [0., 0., 1.]);
            let hist = b.image(Kind::Histogram, layout(Kind::Histogram), 2., true, &d);
            let map = b.image(Kind::Map, layout(Kind::Map), 2., true, &d);
            let blank = b.image(Kind::Map, layout(Kind::Map), 2., false, &d);
            assert!(blank.data().iter().all(|&x| x == 255));
            assert!(map
                .pixels()
                .iter()
                .any(|p| p.blue().saturating_sub(p.red()) > 20));
            assert!(map.pixels().iter().any(|p| p.red() > 240 && p.blue() < 240));
            // Each tick has a visible label to the left of the plot area.
            for tick in 0..=4 {
                let y = layout(Kind::Histogram).point([0., tick as f32 / 4.])[1] as u32 * 2;
                assert!((y - 12..y + 10).any(|v| (14..98).any(|u| hist
                    .pixel(u, v)
                    .unwrap()
                    .red()
                    < 100)));
            }
        }
    }
}
