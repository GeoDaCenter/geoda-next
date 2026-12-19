//! Thematic color and legend are computed from the full dataset, independently
//! of selection. Box Maps have their own asymmetric tie rules.
use crate::dataset::Dataset;
use serde_json::{json, Value};

const RAMP: [[u8; 3]; 9] = [
    [198, 235, 222],
    [157, 221, 207],
    [107, 203, 193],
    [63, 182, 181],
    [35, 157, 172],
    [25, 130, 160],
    [26, 101, 145],
    [25, 73, 121],
    [24, 46, 87],
];
// GeoDa Explore/CatClassification.cpp, six-class diverging Color2 ramp.
const BOX_PALETTE: [[u8; 3]; 6] = [
    [33, 102, 172],
    [103, 169, 207],
    [209, 229, 240],
    [253, 219, 199],
    [239, 138, 98],
    [178, 24, 43],
];

const MISSING: [u8; 3] = [171, 176, 187];

pub struct Theme {
    pub x: String,
    pub y: String,
    pub field: String,
    pub method: String,
    pub k: usize,
    pub colors: Vec<[u8; 3]>,
    pub breaks: Vec<f64>,
    classes: Vec<u8>,
    columns: Vec<String>,
    legend: Vec<Value>,
}

fn hex([r, g, b]: [u8; 3]) -> String {
    format!("#{r:02x}{g:02x}{b:02x}")
}

// HingeStats in GenUtils.cpp includes the middle observation in both halves.
fn box_breaks(sorted: &[f64], hinge: f64) -> Result<Vec<f64>, String> {
    let median = |s: &[f64]| s[(s.len() - 1) / 2].midpoint(s[s.len() / 2]);
    let q1 = median(&sorted[..sorted.len().div_ceil(2)]);
    let q3 = median(&sorted[sorted.len() / 2..]);
    let spread = hinge * (q3 - q1);
    let fences = vec![q1 - spread, q1, median(sorted), q3, q3 + spread];
    if !fences.iter().all(|v| v.is_finite()) {
        return Err("Box Map fence outside supported numeric range".into());
    }
    Ok(fences)
}

// Exact boundaries in GeoDa's CatClassification::PopulateCatClassifData.
// Values on the two fences belong to the adjacent, non-outlier classes.
fn box_index(cuts: &[f64], value: f64) -> usize {
    cuts[..3].partition_point(|&x| x <= value) + cuts[3..].partition_point(|&x| x < value)
}

impl crate::model::Data {
    pub fn select_legend(
        &mut self,
        base: &str,
        field: &str,
        method: &str,
        k: usize,
        index: usize,
    ) -> Result<(), String> {
        let theme = &self.theme;
        if field != theme.field
            || method != theme.method
            || k != theme.k
            || index >= theme.legend.len()
        {
            return Err("Stale or invalid map class".into());
        }
        let rev = base.parse().map_err(|_| "Invalid revision")?;
        let slots: Vec<_> = theme
            .classes
            .iter()
            .enumerate()
            .filter_map(|(slot, &class)| (class as usize == index).then_some(slot))
            .collect();
        self.table
            .store
            .apply(rev, crate::selection::Mode::Replace, &slots)
            .map_err(|e| e.to_string())
    }
}

impl Theme {
    pub fn box_counts(&self, mask: &[u8]) -> Option<Vec<usize>> {
        if !matches!(self.method.as_str(), "box15" | "box30") {
            return None;
        }
        assert_eq!(mask.len(), self.classes.len());
        let mut counts = vec![0usize; self.legend.len()];
        for (&class, &bit) in self.classes.iter().zip(mask) {
            counts[class as usize] += bit as usize;
        }
        Some(counts)
    }

