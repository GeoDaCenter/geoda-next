//! Offline MapLibre demo MVT country shapes and Natural Earth water/labels.
//! Native and Wasm each use the same normalized Web Mercator coordinates.
//! The decoder is deliberately limited to the embedded z4 country tiles.
use crate::model::project;
use serde::Serialize;
use serde_json::Value;
use std::f64::consts::PI;

pub type Line = Vec<[f32; 2]>;
#[derive(Default, Serialize)]
pub struct Basemap {
    pub land: Vec<Vec<Line>>,
    pub rivers: Vec<Line>,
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

impl Basemap {
    pub fn for_extent([ox, oy, dx, dy]: [f64; 4]) -> Self {
        let mut out = Self::default();
        if !covers([ox, oy, dx, dy]) {
            return out;
        }
        let norm = |[x, y]: [f64; 2]| [((x - ox) / dx) as f32, ((y - oy) / dy) as f32];
        for (tx, ty, bytes) in COUNTRY_TILES {
            if let Some(land) = countries(bytes, tx, ty, norm) {
                out.land.extend(land);
            }
        }
        let coord = |p: &Value| norm(project([p[0].as_f64().unwrap(), p[1].as_f64().unwrap()]));
        let near = |p: &[f32; 2]| p.iter().all(|x| (-2.0..=3.).contains(x));
        for bytes in [
            &include_bytes!("../../../assets/demo/rivers_lake_centerlines.geojson")[..],
            &include_bytes!("../../../assets/demo/populated_places_simple.geojson")[..],
        ] {
            let geo: Value = serde_json::from_slice(bytes).expect("embedded Natural Earth data");
            for f in geo["features"].as_array().unwrap() {
                let g = &f["geometry"];
                let c = &g["coordinates"];
                let mut line = |a: &Value| {
                    let points: Line = a.as_array().unwrap().iter().map(coord).collect();
                    if points.iter().any(near) {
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
                        if near(&p) {
                            out.cities.push((
                                p,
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

#[cfg(test)]
mod tests {
    use super::*;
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
