//! Automatic Zoning Procedure. Source slots remain immutable. Only labels
//! change, one boundary at a time, after a connectedness test on the donor.
//! Construction and search follow GeoDa 4052f761 Algorithms/{azp,rng}.
use crate::spectral::{transform, Transform};
use crate::{
    dataset::Dataset,
    weights::{Contiguity, Weights},
};
use serde::Deserialize;
use serde_json::{json, Value};

type Graph = [Vec<usize>];
type Rows = [Vec<f64>];

#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Search {
    Azp,
    Tabu,
    Sa,
}

#[derive(Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
struct Options {
    k: usize,
    seed: u64,
    starts: usize,
    weights: String,
    search: Search,
    transform: Transform,
    min_size: usize,
    bound: f64,
    bound_field: String,
    tabu: usize,
    cooling: f64,
    iterations: usize,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            k: 4,
            seed: 12345,
            starts: 1,
            weights: "queen".into(),
            search: Search::Azp,
            transform: Transform::Zscore,
            min_size: 1,
            bound: 0.0,
            bound_field: String::new(),
            tabu: 10,
            cooling: 0.85,
            iterations: 50,
        }
    }
}

// Match the legacy XorShift64* seed expansion and xoroshiro128+ stream.
// Explicit wrapping keeps the same sequence on native, debug, and Wasm.
struct Random(u64, u64);
impl Random {
    fn new(mut seed: u64) -> Self {
        if seed == 0 {
            seed = 4101842887655102017;
        }
        let mut word = || {
            seed ^= seed >> 12;
            seed ^= seed << 25;
            seed ^= seed >> 27;
            seed.wrapping_mul(2685821657736338717)
        };
        Self(word(), word())
    }
    fn next(&mut self) -> u64 {
        let value = self.0.wrapping_add(self.1);
        let b = self.1 ^ self.0;
        self.0 = self.0.rotate_left(55) ^ b ^ (b << 14);
        self.1 = b.rotate_left(36);
        value
    }
    fn unit(&mut self) -> f64 {
        (self.next() >> 11) as f64 / 9007199254740992.0
    }
    fn index(&mut self, n: usize) -> usize {
        if n <= 1 {
            0
        } else if n.is_power_of_two() {
            self.next() as usize & (n - 1)
        } else {
            (((self.next() >> 32) * n as u64) >> 32) as usize
        }
    }
}

fn d2(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| (x - y) * (x - y)).sum()
}
const EMPTY: usize = usize::MAX;

// A disconnected graph needs at least one initial area in each component.
fn components(graph: &Graph) -> (Vec<usize>, usize) {
    let mut ids = vec![EMPTY; graph.len()];
    let mut count = 0;
    for i in 0..ids.len() {
        if ids[i] != EMPTY {
            continue;
        }
        ids[i] = count;
        let mut stack = vec![i];
        while let Some(v) = stack.pop() {
            for &u in &graph[v] {
                if ids[u] == EMPTY {
                    ids[u] = count;
                    stack.push(u);
                }
            }
        }
        count += 1;
    }
    (ids, count)
}

#[derive(Clone)]
struct Region {
    members: Vec<usize>,
    buckets: usize,
    sums: Vec<f64>,
}
impl Region {
    fn new(m: usize) -> Self {
        Self {
            members: Vec::new(),
            buckets: 13,
            sums: vec![0.0; m],
        }
    }
    fn add(&mut self, i: usize, data: &Rows, copied: bool) {
        // AZP takes the first improving area in Boost 1.90 bucket order.
        // Within a bucket insertion prepends. A successful TrySwapSA copies
        // the map twice, placing the newly arrived area at its bucket's end.
        if self.members.len() == self.buckets {
            self.buckets = match self.buckets {
                13 => 29,
                29 => 53,
                53 => 97,
                97 => 193,
                193 => 389,
                389 => 769,
                769 => 1543,
                _ => 3079,
            };
            if !copied {
                self.members.reverse();
            }
            self.members.sort_by_key(|i| i % self.buckets);
        }
        let key = i % self.buckets;
        let pos = self.members.partition_point(|j| {
            let other = j % self.buckets;
            other < key || (copied && other == key)
        });
        self.members.insert(pos, i);
        for (v, x) in self.sums.iter_mut().zip(&data[i]) {
            *v += x;
        }
    }
    fn remove(&mut self, i: usize, data: &Rows) {
        self.members.retain(|&j| i != j);
        for (v, x) in self.sums.iter_mut().zip(&data[i]) {
            *v -= x;
        }
    }
    fn dist(&self, x: &[f64]) -> f64 {
        let n = self.members.len() as f64;
        self.sums
            .iter()
            .zip(x)
            .map(|(s, v)| {
                let d = s / n - v;
                d * d
            })
            .sum()
    }
}