    pub fn new(
        ds: &Dataset,
        x: &str,
        y: &str,
        field: &str,
        method: &str,
        k: usize,
    ) -> Result<Self, String> {
        let columns = ds.numeric_names();
        if ![x, y, field]
            .iter()
            .all(|&name| columns.iter().any(|v| v == name))
        {
            return Err("Choose numeric columns for X, Y and the map".into());
        }
        if !(2..=9).contains(&k) {
            return Err("Choose 2 to 9 classes".into());
        }
        let hinge = match method {
            "box15" => Some(1.5),
            "box30" => Some(3.),
            _ => None,
        };
        if hinge.is_some() && k != 6 {
            return Err("Box Maps require six classes".into());
        }
        if hinge.is_none() && !matches!(method, "quantile" | "equal" | "jenks") {
            return Err("Unknown classification method".into());
        }
        let values = ds
            .numeric_buffer(field)
            .ok_or("Expected a numeric map variable")?;
        let mut sorted: Vec<_> = values.iter().copied().filter(|v| v.is_finite()).collect();
        if sorted.is_empty() {
            return Err("No finite map values".into());
        }
        sorted.sort_unstable_by(f64::total_cmp);
        let min = sorted[0];
        let max = sorted[sorted.len() - 1];
        let mut breaks: Vec<f64> = match method {
            "equal" => (1..k)
                .map(|i| {
                    let t = i as f64 / k as f64;
                    // Interpolate without overflowing opposite-sign extremes.
                    if min < 0. && max > 0. {
                        min * (1. - t) + max * t
                    } else {
                        min + (max - min) * t
                    }
                })
                .collect(),
            "quantile" => (1..k)
                .map(|i| sorted[(i * sorted.len()).div_ceil(k) - 1])
                .collect(),
            "jenks" => jenks(&sorted, k),
            _ => box_breaks(&sorted, hinge.unwrap())?,
        };
        if hinge.is_none() {
            breaks.retain(|&v| v < max);
            breaks.dedup();
        }
        let classes = breaks.len() + 1;
        let palette: Vec<_> = (0..classes)
            .map(|i| {
                if hinge.is_some() {
                    BOX_PALETTE[i]
                } else if classes == 1 {
                    RAMP[4]
                } else {
                    RAMP[(8 * i + breaks.len() / 2) / breaks.len()]
                }
            })
            .collect();
        let mut counts = vec![0usize; classes];
        let mut assignments = Vec::with_capacity(values.len());
        let colors = values
            .iter()
            .map(|v| {
                if !v.is_finite() {
                    assignments.push(classes as u8);
                    return MISSING;
                }
                let i = if hinge.is_some() {
                    box_index(&breaks, *v)
                } else {
                    breaks.partition_point(|cut| cut < v)
                };
                assignments.push(i as u8);
                counts[i] += 1;
                palette[i]
            })
            .collect();
        let mut legend = Vec::new();
        for (i, &color) in palette.iter().enumerate() {
            let label = if hinge.is_some() {
                match i {
                    0 => format!("Lower outlier < {}", breaks[0]),
                    1 => format!("[{}, {})", breaks[0], breaks[1]),
                    2 => format!("[{}, {})", breaks[1], breaks[2]),
                    3 => format!("[{}, {}]", breaks[2], breaks[3]),
                    4 => format!("({}, {}]", breaks[3], breaks[4]),
                    _ => format!("Upper outlier > {}", breaks[4]),
                }
            } else if classes == 1 && min != max {
                format!("[{min}, {max}]")
            } else if classes == 1 {
                min.to_string()
            } else if i == 0 {
                format!("≤ {}", breaks[0])
            } else if i + 1 == classes {
                format!("> {}", breaks[i - 1])
            } else {
                format!("({}, {}]", breaks[i - 1], breaks[i])
            };
            legend.push(json!({"label":label,"count":counts[i],"color":hex(color)}));
        }
        if sorted.len() != values.len() {
            legend.push(
                json!({"label":"No data","count":values.len()-sorted.len(),"color":hex(MISSING)}),
            );
        }
        Ok(Self {
            x: x.into(),
            y: y.into(),
            field: field.into(),
            method: method.into(),
            k,
            colors,
            classes: assignments,
            breaks,
            columns,
            legend,
        })
    }
    pub(crate) fn refresh_fields(&mut self, ds: &crate::dataset::Dataset) {
        self.columns = ds.numeric_names();
    }

    pub fn metadata(&self) -> Value {
        json!({"x":self.x,"y":self.y,"field":self.field,"method":self.method,"k":self.k,
           "columns":self.columns,"breaks":self.breaks,"legend":self.legend})
    }
}

