//! Automatic Zoning Procedure. Source slots remain immutable. Only labels
//! change, one boundary at a time, after a connectedness test on the donor.
//! Construction and search follow GeoDa 4052f761 Algorithms/{azp,rng}.
use crate::spectral::{transform, Transform};
use crate::{
    dataset::Dataset,
    weights::Weights,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::BTreeSet;

mod simulated_annealing;
mod enclave_assignments;
mod maxp;
const BUCKETS: &[usize] = &[
    13, 29, 53, 97, 193, 389, 769, 1543, 3079, 6151, 12289, 24593, 49157, 98317, 196613,
];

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
    max_size: usize,
    upper_field: String,
    upper_bound: f64,
    bound: f64,
    bound_field: String,
    initial_field: String,
    initial_schc: bool,
    serial_sa: bool,
    inspect_growth: bool,
    enclave_core: Option<Vec<usize>>,
    search_trace: bool,
    statistics: bool,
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
            max_size: 0,
            upper_field: String::new(),
            upper_bound: 0.0,
            bound: 0.0,
            bound_field: String::new(),
            initial_field: String::new(),
            initial_schc: false,
            serial_sa: false,
            inspect_growth: false,
            enclave_core: None,
            search_trace: false,
            statistics: false,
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

fn squared_distance(a: &[f64], b: &[f64]) -> f64 {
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
    // Keep Boost's bucket order without moving a region-sized sorted array
    // every time an observation is inserted or removed.
    buckets: Vec<Vec<usize>>,
    groups: Vec<usize>,
    counts: Vec<usize>,
    len: usize,
    sums: Vec<f64>,
    bound_sum: f64,
    upper_sum: f64,
    boundary: BTreeSet<usize>,
}
impl Region {
    fn new(m: usize) -> Self {
        Self {
            buckets: vec![vec![]; 13],
            groups: vec![0],
            counts: vec![1],
            len: 0,
            sums: vec![0.0; m],
            bound_sum: 0.0,
            upper_sum: 0.0,
            boundary: BTreeSet::new(),
        }
    }
    fn members(&self) -> impl Iterator<Item = usize> + '_ {
        self.buckets.iter().flatten().copied()
    }
    fn candidates(&self) -> impl Iterator<Item = usize> + '_ {
        self.groups
            .iter()
            .flat_map(|&g| self.boundary.range(g * 64..g * 64 + 64))
            .flat_map(|&b| self.buckets[b].iter().copied())
    }
    // Boost 1.90 on the reference system visits nonempty 64-bucket
    // groups in reverse activation order. The group containing the
    // end sentinel is always last. Keep this order even on wasm32.
    fn activate(&mut self, key: usize, copied: bool) {
        let g = key / 64;
        if self.counts[g] == 0 {
            let idx = if copied { self.groups.len() - 1 } else { 0 };
            self.groups.insert(idx, g);
        }
        self.counts[g] += 1;
    }
    fn add(&mut self, i: usize, data: &Rows, copied: bool, work: &SearchState) {
        // AZP takes the first improving area in Boost 1.90 bucket order.
        // Within a bucket insertion prepends. A successful TrySwapSA copies
        // the map twice, placing the newly arrived area at its bucket's end.
        if self.len == self.buckets.len() {
            let n = BUCKETS.iter().copied().find(|&n| n > self.len).unwrap();
            let mut old = std::mem::replace(&mut self.buckets, vec![vec![]; n]);
            self.groups = vec![n / 64];
            self.counts = vec![0; n / 64 + 1];
            self.counts[n / 64] = 1;
            for bucket in &mut old {
                if copied {
                    bucket.reverse();
                }
                for &j in bucket.iter() {
                    self.activate(j % n, copied);
                    self.buckets[j % n].push(j);
                }
            }
            if !copied {
                for bucket in &mut self.buckets {
                    bucket.reverse();
                }
            }
        }
        let key = i % self.buckets.len();
        self.activate(key, copied);
        if copied {
            self.buckets[key].push(i);
        } else {
            self.buckets[key].insert(0, i);
        }
        self.len += 1;
        if work.floor > 0.0 {
            self.bound_sum += work.values[i];
        }
        if work.ceiling > 0.0 {
            self.upper_sum += work.upper_values[i];
        }
        for (v, x) in self.sums.iter_mut().zip(&data[i]) {
            *v += x;
        }
    }
    fn remove(&mut self, i: usize, data: &Rows, work: &SearchState) {
        let key = i % self.buckets.len();
        self.buckets[key].retain(|&j| i != j);
        let g = key / 64;
        self.counts[g] -= 1;
        if self.counts[g] == 0 {
            self.groups.retain(|&v| v != g);
        }
        self.len -= 1;
        if work.floor > 0.0 {
            self.bound_sum -= work.values[i];
        }
        if work.ceiling > 0.0 {
            self.upper_sum -= work.upper_values[i];
        }
        for (v, x) in self.sums.iter_mut().zip(&data[i]) {
            *v -= x;
        }
    }
    fn dist(&self, x: &[f64]) -> f64 {
        let n = self.len as f64;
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
    fn assign(&mut self, i: usize, r: usize, data: &Rows, copied: bool, work: &SearchState) {
        self.labels[i] = r;
        self.regions[r].add(i, data, copied, work);
    }
    fn refresh_boundary(&mut self, r: usize, i: usize, graph: &Graph) {
        let region = &mut self.regions[r];
        let b = i % region.buckets.len();
        if region.buckets[b]
            .iter()
            .any(|&j| graph[j].iter().any(|&v| self.labels[v] != r))
        {
            region.boundary.insert(b);
        } else {
            region.boundary.remove(&b);
        }
    }
    fn index_boundary(&mut self, r: usize, graph: &Graph) {
        let region = &mut self.regions[r];
        region.boundary.clear();
        for (b, bucket) in region.buckets.iter().enumerate() {
            if bucket
                .iter()
                .any(|&i| graph[i].iter().any(|&v| self.labels[v] != r))
            {
                region.boundary.insert(b);
            }
        }
    }
    fn relocate(
        &mut self,
        i: usize,
        r: usize,
        data: &Rows,
        graph: &Graph,
        copied: bool,
        work: &mut SearchState,
    ) -> Result<(), String> {
        let old = self.labels[i];
        let resize = self.regions[r].len == self.regions[r].buckets.len();
        let delta = self.delta(i, r, data);
        self.regions[old].remove(i, data, work);
        self.assign(i, r, data, copied, work);
        self.moves += 1;
        self.refresh_boundary(old, i, graph);
        if resize {
            work.spend(self.regions[r].len)?;
            self.index_boundary(r, graph);
        } else {
            self.refresh_boundary(r, i, graph);
        }
        for &j in &graph[i] {
            self.refresh_boundary(self.labels[j], j, graph);
        }
        // Periodically reset accumulated SSE roundoff. Always refresh the
        // final output. Retain the legacy exact path on ordinary samples.
        if data.len() <= 4096 || self.moves.is_multiple_of(256) {
            work.spend(data.len())?;
            self.refresh(data);
        } else {
            self.ss += delta;
        }
        Ok(())
    }
    fn check_connectivity(&self, graph: &Graph) -> Result<(), String> {
        let mut seen = vec![false; graph.len()];
        for (r, region) in self.regions.iter().enumerate() {
            let first = region.members().next().ok_or("Empty AZP region")?;
            let mut stack = vec![first];
            seen[first] = true;
            let mut reached = 0;
            while let Some(i) = stack.pop() {
                reached += 1;
                for &j in &graph[i] {
                    if self.labels[j] == r && !seen[j] {
                        stack.push(j);
                        seen[j] = true;
                    }
                }
            }
            if reached != region.len {
                return Err(format!(
                    "Region {} is disconnected. Check Initial Regions and weights.",
                    r + 1
                ));
            }
        }
        Ok(())
    }
    fn destinations(&self, i: usize, graph: &Graph, work: &SearchState) -> Vec<usize> {
        let mut candidates: Vec<_> = graph[i]
            .iter()
            .map(|&j| self.labels[j])
            .filter(|&r| r != self.labels[i] && r != EMPTY)
            .collect();
        candidates.sort_unstable();
        candidates.dedup();
        // GeoDa getPossibleMove rejects the area if ANY adjoining
        // region cannot accept it, even when another neighbor could.
        if candidates
            .iter()
            .any(|&r| !work.can_add(&self.regions[r], i))
        {
            candidates.clear();
        }
        candidates
    }
    fn delta(&self, i: usize, r: usize, data: &Rows) -> f64 {
        // Exact change in within-region SSE using pre-move centroid distances.
        let a = &self.regions[self.labels[i]];
        let b = &self.regions[r];
        let na = a.len as f64;
        let nb = b.len as f64;
        b.dist(&data[i]) * nb / (nb + 1.0) - a.dist(&data[i]) * na / (na - 1.0)
    }
    // Removing a vertex from a connected region is safe iff its remaining
    // neighbors can all reach each other inside the donor. Stop as soon as
    // they are found. Generation tags avoid clearing n bits for each test.
    fn removable(&self, i: usize, graph: &Graph, work: &mut SearchState) -> Result<bool, String> {
        let r = self.labels[i];
        if !work.valid(&self.regions[r], Some(i)) {
            return Ok(false);
        }
        let mut neighbors = graph[i].iter().copied().filter(|&j| self.labels[j] == r);
        let Some(first) = neighbors.next() else {
            return Ok(false);
        };
        let mut need = neighbors.count();
        if need == 0 {
            return Ok(true);
        }
        work.epoch += 1;
        work.seen[i] = work.epoch;
        work.seen[first] = work.epoch;
        work.queue.clear();
        work.queue.push(first);
        let mut head = 0;
        while head < work.queue.len() {
            let v = work.queue[head];
            head += 1;
            work.spend(graph[v].len() + 1)?;
            for &w in &graph[v] {
                if self.labels[w] == r && work.seen[w] != work.epoch {
                    if graph[i].binary_search(&w).is_ok() {
                        need -= 1;
                        if need == 0 {
                            return Ok(true);
                        }
                    }
                    work.queue.push(w);
                    work.seen[w] = work.epoch;
                }
            }
        }
        Ok(false)
    }
}

