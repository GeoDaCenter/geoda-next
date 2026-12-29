//! 2D t-SNE with GeoDa's sparse similarities, Barnes–Hut repulsion and
//! adaptive momentum. See GeoDa Algorithms/{tsne,splittree,vptree}, based on
//! Laurens van der Maaten (2012) and Dmitry Ulyanov (2016). The deterministic
//! scalar arithmetic (including exp and log) is shared by native and Wasm.
use crate::dataset::Dataset;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;

mod repulsive_forces;
mod jobs;
pub use jobs::Jobs;
mod affinities;
mod kd;
mod scalar;
mod vp;
type Point = [f64; 2];
type Edges = Vec<Vec<(usize, f64)>>;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Options {
    perplexity: f64,
    theta: f64,
    iterations: usize,
    learning_rate: f64,
    momentum: f64,
    final_momentum: f64,
    switch: usize,
    seed: u32,
    transform: Option<crate::spectral::Transform>,
    distance: Option<String>,
    #[serde(default)]
    trace: bool,
    capture_iteration: Option<usize>,
    stop_iteration: Option<usize>,
    #[serde(default)]
    local_fit: bool,
    match_test: Option<Value>,
    inspect: Option<usize>,
    #[serde(default)]
    legacy_vp: bool,
}

impl Options {
    fn validate(&self, n: usize, dimensions: usize) -> Result<(), String> {
        if dimensions < 2 || n < 4 || !(1.0..=((n - 1) / 3) as f64).contains(&self.perplexity) {
            return Err("Select at least two fields and four rows. Perplexity must be between 1 and floor((rows − 1) / 3).".into());
        }
        if !(0.0..=1.0).contains(&self.theta)
            || !(0.0..1.0).contains(&self.momentum)
            || !(0.0..1.0).contains(&self.final_momentum)
        {
            return Err("Theta must be in [0,1] and both momenta in [0,1).".into());
        }
        if !(0.0 < self.learning_rate && self.learning_rate <= 1e5)
            || !(2..=100_000).contains(&self.iterations)
            || self.switch >= self.iterations
        {
            return Err("Use 2–100000 iterations, an earlier momentum switch and a positive learning rate at most 100000.".into());
        }
        let limit = self.stop_iteration.unwrap_or(self.iterations);
        if limit == 0 || limit > self.iterations
            || self.capture_iteration.is_some_and(|frame| frame == 0 || frame > limit) {
            return Err("Choose an iteration within the fitted timeline.".into());
        }
        if self.inspect.is_some_and(|slot| slot >= n || n > 1000) {
            return Err("Select one observation in a layer of up to 1,000 rows for the all-pairs comparison.".into());
        }
        if (self.local_fit || self.match_test.is_some()) && n > 5000 {
            return Err("Local fit and neighbor matching support at most 5000 rows.".into());
        }
        // Distances are streamed, never materialized as an n x n matrix.
        // Bound both the neighbor graph and work sent to a foreground host.
        let k = (self.perplexity * 3.) as usize;
        if n > 32_768
            || dimensions > 32
            || n as u64 * n as u64 * dimensions as u64 > 4_000_000_000
            || n * k > 1_000_000
            || (n as u64)
                * (self.iterations as u64)
                * (if self.theta == 0. { n } else { k.max(32) } as u64)
                > 750_000_000
        {
            return Err(
                "t-SNE work budget exceeded. Reduce rows, fields, perplexity or iterations.".into(),
            );
        }
        Ok(())
    }
}

// Match the macOS single-lane reference. Its VP tree draws one random pivot
// per internal node before its polar Gaussian initialization. We stream the
// exact kd-tree neighbors in sorted order and advance the same seed locally.
struct Random(u64);
impl Random {
    fn draw(&mut self) -> f64 {
        if self.0 == 0 {
            self.0 = 123459876;
        }
        self.0 = self.0 * 16807 % 2147483647;
        self.0 as f64 / 2147483648.
    }
    fn pivots(&mut self, n: usize) {
        if n > 1 {
            self.draw();
            self.pivots(n / 2 - 1);
            self.pivots(n - n / 2);
        }
    }
    fn normal(&mut self, log: &scalar::Log) -> f64 {
        loop {
            let x = 2. * self.draw() - 1.;
            let y = 2. * self.draw() - 1.;
            let r = x * x + y * y;
            if 0. < r && r < 1. {
                return x * (-2. * log.eval(r) / r).sqrt();
            }
        }
    }
}

