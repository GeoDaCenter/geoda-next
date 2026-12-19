//! Max-p heuristic: grow constrained regions, assign enclaves, improve
//! candidates with the largest feasible region count using AZP/Tabu/SA.
//! See GeoDa 4052f761 MaxpRegionMaker and MaxpRegion in Algorithms/azp.cpp.
use super::*;

// GeoDa DataUtils::Shuffle rejects the current index, unlike Fisher-Yates.
fn shuffle(order: &mut [usize], rng: &mut Random) {
    for i in (1..order.len()).rev() {
        loop {
            let j = rng.index(i + 1);
            if j < i {
                order.swap(i, j);
                break;
            }
        }
    }
}

fn grow(
    data: &Rows,
    graph: &Graph,
    rng: &mut Random,
    work: &mut SearchState,
) -> Result<usize, String> {
    let mut order: Vec<_> = (0..data.len()).collect();
    shuffle(&mut order, rng);
    work.spend(data.len())?;
    work.seeds.clear();
    let mut visited = vec![false; data.len()];
    let mut k = 0;
    for start in order {
        if visited[start] {
            continue;
        }
        let mut region = Region::new(data[0].len());
        let mut border = BTreeSet::new();
        let mut next = start;
        loop {
            if !work.can_add(&region, next) {
                break;
            }
            region.add(next, data, false, work);
            visited[next] = true;
            work.spend(graph[next].len() + 1)?;
            border.extend(graph[next].iter().copied().filter(|&v| !visited[v]));
            // MaxpRegionMaker first tries to annex a neighbor before
            // testing the floor, even when the seed itself meets it.
            if region.len > 1 && work.valid(&region, None) {
                break;
            }
            let Some(i) = border.pop_first() else { break };
            next = i;
        }
        if work.valid(&region, None) {
            work.seeds.extend(region.members().map(|i| (i, k)));
            k += 1;
        }
        // Undersized fragments remain unassigned until enclave growth.
    }
    Ok(k)
}

pub(super) fn search(
    data: &Rows,
    graph: &Graph,
    ids: &[usize],
    count: usize,
    o: &Options,
    work: &mut SearchState,
) -> Result<(Solution, f64), String> {
    if o.min_size <= 1 && o.bound == 0.0 {
        return Err("Max-p needs Min Region Size ≥ 2 or a positive minimum sum".into());
    }
    let mut largest = 0;
    let mut candidates: Vec<(f64, Vec<usize>)> = Vec::new();
    for attempt in 0..o.starts {
        let mut rng = Random::new(o.seed + attempt as u64);
        let k = grow(data, graph, &mut rng, work)?;
        if k < largest || k < count || k == 0 {
            continue;
        }
        let mut covered = vec![false; count];
        for &(i, _) in &work.seeds {
            covered[ids[i]] = true;
        }
        if !covered.iter().all(|&x| x) {
            continue;
        }
        if k > 128 {
            return Err(
                "Max-p exceeds 128 regions. Increase Min Region Size or the minimum sum.".into(),
            );
        }
        let s = construct(data, graph, k, ids, count, &mut rng, work)?;
        if !work.feasible(&s) {
            continue;
        }
        if k > largest {
            candidates.clear();
            largest = k;
        }
        if let Some(slot) = candidates.iter_mut().find(|(cost, _)| *cost == s.ss) {
            slot.1 = s.labels;
        } else {
            candidates.push((s.ss, s.labels));
        }
    }
    candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut best: Option<(Solution, f64)> = None;
    for (initial, labels) in candidates {
        work.seeds = labels.into_iter().enumerate().collect();
        let mut rng = Random::new((o.seed as f64 + initial) as u64);
        // Reconstruct the complete solution in source order, like
        // RegionMaker::InitFromRegion, then run the selected optimizer.
        let mut s = construct(data, graph, largest, ids, count, &mut rng, work)?;
        // Max-p uses GeoDa's strict lower limit on donor moves.
        // Construction and final validation use inclusive limits.
        let floor = work.floor;
        if floor > 0.0 {
            work.floor = floor.next_up();
        }
        if work.min_size > 1 {
            work.min_size += 1;
        }
        s = improve(s, data, graph, o, &mut rng, work)?;
        work.floor = floor;
        work.min_size = o.min_size;
        if best.as_ref().is_none_or(|(old, _)| s.ss < old.ss) {
            best = Some((s, initial));
        }
    }
    best.ok_or_else(|| {
        "No feasible Max-p partition. Check bounds and connected components or try more starts."
            .into()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_maxp() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Chicago.geojson"))
            .unwrap();
        for opts in [
            json!({"minSize":1}),
            json!({"minSize":6,"k":3}),
            json!({"minSize":6,"initialField":"ogc_fid"}),
            json!({"minSize":5,"maxSize":4}),
            json!({"minSize":5,"upperField":"missing","upperBound":200}),
            json!({"minSize":5,"maxSize":5}),
        ] {
            assert!(
                super::super::maxp(&ds, &["medinc".into()], &opts).is_err(),
                "{opts}"
            );
        }
    }

    #[test]
    fn chicago_maxp() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Chicago.geojson"))
            .unwrap();
        let reference: Value = serde_json::from_str(include_str!(
            "../../../../tests/reference/maxp12-legacy.json"
        ))
        .unwrap();
        let cases = reference["cases"].as_array().unwrap();
        assert_eq!(cases.len(), 3);
        for c in cases {
            let x: Vec<String> = serde_json::from_value(c["x"].clone()).unwrap();
            let v = super::super::maxp(&ds, &x, &c["options"]).unwrap();
            eprintln!(
                "Max-p {} candidate {} expected {}",
                c["options"]["search"], v["metrics"], c["withinSS"]
            );
            assert_eq!(v["metrics"]["regions"], c["k"]);
            assert_eq!(v["values"], c["values"]);
            assert!(
                (v["metrics"]["withinSS"].as_f64().unwrap() - c["withinSS"].as_f64().unwrap())
                    .abs()
                    < 1e-9
            );
        }
    }
}
