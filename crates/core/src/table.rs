//! One row domain and its selection. The cached sort permutation never
//! outlives the immutable dataset, even across a file reload.
use crate::{
    dataset::Dataset,
    selection::{Mode, SelectionStore},
};
use serde_json::{json, Value};

pub struct Table {
    dataset: Dataset,
    pub store: SelectionStore,
    order: Option<(usize, bool, Vec<usize>)>,
}
impl Table {
    pub fn new(dataset: Dataset) -> Self {
        let store = SelectionStore::new(dataset.keys.len());
        Self {
            dataset,
            store,
            order: None,
        }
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
        let ds = &self.dataset;
        if !(1..=100).contains(&limit)
            || start >= ds.keys.len()
            || sort.is_some_and(|i| i >= ds.columns.len())
        {
            return Err("Invalid page".into());
        }
        let order = sort.map(|column| {
            if !matches!(self.order,Some((i,descending,_)) if i==column && desc==descending) {
                self.order = Some((column, desc, ds.sorted(column, desc)));
            }
            &self.order.as_ref().unwrap().2
        });
        Ok((start..(start + limit).min(ds.keys.len()))
            .map(|i| {
                let slot = order.map_or(i, |indices| indices[i]);
                let values: Vec<_> = (0..ds.columns.len()).map(|c| ds.cell(slot, c)).collect();
                json!({"key":ds.keys[slot],"values":values,"selected":self.store.bits()[slot]!=0})
            })
            .collect())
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