fn centered(
    ds: &Dataset,
    x: &[String],
    transform: crate::spectral::Transform,
) -> Result<Vec<Vec<f64>>, String> {
    let mut data = crate::spectral::transform(ds, x, &transform)?;
    let mut max = 0_f64;
    for j in 0..x.len() {
        let residual = data.iter().map(|r| r[j]).sum::<f64>() / data.len() as f64;
        for row in &mut data {
            row[j] -= residual;
            if !row[j].is_finite() {
                return Err("Cannot center the data".into());
            }
            max = max.max(row[j]);
        }
    }
    if max <= 0. {
        return Err("Cannot center the data".into());
    }
    for a in data.iter_mut().flatten() {
        *a /= max;
    }
    Ok(data)
}

fn distance(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| (x - y) * (x - y)).sum()
}

#[cfg(test)]
fn nearest<T: AsRef<[f64]>>(data: &[T], i: usize, k: usize) -> Vec<(usize, f64)> {
    let mut d: Vec<_> = data
        .iter()
        .enumerate()
        .filter(|(j, _)| *j != i)
        .map(|(j, row)| (j, distance(data[i].as_ref(), row.as_ref()).sqrt()))
        .collect();
    let order = |a: &(usize, f64), b: &(usize, f64)| a.1.total_cmp(&b.1).then(a.0.cmp(&b.0));
    if k < d.len() {
        d.select_nth_unstable_by(k, order);
        d.truncate(k);
    }
    d.sort_unstable_by(order);
    d
}

fn conditional(
    exp: &scalar::Exp,
    log: &scalar::Log,
    row: &[(usize, f64)],
    perplexity: f64,
) -> Result<(Vec<f64>, f64), String> {
    // GeoDa weights exp(-beta * Euclidean distance), not squared distance.
    let mut p = vec![0.; row.len()];
    let target = log.eval(perplexity);
    let (mut beta, mut lower, mut upper) = (1., 0., f64::INFINITY);
    for _ in 0..200 {
        let mut sum = f64::MIN_POSITIVE;
        let mut energy = 0.;
        for (v, (_, dist)) in p.iter_mut().zip(row) {
            // Preserve the original unshifted exponent and entropy multiplication order.
            *v = exp.eval(-beta * dist);
            sum += *v;
            energy += beta * (dist * *v);
        }
        let diff = energy / sum + log.eval(sum) - target;
        if diff.abs() < 1e-5 {
            for v in &mut p {
                *v /= sum;
            }
            return Ok((p, beta));
        }
        if diff > 0. {
            lower = beta;
        } else {
            upper = beta;
        }
        beta = if upper.is_finite() {
            (lower + upper) * 0.5
        } else {
            beta * 2.
        };
    }
    Err("Perplexity is too small for tied nearest neighbors. Increase perplexity.".into())
}

fn similarities(
    data: &[Vec<f64>],
    perplexity: f64,
    legacy: Option<u32>,
    inspect: Option<usize>,
) -> Result<(Edges, Vec<Vec<usize>>, Value), String> {
    let n = data.len();
    let k = (3. * perplexity) as usize;
    let exp = scalar::Exp::new();
    let log = scalar::Log::new();
    let legacy = legacy.map(|seed| vp::Index::new(data, seed));
    let index = kd::Index::new(data);
    let mut top = Vec::with_capacity(n);
    let mut adj = vec![vec![]; n];
    // Retain the original first-encounter order of undirected edges.
    let mut positions = HashMap::new();
    let mut details = Value::Null;
    for i in 0..n {
        let nearest = index.nearest(i, if legacy.is_some() { 5 } else { k.max(5) });
        top.push(nearest.iter().take(5).map(|p| p.0).collect());
        let old = legacy.as_ref().map(|tree| tree.nearest(i, k));
        let row = if let Some(ref row) = old {
            row.as_slice()
        } else {
            &nearest[..k]
        };
        let (p, beta) = conditional(&exp, &log, row, perplexity)?;
        if inspect == Some(i) {
            details = affinities::report(data, i, row, &p, beta, perplexity);
        }
        for (&(j, _), v) in row.iter().zip(p) {
            if j == i {
                adj[i].push((i, v));
            } else if let Some((a, b)) = positions.remove(&(i, j)) {
                let edge: &mut (usize, f64) = &mut adj[i][a];
                edge.1 += v * 0.5;
                let edge: &mut (usize, f64) = &mut adj[j][b];
                edge.1 += v * 0.5;
            } else {
                if j > i {
                    positions.insert((j, i), (adj[j].len(), adj[i].len()));
                }
                adj[i].push((j, v * 0.5));
                adj[j].push((i, v * 0.5));
            }
        }
    }
    let sum = adj.iter().flatten().map(|p| p.1).sum::<f64>();
    for (_, v) in adj.iter_mut().flatten() {
        *v /= sum;
    }
    Ok((adj, top, details))
}