// Tracing never consumes random numbers. Keep only the first 1,024 search
// steps plus every construction and the two end partitions.
#[derive(Default)]
struct SearchTrace {
    starts: Vec<Value>,
    chosen: usize,
    initial: Vec<usize>,
    steps: Vec<Value>,
    total: usize,
    proposal: Option<Value>,
}

impl SearchTrace {
    fn record(&mut self, step: Value) {
        self.total += 1;
        if self.steps.len() < 1024 {
            self.steps.push(step);
        }
        self.proposal = None;
    }
}

// Bound candidate scans and relocations even for pathological inputs.
struct SearchState {
    trace: Option<SearchTrace>,
    growth: Option<Value>,
    budget: u64,
    seeds: Vec<(usize, usize)>,
    seen: Vec<u64>,
    epoch: u64,
    queue: Vec<usize>,
    min_size: usize,
    max_size: usize,
    ceiling: f64,
    upper_values: Vec<f64>,
    floor: f64,
    values: Vec<f64>,
    epsilon: f64,
}
impl SearchState {
    fn new(ds: &Dataset, o: &Options) -> Result<Self, String> {
        if o.min_size == 0
            || o.min_size > ds.keys.len() / o.k.max(1)
            || !o.bound.is_finite()
            || o.bound < 0.0
        {
            return Err("Check minimum size, number of regions and minimum bound".into());
        }
        let mut values = Vec::new();
        if o.bound > 0.0 {
            values = ds.numeric(&o.bound_field);
            let sum = values.iter().sum::<f64>();
            if !sum.is_finite()
                || values.iter().any(|&v| v < 0.0)
                || sum < o.bound * o.k.max(1) as f64
            {
                return Err(
                    "Minimum bound requires a complete nonnegative variable with sufficient total"
                        .into(),
                );
            }
        }
        // 0 means that no upper limit is requested. Check totals before
        // growing any region. All tests use raw, not transformed, values.
        let max_size = if o.max_size == 0 {
            ds.keys.len()
        } else {
            o.max_size
        };
        if o.k > 0 && max_size < ds.keys.len().div_ceil(o.k) {
            return Err("Max Region Size is too small for this number of regions".into());
        }
        if !o.upper_bound.is_finite()
            || o.upper_bound < 0.0
            || (o.upper_bound > 0.0 && o.upper_field == o.bound_field && o.upper_bound < o.bound)
        {
            return Err("Check the upper and lower sum limits".into());
        }
        let mut upper_values = Vec::new();
        if o.upper_bound > 0.0 {
            upper_values = ds.numeric(&o.upper_field);
            let sum = upper_values.iter().sum::<f64>();
            if !sum.is_finite()
                || upper_values.iter().any(|&v| v < 0.0 || v > o.upper_bound)
                || (o.k > 0 && sum > o.upper_bound * o.k as f64)
            {
                return Err("Upper bound requires a complete nonnegative variable, an attainable total and no single area above the limit".into());
            }
        }
        let mut seeds = Vec::new();
        if !o.initial_field.is_empty() {
            let mut present = vec![false; o.k];
            for (i, value) in ds.numeric(&o.initial_field).into_iter().enumerate() {
                if !value.is_finite() || value.fract() != 0.0 || value.abs() > 9007199254740991.0 {
                    return Err("Initial Regions requires a complete integer field".into());
                }
                // Same semantics as RegionMaker::InitFromRegion. Unassigned
                // areas are free to join a neighboring region during growth.
                if value >= 1.0 && value <= o.k as f64 {
                    let r = value as usize - 1;
                    present[r] = true;
                    seeds.push((i, r));
                }
            }
            if !present.iter().all(|&v| v) {
                return Err(format!(
                    "Initial Regions must include labels 1 through {}",
                    o.k
                ));
            }
        }
        Ok(Self {
            trace: o.search_trace.then(SearchTrace::default),
            growth: None,
            // Count vertex/edge visits, cost evaluations and snapshot
            // sizes. Weighted search effort still limits expensive settings.
            // Give explicitly requested multi-thousand-start searches more
            // visits without lifting the existing budget on normal jobs.
            budget: 600_000_000 * (o.starts.div_ceil(1000) as u64),
            seeds,
            epoch: 0,
            seen: vec![0; ds.keys.len()],
            queue: Vec::new(),
            min_size: o.min_size,
            max_size,
            ceiling: o.upper_bound,
            upper_values,
            floor: o.bound,
            values,
            epsilon: 1e-12,
        })
    }
    fn valid(&self, region: &Region, remove: Option<usize>) -> bool {
        if region.len < self.min_size + usize::from(remove.is_some()) {
            return false;
        }
        if self.floor == 0.0 {
            return true;
        }
        let sum = region.bound_sum - remove.map_or(0.0, |i| self.values[i]);
        if (sum - self.floor).abs() > region.bound_sum.abs() * 1e-9 {
            return sum >= self.floor;
        }
        // Near a threshold use actual member values, not an incremental sum.
        region
            .members()
            .filter(|&i| Some(i) != remove)
            .map(|i| self.values[i])
            .sum::<f64>()
            >= self.floor
    }
    fn can_add(&self, region: &Region, i: usize) -> bool {
        if region.len >= self.max_size {
            return false;
        }
        if self.ceiling == 0.0 {
            return true;
        }
        let sum = region.upper_sum + self.upper_values[i];
        if (sum - self.ceiling).abs() > self.ceiling * 1e-9 {
            return sum < self.ceiling;
        }
        region.members().map(|j| self.upper_values[j]).sum::<f64>() + self.upper_values[i]
            <= self.ceiling
    }
    fn feasible(&self, s: &Solution) -> bool {
        !s.labels.contains(&EMPTY)
            && s.regions.iter().all(|region| {
                region.len >= self.min_size
                    && region.len <= self.max_size
                    && (self.ceiling == 0.0
                        || region.members().map(|i| self.upper_values[i]).sum::<f64>()
                            <= self.ceiling)
                    && (self.floor == 0.0
                        || region.members().map(|i| self.values[i]).sum::<f64>() >= self.floor)
            })
    }