// Fisher-Jenks. Work on distinct values with their observation weights.
// Optimal last split indices are monotone for sorted 1-D squared distances,
// so each DP row takes O(m log m) for m distinct values, not O(m²).
#[derive(Default, Clone, Copy)]
struct Prefix {
    n: f64,
    sum: f64,
    squares: f64,
}
impl Prefix {
    fn sse(self, start: Self) -> f64 {
        let diff = self.sum - start.sum;
        (self.squares - start.squares - diff * diff / (self.n - start.n)).max(0.)
    }
}
fn optimize(
    prefix: &[Prefix],
    previous: &[f64],
    cost: &mut [f64],
    split: &mut [u32],
    ends: std::ops::Range<usize>,
    starts: std::ops::Range<usize>,
) {
    if ends.is_empty() {
        return;
    }
    let end = ends.start + ends.len() / 2;
    let mut best = starts.start;
    for start in starts.start..starts.end.min(end) {
        let next = previous[start] + prefix[end].sse(prefix[start]);
        if next < cost[end] {
            best = start;
            cost[end] = next;
        }
    }
    split[end] = best as u32;
    optimize(
        prefix,
        previous,
        cost,
        split,
        ends.start..end,
        starts.start..best + 1,
    );
    optimize(
        prefix,
        previous,
        cost,
        split,
        end + 1..ends.end,
        best..starts.end,
    );
}
fn jenks(sorted: &[f64], k: usize) -> Vec<f64> {
    let mut unique = Vec::new();
    let mut prefix = vec![Prefix::default()];
    let scale = sorted[0].abs().max(sorted[sorted.len() - 1].abs());
    if scale == 0. {
        return vec![];
    }
    let center = sorted[sorted.len() / 2] / scale;
    for group in sorted.chunk_by(|a, b| a == b) {
        let mut p = *prefix.last().unwrap();
        let x = group[0] / scale - center;
        let weight = group.len() as f64;
        p.n += weight;
        p.sum += weight * x;
        p.squares += weight * x * x;
        prefix.push(p);
        unique.push(group[0]);
    }
    let m = unique.len();
    if m <= k {
        unique.pop();
        return unique;
    }
    let mut previous = vec![f64::INFINITY; m + 1];
    previous[0] = 0.;
    let mut splits = Vec::with_capacity(k);
    for groups in 1..=k {
        let mut cost = vec![f64::INFINITY; m + 1];
        let mut split = vec![0; m + 1];
        optimize(
            &prefix,
            &previous,
            &mut cost,
            &mut split,
            groups..m + 1,
            groups - 1..m,
        );
        splits.push(split);
        previous = cost;
    }
    let mut end = m;
    let mut cuts = Vec::with_capacity(k - 1);
    for split in splits[1..].iter().rev() {
        end = split[end] as usize;
        cuts.push(unique[end - 1]);
    }
    cuts.reverse();
    cuts
}

#[cfg(test)]
mod tests {
    use super::*;
    fn data(values: Vec<Value>) -> Dataset {
        let features: Vec<_> = values
            .into_iter()
            .enumerate()
            .map(|(i, v)| {
                json!({
                    "type":"Feature","geometry":{"type":"Point","coordinates":[0.,0.]},
                    "properties":{"x":v,"y":i,"label":"hello"}
                })
            })
            .collect();
        let doc = json!({"type":"FeatureCollection","features":features});
        Dataset::from_geojson(&serde_json::to_vec(&doc).unwrap()).unwrap()
    }
    #[test]
    fn hinge_and_fence_ties_match_geoda() {
        // GenUtils.cpp HingeStats, for N = 4, 5, 6 and 7.
        for (n, q) in [
            (4, [1.5, 2.5, 3.5]),
            (5, [2., 3., 4.]),
            (6, [2., 3.5, 5.]),
            (7, [2.5, 4., 5.5]),
        ] {
            let xs = (1..=n).map(|i| i as f64).collect::<Vec<_>>();
            assert_eq!(&box_breaks(&xs, 1.5).unwrap()[1..4], &q);
        }
        let cuts = [-10., 2., 6., 10., 22.];
        let values = [-11., -10., 2., 6., 10., 11., 22., 23.];
        assert_eq!(
            values.map(|x| box_index(&cuts, x)),
            [0, 1, 2, 3, 3, 4, 4, 5]
        );
        let ds = data(vec![json!(7), json!(7), Value::Null]);
        let t = Theme::new(&ds, "x", "y", "x", "box15", 6).unwrap();
        assert_eq!(t.classes, [3, 3, 6]);
        assert_eq!(t.legend.len(), 7);
        assert_eq!(t.legend[6]["label"], "No data");
        assert_eq!(t.box_counts(&[0, 1, 1]).unwrap(), [0, 0, 0, 1, 0, 0, 1]);
        assert!(Theme::new(&ds, "x", "y", "x", "box15", 5).is_err());
        assert!(box_breaks(&[-f64::MAX, f64::MAX], 1.5).is_err());
    }