#[derive(Default)]
struct Cell {
    center: Point,
    half: Point,
    mass: Point,
    count: usize,
    first: usize,
    children: Option<usize>,
}

impl Cell {
    fn branch(&self, p: Point) -> usize {
        usize::from(p[0] > self.center[0]) + 2 * usize::from(p[1] > self.center[1])
    }
    fn insert(
        cells: &mut Vec<Self>,
        data: &[Point],
        idx: usize,
        i: usize,
        depth: usize,
        legacy: bool,
    ) -> bool {
        let p = data[i];
        let cell = &mut cells[idx];
        // Near-coincident projections can lie in sub-ulp gaps between rounded
        // child bounds. The C++ replay tests each closed box in index order.
        if legacy && (0..2).any(|d| (p[d] - cell.center[d]).abs() > cell.half[d]) {
            return false;
        }
        let n = cell.count as f64;
        cell.count += 1;
        for (m, x) in cell.mass.iter_mut().zip(p) {
            *m = *m * (n / (n + 1.)) + x * (1. / (n + 1.));
        }
        if cell.count == 1 {
            cell.first = i;
            return true;
        }
        if cell.children.is_none() {
            let first = cell.first;
            if depth >= 60 || p == data[first] {
                return true;
            }
            let half = cell.half.map(|h| h * 0.5);
            let center = cell.center;
            let children = cells.len();
            cells[idx].children = Some(children);
            for quadrant in 0..4 {
                let child = std::array::from_fn(|d| {
                    center[d]
                        + if quadrant & (1 << d) == 0 {
                            -half[d]
                        } else {
                            half[d]
                        }
                });
                cells.push(Cell {
                    center: child,
                    half,
                    ..Self::default()
                });
            }
            if legacy {
                for child in children..children + 4 {
                    if Self::insert(cells, data, child, first, depth + 1, true) {
                        break;
                    }
                }
            } else {
                let prev = children + cells[idx].branch(data[first]);
                for _ in 0..cells[idx].count - 1 {
                    Self::insert(cells, data, prev, first, depth + 1, false);
                }
            }
        }
        let children = cells[idx].children.unwrap();
        if legacy {
            (children..children + 4)
                .any(|child| Self::insert(cells, data, child, i, depth + 1, true))
        } else {
            let next = children + cells[idx].branch(p);
            Self::insert(cells, data, next, i, depth + 1, false)
        }
    }
    fn rebuild(cells: &mut Vec<Self>, data: &[Point], legacy: bool) {
        cells.clear();
        let center =
            std::array::from_fn(|d| data.iter().map(|p| p[d]).sum::<f64>() / data.len() as f64);
        let half = std::array::from_fn(|d| {
            data.iter()
                .map(|p| (p[d] - center[d]).abs())
                .fold(0., f64::max)
                + 1e-5
        });
        cells.push(Cell {
            center,
            half,
            ..Self::default()
        });
        for i in 0..data.len() {
            Self::insert(cells, data, 0, i, 0, legacy);
        }
    }
    fn repulsion<F: FnMut(&Self, usize)>(
        &self,
        cells: &[Self],
        p: Point,
        theta: f64,
        own: bool,
        legacy_slot: Option<usize>,
        force: &mut Point,
        sum: &mut f64,
        visit: &mut F,
    ) {
        if self.count == 0 || self.children.is_none() && legacy_slot == Some(self.first) {
            return;
        }
        let d = distance(&p, &self.mass);
        if let Some(children) = self.children {
            if self.half[0].max(self.half[1]) / d.sqrt() >= theta {
                for (b, node) in cells[children..children + 4].iter().enumerate() {
                    node.repulsion(
                        cells,
                        p,
                        theta,
                        own && self.branch(p) == b,
                        legacy_slot,
                        force,
                        sum,
                        visit,
                    );
                }
                return;
            }
        }
        let q = 1. / (1. + d);
        // GeoDa tests the opening angle even for a cell containing the
        // query. Suppress self-interaction only on reaching the leaf.
        let count =
            self.count - usize::from(legacy_slot.is_none() && self.children.is_none() && own);
        visit(self, count);
        let weight = count as f64 * q;
        *sum += weight;
        for l in 0..2 {
            force[l] += weight * q * (p[l] - self.mass[l]);
        }
    }
}

