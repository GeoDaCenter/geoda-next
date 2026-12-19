//! One row domain and its selection. The cached sort permutation never
//! outlives the immutable dataset, even across a file reload.
use crate::{
    analysis::ResultSet,
    dataset::Dataset,
    selection::{Mode, SelectionStore},
};
use serde_json::{json, Value};
use std::{cmp::Ordering, sync::Arc};

// Virtual diagnostics have no backing Dataset columns. Only the visible
// page gets formatted values. Sort indices always refer to source slots.
#[derive(Clone, Copy)]
enum Metric {
    Local,
    P,
    Cluster,
    Significance,
    Z,
    Lag,
    Neighbors,
}
const METRICS: [(Metric, &str); 7] = [
    (Metric::Local, "Local I"),
    (Metric::P, "p"),
    (Metric::Cluster, "Cluster"),
    (Metric::Significance, "Significance"),
    (Metric::Z, "z"),
    (Metric::Lag, "Lag z"),
    (Metric::Neighbors, "Neighbors"),
];

impl Metric {
    fn number(self, a: &ResultSet, i: usize) -> f64 {
        let s = &a.stats;
        match self {
            Self::Local => s.local[i],
            Self::P => s.p[i],
            Self::Cluster => s.cluster[i] as f64,
            Self::Significance => {
                if s.cluster[i] == 0 {
                    0.
                } else {
                    s.significance[i] as f64
                }
            }
            Self::Z => s.z[i],
            Self::Lag => s.lag[i],
            Self::Neighbors => a.weights.neighbors[i].len() as f64,
        }
    }
    fn cell(self, a: &ResultSet, i: usize) -> Value {
        let value = self.number(a, i);
        let legend = match self {
            Self::Cluster => &a.cluster_legend,
            Self::Significance => &a.significance_legend,
            Self::Neighbors => return Value::from(a.weights.neighbors[i].len()),
            _ => return Value::from(value),
        };
        legend
            .iter()
            .find(|entry| entry["code"] == value as usize)
            .map_or(Value::Null, |entry| entry["label"].clone())
    }
    fn sorted(self, a: &ResultSet, desc: bool) -> Vec<usize> {
        let mut slots: Vec<_> = (0..a.weights.keys.len()).collect();
        slots.sort_by(|&i, &j| {
            let x = self.number(a, i);
            let y = self.number(a, j);
            // Tied categories retain source order and undefined values stay last.
            match (x.is_finite(), y.is_finite()) {
                (true, true) => {
                    if desc {
                        y.total_cmp(&x)
                    } else {
                        x.total_cmp(&y)
                    }
                }
                (true, false) => Ordering::Less,
                (false, true) => Ordering::Greater,
                _ => Ordering::Equal,
            }
        });
        slots
    }
}

struct Sorted {
    column: usize,
    desc: bool,
    analysis_id: Option<String>,
    slots: Vec<usize>,
}

pub struct Table {
    dataset: Arc<Dataset>,
    pub store: SelectionStore,
    order: Option<Sorted>,
}
impl Table {
    pub fn new(dataset: Dataset) -> Self {
        let store = SelectionStore::new(dataset.keys.len());
        Self {
            dataset: Arc::new(dataset),
            store,
            order: None,
        }
    }
    pub(crate) fn append_field(
        &mut self,
        field: String,
        keys: Vec<String>,
        values: Vec<Value>,
    ) -> Result<(), String> {
        // An outstanding native study holds a read-only Arc. Avoid a deep
        // geometry clone and let the user retry once it releases the snapshot.
        let data =
            Arc::get_mut(&mut self.dataset).ok_or("Wait for the current analysis to finish")?;
        data.append_field(field, keys, values)?;
        self.order = None;
        Ok(())
    }
    pub fn share(&self) -> Arc<Dataset> {
        Arc::clone(&self.dataset)
    }
    pub fn dataset(&self) -> &Dataset {
        &self.dataset
    }
    pub fn page(
        &mut self,
        start: usize,
        limit: usize,
        sort: Option<usize>,
        desc: bool,
    ) -> Result<Vec<Value>, String> {
        self.analysis_page(None, start, limit, sort, desc)
            .map(|(_, items)| items)
    }

