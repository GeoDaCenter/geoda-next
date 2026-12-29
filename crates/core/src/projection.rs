//! Geometry is always stored as longitude/latitude in the core. EPSG codes
//! refer to source XY, never to attribute values. No native PROJ dependency.
use std::f64::consts::PI;

const A: f64 = 6_378_137.0;

pub fn supported(epsg: u32) -> bool {
    matches!(epsg,4326 | 3857 | 3435 | 32601..=32660 | 32701..=32760)
}

pub fn named(name: &str) -> Result<u32, String> {
    let name = name.trim().to_ascii_uppercase();
    let code = match name.as_str() {
        "URN:OGC:DEF:CRS:OGC:1.3:CRS84" | "OGC:CRS84" | "CRS84" => Some(4326),
        _ => [
            "EPSG:",
            "URN:OGC:DEF:CRS:EPSG::",
            "HTTP://WWW.OPENGIS.NET/DEF/CRS/EPSG/0/",
        ]
        .iter()
        .find_map(|p| name.strip_prefix(p)?.parse().ok()),
    };
    code.filter(|&c| supported(c)).ok_or_else(|| {
        "Unsupported source CRS. Use EPSG:4326, EPSG:3857, EPSG:3435 or WGS84 UTM zones 1–60.".into()
    })
}

pub fn longitude_latitude(epsg: u32, [x, y]: [f64; 2]) -> Result<[f64; 2], String> {
    let [lon, lat] = match epsg {
        4326 => [x, y],
        3857 if x.abs() <= PI * A + 1e-7 && y.abs() <= PI * A + 1e-7 => [
            (x / A).to_degrees().clamp(-180., 180.),
            (y / A).sinh().atan().to_degrees(),
        ],
        3857 => return Err("Coordinate outside Web Mercator extent".into()),
        3435 | 32601..=32660 | 32701..=32760 => inverse_tm(epsg, x, y)?,
        _ => return Err(format!("Unsupported EPSG:{epsg}")),
    };
    if !(-180.0..=180.0).contains(&lon) || !(-85.05112878..=85.05112878).contains(&lat) {
        return Err("Coordinate outside renderable longitude/latitude range".into());
    }
    Ok([lon, lat])
}

fn meridian(phi: f64, e: f64, portable: bool) -> f64 {
    let sin = |v: f64| if portable { libm::sin(v) } else { v.sin() };
    A * ((1. - e / 4. - 3. * e.powi(2) / 64. - 5. * e.powi(3) / 256.) * phi
        - (3. * e / 8. + 3. * e.powi(2) / 32. + 45. * e.powi(3) / 1024.)
            * sin(2. * phi)
        + (15. * e.powi(2) / 256. + 45. * e.powi(3) / 1024.) * sin(4. * phi)
        - (35. * e.powi(3) / 3072.) * sin(6. * phi))
}

// Illinois East NAD83 (GRS80). Coordinates are US survey feet. As in
// DuckDB/PROJ's local WGS84 ↔ NAD83 null transformation, no grid shift.
fn illinois_area([lon, lat]: [f64; 2]) -> bool {
    (-90.5..=-87.0).contains(&lon) && (36.5..=42.6).contains(&lat)
}

/// Project the normalized map coordinates into a working plane for shape
/// calculations. The forward Snyder series matches inverse_tm below.
pub fn planar(epsg: u32, xy: [f64; 2]) -> Result<[f64; 2], String> {
    working_xy(epsg, xy, false)
}

// The printed state-plane coordinates in Fig. 3.6 include six fractional
// digits in survey feet. Integrate the meridional radius through e^14 via
// the reduction formula for ∫sin^(2k)(φ)dφ. Keep the shorter analytical
// projection stable for existing saved clustering and distance recipes.
fn precise_arc(phi: f64, e2: f64) -> f64 {
    let (s, c) = (libm::sin(phi), libm::cos(phi));
    let (mut sum, mut integral, mut coefficient, mut cross) = (phi, phi, 1., s * c);
    for k in 1..=7 {
        let n = (2 * k) as f64;
        integral = ((n - 1.) * integral - cross) / n;
        coefficient *= e2 * (n + 1.) / n;
        sum += coefficient * integral;
        cross *= s * s;
    }
    A * (1. - e2) * sum
}

pub(crate) fn working_xy(epsg: u32, xy: [f64; 2], precise: bool) -> Result<[f64; 2], String> {
    let mode = if precise {
        ProjectionMode::Precise
    } else {
        ProjectionMode::Standard
    };
    project_xy(epsg, xy, mode)
}

#[derive(Clone, Copy)]
enum ProjectionMode {
    Standard,
    Precise,
    // Use identical UTM trigonometry on native and Wasm when accumulating
    // polygon perimeters. Distance searches retain their original rounding.
    Compactness,
}