// Both one-shot callers and the interactive hosts advance this same fit.
// No probabilities, gradients or optimizer state cross the host boundary.
struct Fit {
    opt: Options,
    data: Vec<Vec<f64>>,
    city: bool,
    near: Vec<Vec<usize>>,
    details: Value,
    adj: Edges,
    points: Vec<Point>,
    velocity: Vec<Point>,
    gain: Vec<Point>,
    trace: Vec<Value>,
    frames: Vec<Value>,
    done: usize,
    momentum: f64,
    log: scalar::Log,
}

impl Fit {
    fn prepare(ds: &Dataset, x: &[String], options: &Value) -> Result<Self, String> {
        let opt: Options = serde_json::from_value(options.clone())
            .map_err(|e| format!("Invalid t-SNE settings: {e}"))?;
        let n = ds.keys.len();
        opt.validate(n, x.len())?;
        let city = match opt.distance.as_deref() {
            None | Some("euclidean") => false,
            Some("manhattan") => true,
            _ => return Err("Choose Euclidean or Manhattan distance".into()),
        };
        let data = centered(ds, x, opt.transform.unwrap_or(crate::spectral::Transform::Zscore))?;
        let (mut adj, near, details) = similarities(
            &data, opt.perplexity, opt.legacy_vp.then_some(opt.seed), opt.inspect
        )?;
        for (_, p) in adj.iter_mut().flatten() {
            *p *= 12.;
        }
        let mut rng = Random(opt.seed as u64);
        rng.pivots(n);
        let log = scalar::Log::new();
        let points = (0..n).map(|_| [rng.normal(&log), rng.normal(&log)]).collect();
        Ok(Self {
            momentum: opt.momentum, opt, data, city, near, details, adj, points, log,
            velocity: vec![[0.; 2]; n], gain: vec![[1.; 2]; n],
            frames: vec![], trace: vec![], done: 0,
        })
    }