    pub fn analysis_page(
        &mut self,
        analysis: Option<&ResultSet>,
        start: usize,
        limit: usize,
        sort: Option<usize>,
        desc: bool,
    ) -> Result<(Vec<String>, Vec<Value>), String> {
        let ds = &self.dataset;
        let source = ds.columns.len();
        if !(1..=100).contains(&limit) || start >= ds.keys.len() {
            return Err("Invalid page".into());
        }
        let mut columns = ds.columns.clone();
        if let Some(a) = analysis {
            if a.weights.keys != ds.keys {
                return Err("Analysis belongs to other rows".into());
            }
            for (_, name) in METRICS {
                let mut label = name.to_owned();
                let mut n = 1;
                while columns.contains(&label) {
                    label = format!("{name} (LISA {n})");
                    n += 1;
                }
                columns.push(label);
            }
        }
        if sort.is_some_and(|i| i >= columns.len()) {
            return Err("Invalid page".into());
        }
        let order = sort.map(|column| {
            let metric = column.checked_sub(source).map(|i| METRICS[i].0);
            let analysis_id = metric.and(analysis).map(ResultSet::id);
            if !self.order.as_ref().is_some_and(|cache| {
                cache.column == column && cache.desc == desc && cache.analysis_id == analysis_id
            }) {
                let slots = match (metric, analysis) {
                    (Some(m), Some(a)) => m.sorted(a, desc),
                    _ => ds.sorted(column, desc),
                };
                self.order = Some(Sorted {
                    column,
                    desc,
                    analysis_id,
                    slots,
                });
            }
            &self.order.as_ref().unwrap().slots
        });
        let items = (start..(start + limit).min(ds.keys.len()))
            .map(|i| {
                let slot = order.map_or(i, |indices| indices[i]);
                let mut values = Vec::with_capacity(columns.len());
                values.extend((0..source).map(|c| ds.cell(slot, c)));
                if let Some(a) = analysis {
                    values.extend(METRICS.map(|(metric, _)| metric.cell(a, slot)));
                }
                json!({"key":ds.keys[slot],"values":values,"selected":self.store.bits()[slot]!=0})
            })
            .collect();
        Ok((columns, items))
    }
    // Subsequent brush previews need only the selection flags for the
    // currently displayed page, never its attributes or a fresh sort.
    pub fn flags(&self, keys: &[String]) -> Result<Vec<bool>, String> {
        if keys.len() > 100 {
            return Err("Too many keys".into());
        }
        keys.iter()
            .map(|k| {
                self.dataset
                    .index(k)
                    .map(|i| self.store.bits()[i] != 0)
                    .ok_or_else(|| "Unknown key".into())
            })
            .collect()
    }
    pub fn rows(&mut self, base: &str, mode: &str, keys: &[String]) -> Result<(), String> {
        if keys.len() > 100 {
            return Err("Too many keys".into());
        }
        let mode = match mode {
            "replace" => Mode::Replace,
            "add" => Mode::Add,
            "subtract" => Mode::Subtract,
            "toggle" => Mode::Toggle,
            _ => return Err("Unknown selection mode".into()),
        };
        let slots = keys
            .iter()
            .map(|key| self.dataset.index(key).ok_or("Unknown key"))
            .collect::<Result<Vec<_>, _>>()?;
        self.store
            .apply(base.parse().map_err(|_| "Invalid revision")?, mode, &slots)
            .map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Data;
    fn data(field: &str) -> Data {
        let ds =
            Dataset::from_geojson(include_bytes!("../../../assets/demo/Guerry.geojson")).unwrap();
        let mut d = Data::new("Guerry".into(), ds).unwrap();
        calculate(&mut d, field);
        d
    }
    fn calculate(d: &mut Data, field: &str) {
        d.analyze(
            serde_json::from_value(json!({
                "method":"queen","field":field,"permutations":99,"seed":12345,"alpha":0.05
            }))
            .unwrap(),
        )
        .unwrap();
    }
    #[test]
    fn virtual_analysis_sort_and_selection_follow_source_keys() {
        let mut d = data("Litercy");
        let a = d.analysis.as_ref().unwrap();
        let src = d.table.dataset().columns.len();
        let (headers, page) = d
            .table
            .analysis_page(Some(a), 0, 18, Some(src + 1), false)
            .unwrap();
        assert_eq!(
            headers[src..],
            [
                "Local I",
                "p",
                "Cluster",
                "Significance",
                "z",
                "Lag z",
                "Neighbors"
            ]
        );
        let (_, second) = d
            .table
            .analysis_page(Some(a), 18, 67, Some(src + 1), false)
            .unwrap();
        assert_eq!(page.len() + second.len(), 85);
        let first = page[0]["key"].as_str().unwrap().to_owned();
        d.table.rows("0", "replace", &[first.clone()]).unwrap();
        let (_, descending) = d
            .table
            .analysis_page(Some(a), 0, 85, Some(src + 1), true)
            .unwrap();
        assert_eq!(
            descending.iter().filter(|r| r["selected"] == true).count(),
            1
        );
        let mut previous = None;
        for row in page.iter().chain(&second) {
            let key = row["key"].as_str().unwrap();
            let i = d.table.dataset().index(key).unwrap();
            let cells = &row["values"];
            assert_eq!(cells[src], a.stats.local[i]);
            assert_eq!(cells[src + 1], a.stats.p[i]);
            assert!(cells[src + 2].is_string() && cells[src + 3].is_string());
            assert_eq!(cells[src + 4], a.stats.z[i]);
            assert_eq!(cells[src + 5], a.stats.lag[i]);
            assert_eq!(cells[src + 6], a.weights.neighbors[i].len());
            let current = (a.stats.p[i], i);
            if let Some(prev) = previous {
                assert!(prev < current)
            }
            previous = Some(current);
        }
        assert!(descending
            .windows(2)
            .all(|w| w[0]["values"][src + 1].as_f64() >= w[1]["values"][src + 1].as_f64()));
        assert!(descending
            .iter()
            .any(|v| v["key"] == first && v["selected"] == true));
        assert_eq!(d.table.dataset().columns.len(), src);
    }
    #[test]
    fn changing_or_removing_analysis_invalidates_the_virtual_sort() {
        let mut d = data("Litercy");
        let src = d.table.dataset().columns.len();
        let (_, first) = d
            .table
            .analysis_page(d.analysis.as_ref(), 0, 85, Some(src), false)
            .unwrap();
        calculate(&mut d, "Crm_prs");
        let (_, next) = d
            .table
            .analysis_page(d.analysis.as_ref(), 0, 85, Some(src), false)
            .unwrap();
        assert_ne!(first[0]["key"], next[0]["key"]);
        assert!(next
            .windows(2)
            .all(|w| w[0]["values"][src].as_f64() <= w[1]["values"][src].as_f64()));
        let a = d.analysis.as_mut().unwrap();
        a.weights.keys.swap(0, 1);
        assert!(d.table.analysis_page(Some(a), 0, 1, None, false).is_err());
        assert!(d.table.analysis_page(None, 0, 1, Some(src), false).is_err());
        let (columns, rows) = d.table.analysis_page(None, 0, 1, None, false).unwrap();
        assert_eq!(columns.len(), src);
        assert_eq!(rows[0]["values"].as_array().unwrap().len(), src);
    }

    #[test]
    fn labels_are_unambiguous_and_undefined_values_sort_last() {
        let ds = crate::csv::read(
            b"x,p,Local I\n1,2,8\n2,3,8\n3,4,8\n,5,9\n1000,6,9\n",
            &Default::default(),
        )
        .unwrap();
        let mut d = Data::new("islands".into(), ds).unwrap();
        let gal = "5\n1 2\n2 4\n2 2\n1 3\n3 1\n2\n4 1\n1\n5 0\n";
        d.analyze(
            serde_json::from_value(json!({
                "method":"gal","gal":gal,"field":"x","seed":12345,"permutations":99,"alpha":0.05
            }))
            .unwrap(),
        )
        .unwrap();
        for descending in [true, false] {
            let (columns, items) = d
                .table
                .analysis_page(d.analysis.as_ref(), 0, 5, Some(4), descending)
                .unwrap();
            assert_eq!(
                columns[..5],
                ["x", "p", "Local I", "Local I (LISA 1)", "p (LISA 1)"]
            );
            for (i, label) in [(3, "Missing"), (4, "No neighbors")] {
                let row = &items[i]["values"];
                assert!(row[3].is_null() && row[4].is_null());
                assert_eq!(row[5], label);
                assert_eq!(row[6], label);
            }
        }
    }
}