#[derive(Clone)]
struct Solution {
    regions: Vec<Region>,
    labels: Vec<usize>,
    ss: f64,
    moves: usize,
}
impl Solution {
    fn refresh(&mut self, data: &Rows) {
        self.ss = data
            .iter()
            .zip(&self.labels)
            .map(|(x, &r)| self.regions[r].dist(x))
            .sum();
    }
    fn assign(&mut self, i: usize, r: usize, data: &Rows, copied: bool) {
        self.labels[i] = r;
        self.regions[r].add(i, data, copied);
    }
    fn relocate(&mut self, i: usize, r: usize, data: &Rows, copied: bool) {
        self.regions[self.labels[i]].remove(i, data);
        self.assign(i, r, data, copied);
        self.moves += 1;
        self.refresh(data);
    }
    fn destinations(&self, i: usize, graph: &Graph) -> Vec<usize> {
        let mut candidates: Vec<_> = graph[i]
            .iter()
            .map(|&j| self.labels[j])
            .filter(|&r| r != self.labels[i] && r != EMPTY)
            .collect();
        candidates.sort_unstable();
        candidates.dedup();
        candidates
    }
    fn delta(&self, i: usize, r: usize, data: &Rows) -> f64 {
        // Exact change in within-region SSE using pre-move centroid distances.
        let a = &self.regions[self.labels[i]];
        let b = &self.regions[r];
        let na = a.members.len() as f64;
        let nb = b.members.len() as f64;
        b.dist(&data[i]) * nb / (nb + 1.0) - a.dist(&data[i]) * na / (na - 1.0)
    }
    fn removable(&self, i: usize, graph: &Graph, work: &SearchState) -> bool {
        let r = self.labels[i];
        let members = &self.regions[r].members;
        if !work.valid(members, Some(i)) {
            return false;
        }
        let first = if members[0] == i {
            members[1]
        } else {
            members[0]
        };
        let mut seen = vec![false; graph.len()];
        seen[i] = true;
        seen[first] = true;
        let mut count = 1;
        let mut stack = vec![first];
        while let Some(v) = stack.pop() {
            for &w in &graph[v] {
                if self.labels[w] == r && !seen[w] {
                    count += 1;
                    stack.push(w);
                    seen[w] = true;
                }
            }
        }
        count + 1 == members.len()
    }
}

// Bound candidate scans and relocations even for pathological inputs.
struct SearchState {
    budget: u64,
    min_size: usize,
    floor: f64,
    values: Vec<f64>,
    epsilon: f64,
}
impl SearchState {
    fn new(ds: &Dataset, o: &Options) -> Result<Self, String> {
        if o.min_size == 0
            || o.min_size > ds.keys.len() / o.k
            || !o.bound.is_finite()
            || o.bound < 0.0
        {
            return Err("Check minimum size, number of regions and minimum bound".into());
        }
        let mut values = Vec::new();
        if o.bound > 0.0 {
            values = ds.numeric(&o.bound_field);
            let sum = values.iter().sum::<f64>();
            if !sum.is_finite() || values.iter().any(|&v| v < 0.0) || sum < o.bound * o.k as f64 {
                return Err(
                    "Minimum bound requires a complete nonnegative variable with sufficient total"
                        .into(),
                );
            }
        }
        Ok(Self {
            budget: 100_000_000,
            min_size: o.min_size,
            floor: o.bound,
            values,
            epsilon: 1e-12,
        })
    }
    fn valid(&self, members: &[usize], remove: Option<usize>) -> bool {
        if members.len() < self.min_size + usize::from(remove.is_some()) {
            return false;
        }
        self.floor == 0.0
            || members
                .iter()
                .filter(|&&i| Some(i) != remove)
                .map(|&i| self.values[i])
                .sum::<f64>()
                >= self.floor
    }
    fn feasible(&self, s: &Solution) -> bool {
        s.regions
            .iter()
            .all(|region| self.valid(&region.members, None))
    }