    fn advance(&mut self, steps: usize) -> Result<Option<f64>, String> {
        let Self { opt, points, velocity, gain, adj, frames, trace, done, momentum, log, .. } = self;
        let n = adj.len();
        let mut repulsion = vec![[0.; 2]; n];
        let mut cells = Vec::with_capacity(n * 4);
        let limit = opt.stop_iteration.unwrap_or(opt.iterations);
        for iter in *done..=limit {
            if iter != limit && iter - *done == steps {
                *done = iter;
                return Ok(None);
            }
            Cell::rebuild(&mut cells, points, opt.legacy_vp);
            let mut z = 0.;
            for (i, p) in points.iter().enumerate() {
                repulsion[i] = [0.; 2];
                // GeoDa evaluateError accumulates all leaves into one sum.
                // During optimization computeGradient first sums each row.
                let mut sum = if iter == limit { z } else { 0. };
                cells[0].repulsion(
                    &cells,
                    *p,
                    opt.theta,
                    true,
                    opt.legacy_vp.then_some(i),
                    &mut repulsion[i],
                    &mut sum,
                    &mut |_, _| {},
                );
                z = if iter == limit { sum } else { z + sum };
            }
            if !z.is_finite() || z <= 0. {
                return Err("Divergent t-SNE. Reduce the learning rate.".into());
            }
            // GeoDa's log evaluates the gradient objective before the update.
            // evaluateError evaluates the final coordinates after that update.
            let log_step = opt.trace
                && iter < limit
                && ((iter + 1) % 50 == 0 || iter + 1 == opt.iterations);
            let mut mass = 0.;
            let mut cost = 0.;
            for (i, row) in adj.iter().enumerate() {
                let mut attraction = [0.; 2];
                for &(j, p) in row {
                    let r = 1. + distance(&points[i], &points[j]);
                    if iter == limit {
                        if p > 0. {
                            let eps = f32::MIN_POSITIVE as f64;
                            let q = (1. / r) / z;
                            cost += p * log.eval((p + eps) / (q + eps));
                        }
                    } else {
                        if log_step {
                            let eps = f32::MIN_POSITIVE as f64;
                            mass += p;
                            cost += p * log.eval((p + eps) / (1. / r + eps));
                        }
                        for l in 0..2 {
                            attraction[l] += p / r * (points[i][l] - points[j][l]);
                        }
                    }
                }
                if iter == limit {
                    continue;
                }
                for l in 0..2 {
                    let grad = attraction[l] - repulsion[i][l] / z;
                    let v = &mut velocity[i][l];
                    let g = &mut gain[i][l];
                    let sign = |x: f64| if x == 0. { 0. } else { x.signum() };
                    *g = if sign(grad) != sign(*v) {
                        *g + 0.2
                    } else {
                        *g * 0.8 + 0.01
                    };
                    *v = *momentum * *v - opt.learning_rate * *g * grad;
                }
            }
            if log_step {
                cost += mass * log.eval(z);
                if !cost.is_finite() {
                    return Err("Non-finite t-SNE iteration error".into());
                }
                trace.push(json!({"iteration":iter+1,"error":cost}));
            }
            if iter == limit {
                if !cost.is_finite() {
                    return Err("t-SNE cost is not finite".into());
                }
                *done = limit;
                return Ok(Some(cost));
            }
            for l in 0..2 {
                let mut sum = 0.;
                for (p, v) in points.iter_mut().zip(velocity.iter()) {
                    p[l] += v[l];
                    sum += p[l];
                }
                for p in points.iter_mut() {
                    p[l] -= sum / n as f64;
                }
            }
            if iter == opt.switch {
                for (_, p) in adj.iter_mut().flatten() {
                    *p /= 12.;
                }
                *momentum = opt.final_momentum;
            }
            // Limit serialized replay memory, retaining first and last iterations.
            let intervals = (150_000 / n).clamp(
                2,
                if opt.trace {
                    opt.iterations.div_ceil(50).max(2)
                } else {
                    20
                },
            );
            let stride = if opt.trace {
                50 * opt.iterations.div_ceil(intervals * 50)
            } else {
                opt.iterations.div_ceil(intervals)
            };
            if iter == 0 || (iter + 1) % stride == 0 || iter + 1 == limit
                || opt.capture_iteration==Some(iter+1) {
                frames.push(json!({"iteration":iter+1,"points":points}));
            }
        }
        unreachable!()
    }

