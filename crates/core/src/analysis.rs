//! Reproducible analysis bound to the active table's immutable source slots.
use crate::{
    dataset::{Dataset, Geometry},
    lisa,
    model::Data,
    weights::{Contiguity, Weights},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    pub field: String,
    pub method: String,
    pub permutations: usize,
    pub seed: u64,
    pub alpha: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub k: Option<usize>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub distance: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub gal: Option<String>,
}

pub struct ResultSet {
    id: String,
    pub config: Config,
    pub stats: lisa::Analysis,
    inference: Value,
    pub range: f64,
    pub moran_rows: Vec<[f32; 4]>,
    pub cluster_colors: Vec<[u8; 3]>,
    pub significance_colors: Vec<[u8; 3]>,
    pub cluster_legend: Vec<Value>,
    pub significance_legend: Vec<Value>,
    pub weights: Weights,
}
const CLUSTER: [(&str, [u8; 3]); 7] = [
    ("Not significant", [222, 226, 231]),
    ("High-High", [208, 37, 52]),
    ("Low-Low", [27, 84, 177]),
    ("Low-High", [142, 193, 244]),
    ("High-Low", [251, 161, 163]),
    ("No neighbors", [115, 115, 115]),
    ("Missing", [79, 68, 74]),
];
const SIG: [(&str, [u8; 3]); 8] = [
    ("Not significant", [222, 226, 231]),
    ("p ≤ .05", [162, 219, 160]),
    ("p ≤ .01", [71, 180, 111]),
    ("p ≤ .001", [18, 131, 78]),
    ("p ≤ .0001", [0, 92, 55]),
    ("p ≤ .00001", [0, 58, 32]),
    ("No neighbors", [115, 115, 115]),
    ("Missing", [79, 68, 74]),
];
fn classify(values: &[u8], palette: &[(&str, [u8; 3])]) -> (Vec<[u8; 3]>, Vec<Value>) {
    let mut counts = vec![0; palette.len()];
    let colors = values
        .iter()
        .map(|&v| {
            counts[v as usize] += 1;
            palette[v as usize].1
        })
        .collect();
    let legend = palette
        .iter()
        .enumerate()
        .filter(|(i, _)| counts[*i] > 0)
        .map(|(code, (label, [r, g, b]))| {
            json!({"label":label,"count":counts[code],"code":code,
                "color":format!("#{r:02x}{g:02x}{b:02x}")})
        })
        .collect();
    (colors, legend)
}