pub(crate) fn compactness_xy(epsg: u32, xy: [f64; 2]) -> Result<[f64; 2], String> {
    project_xy(epsg, xy, ProjectionMode::Compactness)
}

fn project_xy(epsg: u32, xy: [f64; 2], mode: ProjectionMode) -> Result<[f64; 2], String> {
    let [lon, lat] = longitude_latitude(4326, xy)?;
    match epsg {
        4326 => Ok(xy),
        3857 => Ok([A * lon.to_radians(), A * lat.to_radians().tan().asinh()]),
        3435 | 32601..=32660 | 32701..=32760 => {
            let illinois = epsg == 3435;
            if illinois && !illinois_area(xy) {
                return Err("Outside the Illinois East area of use.".into());
            }
            let central = if illinois {
                -88. - 1. / 3.
            } else {
                (epsg % 100) as f64 * 6. - 183.
            };
            let south = epsg >= 32700;
            if (lon - central).abs() > 6.
                || !(-80.0..=84.).contains(&lat)
                || (south && lat > 0.)
                || (!south && lat < 0.)
            {
                return Err(
                    "Outside the chosen UTM zone or hemisphere. Choose a suitable projection."
                        .into(),
                );
            }
            let phi = lat.to_radians();
            let f = 1.
                / if illinois {
                    298.257222101
                } else {
                    298.257223563
                };
            let e = f * (2. - f);
            let ep = e / (1. - e);
            let portable = illinois || matches!(mode, ProjectionMode::Compactness);
            let sin = |v: f64| if portable { libm::sin(v) } else { v.sin() };
            let cos = if portable { libm::cos(phi) } else { phi.cos() };
            let tan = if portable { libm::tan(phi) } else { phi.tan() };
            let n = A / (1. - e * sin(phi).powi(2)).sqrt();
            let t = tan.powi(2);
            let c = ep * cos.powi(2);
            let a = cos * (lon - central).to_radians();
            let meridian = |phi| if matches!(mode, ProjectionMode::Precise) && illinois {
                precise_arc(phi, e)
            } else {
                meridian(phi, e, portable)
            };
            let m = meridian(phi)
                - if illinois {
                    meridian((36_f64 + 2. / 3.).to_radians())
                } else {
                    0.
                };
            let scale = if illinois { 0.999975 } else { 0.9996 };
            let x = if illinois { 300000. } else { 500000. }
                + scale
                    * n
                    * (a + (1. - t + c) * a.powi(3) / 6.
                        + (5. - 18. * t + t * t + 72. * c - 58. * ep) * a.powi(5) / 120.);
            let y = if south { 1e7 } else { 0. }
                + scale
                    * (m + n
                        * tan
                        * (a * a / 2.
                            + (5. - t + 9. * c + 4. * c * c) * a.powi(4) / 24.
                            + (61. - 58. * t + t * t + 600. * c - 330. * ep) * a.powi(6) / 720.));
            if illinois {
                return Ok([x * 3937. / 1200., y * 3937. / 1200.]);
            }
            if !(100000.0..=900000.).contains(&x) {
                return Err("Outside supported UTM extent.".into());
            }
            Ok([x, y])
        }
        _ => Err("Choose WGS 84, Web Mercator, Illinois East or WGS 84 UTM".into()),
    }
}