    fn finish(self, ds: &Dataset, cost: f64) -> Result<Value, String> {
        let Self { opt, data, city, near, details, adj, points, mut frames, trace, done, .. } = self;
        let n = points.len();
        if frames.last().is_none_or(|frame| frame["iteration"] != done) {
            frames.push(json!({"iteration":done,"points":points}));
        }
        // Retain the requested step in addition to the bounded playback samples.
        // This diagnostic must not affect optimization or change final cost.
        if let Some(at)=opt.capture_iteration.filter(|&at|at<done) {
            if let Some(frame)=frames.iter_mut().find(|v|v["iteration"]==at) {
                let coords:Vec<Point>=serde_json::from_value(frame["points"].clone())
                    .map_err(|_|"Invalid saved coordinates")?;
                frame["rank"]=json!(rank_correlation(&data,&coords,city));
            }
        }
        let index = kd::Index::new(&points);
        let mut hits = 0;
        for (i, top) in near.iter().enumerate() {
            hits += index
                .nearest(i, 5)
                .iter()
                .filter(|p| top.contains(&p.0))
                .count();
        }
        let overlap = hits as f64 / (n * (n - 1).min(5)) as f64;
        let values: Vec<_> = points.iter().map(|p| p[0]).collect();
        let (a, b): (Vec<_>, Vec<_>) = (0..n).partition(|&i| values[i] >= 0.);
        let mut metrics = json!({"kl":cost,"iterations":done,"overlap":overlap});
        if let Some(rank) = rank_correlation(&data, &points, city) {
            metrics["rank"] = json!(rank);
        }
        let mut result = json!({"metrics":metrics,
            "groups":[{"label":"TSNE1 ≥ 0","slots":a},{"label":"TSNE1 < 0","slots":b}],
            "values":values,"points":points,"frames":frames});
        if opt.legacy_vp {
            result["selfNeighborSlots"] = json!(adj
                .iter()
                .enumerate()
                .filter_map(|(i, row)| row.iter().any(|(j, _)| *j == i).then_some(i))
                .collect::<Vec<_>>());
        }
        if let Some(slot) = opt.inspect {
            result["inspection"] = repulsive_forces::frozen(&points, &adj, &opt, slot);
            result["inspection"]["conditional"] = details;
        }
        if opt.trace {
            result["trace"] = Value::Array(trace);
        }
        if opt.local_fit || opt.inspect.is_some() || opt.match_test.is_some() {
            use crate::lesson_cluster::mds;
            let input = (0..data[0].len())
                .map(|d| data.iter().map(|p| p[d]).collect())
                .collect();
            let z = (0..2)
                .map(|d| points.iter().map(|p| p[d]).collect())
                .collect();
            if opt.local_fit || opt.inspect.is_some() {
                result["localFit"] = mds::local_fit(&z, &input)?;
            }
            if let Some(test) = opt.match_test {
                result["intersection"] = mds::overlap(ds, &z, &input, &test)?;
            }
        }
        Ok(result)
    }
}

// The distance menu in tSNEDlg affects the original-versus-projected
// distance rank correlation, independently of the affinity calculation.
fn rank_correlation(data: &[Vec<f64>], points: &[Point], city: bool) -> Option<f64> {
    let count = data.len() * (data.len() - 1) / 2;
    if count > 1_000_000 {
        return None;
    }
    let metric = |a: &[f64], b: &[f64]| {
        if city {
            a.iter().zip(b).map(|(x, y)| (x - y).abs()).sum()
        } else {
            distance(a, b)
        }
    };
    let mut before = Vec::with_capacity(count);
    let mut after = Vec::with_capacity(count);
    for i in 1..points.len() {
        for j in 0..i {
            before.push(metric(&data[i], &data[j]));
            after.push(metric(&points[i], &points[j]));
        }
    }
    spearman(before, after)
}

pub(crate) fn spearman(before: Vec<f64>, after: Vec<f64>) -> Option<f64> {
    fn ranks(mut d: Vec<f64>) -> Vec<f64> {
        let mut order: Vec<_> = (0..d.len()).collect();
        order.sort_unstable_by(|&a, &b| d[a].total_cmp(&d[b]));
        let mut start = 0;
        while start < order.len() {
            let mut end = start + 1;
            while end < order.len() && d[order[start]] == d[order[end]] {
                end += 1;
            }
            let centered = (start + end) as f64 * 0.5 - order.len() as f64 * 0.5;
            for &i in &order[start..end] {
                d[i] = centered;
            }
            start = end;
        }
        d
    }
    let a = ranks(before);
    let b = ranks(after);
    let dot = |u: &[f64], v: &[f64]| u.iter().zip(v).map(|(x, y)| x * y).sum::<f64>();
    let norm = (dot(&a, &a) * dot(&b, &b)).sqrt();
    (norm > 0.).then(|| dot(&a, &b) / norm)
}

pub fn run(ds: &Dataset, x: &[String], options: &Value) -> Result<Value, String> {
    let mut fit = Fit::prepare(ds, x, options)?;
    let cost = fit.advance(usize::MAX)?.ok_or("Incomplete t-SNE fit")?;
    fit.finish(ds, cost)
}
#[cfg(test)]
mod tests {
    use super::*;

    fn chicago() -> Dataset {
        Dataset::from_geojson(include_bytes!("../../../assets/demo/Chicago.geojson")).unwrap()
    }

    fn legacy() -> Value {
        serde_json::from_str(include_str!("../../../tests/reference/tsne-legacy.json")).unwrap()
    }

