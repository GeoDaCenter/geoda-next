// Picking uses unrounded rings including holes and narrow slivers.
type Point = [f32; 2];
type Rect = [Point; 2];
pub struct Polygon {
    pub slot: usize,
    pub(crate) brush_center: Option<Point>,
    pub rings: Vec<Vec<Point>>,
    bounds: Rect,
}
impl Polygon {
    pub fn new(slot: usize, rings: Vec<Vec<Point>>) -> Self {
        let mut bounds: Rect = [[1., 1.], [0., 0.]];
        for p in rings.iter().flatten() {
            for i in 0..2 {
                bounds[0][i] = bounds[0][i].min(p[i]);
                bounds[1][i] = bounds[1][i].max(p[i]);
            }
        }
        Self {
            slot,
            brush_center: None,
            rings,
            bounds,
        }
    }
    pub fn intersects(&self, [lo, hi]: Rect) -> bool {
        if (0..2).any(|i| self.bounds[1][i] < lo[i] || self.bounds[0][i] > hi[i]) {
            return false;
        }
        let mut inside = false;
        for edge in self.rings.iter().flat_map(|r| r.windows(2)) {
            let (a, b) = (edge[0], edge[1]);
            // Even-odd fill at one corner, plus segment/box clipping.
            if (a[1] > lo[1]) != (b[1] > lo[1])
                && lo[0] < a[0] + (b[0] - a[0]) * (lo[1] - a[1]) / (b[1] - a[1])
            {
                inside = !inside;
            }
            let (mut start, mut end) = (0f32, 1f32);
            for j in 0..2 {
                let d = b[j] - a[j];
                if d == 0. {
                    if a[j] < lo[j] || a[j] > hi[j] {
                        end = -1.;
                        break;
                    }
                } else {
                    let t = (lo[j] - a[j]) / d;
                    let u = (hi[j] - a[j]) / d;
                    start = start.max(t.min(u));
                    end = end.min(t.max(u));
                }
            }
            if start <= end {
                return true;
            }
        }
        inside
    }
}
#[test]
fn holes_edges_and_crossing_boxes() {
    let square = |a, b| vec![[a, a], [b, a], [b, b], [a, b], [a, a]];
    let p = Polygon::new(1, vec![square(0., 1.), square(0.2, 0.8)]);
    assert!(!p.intersects([[0.3, 0.4], [0.7, 0.5]]));
    assert!(p.intersects([[0.1, 0.4]; 2]));
    assert!(p.intersects([[0.2, 0.4]; 2]));
    assert!(p.intersects([[-1., 0.49], [2., 0.51]]));
}
