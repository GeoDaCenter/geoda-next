//! Connected components of significant cores with the same displayed label.
//! Analysis remains directed. Only the display graph is symmetrised.
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashSet};

fn root(parent: &mut [usize], mut i: usize) -> usize {
    while parent[i] != i {
        parent[i] = parent[parent[i]];
        i = parent[i];
    }
    i
}

pub(super) fn components(rows: &[Vec<usize>], params: &Value) -> Result<Value, String> {
    let cluster: Vec<i8> = serde_json::from_value(params["cluster"].clone())
        .map_err(|_| "Choose valid local cluster codes")?;
    if cluster.len() != rows.len() || cluster.iter().any(|c| !(-2..=4).contains(c)) {
        return Err("Expected one local cluster code per observation".into());
    }
    let mutual = params["mutual"]
        .as_bool()
        .ok_or("Specify a connectivity rule")?;
    let mut parent: Vec<usize> = (0..rows.len()).collect();
    let mut size = vec![1usize; rows.len()];
    let mut pending = HashSet::new();
    for (i, row) in rows.iter().enumerate() {
        if cluster[i] <= 0 {
            continue;
        }
        for &j in row {
            if cluster.get(j) != Some(&cluster[i]) || i == j {
                continue;
            }
            if mutual && !pending.remove(&(j, i)) {
                pending.insert((i, j));
                continue;
            }
            let mut a = root(&mut parent, i);
            let mut b = root(&mut parent, j);
            if a == b {
                continue;
            }
            if size[a] < size[b] {
                std::mem::swap(&mut a, &mut b);
            }
            size[a] += size[b];
            parent[b] = a;
        }
    }
    let mut map = BTreeMap::<usize, Vec<usize>>::new();
    for (i, c) in cluster.iter().enumerate() {
        if *c > 0 {
            map.entry(root(&mut parent, i)).or_default().push(i);
        }
    }
    let mut groups: Vec<_> = map.into_values().collect();
    groups.sort_unstable_by_key(|v| (std::cmp::Reverse(v.len()), v[0]));
    Ok(json!({"groups":groups,"mutual":mutual}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn directed_cores_respect_categories_and_islands() {
        let rows = [
            vec![1, 2],
            vec![0, 2],
            vec![3],
            vec![4],
            vec![3],
            vec![4],
            vec![],
        ];
        let mut spec = json!({"cluster":[1,1,1,2,2,0,-1],"mutual":true});
        assert_eq!(
            components(&rows, &spec).unwrap()["groups"],
            json!([[0, 1], [3, 4], [2]])
        );
        spec["mutual"] = json!(false);
        assert_eq!(
            components(&rows, &spec).unwrap()["groups"],
            json!([[0, 1, 2], [3, 4]])
        );
        spec["cluster"][0] = json!(5);
        assert!(components(&rows, &spec).is_err());
        spec["cluster"] = json!([1]);
        assert!(components(&rows, &spec).is_err());
    }
}