    #[test]
    fn exact_playback_step_preserves_the_fit() {
        let ds=chicago();
        let x=vec!["unemprt".into(),"medinc".into()];
        let mut params=legacy()["cases"][0]["options"].clone();
        params["iterations"]=json!(80);
        params["trace"]=json!(true);
        let full=run(&ds,&x,&params).unwrap();
        params["captureIteration"]=json!(57);
        let with_frame=run(&ds,&x,&params).unwrap();
        assert_eq!(with_frame["points"],full["points"]);
        assert_eq!(with_frame["metrics"],full["metrics"]);
        assert_eq!(with_frame["trace"],full["trace"]);
        let frame=&with_frame["frames"][2];
        assert_eq!(frame["iteration"],57);
        assert!(frame["rank"].is_number());
        params["iterations"]=json!(57);
        assert_eq!(frame["points"],run(&ds,&x,&params).unwrap()["points"]);
        for at in [0,58] {
            params["captureIteration"]=json!(at);
            assert!(run(&ds,&x,&params).is_err());
        }
    }

    #[test]
    fn interactive_fit_matches_one_shot_and_restores_before_switch() {
        let ds = chicago();
        let x = vec!["unemprt".into(), "medinc".into()];
        let mut p = legacy()["cases"][0]["options"].clone();
        p["iterations"] = json!(137);
        p["switch"] = json!(80);
        p["trace"] = json!(true);
        let full = run(&ds, &x, &p).unwrap();
        let mut chunks = Fit::prepare(&ds, &x, &p).unwrap();
        let cost = loop {
            if let Some(cost) = chunks.advance(17).unwrap() { break cost; }
        };
        assert_eq!(full, chunks.finish(&ds, cost).unwrap());
        let mut early = Fit::prepare(&ds, &x, &p).unwrap();
        assert_eq!(early.advance(57).unwrap(), None);
        early.opt.stop_iteration = Some(early.done);
        let cost = early.advance(1).unwrap().unwrap();
        let result = early.finish(&ds, cost).unwrap();
        assert_eq!(result["metrics"]["iterations"], 57);
        assert_eq!(result["frames"].as_array().unwrap().last().unwrap()["iteration"], 57);
        p["stopIteration"] = json!(57);
        assert_eq!(result, run(&ds, &x, &p).unwrap());
        p["captureIteration"] = json!(58);
        assert!(run(&ds, &x, &p).is_err());
    }

    #[test]
    fn chicago_iterations() {
        let ds = chicago();
        for case in legacy()["cases"].as_array().unwrap() {
            let x: Vec<String> = serde_json::from_value(case["x"].clone()).unwrap();
            let res = run(&ds, &x, &case["options"]).unwrap();
            let frames = res["frames"].as_array().unwrap();
            assert_eq!(frames.last().unwrap()["points"], res["points"]);
            let error = |a: &Value, b: &Value| {
                let a: Vec<Point> = serde_json::from_value(a.clone()).unwrap();
                let b: Vec<Point> = serde_json::from_value(b.clone()).unwrap();
                assert_eq!(a.len(), 77);
                assert_eq!(a.len(), b.len());
                a.iter()
                    .zip(&b)
                    .map(|(p, q)| distance(p, q).sqrt())
                    .fold(0., f64::max)
            };
            let e = error(&frames[0]["points"], &case["first"]);
            let last = error(&res["points"], &case["points"]);
            assert_eq!(e, 0.);
            let gap = |key: &str| {
                (res["metrics"][key].as_f64().unwrap() - case["metrics"][key].as_f64().unwrap())
                    .abs()
            };
            assert_eq!(last, 0.);
            assert_eq!(gap("kl"), 0.);
            assert_eq!(gap("overlap"), 0.);
        }
    }

    #[test]
    fn sparse_probabilities() {
        let data = vec![
            vec![0.],
            vec![1.],
            vec![3.],
            vec![4.],
            vec![8.],
            vec![9.],
            vec![11.],
        ];
        let (adj, _, _) = similarities(&data, 2., None, None).unwrap();
        let sum: f64 = adj.iter().flatten().map(|pair| pair.1).sum();
        assert!((sum - 1.).abs() < 1e-12);
        for (i, row) in adj.iter().enumerate() {
            for &(j, p) in row {
                assert!(p >= 0. && j != i);
                assert!(adj[j].contains(&(i, p)));
            }
        }
        assert!(conditional(
            &scalar::Exp::new(),
            &scalar::Log::new(),
            &[(1, 0.), (2, 0.), (3, 0.)],
            1.
        )
        .is_err());
    }

