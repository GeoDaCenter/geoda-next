//! Optional GeoDa 1.x VP-tree search. Unlike the default kd-tree search,
//! GeoDa asks for k + 1 sorted items and discards item zero, even when a
//! different observation tied with the query at zero. The heap traversal
//! and pivot order therefore affect the similarity matrix for tied data.
use super::{distance, Random};
type Item = (usize, f64);

// Determine a median in place. Match the median-of-three and narrow-range
// selection order used for DataPoint by the macOS C++ implementation.
fn partition(mut rows: &mut [usize], mut want: usize, dist: &[f64]) {
    loop {
        let n = rows.len();
        if n <= 7 {
            if n <= 3 {
                rows.sort_by(|&a, &b| dist[a].total_cmp(&dist[b]));
            } else {
                for i in 0..n - 1 {
                    let j = (i..n)
                        .min_by(|&a, &b| dist[rows[a]].total_cmp(&dist[rows[b]]))
                        .unwrap();
                    rows.swap(i, j);
                }
            }
            return;
        }
        let mut mid = n / 2;
        let mut moved = false;
        for (i, j) in [(0, mid), (mid, n - 1), (0, mid)] {
            if dist[rows[i]] > dist[rows[j]] {
                rows.swap(i, j);
                moved = true;
            }
        }
        let pivot = dist[rows[mid]];
        let mut high = n - 1;
        if dist[rows[0]] == pivot {
            if let Some(k) = (1..n - 1).rev().find(|&i| dist[rows[i]] < pivot) {
                rows.swap(0, k);
                high = k;
                moved = true;
            } else {
                // No item below the pivot. Partition all equals to the left.
                let mut i = 1;
                loop {
                    while i < n && dist[rows[i]] == pivot {
                        i += 1;
                    }
                    while high > 0 && dist[rows[high]] > pivot {
                        high -= 1;
                    }
                    if i >= high {
                        break;
                    }
                    rows.swap(i, high);
                    i += 1;
                    high -= 1;
                }
                if want < i {
                    return;
                }
                rows = &mut rows[i..];
                want -= i;
                continue;
            }
        }
        let mut i = 1;
        while i < high {
            while i < n && dist[rows[i]] < pivot {
                i += 1;
            }
            high -= 1;
            while high > 0 && dist[rows[high]] >= pivot {
                high -= 1;
            }
            if i >= high {
                break;
            }
            rows.swap(i, high);
            moved = true;
            if i == mid {
                mid = high;
            }
            i += 1;
        }
        if dist[rows[i]] > pivot {
            rows.swap(i, mid);
            moved = true;
        }
        if want == i {
            return;
        }
        if want < i {
            rows = &mut rows[..i];
        } else {
            rows = &mut rows[i + 1..];
            want -= i + 1;
        }
        if !moved && rows.windows(2).all(|w| dist[w[0]] <= dist[w[1]]) {
            return;
        }
    }
}

fn lift(heap: &mut [Item], mut i: usize) {
    while i > 0 {
        let parent = (i - 1) / 2;
        if heap[i].1 <= heap[parent].1 {
            break;
        }
        heap.swap(i, parent);
        i = parent;
    }
}
fn remove(heap: &mut Vec<Item>) -> Item {
    let n = heap.len();
    let top = heap[0];
    let mut i = 0;
    while i * 2 + 1 < n {
        let j = i * 2 + 1;
        let child = if j + 1 < n && heap[j].1 < heap[j + 1].1 {
            j + 1
        } else {
            j
        };
        heap[i] = heap[child];
        i = child;
    }
    let last = heap.pop().unwrap();
    if i < heap.len() {
        heap[i] = last;
        lift(heap, i);
    }
    top
}

pub(super) struct Index<'a> {
    data: &'a [Vec<f64>],
    order: Vec<usize>,
    threshold: Vec<f64>,
}
impl<'a> Index<'a> {
    pub(super) fn new(data: &'a [Vec<f64>], seed: u32) -> Self {
        let n = data.len();
        let mut index = Self {
            data,
            order: (0..n).collect(),
            threshold: vec![0.; n],
        };
        let mut scratch = vec![0.; n];
        index.build(&mut Random(seed as u64), 0, n, &mut scratch);
        index
    }
    fn build(&mut self, rng: &mut Random, start: usize, end: usize, dist: &mut [f64]) {
        if end - start <= 1 {
            return;
        }
        rng.draw();
        let pivot = start + (rng.0 as f64 / 2147483647. * (end - start - 1) as f64) as usize;
        self.order.swap(start, pivot);
        let center = &self.data[self.order[start]];
        for &id in &self.order[start + 1..end] {
            dist[id] = distance(center, &self.data[id]).sqrt();
        }
        let m = (start + end) / 2;
        partition(&mut self.order[start + 1..end], m - start - 1, dist);
        self.threshold[start] = dist[self.order[m]];
        self.build(rng, start + 1, m, dist);
        self.build(rng, m, end, dist);
    }
    fn search(&self, query: usize, k: usize, start: usize, end: usize, heap: &mut Vec<Item>) {
        if start == end {
            return;
        }
        let node = self.order[start];
        let d = distance(&self.data[query], &self.data[node]).sqrt();
        if heap.len() < k || d < heap[0].1 {
            if heap.len() == k {
                remove(heap);
            }
            heap.push((node, d));
            let last = heap.len() - 1;
            lift(heap, last);
        }
        if end - start == 1 {
            return;
        }
        let mid = (start + end) / 2;
        let radius = self.threshold[start];
        let inner = d < radius;
        let (first, second) = if inner {
            ((start + 1, mid), (mid, end))
        } else {
            ((mid, end), (start + 1, mid))
        };
        self.search(query, k, first.0, first.1, heap);
        if heap.len() < k
            || if inner {
                d + heap[0].1 >= radius
            } else {
                d - heap[0].1 <= radius
            }
        {
            self.search(query, k, second.0, second.1, heap);
        }
    }
    pub(super) fn nearest(&self, query: usize, k: usize) -> Vec<Item> {
        let mut heap = Vec::with_capacity(k + 1);
        self.search(query, k + 1, 0, self.data.len(), &mut heap);
        let mut out = Vec::with_capacity(k);
        while heap.len() > 1 {
            out.push(remove(&mut heap));
        }
        out.reverse();
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // GeoDa drops the first item at zero distance, even when its id differs
    // from the focal id. Compare distances, not a made-up order among ties.
    #[test]
    fn tied_points_still_return_the_right_distances() {
        for n in [2, 3, 7, 8, 21, 64, 131] {
            for period in [1, 3, 8, n] {
                let data = (0..n)
                    .map(|i| {
                        let v = (i % period) as f64;
                        vec![v, (v * v) % 17., (v + 2.) % 5.]
                    })
                    .collect::<Vec<_>>();
                for seed in [1, 42, 12345] {
                    let index = Index::new(&data, seed);
                    for i in 0..n {
                        let mut all = data
                            .iter()
                            .map(|row| distance(row, &data[i]).sqrt())
                            .collect::<Vec<_>>();
                        all.sort_by(f64::total_cmp);
                        for k in [1, n / 2, n - 1] {
                            let hits = index.nearest(i, k);
                            assert_eq!(hits.len(), k);
                            let mut seen = vec![false; n];
                            for (rank, (id, d)) in hits.into_iter().enumerate() {
                                assert!(!seen[id]);
                                seen[id] = true;
                                assert_eq!(d, all[rank + 1]);
                                assert_eq!(d, distance(&data[i], &data[id]).sqrt());
                                if period == n {
                                    assert_ne!(i, id);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
