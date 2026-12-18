//! Balanced median splits over the longest side. Ward replaces or deletes
//! leaves; bounds then come from the live children, never the old split plane.
use super::Rows;
use std::ops::Range;

#[derive(Default)]
pub(super) struct Node {
    pub ids: Range<usize>,
    pub bounds: Vec<(f64, f64)>,
    pub min_id: usize,
    pub min_size: usize,
}

pub(super) struct Tree {
    pub order: Vec<usize>,
    pub nodes: Vec<Node>,
    pub leaves: usize,
}

impl Tree {
    pub fn new(mut ids: Vec<usize>, rows: &Rows, sizes: &[usize]) -> Self {
        let leaves = (ids.len().next_power_of_two() / 16).max(1);
        let mut nodes: Vec<Node> = (0..2 * leaves).map(|_| Node::default()).collect();
        nodes[1].ids = 0..ids.len();
        for i in 1..leaves * 2 {
            let range = nodes[i].ids.clone();
            let active = &mut ids[range.clone()];
            nodes[i].bounds = vec![(0., 0.); rows[0].len()];
            nodes[i].scan(active, rows, sizes);
            if i < leaves {
                let axis = nodes[i]
                    .bounds
                    .iter()
                    .enumerate()
                    .max_by(|(_, a), (_, b)| (a.1 - a.0).total_cmp(&(b.1 - b.0)))
                    .unwrap()
                    .0;
                active.select_nth_unstable_by(active.len() / 2, |&a, &b| {
                    rows[a][axis].total_cmp(&rows[b][axis]).then(a.cmp(&b))
                });
                let mid = range.start + active.len() / 2;
                nodes[i * 2].ids = range.start..mid;
                nodes[i * 2 + 1].ids = mid..range.end;
            } else {
                // Selection only specifies the pivot. Fix leaf summation
                // order across native and Wasm partition implementations.
                active.sort_unstable();
            }
        }
        Self {
            order: ids,
            nodes,
            leaves,
        }
    }

    pub fn update(&mut self, mut i: usize, rows: &Rows, sizes: &[usize]) {
        let leaf = &mut self.nodes[i];
        leaf.scan(&self.order[leaf.ids.clone()], rows, sizes);
        while i > 1 {
            i /= 2;
            let (upper, children) = self.nodes.split_at_mut(2 * i);
            let (a, b) = (&children[0], &children[1]);
            let parent = &mut upper[i];
            parent.min_size = a.min_size.min(b.min_size);
            parent.min_id = a.min_id.min(b.min_id);
            for ((lo, hi), (&(x, y), &(z, w))) in
                parent.bounds.iter_mut().zip(a.bounds.iter().zip(&b.bounds))
            {
                *lo = x.min(z);
                *hi = y.max(w);
            }
        }
    }
}
impl Node {
    fn scan(&mut self, ids: &[usize], rows: &Rows, sizes: &[usize]) {
        self.min_id = usize::MAX;
        self.min_size = usize::MAX;
        self.bounds.fill((f64::INFINITY, f64::NEG_INFINITY));
        for &id in ids {
            if !sizes.is_empty() {
                if sizes[id] == 0 {
                    continue;
                }
                self.min_size = self.min_size.min(sizes[id]);
            }
            self.min_id = self.min_id.min(id);
            for ((lo, hi), &x) in self.bounds.iter_mut().zip(&rows[id]) {
                *lo = lo.min(x);
                *hi = hi.max(x);
            }
        }
    }
}