    #[test]
    fn exact_repulsion_including_duplicates() {
        let y = [[0., 0.], [0., 0.], [-1., 2.], [2., 1.]];
        let mut cells = vec![];
        Cell::rebuild(&mut cells, &y, false);
        for (i, p) in y.iter().enumerate() {
            let mut force = [0.; 2];
            let mut z = 0.;
            cells[0].repulsion(
                &cells,
                *p,
                0.,
                true,
                None,
                &mut force,
                &mut z,
                &mut |_, _| {},
            );
            let mut exact = [0.; 2];
            let mut norm = 0.;
            for (j, other) in y.iter().enumerate() {
                if i == j {
                    continue;
                }
                let q = 1. / (1. + distance(p, other));
                for l in 0..2 {
                    exact[l] += q * q * (p[l] - other[l]);
                }
                norm += q;
            }
            assert!((norm - z).abs() < 1e-12);
            assert!(distance(&exact, &force) < 1e-24);
        }
    }

    #[test]
    fn projected_rank_ties_and_distance_options() {
        let x = vec![vec![0., 0.], vec![1., 0.], vec![0., 1.]];
        let points = [[0., 0.], [1., 0.], [0., 1.]];
        assert_eq!(rank_correlation(&x, &points, false), Some(1.));
        assert_eq!(rank_correlation(&x, &[[0., 0.]; 3], true), None);
        let mut params = legacy()["cases"][0]["options"].clone();
        params["distance"] = json!("manhattan");
        params["transform"] = json!("range");
        let result = run(&chicago(), &["unemprt".into(), "medinc".into()], &params).unwrap();
        assert!(result["metrics"]["rank"].as_f64().unwrap().abs() <= 1.);
    }

    #[test]
    fn exact_kd_neighbors_including_ties() {
        let points: Vec<Point> = (0..500)
            .map(|i| [(i % 11) as f64, (i % 17) as f64])
            .collect();
        let index = kd::Index::new(&points);
        for i in 0..points.len() {
            for k in [1, 5, 35] {
                assert_eq!(index.nearest(i, k), nearest(&points, i, k));
            }
        }
    }

    #[test]
    fn county_panel() {
        let ds = Dataset::from_geojson(include_bytes!("../../../assets/demo/CountyPanel.geojson"))
            .unwrap();
        let fields = ["hr".into(), "ue".into(), "rd".into()];
        let reference: Value =
            serde_json::from_str(include_str!("../../../tests/reference/tsne11-legacy.json"))
                .unwrap();
        for case in reference["cases"].as_array().unwrap() {
            let result = run(&ds, &fields, &case["options"]).unwrap();
            assert_eq!(result["values"].as_array().unwrap().len(), 6170);
            assert_eq!(result["metrics"], case["metrics"]);
            for (actual, expected) in [
                (&result["frames"][0]["points"], &case["first"]),
                (&result["points"], &case["points"]),
            ] {
                let coords = |frame: &Value| -> Vec<Point> {
                    serde_json::from_value(frame.clone()).unwrap()
                };
                let (a, b) = (coords(actual), coords(expected));
                assert_eq!(a.len(), b.len());
                for (i, (p, q)) in a.iter().zip(b.iter()).enumerate() {
                    assert_eq!(p.map(f64::to_bits), q.map(f64::to_bits), "row {i}");
                }
            }
        }
    }
    #[test]
    fn reject_invalid_inputs() {
        let ds = chicago();
        let case = &legacy()["cases"][0];
        let x: Vec<String> = serde_json::from_value(case["x"].clone()).unwrap();
        for (key, val) in [
            ("perplexity", json!(26)),
            ("theta", json!(-0.1)),
            ("iterations", json!(4)),
            ("switch", json!(400)),
            ("seed", json!(-1)),
            ("momentum", json!(1.0)),
            ("learningRate", json!(0.)),
        ] {
            let mut opts = case["options"].clone();
            opts[key] = val;
            assert!(run(&ds, &x, &opts).is_err());
        }
        assert!(run(&ds, &[x[0].clone(), x[0].clone()], &case["options"]).is_err());
    }
}
