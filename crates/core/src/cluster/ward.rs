//! Exact Ward.D2 clustering in linear space. Each pair belongs to the
//! newer endpoint: its heap entry points to the best *older* endpoint.
//! A merge only removes older candidates, so a stale entry is always a
//! lower bound. Re-query only when it reaches the front of the heap.
use super::{index::Tree, squared, Merge, Rows};
use std::{
    cmp::Reverse,
    collections::{BinaryHeap, VecDeque},
};

fn weight(a: usize, b: usize) -> f64 {
    2. * a as f64 * b as f64 / (a + b) as f64
}

struct Clusters {
    centers: Rows,
    sizes: Vec<usize>,
    merges: Vec<Merge>,
}
impl Clusters {
    fn merge(&mut self, a: usize, b: usize, d: f64) -> usize {
        let id = self.centers.len();
        let (p, q) = (self.sizes[a], self.sizes[b]);
        let center = self.centers[a]
            .iter()
            .zip(&self.centers[b])
            .map(|(&x, &y)| {
                if x == y {
                    x
                } else {
                    (x * p as f64 + y * q as f64) / (p + q) as f64
                }
            })
            .collect();
        self.centers.push(center);
        self.sizes.push(p + q);
        self.sizes[a] = 0;
        self.sizes[b] = 0;
        self.merges.push((a, b, d));
        id
    }

    // Many identical observations would all point to the same oldest
    // row. Process zero costs in global ID order without repeated queries.
    fn coalesce(&mut self) -> Vec<usize> {
        let mut order: Vec<_> = (0..self.centers.len()).collect();
        order.sort_unstable_by(|&a, &b| {
            self.centers[a]
                .partial_cmp(&self.centers[b])
                .unwrap()
                .then(a.cmp(&b))
        });
        let mut active = Vec::new();
        let mut queue = BinaryHeap::new();
        let mut ties = Vec::new();
        for group in order.chunk_by(|&a, &b| self.centers[a] == self.centers[b]) {
            if group.len() == 1 {
                active.push(group[0]);
            } else {
                queue.push(Reverse((group[0], ties.len())));
                ties.push(VecDeque::from(group.to_vec()));
            }
        }
        while let Some(Reverse((_, i))) = queue.pop() {
            let group = &mut ties[i];
            let a = group.pop_front().unwrap();
            let b = group.pop_front().unwrap();
            let id = self.merge(a, b, 0.);
            if group.is_empty() {
                active.push(id);
            } else {
                queue.push(Reverse((group[0], i)));
                group.push_back(id);
            }
        }
        active
    }

    fn nearest(&self, t: &Tree, b: usize) -> Option<Reverse<(u64, usize, usize)>> {
        let mut best = (u64::MAX, usize::MAX);
        self.search(t, 1, b, &mut best);
        (best.1 != usize::MAX).then_some(Reverse((best.0, best.1, b)))
    }

    fn search(&self, t: &Tree, node: usize, b: usize, best: &mut (u64, usize)) {
        let q = &self.centers[b];
        let size = self.sizes[b];
        if node >= t.leaves {
            for &a in &t.order[t.nodes[node].ids.clone()] {
                if a < b && self.sizes[a] > 0 {
                    let d = weight(size, self.sizes[a]) * squared(q, &self.centers[a]);
                    *best = (*best).min((d.to_bits(), a));
                }
            }
            return;
        }
        let lower = |idx: usize| {
            let child = &t.nodes[idx];
            if child.min_id >= b {
                return (u64::MAX, usize::MAX);
            }
            // Both the distance to this box and the mass of its lightest
            // member bound the cost from below (monotone in both inputs).
            let d: f64 = child
                .bounds
                .iter()
                .zip(q)
                .map(|(&(lo, hi), &x)| (x - x.clamp(lo, hi)).powi(2))
                .sum();
            ((weight(size, child.min_size) * d).to_bits(), child.min_id)
        };
        let (mut a, mut bnd) = (
            (lower(2 * node), 2 * node),
            (lower(2 * node + 1), 2 * node + 1),
        );
        if bnd < a {
            std::mem::swap(&mut a, &mut bnd);
        }
        for (bound, i) in [a, bnd] {
            if bound < *best {
                self.search(t, i, b, best);
            }
        }
    }