// Standard inverse Transverse Mercator series on WGS84 and GRS80 (Snyder, eqs.
// 3-26, 8-17, 8-18). Restrict to near-zone coordinates where the truncated
// series is valid. UTM's special Norway/Svalbard zones can be 12° wide.
fn inverse_tm(epsg: u32, x: f64, y: f64) -> Result<[f64; 2], String> {
    let illinois = epsg == 3435;
    let f = 1. / if illinois { 298.257222101_f64 } else { 298.257223563 };
    let e = f * (2. - f);
    let n = f / (2. - f);
    let (central, scale, east, m) = if illinois {
        const FT: f64 = 1200. / 3937.;
        const K: f64 = 0.999975;
        let m0 = meridian((36_f64 + 2. / 3.).to_radians(), e, true);
        (-88. - 1. / 3., K, x * FT - 300_000., y * FT / K + m0)
    } else {
        if !(100_000.0..=900_000.0).contains(&x) || !(0.0..=10_000_000.0).contains(&y) {
            return Err("Invalid UTM easting or northing".into());
        }
        const K: f64 = 0.9996;
        let central = (epsg % 100) as f64 * 6.0 - 183.0;
        let m = (y - if epsg >= 32700 { 10_000_000. } else { 0. }) / K;
        (central, K, x - 500_000., m)
    };
    let mu = m / (A * (1. - e / 4. - 3. * e * e / 64. - 5. * e.powi(3) / 256.));
    let phi = mu
        + (1.5 * n - 27. * n.powi(3) / 32.) * (2. * mu).sin()
        + (21. * n * n / 16. - 55. * n.powi(4) / 32.) * (4. * mu).sin()
        + 151. * n.powi(3) / 96. * (6. * mu).sin()
        + 1097. * n.powi(4) / 512. * (8. * mu).sin();
    let ep = e / (1. - e);
    let c = ep * phi.cos().powi(2);
    let t = phi.tan().powi(2);
    let v = A / (1. - e * phi.sin().powi(2)).sqrt();
    let d = east / (v * scale);
    let delta = (d - (1. + 2. * t + c) * d.powi(3) / 6.
        + (5. - 2. * c + 28. * t - 3. * c * c + 8. * ep + 24. * t * t) * d.powi(5) / 120.)
        / phi.cos();
    let lat = phi
        - (1. + c)
            * phi.tan()
            * (d * d / 2. - (5. + 3. * t + 10. * c - 4. * c * c - 9. * ep) * d.powi(4) / 24.
                + (61. + 90. * t + 298. * c + 45. * t * t - 252. * ep - 3. * c * c) * d.powi(6)
                    / 720.);
    if illinois && !illinois_area([central + delta.to_degrees(), lat.to_degrees()]) {
        return Err("Outside the Illinois East area of use. Expected US survey feet.".into());
    }
    if delta.abs().to_degrees() > 6.00001 || !(-80.00001..=84.00001).contains(&lat.to_degrees()) {
        return Err("Coordinate outside WGS84 UTM zone".into());
    }
    let xy = [central + delta.to_degrees(), lat.to_degrees()];
    if !illinois {
        return Ok(xy);
    }
    // Invert the same high-precision series used for projected shape
    // coordinates. The initial Snyder estimate is close enough for one
    // Newton step. Probe towards the interior at either edge of the zone.
    let [px, py] = working_xy(epsg, xy, true)?;
    let dx = if xy[0] < -89. { 1e-5 } else { -1e-5 };
    let dy = if xy[1] < 40. { 1e-5 } else { -1e-5 };
    let a = working_xy(epsg, [xy[0] + dx, xy[1]], true)?;
    let b = working_xy(epsg, [xy[0], xy[1] + dy], true)?;
    let (ax, ay) = (a[0] - px, a[1] - py);
    let (bx, by) = (b[0] - px, b[1] - py);
    let det = ax * by - ay * bx;
    let refined = [
        xy[0] + dx * ((x - px) * by - (y - py) * bx) / det,
        xy[1] + dy * ((y - py) * ax - (x - px) * ay) / det,
    ];
    if !illinois_area(refined) {
        return Err("Outside the Illinois East area of use. Expected US survey feet.".into());
    }
    Ok(refined)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn illinois_east_foot_control_points() {
        for (xy, lonlat) in [
            ([1175844.396566953,1898954.8762658187],[-87.6298,41.8781]),
            ([1171154.,1859576.],[-87.64817495542174,41.77014480805109]),
            ([984250.,0.],[-88.33333333333333,36.6666666666667]),
            ([414247.13264149445,2164726.3343116986],[-90.45,42.59]),
        ] {
            let geo = longitude_latitude(3435, xy).unwrap();
            let projected = planar(3435, lonlat).unwrap();
            let restored = working_xy(3435, geo, true).unwrap();
            for i in 0..2 {
                assert!((restored[i] - xy[i]).abs() < 0.0000001);
            }
            for i in 0..2 {
                assert!((geo[i] - lonlat[i]).abs() < 1e-8);
                assert!((projected[i] - xy[i]).abs() < 0.002);
            }
        }
        for xy in [[0.,0.],[-87.,42.],[1171154.,5000000.],[f64::NAN,0.]] {
            assert!(longitude_latitude(3435, xy).is_err());
        }
    }

    #[test]
    fn proj_control_points() {
        // Independent values generated using cs2cs +datum=WGS84.
        for (epsg, source, want) in [
            (
                32631,
                [452482.532702628, 5411717.176868899],
                [2.3522, 48.8566],
            ),
            (
                32756,
                [334368.633648097, 6250948.345385009],
                [151.2093, -33.8688],
            ),
            (
                3857,
                [261845.706243938, 6250564.349543124],
                [2.3522, 48.8566],
            ),
        ] {
            let got = longitude_latitude(epsg, source).unwrap();
            assert!((got[0] - want[0]).abs() < 1e-7 && (got[1] - want[1]).abs() < 1e-7);
        }
        for (epsg, source) in [
            (4326, [181., 0.]),
            (3857, [0., 1e9]),
            (32631, [1., 1.]),
            (26918, [0., 0.]),
        ] {
            assert!(longitude_latitude(epsg, source).is_err());
        }
    }
}