    fn spend(&mut self, amount: usize) -> Result<(), String> {
        self.budget = self
            .budget
            .checked_sub(amount as u64)
            .ok_or("AZP search budget exceeded. Reduce rows, starts or iterations.")?;
        Ok(())
    }
}

// A region's nearest candidates remain valid until its centroid
// changes or a different region takes one of those exact candidates.
// Memory is bounded by the number of border edges, not n times k.
#[derive(Clone, Default)]
struct Front {
    slots: BTreeSet<usize>,
    nearest: Vec<usize>,
    cost: f64,
}
impl Front {
    fn extend(&mut self, i: usize, graph: &Graph, labels: &[usize]) {
        self.nearest.clear();
        self.slots
            .extend(graph[i].iter().copied().filter(|&j| labels[j] == EMPTY));
    }
    fn update(&mut self, region: &Region, data: &Rows, work: &SearchState) {
        self.cost = f64::INFINITY;
        for &i in &self.slots {
            if !work.can_add(region, i) {
                continue;
            }
            let d = region.dist(&data[i]);
            if d < self.cost {
                self.cost = d;
                self.nearest.clear();
            }
            if d == self.cost {
                self.nearest.push(i);
            }
        }
    }
}
fn add_border(
    s: &mut Solution,
    fronts: &mut [Front],
    graph: &Graph,
    data: &Rows,
    i: usize,
    r: usize,
    work: &SearchState,
) {
    for &j in &graph[i] {
        let other = s.labels[j];
        if other != EMPTY {
            let f = &mut fronts[other];
            if f.slots.remove(&i) && f.nearest.binary_search(&i).is_ok() {
                f.nearest.clear();
            }
        }
    }
    s.assign(i, r, data, false, work);
    fronts[r].extend(i, graph, &s.labels);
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
    work.spend(n)?;
    let mut assigned = work.seeds.len();
    if assigned > 0 {
        let mut covered = vec![false; count];
        for &(i, r) in &work.seeds {
            if !work.can_add(&s.regions[r], i) {
                return Err(format!(
                    "Initial Regions exceeds an upper limit in region {}",
                    r + 1
                ));
            }
            covered[components[i]] = true;
            s.assign(i, r, data, false, work);
        }
        if !covered.iter().all(|&v| v) {
            return Err("Initial Regions needs a seed in every connected component".into());
        }
        s.check_connectivity(graph)?;
    } else {
        assigned = k;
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
            s.assign(seed, r, data, false, work);
            for (i, x) in data.iter().enumerate() {
                let d = squared_distance(x, &data[seed]);
                if r == 0 || d < min_dist[i] {
                    min_dist[i] = d;
                }
            }
        }
    }
    let mut fronts = vec![Front::default(); k];
    for (i, &r) in s.labels.iter().enumerate() {
        if r != EMPTY {
            fronts[r].extend(i, graph, &s.labels);
        }
    }
    // Grow undersized regions round-robin, using the smallest bordering
    // unassigned source index, then switch to the nearest-centroid phase.
    // InitFromRegion instead goes straight to centroid growth.
    while work.seeds.is_empty() {
        let previous = assigned;
        for r in 0..k {
            if work.valid(&s.regions[r], None) {
                continue;
            }
            let mut next = None;
            for &i in &fronts[r].slots {
                work.spend(1)?;
                if work.can_add(&s.regions[r], i) {
                    next = Some(i);
                    break;
                }
            }
            if let Some(i) = next {
                work.spend(graph[i].len() + 1)?;
                add_border(&mut s, &mut fronts, graph, data, i, r, work);
                assigned += 1;
            }
        }
        if previous == assigned {
            break;
        }
    }
    let mut ties = Vec::new();
    for _ in assigned..n {
        let mut best = f64::INFINITY;
        ties.clear();
        work.spend(k)?;
        for (r, f) in fronts.iter_mut().enumerate() {
            if f.slots.is_empty() {
                continue;
            }
            if f.nearest.is_empty() {
                work.spend(f.slots.len())?;
                f.update(&s.regions[r], data, work);
                // Nonnegative sums can only grow. A blocked front
                // stays blocked until another area exposes a new border.
                if f.nearest.is_empty() {
                    f.slots.clear();
                    continue;
                }
            }
            if f.cost < best {
                best = f.cost;
                ties.clear();
            }
            if f.cost == best {
                work.spend(f.nearest.len())?;
                ties.extend(f.nearest.iter().map(|&i| (i, r)));
            }
        }
        // Preserve GeoDa's map<pair<area,region>, double> tie order.
        ties.sort_unstable();
        // A tight upper bound may block every remaining frontier.
        // Keep this run infeasible and let ARiSeL try its other seeds.
        let Some(&(i, r)) = ties.get(rng.index(ties.len())) else {
            return Ok(s);
        };
        work.spend(graph[i].len())?;
        add_border(&mut s, &mut fronts, graph, data, i, r, work);
    }
    for r in 0..k {
        s.index_boundary(r, graph);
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
            let candidates = s.destinations(i, graph, work);
            if candidates.is_empty() {
                continue;
            }
            if s.regions[s.labels[i]].len <= work.min_size {
                continue;
            }
            let mut valid = false;
            for r in candidates {
                let change = s.delta(i, r, data);
                let slot = if forbid.contains(&(i, r)) {
                    &mut aspiration
                } else {
                    &mut allowed
                };
                if slot.is_none_or(|(v, _, _)| change < v) {
                    // Only a better move needs the connectivity search.
                    // All destinations of this area share the same donor.
                    if !valid {
                        if !s.removable(i, graph, work)? {
                            break;
                        }
                        valid = true;
                    }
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
        let override_tabu = forbid.contains(&(i, r));
        forbid.retain(|pair| *pair != inverse);
        forbid.insert(0, inverse);
        forbid.truncate(o.tabu);
        s.relocate(i, r, data, graph, false, work)?;
        stale += 1;
        if s.ss < best.ss - 100.0 * work.epsilon {
            stale = 1;
            work.spend(data.len())?;
            best = s.clone();
        }
        if let Some(t) = work.trace.as_mut() {
            t.record(json!({"slot":i,"from":inverse.1+1,"to":r+1,"wss":s.ss,"best":best.ss,"counter":stale,"aspiration":override_tabu}));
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
    // Ordinary AZP never accepts a worsening move. Only SA needs
    // a separate snapshot for rollback.
    if temp > 0.0 {
        work.spend(data.len())?;
    }
    let mut best = (temp > 0.0).then(|| s.clone());
    let mut best_ss = s.ss;
    loop {
        let before = best_ss;
        let mut order: Vec<_> = (0..s.regions.len()).collect();
        let mut improved = false;
        while !order.is_empty() {
            let r = order.remove(rng.index(order.len()));
            improved = false;
            'moves: while s.regions[r].len > 1 {
                let mut selected = None;
                'slots: for i in s.regions[r].candidates() {
                    work.spend(graph[i].len() + 1)?;
                    for dest in s.destinations(i, graph, work) {
                        let delta = s.delta(i, dest, data);
                        // Max-p / AZPSA TrySwapSA also accepts a return to
                        // the saved optimum without consuming a random draw.
                        // Restrict ties to uphill reversals to avoid cycles.
                        let restoring = temp > 0.0
                            && s.ss > best_ss + work.epsilon
                            && (s.ss + delta - best_ss).abs() <= work.epsilon;
                        let gain = s.ss + delta < best_ss - work.epsilon || restoring;
                        if !gain && temp == 0.0 {
                            continue;
                        }
                        if !s.removable(i, graph, work)? {
                            continue;
                        }
                        if !gain {
                            let p = libm::exp(-delta * data.len() as f64 / (temp * s.ss));
                            if p.is_nan() {
                                continue;
                            }
                            let draw = rng.unit();
                            if let Some(t) = work.trace.as_mut() {
                                if t.proposal.is_none() && delta > 0.0 {
                                    t.proposal = Some(
                                        json!({"slot":i,"to":dest+1,"current":s.ss,"delta":delta,"draw":draw,"probability":p}),
                                    );
                                }
                            }
                            if p <= draw {
                                continue;
                            }
                        }
                        selected = Some((i, dest, gain));
                        break 'slots;
                    }
                }
                if let Some((i, dest, gain)) = selected {
                    s.relocate(i, dest, data, graph, gain, work)?;
                    if gain {
                        best_ss = s.ss;
                        if let Some(saved) = best.as_mut() {
                            work.spend(data.len())?;
                            saved.clone_from(&s);
                        }
                        improved = true;
                    }
                    continue 'moves;
                }
                break;
            }
        }
        if (temp > 0.0 && !improved) || best_ss >= before - work.epsilon {
            return Ok(best.unwrap_or(s));
        }
    }
}

fn improve(
    mut s: Solution,
    data: &Rows,
    graph: &Graph,
    o: &Options,
    rng: &mut Random,
    work: &mut SearchState,
) -> Result<Solution, String> {
    match o.search {
        Search::Azp => s = local(s, data, graph, rng, 0.0, work)?,
        Search::Tabu => s = tabu(s, data, graph, o, work)?,
        Search::Sa => {
            let mut temp = 1.0;
            let mut stale = 0;
            while stale < 3 {
                let previous = s.ss;
                for _ in 0..o.iterations {
                    s = local(s, data, graph, rng, temp, work)?;
                }
                if s.ss < previous - work.epsilon {
                    stale = 0;
                } else {
                    stale += 1;
                }
                if let Some(t) = work.trace.as_mut() {
                    let proposal = t.proposal.take();
                    t.record(json!({"temperature":temp,"before":previous,"wss":s.ss,"counter":stale,"proposal":proposal}));
                }
                temp *= o.cooling;
            }
        }
    }
    Ok(s)
}

#[cfg(test)]
pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    run_with_weights(ds, x, options, None)
}

