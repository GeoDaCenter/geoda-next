//! Chapter 20.4–20.5. The solver owns the edge ordering and condensation.
//! These views expose the exact same transitions without fitting a second tree.
use super::{Branch, Distance, Edge, INSPECT_LIMIT};
use serde_json::{json, Value};

pub(super) fn levels(edges: &[Edge], d: &Distance<'_>) -> Value {
    let n = edges.len() + 1;
    let mut groups = (0..n).map(|i| vec![i]).collect::<Vec<_>>();
    let mut levels = Vec::with_capacity(n);
    // Rebuild from the bottom up to retain the solver's binary tie order.
    // Intermediate tied splits are a traversal, not distinct density levels.
    levels.push(groups.clone());
    for &(i, j, _) in edges {
        let a = groups.iter().position(|v| v.contains(&i)).unwrap();
        let b = groups.iter().position(|v| v.contains(&j)).unwrap();
        let lost = groups.remove(a.max(b));
        let kept = &mut groups[a.min(b)];
        kept.extend(lost);
        kept.sort_unstable();
        levels.push(groups.clone());
    }
    levels.reverse();
    let distances = edges
        .iter()
        .rev()
        .map(|&(i, j, _)| d(i, j))
        .collect::<Vec<_>>();
    json!({"components":levels,"direct":distances})
}

// Vol I Figure 20.17 uses the displayed edge lengths (two decimal places)
// and rounds each reciprocal to six decimal places before subtraction.
// Keep this calculation separate from cluster selection and stored fields.
fn classroom(lambda: f64) -> Option<f64> {
    if lambda == 0.0 {
        return Some(0.0);
    }
    let d = (100.0 / lambda).round() / 100.0;
    (d > 0.0 && d.is_finite()).then(|| 1.0 / d)
}
fn six(v: f64) -> f64 {
    (v * 1e6).round() / 1e6
}

pub(super) fn detail(
    branches: &[Branch],
    parent: &[usize],
    exit: &[f64],
    owners: &[usize],
    mass: &[f64],
) -> Vec<Value> {
    let mut members = vec![vec![]; branches.len()];
    if parent.len() <= INSPECT_LIMIT {
        for (slot, (&branch, &departure)) in parent.iter().zip(exit).enumerate() {
            let (mut current, mut leave) = (branch, departure);
            loop {
                let b = &branches[current];
                members[current].push((slot, leave));
                if current == 0 {
                    break;
                }
                leave = b.birth;
                current = b.parent;
            }
        }
    }
    branches.iter().enumerate().map(|(i,b)|{
        let child_mass=b.children.iter().map(|&c|mass[c]).sum::<f64>();
        let mut v=json!({
            "node":b.node,"id":i,"parent":b.parent,"size":b.size,
            "birth":b.birth,"death":b.death,"stability":b.stability,"selected":owners[i]==i+1,
            "childMass":child_mass,"children":b.children,
        });
        if !members[i].is_empty(){
            let mut total=0.;
            let mut rounded=0.;
            let mut valid=true;
            let contributions=members[i].iter().map(|&(id,leave)|{
                let shown=classroom(b.birth).zip(classroom(leave)).map(|(a,z)|{
                    let delta=six(z)-six(a);
                    total+=z-a;
                    rounded+=delta;
                    (six(z),delta)
                });
                valid &= shown.is_some();
                json!({"slot":id,"leave":leave,"delta":leave-b.birth,"rounded":shown})
            }).collect::<Vec<_>>();
            v["contributions"]=json!(contributions);
            if valid{
                v["display"]=json!({"birth":six(classroom(b.birth).unwrap()),"reciprocalSum":total,"sum":six(rounded)});
            }
        }
        v
    }).collect()
}

#[cfg(test)]
mod tests {
    use super::super::run;
    use crate::dataset::Dataset;
    use serde_json::{json, Value};

    #[test]
    fn nine_point_tree_and_stability_match_cpp() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../../assets/demo/Prim49.geojson"))
            .unwrap();
        let reference: Value = serde_json::from_str(include_str!(
            "../../../../../tests/reference/density56-legacy.json"
        ))
        .unwrap();
        for (key, min_pts) in [("pair", 2), ("four", 4)] {
            let r = run(
                &ds,
                &["X".into(), "Y".into()],
                &json!({"method":"hdbscan","minPts":min_pts,"minSize":2}),
            )
            .unwrap();
            let expected = &reference[key];
            assert_eq!(r["values"], expected["values"]);
            let e: Vec<(usize, usize, f64)> = serde_json::from_value(r["edges"].clone()).unwrap();
            for (i, &(a, b, length)) in e.iter().enumerate() {
                let v = &expected["edges"][i];
                assert_eq!(
                    (a as f64, b as f64),
                    (v[0].as_f64().unwrap(), v[1].as_f64().unwrap())
                );
                assert!((length - v[2].as_f64().unwrap()).abs() < 1e-12);
            }
            let branches = r["hierarchy"]["branches"].as_array().unwrap();
            assert_eq!(branches.len(), expected["mass"].as_array().unwrap().len());
            for (i, b) in branches.iter().enumerate() {
                let total = b["contributions"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|row| row["delta"].as_f64().unwrap())
                    .sum::<f64>();
                assert!((total - expected["mass"][i].as_f64().unwrap()).abs() < 1e-12);
                assert!((total - b["stability"].as_f64().unwrap()).abs() < 1e-12);
            }
            if key == "pair" {
                assert_eq!(
                    r["pruning"]["components"][2],
                    json!([[0, 1, 3, 4, 5, 6], [2], [7, 8]])
                );
                assert_eq!(branches[1]["display"]["sum"], 0.041400);
                assert_eq!(branches[2]["display"]["sum"], 0.022408);
            }
        }
    }

    #[test]
    fn coincident_points_do_not_fabricate_rounded_values() {
        let features = (0..6)
            .map(|i| {
                json!({"type":"Feature","id":i+1,"properties":{"x":i/3,"y":0},
            "geometry":{"type":"Point","coordinates":[i/3,0]}})
            })
            .collect::<Vec<_>>();
        let f = json!({"type":"FeatureCollection","features":features});
        let ds = Dataset::from_geojson(&serde_json::to_vec(&f).unwrap()).unwrap();
        let r = run(
            &ds,
            &["x".into(), "y".into()],
            &json!({"method":"hdbscan","minPts":2,"minSize":2}),
        )
        .unwrap();
        let branches = r["hierarchy"]["branches"].as_array().unwrap();
        assert!(branches
            .iter()
            .all(|b| b["stability"].as_f64().unwrap().is_finite()));
        assert!(branches.iter().any(|b| b.get("display").is_none()));
    }
}