    fn spend(&mut self, amount: usize) -> Result<(), String> {
        self.budget = self
            .budget
            .checked_sub(amount as u64)
            .ok_or("AZP search budget exceeded. Reduce rows, starts or iterations.")?;
        Ok(())
    }
}

fn construct(
    data: &Rows,
    graph: &Graph,
    k: usize,
    components: &[usize],
    count: usize,
    rng: &mut Random,
    work: &mut SearchState,
) -> Result<Solution, String> {
    let n = data.len();
    let mut s = Solution {
        regions: vec![Region::new(data[0].len()); k],
        labels: vec![EMPTY; n],
        ss: 0.0,
        moves: 0,
    };
    let mut min_dist = vec![1.0; n];
    let mut unseeded = vec![true; count];
    let mut remaining = count;
    for r in 0..k {
        work.spend(n)?;
        let eligible =
            |i: usize| s.labels[i] == EMPTY && (k - r > remaining || unseeded[components[i]]);
        let candidates: Vec<_> = (0..n).filter(|&i| eligible(i)).collect();
        let total: f64 = candidates.iter().map(|&i| min_dist[i]).sum();
        let mut seed = *candidates.last().ok_or("No feasible seed")?;
        if total == 0.0 {
            seed = candidates[rng.index(candidates.len())];
        } else {
            let draw = rng.unit();
            let mut cumulative = 0.0;
            for &i in &candidates {
                cumulative += min_dist[i] / total;
                if min_dist[i] > 0.0 && cumulative >= draw {
                    seed = i;
                    break;
                }
            }
        }
        if unseeded[components[seed]] {
            remaining -= 1;
            unseeded[components[seed]] = false;
        }
        s.assign(seed, r, data, false);
        for (i, x) in data.iter().enumerate() {
            let d = d2(x, &data[seed]);
            if r == 0 || d < min_dist[i] {
                min_dist[i] = d;
            }
        }
    }
    // Grow undersized regions in round-robin order before the greedy
    // distance phase. If one gets blocked, retain it as a failed candidate
    // so that subsequent construction re-runs still get a chance.
    let mut assigned = k;
    while !work.feasible(&s) {
        let previous = assigned;
        for r in 0..k {
            let zone = &s.regions[r];
            if work.valid(&zone.members, None) {
                continue;
            }
            let mut next = None;
            for &i in &zone.members {
                work.spend(graph[i].len() + 1)?;
                for &j in &graph[i] {
                    if s.labels[j] == EMPTY && next.is_none_or(|a| j < a) {
                        next = Some(j);
                    }
                }
            }
            if let Some(i) = next {
                s.assign(i, r, data, false);
                assigned += 1;
            }
        }
        if previous == assigned {
            break;
        }
    }
    for _ in assigned..n {
        let mut best = f64::INFINITY;
        let mut ties = Vec::new();
        work.spend(n)?;
        for i in 0..n {
            if s.labels[i] != EMPTY {
                continue;
            }
            work.spend(graph[i].len())?;
            for r in s.destinations(i, graph) {
                let cost = s.regions[r].dist(&data[i]);
                if cost < best {
                    best = cost;
                    ties.clear();
                }
                if cost == best {
                    ties.push((i, r));
                }
            }
        }
        let &(i, r) = ties
            .get(rng.index(ties.len()))
            .ok_or("No connected growth frontier")?;
        s.assign(i, r, data, false);
    }
    s.refresh(data);
    Ok(s)
}