pub(crate) fn run_with_weights(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    solve(ds, x, options, false, active)
}

pub fn maxp(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    maxp_with_weights(ds, x, options, None)
}

pub(crate) fn maxp_with_weights(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    active: Option<&Weights>,
) -> Result<Value, String> {
    if options.get("k").is_some() || options.get("initialField").is_some() {
        return Err(
            "Max-p determines the number of regions. Do not specify k or Initial Regions.".into(),
        );
    }
    solve(ds, x, options, true, active)
}

// Expose candidate moves from the actual initial partition, before labels
// are reordered by size. A separate scratch buffer keeps these checks out
// of the search budget and leaves the random stream untouched.
fn first_moves(
    s: &Solution,
    ds: &Dataset,
    data: &Rows,
    graph: &Graph,
    o: &Options,
) -> Result<Value, String> {
    let mut work = SearchState::new(ds, o)?;
    let mut moves = Vec::new();
    for slot in 0..s.labels.len() {
        let source = s.labels[slot];
        let from = &s.regions[source];
        let enough = work.valid(from, Some(slot));
        let connected = enough && s.removable(slot, graph, &mut work)?;
        for target in s.destinations(slot, graph, &work) {
            let total = (from.len > 1).then(|| s.ss + s.delta(slot, target, data));
            let reason = if !enough {
                "bound"
            } else if !connected {
                "disconnect"
            } else if total.is_some_and(|v| v < s.ss) {
                "improve"
            } else {
                "noGain"
            };
            moves.push(
                json!({"slot":slot,"from":source+1,"to":target+1,"within":total,"reason":reason}),
            );
        }
    }
    Ok(
        json!({"initial":s.labels.iter().map(|v|v+1).collect::<Vec<_>>(),"within":s.ss,"moves":moves}),
    )
}

