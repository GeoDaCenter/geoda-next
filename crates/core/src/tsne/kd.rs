//! Exact median kd-tree for t-SNE similarities and projected 5-neighbor recall.
//! The index uses one row number per observation. No pair matrix is stored.
use std::collections::BinaryHeap;

pub(super) struct Index<'a, T> {
    data: &'a [T],
    order: Vec<usize>,
}

impl<'a, T: AsRef<[f64]>> Index<'a, T> {
    pub(super) fn new(data: &'a [T]) -> Self {
        let mut order: Vec<usize> = (0..data.len()).collect();
        Self::split(data, &mut order, 0);
        Self { data, order }
    }
    fn split(data: &[T], order: &mut [usize], axis: usize) {
        if order.len() < 2 {
            return;
        }
        let (left, _, right) = order.select_nth_unstable_by(order.len() / 2, |&i, &j| {
            data[i].as_ref()[axis]
                .total_cmp(&data[j].as_ref()[axis])
                .then(i.cmp(&j))
        });
        let next = (axis + 1) % data[0].as_ref().len();
        Self::split(data, left, next);
        Self::split(data, right, next);
    }
    pub(super) fn nearest(&self, i: usize, k: usize) -> Vec<(usize, f64)> {
        let mut heap = BinaryHeap::with_capacity(k + 1);
        self.query(i, k, 0, &self.order, &mut heap);
        heap.into_sorted_vec()
            .into_iter()
            .map(|(d, j)| (j, f64::from_bits(d)))
            .collect()
    }
    fn query(
        &self,
        i: usize,
        k: usize,
        axis: usize,
        order: &[usize],
        heap: &mut BinaryHeap<(u64, usize)>,
    ) {
        if order.is_empty() {
            return;
        }
        let (left, rest) = order.split_at(order.len() / 2);
        let j = rest[0];
        let right = &rest[1..];
        let a = self.data[i].as_ref();
        let b = self.data[j].as_ref();
        if i != j {
            // Non-negative IEEE distances sort by their bit representation.
            // Compare the square roots to keep tie breaking consistent.
            let pair = (super::distance(a, b).sqrt().to_bits(), j);
            if heap.len() < k {
                heap.push(pair);
            } else if pair < *heap.peek().unwrap() {
                *heap.peek_mut().unwrap() = pair;
            }
        }
        let delta = a[axis] - b[axis];
        let (near, far) = if delta > 0. {
            (right, left)
        } else {
            (left, right)
        };
        let next = (axis + 1) % a.len();
        self.query(i, k, next, near, heap);
        if heap.len() < k || (delta * delta).sqrt().to_bits() <= heap.peek().unwrap().0 {
            self.query(i, k, next, far, heap);
        }
    }
}
