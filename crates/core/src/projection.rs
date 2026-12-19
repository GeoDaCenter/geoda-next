//! Geometry is always stored as longitude/latitude in the core. EPSG codes
//! refer to source XY, never to attribute values. No native PROJ dependency.
use std::f64::consts::PI;

const A: f64 = 6_378_137.0;

pub fn supported(epsg: u32) -> bool {
    matches!(epsg,4326 | 3857 | 32601..=32660 | 32701..=32760)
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
        "Unsupported source CRS. Use EPSG:4326, EPSG:3857 or WGS84 UTM zones 1–60.".into()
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
        32601..=32660 | 32701..=32760 => inverse_utm(epsg, x, y)?,
        _ => return Err(format!("Unsupported EPSG:{epsg}")),
    };
    if !(-180.0..=180.0).contains(&lon) || !(-85.05112878..=85.05112878).contains(&lat) {
        return Err("Coordinate outside renderable longitude/latitude range".into());
    }
    Ok([lon, lat])
}

/// Project the normalized map coordinates into a working plane for shape
/// calculations. The forward Snyder series matches inverse_utm below.
pub fn planar(epsg: u32, xy: [f64; 2]) -> Result<[f64; 2], String> {
    let [lon, lat] = longitude_latitude(4326, xy)?;
    match epsg {
        4326 => Ok(xy),
        3857 => Ok([A * lon.to_radians(), A * lat.to_radians().tan().asinh()]),
        // EPSG:3435 is a forward working plane for Chicago shape
        // centers only. The input and inverse CRS lists are unchanged.
        3435 | 32601..=32660 | 32701..=32760 => {
            let illinois = epsg == 3435;
            if illinois && (!(-90.5..=-87.0).contains(&lon) || !(36.5..=42.6).contains(&lat)) {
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
            // Use the same trig functions on Native and Wasm for the Chicago
            // teaching plane. Leave prior UTM calculations unchanged.
            let sin = |v: f64| if illinois { libm::sin(v) } else { v.sin() };
            let cos = if illinois { libm::cos(phi) } else { phi.cos() };
            let tan = if illinois { libm::tan(phi) } else { phi.tan() };
            let n = A / (1. - e * sin(phi).powi(2)).sqrt();
            let t = tan.powi(2);
            let c = ep * cos.powi(2);
            let a = cos * (lon - central).to_radians();
            let meridian = |phi: f64| {
                A * ((1. - e / 4. - 3. * e.powi(2) / 64. - 5. * e.powi(3) / 256.) * phi
                    - (3. * e / 8. + 3. * e.powi(2) / 32. + 45. * e.powi(3) / 1024.)
                        * sin(2. * phi)
                    + (15. * e.powi(2) / 256. + 45. * e.powi(3) / 1024.) * sin(4. * phi)
                    - (35. * e.powi(3) / 3072.) * sin(6. * phi))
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
        _ => Err("Choose WGS 84, Web Mercator or WGS 84 UTM".into()),
    }
}

// Standard inverse Transverse Mercator series on WGS84 (Snyder, eqs.
// 3-26, 8-17, 8-18). Restrict to near-zone coordinates where the truncated
// series is valid. UTM's special Norway/Svalbard zones can be 12° wide.
fn inverse_utm(epsg: u32, x: f64, y: f64) -> Result<[f64; 2], String> {
    if !(100_000.0..=900_000.0).contains(&x) || !(0.0..=10_000_000.0).contains(&y) {
        return Err("Invalid UTM easting or northing".into());
    }
    const K: f64 = 0.9996;
    let f = 1.0 / 298.257223563_f64;
    let e = f * (2. - f);
    let n = f / (2. - f);
    let central = (epsg % 100) as f64 * 6.0 - 183.0;
    let m = (y - if epsg >= 32700 { 10_000_000. } else { 0. }) / K;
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
    let d = (x - 500_000.) / (v * K);
    let delta = (d - (1. + 2. * t + c) * d.powi(3) / 6.
        + (5. - 2. * c + 28. * t - 3. * c * c + 8. * ep + 24. * t * t) * d.powi(5) / 120.)
        / phi.cos();
    let lat = phi
        - (1. + c)
            * phi.tan()
            * (d * d / 2. - (5. + 3. * t + 10. * c - 4. * c * c - 9. * ep) * d.powi(4) / 24.
                + (61. + 90. * t + 298. * c + 45. * t * t - 252. * ep - 3. * c * c) * d.powi(6)
                    / 720.);
    if delta.abs().to_degrees() > 6.00001 || !(-80.00001..=84.00001).contains(&lat.to_degrees()) {
        return Err("Coordinate outside WGS84 UTM zone".into());
    }
    Ok([central + delta.to_degrees(), lat.to_degrees()])
}

#[cfg(test)]
mod tests {
    use super::*;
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