    fn index(&self, active: Vec<usize>, positions: &mut [(usize, usize)]) -> Tree {
        let t = Tree::new(active, &self.centers, &self.sizes);
        for (leaf, node) in t.nodes.iter().enumerate().skip(t.leaves) {
            for slot in node.ids.clone() {
                positions[t.order[slot]] = (slot, leaf);
            }
        }
        t
    }
}

pub(super) fn ward(rows: &Rows, k: usize) -> (Vec<usize>, Vec<Merge>) {
    let n = rows.len();
    let mut c = Clusters {
        centers: rows.clone(),
        sizes: vec![1; n],
        merges: Vec::with_capacity(n - 1),
    };
    let active = c.coalesce();
    let mut positions = vec![(0, 0); 2 * n];
    let mut tree = c.index(active, &mut positions);
    let mut heap: BinaryHeap<_> = tree
        .order
        .iter()
        .filter_map(|&b| c.nearest(&tree, b))
        .collect();
    while let Some(Reverse((bits, a, b))) = heap.pop() {
        if c.sizes[b] == 0 {
            continue;
        }
        if c.sizes[a] == 0 {
            if let Some(entry) = c.nearest(&tree, b) {
                heap.push(entry);
            }
            continue;
        }
        let id = c.merge(a, b, f64::from_bits(bits));
        positions[id] = positions[b];
        tree.order[positions[b].0] = id;
        if 2 * (n - c.merges.len()) < tree.order.len() {
            let active = tree.order.into_iter().filter(|&i| c.sizes[i] > 0).collect();
            tree = c.index(active, &mut positions);
        } else {
            tree.update(positions[a].1, &c.centers, &c.sizes);
            if positions[a].1 != positions[b].1 {
                tree.update(positions[b].1, &c.centers, &c.sizes);
            }
        }
        if let Some(entry) = c.nearest(&tree, id) {
            heap.push(entry);
        }
    }
    // Trace the cut from parents to children once, without relabeling
    // every observation on every merge.
    let mut labels: Vec<_> = (0..2 * n).collect();
    for (i, &(a, b, _)) in c.merges[..n - k].iter().enumerate().rev() {
        labels[a] = labels[n + i];
        labels[b] = labels[n + i];
    }
    labels.truncate(n);
    (labels, c.merges)
}

#[cfg(test)]
mod tests {
    use super::*;

    // Scan *every* active pair at every step. This intentionally slow
    // oracle validates lazy invalidation, reindexing and equal-cost order.
    #[test]
    fn full_tree_matches_exhaustive_search() {
        for dimensions in [1, 2, 7] {
            let rows: Rows = (0..97)
                .map(|i| {
                    (0..dimensions)
                        .map(|j| ((i * (i + 11 * j + 3)) % (19 + j)) as f64)
                        .collect()
                })
                .collect();
            let n = rows.len();
            let (_, merges) = ward(&rows, 3);
            let mut c = Clusters {
                centers: rows,
                sizes: vec![1; n],
                merges: vec![],
            };
            assert_eq!(merges.len(), n - 1);
            for edge in merges {
                let mut best = (u64::MAX, 0, 0);
                for (b, &q) in c.sizes.iter().enumerate() {
                    if q == 0 {
                        continue;
                    }
                    for (a, &p) in c.sizes[..b].iter().enumerate() {
                        if p > 0 {
                            let d = weight(p, q) * squared(&c.centers[a], &c.centers[b]);
                            best = best.min((d.to_bits(), a, b));
                        }
                    }
                }
                assert_eq!((edge.2.to_bits(), edge.0, edge.1), best);
                c.merge(edge.0, edge.1, edge.2);
            }
        }
    }
}
