//! Vol I §20.3.2. A border can touch several components but cannot
//! propagate a search. Only the first core of each component matters.
use super::Distance;
use serde_json::{json, Value};
use std::collections::BTreeMap;

pub(super) fn audit(groups: &[Vec<usize>], core: &[f64], radius: f64, d: &Distance<'_>) -> Value {
    let mut labels = vec![0; core.len()];
    let mut seeds = vec![];
    for (i, g) in groups.iter().enumerate() {
        let mut members = vec![];
        for &j in g {
            labels[j] = i + 1;
            if core[j] <= radius {
                members.push(j)
            }
        }
        // summarize() emits members in source order. Each component has a core.
        seeds.push([members[0], *members.last().unwrap(), members.len()]);
    }
    let mut conflicts = vec![];
    for (slot, &label) in labels.iter().enumerate() {
        if label == 0 || core[slot] <= radius {
            continue;
        }
        let mut nearest = BTreeMap::new();
        for (j, &x) in core.iter().enumerate() {
            if x > radius {
                continue;
            }
            let distance = d(slot, j);
            if distance <= radius {
                let entry = nearest.entry(labels[j]).or_insert((distance, j));
                if distance < entry.0 {
                    *entry = (distance, j)
                }
            }
        }
        if nearest.len() <= 1 {
            continue;
        }
        let mut contacts = nearest
            .into_iter()
            .map(|(g, (x, j))| (g, j, x))
            .collect::<Vec<_>>();
        contacts.sort_by_key(|&(g, ..)| seeds[g - 1][0]);
        debug_assert_eq!(label, contacts[0].0);
        let reverse = contacts
            .iter()
            .max_by_key(|&&(g, ..)| seeds[g - 1][1])
            .unwrap()
            .0;
        conflicts.push(json!({"slot":slot,"contacts":contacts,"reverse":reverse}));
    }
    json!({"seeds":seeds,"conflicts":conflicts})
}