pub(crate) fn center(g: &Geometry) -> Result<[f64; 2], String> {
    match g {
        Geometry::Point(p) => Ok(*p),
        Geometry::Polygons(parts) => {
            let mut lo = [f64::INFINITY; 2];
            let mut hi = [f64::NEG_INFINITY; 2];
            for p in parts.iter().flatten().flatten() {
                for j in 0..2 {
                    lo[j] = lo[j].min(p[j]);
                    hi[j] = hi[j].max(p[j]);
                }
            }
            Ok([(lo[0] + hi[0]) / 2., (lo[1] + hi[1]) / 2.])
        }
        Geometry::Empty => Err("Distance weights require coordinates".into()),
    }
}
pub(crate) fn km(a: [f64; 2], b: [f64; 2]) -> f64 {
    let d = |j: usize| ((a[j] - b[j]).to_radians() / 2.).sin().powi(2);
    let h = d(1) + a[1].to_radians().cos() * b[1].to_radians().cos() * d(0);
    12742.0176 * h.clamp(0., 1.).sqrt().asin()
}
pub(crate) fn distance(ds: &Dataset, k: Option<usize>, radius: f64) -> Result<Weights, String> {
    let n = ds.keys.len();
    if n > 5000 {
        return Err("Pairwise distance weights support up to 5,000 rows".into());
    }
    if k.is_some_and(|x| x == 0 || x >= n) || !radius.is_finite() || radius <= 0. {
        return Err("Expected 1 ≤ k < n or a positive radius (km)".into());
    }
    let points = ds
        .geometries
        .iter()
        .map(center)
        .collect::<Result<Vec<_>, _>>()?;
    let mut neighbors = Vec::new();
    let mut links = 0;
    for (i, &p) in points.iter().enumerate() {
        let mut row = points
            .iter()
            .enumerate()
            .filter(|(j, _)| i != *j)
            .map(|(j, &q)| (km(p, q), j))
            .collect::<Vec<_>>();
        if let Some(k) = k {
            row.select_nth_unstable_by(k - 1, |a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
            row.truncate(k)
        } else {
            row.retain(|v| v.0 <= radius)
        }
        let mut ids = row.into_iter().map(|(_, i)| i).collect::<Vec<_>>();
        ids.sort_unstable();
        links += ids.len();
        if links > 1_000_000 {
            return Err("Too many links, reduce distance or k".into());
        }
        neighbors.push(ids);
    }
    Ok(Weights {
        numeric: None,
        keys: ds.keys.clone(),
        neighbors,
    })
}
// GWT supports non-binary weights in general. Preserve the binary contract of
// this analysis and refuse a weighted file instead of dropping its values.
fn gwt(ds: &Dataset, text: &str) -> Result<Weights, String> {
    let mut lines = text
        .trim_start_matches('\u{feff}')
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let header = lines.next().ok_or("Missing GWT header")?;
    let mut tokens = header.split_whitespace();
    if tokens.next() != Some("0")
        || tokens.next().and_then(|s| s.parse().ok()) != Some(ds.keys.len())
        || tokens.clone().count() < 2
    {
        return Err("Expected 0 n layer ID header".into());
    }
    let field = tokens.last().unwrap();
    let ids = if field == "ogc_fid" {
        (0..ds.keys.len())
            .map(|i| ((i + 1).to_string(), i))
            .collect()
    } else {
        crate::gal::keyed_rows(ds, field, "GWT")?
    };
    let mut neighbors = vec![vec![]; ds.keys.len()];
    for line in lines {
        let row = line.split_whitespace().collect::<Vec<_>>();
        if row.len() != 3 || row[2].parse::<f64>() != Ok(1.) {
            return Err("Expected binary GWT triples with weight 1".into());
        }
        let i = *ids.get(row[0]).ok_or("Unknown GWT origin")?;
        let j = *ids.get(row[1]).ok_or("Unknown GWT destination")?;
        if i == j {
            return Err("GWT self-link".into());
        }
        neighbors[i].push(j);
    }
    for row in &mut neighbors {
        row.sort_unstable();
        if row.windows(2).any(|a| a[0] == a[1]) {
            return Err("Duplicate GWT link".into());
        }
    }
    Ok(Weights {
        numeric: None,
        keys: ds.keys.clone(),
        neighbors,
    })
}
impl Config {
    fn build(&self, ds: &Dataset) -> Result<Weights, String> {
        if self.gal.as_ref().is_some_and(|v| v.len() > 8 * 1024 * 1024) {
            return Err("Weight file exceeds 8 MiB".into());
        }
        match self.method.as_str() {
            "queen" => Weights::build(ds, Contiguity::Queen),
            "rook" => Weights::build(ds, Contiguity::Rook),
            "gal" => Weights::from_gal(ds, self.gal.as_deref().ok_or("Choose GAL")?.as_bytes()),
            "gwt" => gwt(ds, self.gal.as_deref().ok_or("Choose GWT")?),
            "knn" => distance(ds, Some(self.k.ok_or("Choose k")?), 1.),
            "distance" => distance(ds, None, self.distance.ok_or("Set distance in km")?),
            _ => Err("Unsupported spatial weights".into()),
        }
    }
}
impl Data {
    pub fn analyze(&mut self, config: Config) -> Result<(), String> {
        if self.table.store.is_active() {
            return Err("Finish the current brush first".into());
        }
        self.analysis = Some(ResultSet::compute(
            self.table.dataset(),
            &self.rows,
            config,
            |_, _| true,
        )?);
        self.table.view = None;
        Ok(())
    }
}
impl ResultSet {
    pub fn compute(
        ds: &Dataset,
        rows: &[[f32; 4]],
        config: Config,
        progress: impl FnMut(usize, usize) -> bool,
    ) -> Result<Self, String> {
        if config.seed == 0 || config.seed > 2147483647 {
            return Err("Choose an integer seed between 1 and 2147483647".into());
        }
        if rows.len() != ds.keys.len() {
            return Err("Analysis row mismatch".into());
        }
        let weights = config.build(ds)?;
        let stats = lisa::analyze_with_progress(
            ds,
            &weights,
            &config.field,
            config.permutations,
            config.seed,
            config.alpha,
            progress,
        )?;
        let range = stats
            .z
            .iter()
            .chain(&stats.lag)
            .fold(1.0_f64, |m, x| m.max(x.abs()))
            .ceil();
        let (cluster_colors, cluster_legend) = classify(&stats.cluster, &CLUSTER);
        let sig: Vec<_> = stats
            .significance
            .iter()
            .zip(&stats.cluster)
            .map(|(&s, &c)| if c == 0 { 0 } else { s })
            .collect();
        let (significance_colors, significance_legend) = classify(&sig, &SIG);
        let moran_rows = rows
            .iter()
            .enumerate()
            .map(|(i, r)| {
                let (x, y) = (stats.z[i], stats.lag[i]);
                if x.is_finite() && y.is_finite() {
                    [
                        r[0],
                        r[1],
                        (0.5 + x / (2. * range)) as f32,
                        (0.5 - y / (2. * range)) as f32,
                    ]
                } else {
                    [r[0], r[1], -1., -1.]
                }
            })
            .collect();
        let id = format!(
            "{:08x}-{}",
            crc32fast::hash(&serde_json::to_vec(&config).map_err(|e| e.to_string())?),
            stats.local_hash
        );
        // Cache correction thresholds at analysis time, never during a brush.
        let tested = stats.p.iter().filter(|v| v.is_finite()).count();
        let inference = if tested > 0 {
            let alpha = 0.05;
            json!({"tested":tested,"alpha":alpha,"bonferroni":alpha/tested as f64,
                "fdr":crate::lesson_spatial::geoda_fdr(&stats.p,alpha)})
        } else {
            Value::Null
        };
        Ok(ResultSet {
            inference,
            id,
            config,
            stats,
            range,
            moran_rows,
            cluster_colors,
            cluster_legend,
            significance_colors,
            significance_legend,
            weights,
        })
    }
}
impl ResultSet {
    pub fn id(&self) -> String {
        self.id.clone()
    }
    pub fn summary(&self) -> Value {
        let w = &self.weights;
        let degrees: Vec<usize> = w.neighbors.iter().map(Vec::len).collect();
        let gal = w
            .to_gal("layer", "__key__")
            .or_else(|_| w.to_gal("layer", "ogc_fid"))
            .ok();
        json!({"id":self.id,"config":self.config,"range":self.range,"keys":w.keys,"stats":self.stats,"inference":self.inference,
 "cluster_legend":self.cluster_legend,"significance_legend":self.significance_legend,
 "weights":{"min":degrees.iter().min(),"max":degrees.iter().max(),"links":degrees.iter().sum::<usize>(),"islands":degrees.iter().filter(|&&x|x==0).count(),"gal":gal}})
    }
    pub fn scene(&self) -> Value {
        json!({"summary":self.summary(),"moran_rows":self.moran_rows,"cluster_colors":self.cluster_colors,"significance_colors":self.significance_colors})
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::csv;

    fn points() -> Dataset {
        csv::read(
            b"name,lon,lat,v\nC,0,0,2\nW,-1,0,1\nE,1,0,5\n",
            &csv::Options {
                id: Some("name".into()),
                x: Some("lon".into()),
                y: Some("lat".into()),
                ..Default::default()
            },
        )
        .unwrap()
    }
    #[test]
    fn nearest_ties_use_source_order_and_radius_is_in_km() {
        let d = points();
        assert_eq!(
            distance(&d, Some(1), 1.).unwrap().neighbors,
            [vec![1], vec![0], vec![0]]
        );
        assert_eq!(
            distance(&d, None, 112.).unwrap().neighbors,
            [vec![1, 2], vec![0], vec![0]]
        );
        assert!(distance(&d, None, 111.)
            .unwrap()
            .neighbors
            .iter()
            .all(Vec::is_empty));
        assert!(distance(&d, Some(3), 1.).is_err());
        assert!(distance(&d, None, 0.).is_err());
        assert!((km([179., 0.], [-179., 0.]) - 222.39).abs() < 0.01);
    }
    #[test]
    fn gwt_preserves_direction_and_rejects_ambiguous_ids_and_edges() {
        let d = points();
        let decode = |body: &str| gwt(&d, &format!("0 3 example name\n{body}"));
        assert_eq!(
            decode("E W 1\nC E 1.0\n").unwrap().neighbors,
            [vec![2], vec![], vec![1]]
        );
        for body in ["W E 2", "E E 1", "E W 1\nE W 1", "E F 1", "F E 1"] {
            assert!(decode(body).is_err(), "{body}");
        }
        assert!(gwt(&d, "0 3 example lat\n0 1 1").is_err());
        assert!(gwt(&d, "0 3 example missing\n1 2 1").is_err());
    }
    #[test]
    fn cancelling_in_either_phase_returns_no_partial_result() {
        let d = points();
        let w = distance(&d, Some(1), 1.).unwrap();
        for stop in [0, 2, 5] {
            let err =
                lisa::analyze_with_progress(&d, &w, "v", 99, 12345, 0.05, |done, _| done < stop)
                    .unwrap_err();
            assert_eq!(err, "Cancelled");
        }
    }
}