    #[test]
    fn guerry_box_map_selection_and_project() {
        use crate::model::Data;
        for (method, lower, upper, keys) in [
            ("box15", -5248., 17936., vec!["14", "29"]),
            ("box30", -13942., 26630., vec!["14"]),
        ] {
            let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson"))
                .unwrap();
            let mut data = Data::new("Guerry".into(), ds).unwrap();
            data.set_theme("Litercy", "Crm_prs", "Donatns", method, 6)
                .unwrap();
            assert_eq!(data.theme.breaks, [lower, 3446., 4964., 9242., upper]);
            let pick = |d: &mut Data, base: &str, field: &str, class| {
                d.select_legend(base, field, method, 6, class)
            };
            pick(&mut data, "0", "Donatns", 5).unwrap();
            assert!(pick(&mut data, "0", "Donatns", 3).is_err());
            assert!(pick(&mut data, "1", "Litercy", 3).is_err());
            assert!(pick(&mut data, "1", "Donatns", 6).is_err());
            let bytes = data.save().unwrap();
            let restored = Data::from_project(&bytes).unwrap();
            assert_eq!(data.theme.metadata(), restored.theme.metadata());
            assert_eq!(data.theme.colors, restored.theme.colors);
            for d in [&data, &restored] {
                let selected = d
                    .table
                    .dataset()
                    .keys
                    .iter()
                    .zip(d.table.store.bits())
                    .filter_map(|(key, &b)| (b != 0).then_some(key.as_str()))
                    .collect::<Vec<_>>();
                assert_eq!(selected, keys);
                assert_eq!(
                    d.theme.box_counts(d.table.store.bits()).unwrap()[5],
                    keys.len()
                );
            }
            data.table.store.undo(1).unwrap();
            assert_eq!(data.table.store.count(), 0);
            let mut corrupt: Value = serde_json::from_slice(&bytes).unwrap();
            corrupt["layers"][0]["breaks"][4] = json!(upper + 1.);
            assert!(Data::from_project(&serde_json::to_vec(&corrupt).unwrap()).is_err());
        }
    }

    #[test]
    fn guerry_quantiles_and_palette() {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
        // Independent reference from exhaustive split search over all 85 rows
        // with exact rational within-class variance and no split through ties.
        let natural = Theme::new(&ds, "Litercy", "Crm_prs", "Litercy", "jenks", 5).unwrap();
        assert_eq!(natural.breaks, [21., 34., 49., 63.]);
        let crime = Theme::new(&ds, "Litercy", "Crm_prs", "Crm_prs", "jenks", 4).unwrap();
        assert_eq!(crime.breaks, [13945., 19602., 26747.]);
        let t = Theme::new(&ds, "Litercy", "Crm_prs", "Litercy", "quantile", 5).unwrap();
        assert_eq!(t.breaks, [23., 31., 43., 54.]);
        let counts: Vec<_> = t
            .legend
            .iter()
            .map(|l| l["count"].as_u64().unwrap())
            .collect();
        assert_eq!(counts, [18, 19, 15, 16, 17]);
        for l in &t.legend {
            assert_eq!(
                t.colors.iter().filter(|&&c| hex(c) == l["color"]).count(),
                l["count"].as_u64().unwrap() as usize
            );
        }
    }
    #[test]
    fn ties_constant_missing_and_boundaries() {
        let ds = data(vec![json!(0), json!(2), json!(2), json!(4), Value::Null]);
        let t = Theme::new(&ds, "x", "y", "x", "equal", 2).unwrap();
        assert_eq!(t.breaks, [2.]);
        assert_eq!(t.legend[0]["count"], 3);
        assert_eq!(t.legend[2]["count"], 1);
        assert_eq!(t.colors[4], MISSING);
        let t = Theme::new(&ds, "y", "x", "x", "quantile", 9).unwrap();
        assert_eq!(t.breaks, [0., 2.]);
        assert_eq!(t.colors[1], t.colors[2]);
        let skew = data(vec![json!(0), json!(7), json!(7)]);
        let t = Theme::new(&skew, "x", "y", "x", "quantile", 2).unwrap();
        assert_eq!(t.legend[0]["label"], "[0, 7]");
        let ds = data(vec![json!(7), json!(7)]);
        for method in ["quantile", "equal", "jenks"] {
            let t = Theme::new(&ds, "x", "y", "x", method, 5).unwrap();
            assert!(t.breaks.is_empty());
            assert_eq!(t.legend[0]["count"], 2);
        }
        assert!(Theme::new(&ds, "label", "y", "x", "equal", 3).is_err());
        assert!(Theme::new(&ds, "x", "y", "x", "bad", 3).is_err());
        assert!(Theme::new(&ds, "x", "y", "x", "equal", 10).is_err());
    }
    #[test]
    fn weighted_natural_breaks() {
        assert_eq!(
            jenks(&[1., 1., 2., 3., 20., 21., 23., 92., 94.], 3),
            [3., 23.]
        );
        // Repeating the value 7 nine times changes the SSE-minimizing split.
        assert_eq!(jenks(&[0., 4., 7.], 2), [0.]);
        assert_eq!(
            jenks(&[0., 4., 7., 7., 7., 7., 7., 7., 7., 7., 7.], 2),
            [4.]
        );
        assert_eq!(jenks(&[-5., -4., 0., 0., 1., 12., 12., 12.], 3), [-4., 1.]);
    }
}
