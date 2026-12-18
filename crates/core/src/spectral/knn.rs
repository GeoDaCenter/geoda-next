//! Exact nearest-neighbor search with deterministic row-order ties. Only the
//! directed KNN pairs, then their symmetric adjacency, are materialized.
use super::{distance, Affinity, Distance, Options, Rows};
use std::collections::BinaryHeap;

// Coordinate medians in an implicit balanced k-d tree. Split on the widest
// axis rather than cycling through possibly constant fields.
fn build(rows: &Rows, order: &mut [usize], axes: &mut [usize]) {
    if order.is_empty() {
        return;
    }
    let mut extent = -1.;
    let mut axis = 0;
    for j in 0..rows[0].len() {
        let (mut lo, mut hi) = (f64::INFINITY, f64::NEG_INFINITY);
        for &i in order.iter() {
            lo = lo.min(rows[i][j]);
            hi = hi.max(rows[i][j]);
        }
        if hi - lo > extent {
            axis = j;
            extent = hi - lo;
        }
    }
    let (left, &mut root, right) = order.select_nth_unstable_by(order.len() / 2, |&i, &j| {
        rows[i][axis].total_cmp(&rows[j][axis]).then(i.cmp(&j))
    });
    axes[root] = axis;
    build(rows, left, axes);
    build(rows, right, axes);
}

struct Search<'a> {
    rows: &'a Rows,
    axes: Vec<usize>,
    k: usize,
    // Nonnegative finite squared distances have the same order as their bits.
    best: BinaryHeap<(u64, usize)>,
    remaining: u64,
}
impl Search<'_> {
    fn visit(&mut self, query: usize, order: &[usize]) -> Result<(), String> {
        if order.is_empty() {
            return Ok(());
        }
        if self.remaining == 0 {
            return Err("KNN search budget exceeded. Choose fewer fields or neighbors.".into());
        }
        self.remaining -= 1;
        let mid = order.len() / 2;
        let idx = order[mid];
        let target = &self.rows[query];
        let point = &self.rows[idx];
        if idx != query {
            let d = distance(target, point, &Distance::Euclidean);
            if !d.is_finite() {
                return Err("Pairwise distance overflow. Standardize first.".into());
            }
            let pair = (d.to_bits(), idx);
            if self.best.len() < self.k {
                self.best.push(pair);
            } else if pair < *self.best.peek().unwrap() {
                *self.best.peek_mut().unwrap() = pair;
            }
        }
        let axis = self.axes[idx];
        let diff = target[axis] - point[axis];
        let (near, far) = if diff < 0. {
            (&order[..mid], &order[mid + 1..])
        } else {
            (&order[mid + 1..], &order[..mid])
        };
        self.visit(query, near)?;
        if self.best.len() < self.k || diff * diff <= f64::from_bits(self.best.peek().unwrap().0) {
            self.visit(query, far)?;
        }
        Ok(())
    }
}

pub(super) type Neighbors = Vec<Vec<(usize, f64)>>;

pub(super) fn symmetric(rows: &Rows, o: &Options) -> Result<Neighbors, String> {
    let n = rows.len();
    let mut order: Vec<_> = (0..n).collect();
    let mut search = Search {
        rows,
        axes: vec![0; n],
        k: o.neighbors,
        best: BinaryHeap::with_capacity(o.neighbors),
        remaining: 500_000_000 / rows[0].len() as u64,
    };
    build(rows, &mut order, &mut search.axes);
    let mut pairs = Vec::with_capacity(n * o.neighbors);
    for i in 0..n {
        search.visit(i, &order)?;
        for (_, j) in search.best.drain() {
            pairs.push((i.min(j) as u32, i.max(j) as u32));
        }
    }
    pairs.sort_unstable();
    let mut edges = vec![Vec::new(); n];
    for pair in pairs.chunk_by(|x, y| x == y) {
        if pair.len() == 1 && o.affinity == Affinity::Mutual {
            continue;
        }
        let (i, j) = (pair[0].0 as usize, pair[0].1 as usize);
        let weight = 0.5 * pair.len() as f64;
        edges[i].push((j, weight));
        edges[j].push((i, weight));
    }
    Ok(edges)
}

#[test]
fn ties_and_repeated_points_match_all_pairs() {
    let sample: Rows = (0..85)
        .map(|i| vec![(i % 12) as f64, (i % 6) as f64, 1.])
        .collect();
    for affinity in [Affinity::Mutual, Affinity::Knn] {
        let o = Options {
            affinity,
            neighbors: 11,
            ..Default::default()
        };
        let dense = super::affinity(&sample, &o).unwrap();
        for (row, edges) in dense.iter().zip(symmetric(&sample, &o).unwrap()) {
            let mut weights = vec![0.; sample.len()];
            for (j, w) in edges {
                weights[j] = w;
            }
            assert_eq!(*row, weights);
        }
    }
}