fn tabu(
    mut s: Solution,
    data: &Rows,
    graph: &Graph,
    o: &Options,
    work: &mut SearchState,
) -> Result<Solution, String> {
    let mut best = s.clone();
    let mut forbid = Vec::new();
    let mut stale = 1;
    while stale < o.iterations {
        let mut allowed = None;
        let mut aspiration = None;
        for i in 0..data.len() {
            work.spend(graph[i].len() + 1)?;
            let candidates = s.destinations(i, graph);
            if candidates.is_empty() {
                continue;
            }
            work.spend(data.len())?;
            if !s.removable(i, graph, work) {
                continue;
            }
            for r in candidates {
                let change = s.delta(i, r, data);
                let slot = if forbid.contains(&(i, r)) {
                    &mut aspiration
                } else {
                    &mut allowed
                };
                if slot.is_none_or(|(v, _, _)| change < v) {
                    *slot = Some((change, i, r));
                }
            }
        }
        let Some(mut choice) = allowed else {
            break;
        };
        if s.ss + choice.0 > best.ss - 100.0 * work.epsilon {
            if let Some(aspire) = aspiration.filter(|m| m.0 <= -100.0 * work.epsilon) {
                choice = aspire;
            }
        }
        let (_, i, r) = choice;
        let inverse = (i, s.labels[i]);
        forbid.retain(|pair| *pair != inverse);
        forbid.insert(0, inverse);
        forbid.truncate(o.tabu);
        s.relocate(i, r, data, false);
        stale += 1;
        if s.ss < best.ss - 100.0 * work.epsilon {
            stale = 1;
            best = s.clone();
        }
    }
    Ok(best)
}

// At positive temperature accept uphill moves by the AZP-SA Metropolis
// rule, but keep and restore the best partition after each local search.
fn local(
    mut s: Solution,
    data: &Rows,
    graph: &Graph,
    rng: &mut Random,
    temp: f64,
    work: &mut SearchState,
) -> Result<Solution, String> {
    let mut best = s.clone();
    loop {
        let before = best.ss;
        let mut order: Vec<_> = (0..s.regions.len()).collect();
        let mut improved = false;
        while !order.is_empty() {
            let r = order.remove(rng.index(order.len()));
            improved = false;
            'moves: while s.regions[r].members.len() > 1 {
                work.spend(data.len())?;
                for &i in &s.regions[r].members {
                    work.spend(graph[i].len() + 1)?;
                    for dest in s.destinations(i, graph) {
                        let delta = s.delta(i, dest, data);
                        let gain = s.ss + delta < best.ss - work.epsilon;
                        if !gain && temp == 0.0 {
                            continue;
                        }
                        work.spend(data.len())?;
                        if !s.removable(i, graph, work) {
                            continue;
                        }
                        if !gain {
                            let p = libm::exp(-delta * data.len() as f64 / (temp * s.ss));
                            if p.is_nan() || p <= rng.unit() {
                                continue;
                            }
                        }
                        s.relocate(i, dest, data, gain);
                        if gain {
                            best = s.clone();
                            improved = true;
                        }
                        continue 'moves;
                    }
                }
                break;
            }
        }
        if (temp > 0.0 && !improved) || best.ss >= before - work.epsilon {
            return Ok(best);
        }
    }
}

pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    let o: Options = serde_json::from_value(options.clone())
        .map_err(|e| format!("Invalid AZP parameters: {e}"))?;
    let n = ds.keys.len();
    if !(3..=2000).contains(&n)
        || !(2..n).contains(&o.k)
        || o.k > 128
        || x.is_empty()
        || x.len() > 32
    {
        return Err(
            "AZP needs 3–2000 rows, 1–32 variables and 2–128 regions, fewer than rows".into(),
        );
    }
    if o.seed > 9007199254740991
        || !(1..=100).contains(&o.starts)
        || !(1..=1000).contains(&o.tabu)
        || !(1..=1000).contains(&o.iterations)
        || !(0.0 < o.cooling && o.cooling < 1.0)
        || (o.search == Search::Tabu && o.iterations < 2)
    {
        return Err("Check seed, starts (1–100), iterations, tabu length (1–1000), and cooling (0–1 exclusive)".into());
    }
    let kind = match o.weights.as_str() {
        "queen" => Contiguity::Queen,
        "rook" => Contiguity::Rook,
        _ => return Err("Choose Queen or Rook".into()),
    };
    let graph = Weights::build(ds, kind)?.neighbors;
    let data = transform(ds, x, &o.transform)?;
    let mut center = vec![0.0; x.len()];
    for row in &data {
        for (mean, v) in center.iter_mut().zip(row) {
            *mean += v / n as f64;
        }
    }
    let total = data.iter().map(|row| d2(row, &center)).sum::<f64>();
    if !total.is_finite() || total <= 0.0 || total > f64::MAX / n as f64 {
        return Err("Check variation and range of variables".into());
    }
    let (ids, count) = components(&graph);
    if count > o.k {
        return Err(format!(
            "At least {count} regions needed for the connected components"
        ));
    }
    let mut work = SearchState::new(ds, &o)?;
    work.epsilon = 1e-12 * total.min(1.0);
    let mut rng = Random::new(o.seed);
    let mut s = construct(&data, &graph, o.k, &ids, count, &mut rng, &mut work)?;
    // ARiSeL construction reruns. GeoDa's first rerun repeats the initial
    // seed. Skip that duplicate without shifting the search random stream.
    for i in 1..o.starts.saturating_sub(1) {
        let mut fresh = Random::new(o.seed + i as u64);
        let alt = construct(&data, &graph, o.k, &ids, count, &mut fresh, &mut work)?;
        if work.feasible(&alt) && (alt.ss < s.ss || !work.feasible(&s)) {
            s = alt;
        }
    }
    if !work.feasible(&s) {
        return Err(
            "No feasible construction. Try more re-runs, a different seed or a smaller bound."
                .into(),
        );
    }
    let initial = s.ss;
    match o.search {
        Search::Azp => s = local(s, &data, &graph, &mut rng, 0.0, &mut work)?,
        Search::Tabu => s = tabu(s, &data, &graph, &o, &mut work)?,
        Search::Sa => {
            let mut temp = 1.0;
            let mut stale = 0;
            while stale < 3 {
                let previous = s.ss;
                for _ in 0..o.iterations {
                    s = local(s, &data, &graph, &mut rng, temp, &mut work)?;
                }
                if s.ss < previous - work.epsilon {
                    stale = 0;
                } else {
                    stale += 1;
                }
                temp *= o.cooling;
            }
        }
    }
    let mut ordered: Vec<_> = (0..o.k).map(|_| vec![]).collect();
    for (i, &r) in s.labels.iter().enumerate() {
        ordered[r].push(i);
    }
    // The AZP dialog renumbers by descending region size before saving
    // or mapping. Preserve seed order on ties for identical native/Wasm IDs.
    ordered.sort_by_key(|members| std::cmp::Reverse(members.len()));
    let mut labels = vec![0; n];
    for (r, members) in ordered.iter().enumerate() {
        for &i in members {
            labels[i] = r + 1;
        }
    }
    let sizes: Vec<_> = ordered.iter().map(Vec::len).collect();
    let groups: Vec<_> = ordered
        .iter()
        .enumerate()
        .map(|(r, g)| json!({"label":format!("Region {}",r+1),"slots":g}))
        .collect();
    if !work.feasible(&s) {
        return Err("No feasible AZP solution".into());
    }
    Ok(
        json!({"values":labels,"groups":groups,"metrics":{"initialSS":initial,"withinSS":s.ss,
       "betweenRatio":1.0-s.ss/total,"moves":s.moves,"sizes":sizes}}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    fn chicago() -> Dataset {
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap()
    }

    #[test]
    fn matches_original_azp_tabu_and_annealing() {
        let ds = chicago();
        let reference: Value =
            serde_json::from_str(include_str!("../../../tests/reference/azp-legacy.json")).unwrap();
        let cases = reference["cases"].as_array().unwrap();
        assert!(cases.len() >= 4);
        for case in cases {
            let x: Vec<String> = serde_json::from_value(case["x"].clone()).unwrap();
            let result = run(&ds, &x, &case["options"]).unwrap();
            let metrics = &result["metrics"];
            for m in ["initialSS", "withinSS"] {
                assert!((metrics[m].as_f64().unwrap() - case[m].as_f64().unwrap()).abs() < 1e-9);
            }
            assert_eq!(result["values"], case["values"]);
            assert_eq!(result, run(&ds, &x, &case["options"]).unwrap());
        }
    }

    #[test]
    fn enforces_size_and_raw_sum_even_for_uphill_moves() {
        let ds = chicago();
        let vars = ["unemprt".into(), "lt_high".into()];
        for method in ["azp", "tabu", "sa"] {
            let result = run(
                &ds,
                &vars,
                &json!({"minSize":6,"boundField":"medinc","bound":200000.0,"search":method,
                "iterations":4,"k":4,"starts":5,"transform":"range"}),
            )
            .unwrap();
            let vals = ds.numeric("medinc");
            for region in result["groups"].as_array().unwrap() {
                let slots: Vec<usize> = serde_json::from_value(region["slots"].clone()).unwrap();
                assert!(slots.len() >= 6);
                assert!(slots.iter().map(|&i| vals[i]).sum::<f64>() >= 200000.0);
            }
        }
        let raw = run(&ds, &vars, &json!({"transform":"raw"})).unwrap();
        let demean = run(&ds, &vars, &json!({"transform":"demean"})).unwrap();
        assert_eq!(raw["values"], demean["values"]);
        assert!(
            (raw["metrics"]["betweenRatio"].as_f64().unwrap()
                - demean["metrics"]["betweenRatio"].as_f64().unwrap())
            .abs()
                < 1e-10
        );
    }

    #[test]
    fn rejects_invalid_settings_and_impossible_bounds() {
        let ds = chicago();
        for options in [
            json!({"k":1}),
            json!({"k":77}),
            json!({"minSize":20}),
            json!({"weights":"invalid"}),
            json!({"bound":1}),
            json!({"bound":1e9,"boundField":"medinc"}),
            json!({"seed":9007199254740992u64}),
            json!({"search":"sa","cooling":1}),
            json!({"search":"tabu","iterations":1}),
            json!({"transform":"unknown"}),
        ] {
            assert!(
                run(&ds, &["unemprt".into()], &options).is_err(),
                "{options}"
            );
        }
        assert!(run(&ds, &["medinc".into(), "medinc".into()], &json!({})).is_err());
    }

    #[test]
    fn protects_bridges_and_keeps_islands_when_seeds_tie() {
        let graph = vec![vec![1], vec![0, 2], vec![1], vec![]];
        let data = vec![vec![0.0]; 4];
        let (ids, count) = components(&graph);
        assert_eq!(count, 2);
        let mut work = SearchState::new(&chicago(), &Options::default()).unwrap();
        let s = construct(
            &data,
            &graph,
            2,
            &ids,
            count,
            &mut Random::new(0),
            &mut work,
        )
        .unwrap();
        assert!(s.removable(0, &graph, &work));
        assert!(!s.removable(1, &graph, &work));
        assert!(!s.removable(3, &graph, &work));
        assert_ne!(s.labels[0], s.labels[3]);
        work.budget = 0;
        assert!(construct(
            &data,
            &graph,
            2,
            &ids,
            count,
            &mut Random::new(0),
            &mut work
        )
        .is_err());
    }
}