fn solve(
    ds: &Dataset,
    x: &[String],
    options: &Value,
    variable: bool,
    active: Option<&Weights>,
) -> Result<Value, String> {
    let mut o: Options = serde_json::from_value(options.clone())
        .map_err(|e| format!("Invalid AZP parameters: {e}"))?;
    if o.serial_sa && o.search != Search::Sa {
        return Err("Serial move order requires Simulated Annealing.".into());
    }
    if o.inspect_growth && !variable {
        return Err("Inspect construction is available for Max-p.".into());
    }
    if variable {
        o.search_trace = false;
        o.k = 0;
    }
    let n = ds.keys.len();
    if !(3..=100_000).contains(&n)
        || (!variable && !(2..n).contains(&o.k))
        || o.k > 128
        || x.is_empty()
        || x.len() > 32
    {
        return Err(
            "AZP needs 3–100,000 rows, 1–32 variables and 2–128 regions, fewer than rows".into(),
        );
    }
    // Limit the total candidate-label storage to the previous worst case
    // (100 starts × 100,000 rows), allowing the book's 9,999 small starts.
    let max_starts = if variable {
        (10_000_000 / n).min(9999)
    } else {
        100
    };
    if o.seed > 9007199254740991
        || !(1..=max_starts).contains(&o.starts)
        || !(1..=1000).contains(&o.tabu)
        || !(1..=1000).contains(&o.iterations)
        || !(0.0 < o.cooling && o.cooling < 1.0)
        || (o.search == Search::Tabu && o.iterations < 2)
    {
        return Err(format!("Check seed, starts (1–{max_starts}), iterations, tabu length (1–1000), and cooling (0–1 exclusive)"));
    }
    let graph = crate::cluster::spatial_clustering::adjacency(ds, &o.weights, active)?;
    let data = transform(ds, x, &o.transform)?;
    let mut center = vec![0.0; x.len()];
    for row in &data {
        for (mean, v) in center.iter_mut().zip(row) {
            *mean += v / n as f64;
        }
    }
    let total = data.iter().map(|row| squared_distance(row, &center)).sum::<f64>();
    if !total.is_finite() || total <= 0.0 || total > f64::MAX / n as f64 {
        return Err("Check variation and range of variables".into());
    }
    let (ids, count) = components(&graph);
    if !variable && count > o.k {
        return Err(format!(
            "At least {count} regions needed for the connected components"
        ));
    }
    let mut work = SearchState::new(ds, &o)?;
    if let Some(core) = &o.enclave_core {
        if !variable || !o.initial_field.is_empty() || o.initial_schc || o.inspect_growth {
            return Err("Enclave assignments require a separate Max-p worksheet.".into());
        }
        return enclave_assignments::evaluate(core, &data, &graph, &work);
    }
    if o.initial_schc {
        if variable || !o.initial_field.is_empty() || o.starts != 1 {
            return Err(
                "SCHC initialization requires AZP with a single start and no other initial field."
                    .into(),
            );
        }
        let settings = json!({"method":"schc","linkage":"ward","weights":o.weights,"k":o.k,
            "transform":options.get("transform").cloned().unwrap_or_else(||json!("zscore"))});
        let mut ward = crate::cluster::regionalization::run(ds, x, &settings, active)?;
        let labels: Vec<usize> =
            serde_json::from_value(ward["values"].take()).map_err(|e| e.to_string())?;
        work.seeds = labels
            .into_iter()
            .enumerate()
            .map(|(i, g)| (i, g - 1))
            .collect();
    }
    work.epsilon = 1e-12 * total.min(1.0);
    let explain = o.statistics && n <= 32;
    let mut worksheet = None;
    let (mut s, initial) = if variable {
        maxp::search(&data, &graph, &ids, count, &o, &mut work)?
    } else {
        let mut rng = Random::new(o.seed);
        let mut s = construct(&data, &graph, o.k, &ids, count, &mut rng, &mut work)?;
        if o.search_trace {
            let feasible = work.feasible(&s);
            if let Some(t) = work.trace.as_mut() {
                t.starts
                    .push(json!({"seed":o.seed,"wss":s.ss,"feasible":feasible}));
            }
        }
        // ARiSeL construction reruns. GeoDa's first rerun repeats the initial
        // seed. Skip that duplicate without shifting the search random stream.
        for i in 1..o.starts.saturating_sub(1) {
            let mut fresh = Random::new(o.seed + i as u64);
            let alt = construct(&data, &graph, o.k, &ids, count, &mut fresh, &mut work)?;
            let feasible = work.feasible(&alt);
            let better = feasible && (alt.ss < s.ss || !work.feasible(&s));
            if let Some(t) = work.trace.as_mut() {
                t.starts
                    .push(json!({"seed":o.seed+i as u64,"wss":alt.ss,"feasible":feasible}));
                if better {
                    t.chosen = i;
                }
            }
            if better {
                s = alt;
                if o.serial_sa {
                    simulated_annealing::copy_regions(&mut s, &graph, &data, &mut work)?;
                }
            }
        }
        if !work.feasible(&s) {
            return Err(
                "No feasible construction. Try more re-runs, a different seed or a smaller bound."
                    .into(),
            );
        }
        let initial = s.ss;
        if let Some(t) = work.trace.as_mut() {
            t.initial = s.labels.iter().map(|v| v + 1).collect();
        }
        if explain {
            worksheet = Some(first_moves(&s, ds, &data, &graph, &o)?);
        }

        let optimized = if o.serial_sa {
            simulated_annealing::run(s, &data, &graph, &o, &mut rng, &mut work)?
        } else {
            improve(s, &data, &graph, &o, &mut rng, &mut work)?
        };
        (optimized, initial)
    };
    s.refresh(&data);
    s.check_connectivity(&graph)?;
    let mut ordered: Vec<_> = (0..s.regions.len()).map(|_| vec![]).collect();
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
    let mut metrics = json!({"initialSS":initial,"withinSS":s.ss,
       "betweenRatio":1.0-s.ss/total,"moves":s.moves,"sizes":sizes});
    if variable {
        metrics["regions"] = json!(s.regions.len());
    }
    for (key, v) in [
        ("lowerSums", &work.values),
        ("upperSums", &work.upper_values),
    ] {
        if !v.is_empty() {
            metrics[key] = json!(ordered
                .iter()
                .map(|g| g.iter().map(|&i| v[i]).sum::<f64>())
                .collect::<Vec<_>>());
        }
    }
    let mut response = json!({"values":labels,"groups":groups,"metrics":metrics});
    if let Some(growth) = work.growth.take() {
        response["growth"] = growth;
    }
    if !variable {
        if let Some(t) = work.trace.take() {
            // The summary map renumbers regions by final size. Keep both
            // partitions in growth order so moves can be followed by ID.
            let final_groups: Vec<_> = s.labels.iter().map(|v| v + 1).collect();
            response["searchTrace"] = json!({"starts":t.starts,"chosen":t.chosen,"initial":t.initial,
                "final":final_groups,"steps":t.steps,"total":t.total});
        }
    }
    if explain {
        if variable && o.bound > 0. {
            worksheet = Some(
                json!({"graph":graph,"field":o.bound_field,"values":work.values,"minimum":o.bound,"minSize":o.min_size,
                "maxSize":work.max_size,"upperValues":work.upper_values,"ceiling":work.ceiling}),
            );
        }
        if let Some(details) = worksheet {
            response["worksheet"] = details;
        }
    }
    if o.statistics {
        let ids = labels.iter().map(|g| g - 1).collect::<Vec<_>>();
        let mut summary = crate::cluster::spatial_clustering::report(&data, x, &ids, ordered.len(), &graph)?;
        // Use the final, size-ordered labels for both the transformed fit
        // and the unscaled centers printed by AZP and max-p.
        let raw = transform(ds, x, &Transform::Raw)?;
        summary["statistics"]["rawCenters"] =
            json!(crate::cluster::means(&raw, &ids, ordered.len()).0);
        response["statistics"] = summary["statistics"].take();
        response["metrics"]["components"] = summary["metrics"]["components"].take();
        response["metrics"]["totalSS"] = json!(total);
    }
    Ok(response)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn chicago() -> Dataset {
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap()
    }

    #[test]
    fn active_graph_drives_both_initialization_and_search() {
        let ds = chicago();
        let fields = ["unemprt".to_owned()];
        let mut w = Weights::build(&ds, crate::weights::Contiguity::Rook).unwrap();
        let mut o = json!({"initialSchc":true,"weights":"rook","k":4});
        let reference = run(&ds, &fields, &o).unwrap();
        o["weights"] = json!("active");
        assert!(run(&ds, &fields, &o).is_err());
        assert_eq!(run_with_weights(&ds, &fields, &o, Some(&w)).unwrap(), reference);
        w.neighbors.iter_mut().find(|row| !row.is_empty()).unwrap().pop();
        assert!(run_with_weights(&ds, &fields, &o, Some(&w)).unwrap_err().contains("symmetric"));
    }

    #[test]
    fn maxp_uses_active_graph_and_rejects_fixed_region_counts() {
        let ds = chicago();
        let fields = ["medinc".to_owned()];
        let w = Weights::build(&ds, crate::weights::Contiguity::Queen).unwrap();
        let mut o = json!({"minSize":5,"starts":9});
        let expected = maxp(&ds, &fields, &o).unwrap();
        o["weights"] = json!("active");
        assert_eq!(maxp_with_weights(&ds, &fields, &o, Some(&w)).unwrap(), expected);
        o["k"] = json!(4);
        assert!(maxp_with_weights(&ds, &fields, &o, Some(&w)).is_err());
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
        assert!(s.removable(0, &graph, &mut work).unwrap());
        assert!(!s.removable(1, &graph, &mut work).unwrap());
        assert!(!s.removable(3, &graph, &mut work).unwrap());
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

    #[test]
    fn matches_original_counties_and_chicago_initial_regions() {
        let reference: Value =
            serde_json::from_str(include_str!("../../../tests/reference/azp11-legacy.json"))
                .unwrap();
        let cases = reference["cases"].as_array().unwrap();
        assert_eq!(cases.len(), 2);
        for case in cases {
            let ds = match case["sample"].as_str().unwrap() {
                "Chicago" => chicago(),
                "Counties" => {
                    Dataset::from_geojson(include_bytes!("../../../assets/demo/Counties.geojson"))
                        .unwrap()
                }
                _ => panic!("Unexpected AZP fixture"),
            };
            let x: Vec<String> = serde_json::from_value(case["x"].clone()).unwrap();
            let now = std::time::Instant::now();
            let result = run(&ds, &x, &case["options"]).unwrap();
            let metrics = &result["metrics"];
            eprintln!("AZP {} {:?} {}", case["sample"], now.elapsed(), metrics);
            for m in ["initialSS", "withinSS"] {
                assert!((metrics[m].as_f64().unwrap() - case[m].as_f64().unwrap()).abs() < 1e-8);
            }
            assert_eq!(result["values"], case["values"]);
        }
    }

    fn grid(nx: usize, ny: usize) -> Dataset {
        use crate::dataset::Geometry;
        Dataset::from_rows(
            4326,
            vec!["x".into(), "y".into(), "start".into(), "broken".into()],
            (0..nx * ny).map(|i| {
                let (u, v) = (i % nx, i / nx);
                let (x, y) = (u as f64 / 16.0, v as f64 / 16.0);
                let side = 1.0 / 16.0;
                Ok((
                    i.to_string(),
                    Geometry::Polygons(vec![vec![vec![
                        [x, y],
                        [x + side, y],
                        [x + side, y + side],
                        [x, y + side],
                        [x, y],
                    ]]]),
                    vec![json!(x), json!(y), json!(1 + 2 * u / nx), json!(1 + u % 2)],
                ))
            }),
        )
        .unwrap()
    }

    #[test]
    fn matches_geoda_zone_controls() {
        let ds = chicago();
        let reference: Value =
            serde_json::from_str(include_str!("../../../tests/reference/azp12-legacy.json"))
                .unwrap();
        let cases = reference["cases"].as_array().unwrap();
        assert_eq!(cases.len(), 5);
        for case in cases {
            let x: Vec<String> = serde_json::from_value(case["x"].clone()).unwrap();
            let result = run(&ds, &x, &case["options"]).unwrap();
            assert_eq!(result["values"], case["values"]);
            for m in ["initialSS", "withinSS"] {
                assert!(
                    (result["metrics"][m].as_f64().unwrap() - case[m].as_f64().unwrap()).abs()
                        < 1e-9
                );
            }
        }
    }

    #[test]
    fn validates_upper_limits_and_recovers_after_blocked_growth() {
        let ds = chicago();
        let x = ["unemprt".into(), "lt_high".into(), "medinc".into()];
        for opts in [
            json!({"maxSize":19}), // 4*19 < 77
            json!({"upperBound":1.0e6,"upperField":"medinc"}),
            json!({"upperBound":1.0e9,"upperField":"unknown"}),
            json!({"upperBound":-1,"upperField":"medinc"}),
            json!({"minSize":4,"initialField":"ogc_fid"}),
            json!({"maxSize":20,"minSize":19}), // construction dead end
        ] {
            assert!(run(&ds, &x, &opts).is_err(), "{opts}");
        }
        // A capacity equal to the actual sum or size is legal.
        let grid = grid(10, 10);
        let opts = json!({"k":2,"initialField":"start","minSize":50,"maxSize":50,
            "boundField":"y","bound":14.0625,"upperField":"y","upperBound":14.0625});
        let result = run(&grid, &["x".into(), "y".into()], &opts).unwrap();
        assert_eq!(result["metrics"]["upperSums"], json!([14.0625, 14.0625]));
        let mut excessive = opts;
        excessive["bound"] = json!(0);
        excessive["upperField"] = json!("x");
        let err = run(&grid, &["x".into()], &excessive).unwrap_err();
        assert!(err.contains("Initial Regions"), "{err}");
    }

    #[test]
    fn validates_initial_groups() {
        let ds = grid(10, 10);
        let x = ["x".into(), "y".into()];
        let valid = run(&ds, &x, &json!({"initialField":"start","k":2})).unwrap();
        assert_eq!(valid["metrics"]["sizes"], json!([50, 50]));
        for field in ["broken", "x", "unknown"] {
            let err = run(&ds, &x, &json!({"initialField":field,"k":2})).unwrap_err();
            assert!(err.contains("Initial Regions"), "{err}");
        }
        assert!(run(&ds, &x, &json!({"initialField":"start","k":3})).is_err());
    }

    #[test]
    fn neighbor_shortcut_matches_full_connectivity() {
        // Every connected undirected five-vertex graph, every vertex.
        let rows = vec![vec![0.]; 5];
        let mut work = SearchState::new(&grid(5, 1), &Options::default()).unwrap();
        let mut s = Solution {
            labels: vec![EMPTY; 5],
            regions: vec![Region::new(1)],
            ss: 0.,
            moves: 0,
        };
        for i in 0..5 {
            s.assign(i, 0, &rows, false, &work);
        }
        let mut checked = 0;
        for mask in 0..1024 {
            let mut graph = vec![vec![]; 5];
            let mut bit = 1;
            for i in 0..5 {
                for j in i + 1..5 {
                    if mask & bit != 0 {
                        graph[i].push(j);
                        graph[j].push(i);
                    }
                    bit <<= 1;
                }
            }
            if components(&graph).1 != 1 {
                continue;
            }
            for i in 0..5 {
                let mut isolated = graph.clone();
                for adj in &mut isolated {
                    adj.retain(|&v| v != i);
                }
                isolated[i].clear();
                assert_eq!(
                    s.removable(i, &graph, &mut work).unwrap(),
                    components(&isolated).1 == 2
                );
                checked += 1;
            }
        }
        assert_eq!(checked, 728 * 5);
    }

    fn check_grid(ds: &Dataset, result: &Value, k: usize) {
        // Independently reconstruct means and objective from final labels.
        let labels: Vec<usize> = serde_json::from_value(result["values"].clone()).unwrap();
        let sizes: Vec<usize> = serde_json::from_value(result["metrics"]["sizes"].clone()).unwrap();
        assert_eq!(labels.len(), ds.keys.len());
        assert_eq!(sizes.len(), k);
        let mut counts = vec![0usize; k];
        for &r in &labels {
            counts[r - 1] += 1;
        }
        assert_eq!(sizes, counts);
        let mut ss = 0.;
        for field in ["x", "y"] {
            let v = ds.numeric(field);
            let mean = v.iter().sum::<f64>() / v.len() as f64;
            let variance =
                v.iter().map(|&x| (x - mean).powi(2)).sum::<f64>() / (v.len() - 1) as f64;
            let mut sums = vec![0.; k];
            for (&r, &x) in labels.iter().zip(&v) {
                sums[r - 1] += x;
            }
            for (&r, &x) in labels.iter().zip(&v) {
                ss += (x - sums[r - 1] / sizes[r - 1] as f64).powi(2) / variance;
            }
        }
        assert!((ss - result["metrics"]["withinSS"].as_f64().unwrap()).abs() < 1e-7);
        assert!(ss < result["metrics"]["initialSS"].as_f64().unwrap());
    }

    #[test]
    fn growth_and_moves_above_legacy_limit() {
        let ds = grid(100, 100);
        let x = ["x".into(), "y".into()];
        let result = run(&ds, &x, &json!({"k":10,"minSize":50})).unwrap();
        let m = &result["metrics"];
        eprintln!("AZP grid {}", m);
        check_grid(&ds, &result, 10);
        assert!(m["sizes"]
            .as_array()
            .unwrap()
            .iter()
            .all(|size| size.as_u64().unwrap() >= 50));
    }

    #[test]
    #[ignore = "Extended synthetic scale check"]
    fn hundred_thousand_polygons() {
        let ds = grid(400, 250);
        let x = ["x".into(), "y".into()];
        let now = std::time::Instant::now();
        let result = run(&ds, &x, &json!({"k":64})).unwrap();
        eprintln!("AZP grid 100k {:?} {}", now.elapsed(), result["metrics"]);
        check_grid(&ds, &result, 64);
    }
}
