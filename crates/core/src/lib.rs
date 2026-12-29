//! Numeric operations in project row order. No UI or platform dependencies.

// Layers, tables and project state.
pub mod csv;
pub mod dataset;
pub mod layer_associations;
pub mod model;
pub mod project;
pub mod shapefile;
pub mod table;
pub mod time_groups;
#[cfg(target_arch = "wasm32")]
mod workspace;

pub use table::View as TableView;

// Map display and interaction.
pub mod brushing;
pub mod classification_profiles;
pub mod map_navigation;
pub mod neighbor_highlight;
pub mod polygon;
pub mod projection;
pub mod selection;
pub mod theme;
pub mod tiles;

// Spatial weights and neighborhood calculations.
pub mod connectivity;
pub mod distance_search;
pub mod gal;
pub mod spatial_calculations;
pub mod weights;
pub mod weights_manager;

// Exploratory analysis and spatial statistics.
pub mod analysis;
mod distance_pairs;
pub mod distributions;
pub mod global_moran;
mod legacy_tie_order;
mod lesson_spatial;
pub mod lisa;
pub mod lowess;
mod mean_comparison;
pub mod moran_variables;
mod multivariate_plots;
pub mod ols;
pub mod regression;
mod scatter_matrix;
mod scatter_plot;
pub mod spatial;
pub mod study;

// Clustering and dimension reduction.
mod azp;
pub mod cluster;
mod lesson_cluster;
mod spectral;
mod tsne;

// Compatibility for consumers of the original public module paths.
#[doc(hidden)]
pub use self::{
    brushing as brush17,
    classification_profiles as category18,
    distance_search as distance22,
    distributions as distribution19,
    global_moran as moran23,
    layer_associations as association18,
    map_navigation as navigate33,
    moran_variables as moran24,
    neighbor_highlight as neighbors32,
    spatial_calculations as advanced22,
    time_groups as time20,
    weights_manager as weights22,
};
#[doc(hidden)]
pub use lisa::{
    actions as lisa26, local_statistics as lisa27, neighbor_match as lisa28, join_counts as lisa29,
};

#[derive(Default)]
struct Moments {
    n: usize,
    x: f64,
    y: f64,
    xx: f64,
    xy: f64,
}
impl Moments {
    fn add(&mut self, x: f64, y: f64) {
        self.n += 1;
        let dx = x - self.x;
        self.x += dx / self.n as f64;
        self.y += (y - self.y) / self.n as f64;
        self.xx += dx * (x - self.x);
        self.xy += dx * (y - self.y);
    }
    fn line(&self) -> [f64; 2] {
        if self.xx <= 0.0 {
            return [f64::NAN; 2];
        }
        let slope = self.xy / self.xx;
        [slope, self.y - slope * self.x]
    }
}

// The standalone JS plot adapter accepts caller-written inputs. The
// workspace always holds immutable, reference-counted Arrow buffers.
enum Axis {
    Input(Vec<f64>),
    Shared(arrow_buffer::ScalarBuffer<f64>),
}
impl std::ops::Deref for Axis {
    type Target = [f64];
    fn deref(&self) -> &Self::Target {
        match self {
            Self::Input(v) => v,
            Self::Shared(v) => v,
        }
    }
}

impl Default for Axis {
    fn default() -> Self {
        Self::Input(Vec::new())
    }
}

#[cfg(any(test, target_arch = "wasm32"))]
impl Axis {
    fn input(&mut self) -> &mut [f64] {
        match self {
            Self::Input(v) => v,
            Self::Shared(_) => unreachable!("Only the standalone adapter writes axis values"),
        }
    }
}

#[derive(Default)]
pub struct Plot {
    x: Axis,
    y: Axis,
    mask: Vec<u8>,
    // Stable between axis changes. u32::MAX represents an undefined X.
    bins: Vec<u32>,
    total: Vec<u32>,
    selected: Vec<u32>,
    // X extent, Y extent, then slope/intercept for all, selected, remaining.
    stats: [f64; 10],
}

fn extent(column: &[f64]) -> [f64; 2] {
    let (lo, hi) = column
        .iter()
        .copied()
        .filter(|x| x.is_finite())
        .fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), v| {
            (a.min(v), b.max(v))
        });
    if lo > hi {
        [0., 1.]
    } else if lo == hi {
        [lo - 0.5, hi + 0.5]
    } else {
        [lo, hi]
    }
}

impl Plot {
    pub fn new(x: Vec<f64>, y: Vec<f64>, bins: usize) -> Self {
        Self::from_axes(Axis::Input(x), Axis::Input(y), bins)
    }

    fn from_dataset(ds: &dataset::Dataset, x: &str, y: &str, bins: usize) -> Result<Self, String> {
        let shared = |name| {
            ds.numeric_buffer(name)
                .map(Axis::Shared)
                .ok_or("Expected a numeric axis")
        };
        Ok(Self::from_axes(shared(x)?, shared(y)?, bins))
    }

    fn from_axes(x: Axis, y: Axis, bins: usize) -> Self {
        assert!(bins > 0 && bins <= u32::MAX as usize && x.len() == y.len());
        let mut p = Self {
            mask: vec![0; x.len()],
            bins: vec![u32::MAX; x.len()],
            x,
            y,
            total: vec![0; bins],
            selected: vec![0; bins],
            stats: [0.; 10],
        };
        p.initialize();
        p
    }
    fn initialize(&mut self) {
        self.stats[..2].copy_from_slice(&extent(&self.x));
        self.stats[2..4].copy_from_slice(&extent(&self.y));
        self.total.fill(0);
        let mut all = Moments::default();
        for (i, &x) in self.x.iter().enumerate() {
            self.bins[i] = u32::MAX;
            if let Some(bin) = self.bin(x) {
                self.bins[i] = bin as u32;
                self.total[bin] += 1;
                if self.y[i].is_finite() {
                    all.add(x, self.y[i]);
                }
            }
        }
        self.stats[4..6].copy_from_slice(&all.line());
        self.refresh();
    }
    fn bin(&self, x: f64) -> Option<usize> {
        if !x.is_finite() {
            return None;
        }
        let t = (x - self.stats[0]) / (self.stats[1] - self.stats[0]);
        Some(((t * self.total.len() as f64) as usize).min(self.total.len() - 1))
    }
    pub fn row_bin(&self, row: usize) -> Option<usize> {
        let bin = self.bins[row];
        (bin != u32::MAX).then_some(bin as usize)
    }
    pub fn normalized(&self, row: usize) -> [f32; 2] {
        let s = &self.stats;
        [
            ((self.x[row] - s[0]) / (s[1] - s[0])) as f32,
            ((s[3] - self.y[row]) / (s[3] - s[2])) as f32,
        ]
    }
    pub fn refresh(&mut self) {
        // Recompute each subset in source order. The all-rows fit and bin
        // membership depend only on the two immutable columns.
        let mut fits = [Moments::default(), Moments::default()];
        self.selected.fill(0);
        for i in 0..self.x.len() {
            let (x, y) = (self.x[i], self.y[i]);
            let Some(bin) = self.row_bin(i) else { continue };
            let chosen = self.mask[i] != 0;
            self.selected[bin] += chosen as u32;
            if !y.is_finite() {
                continue;
            }
            fits[(!chosen) as usize].add(x, y);
        }
        for (pair, fit) in self.stats[6..].chunks_mut(2).zip(fits) {
            pair.copy_from_slice(&fit.line());
        }
    }
    pub fn brush(&mut self, bounds: [f64; 4], bins: bool, append: bool, click: bool) {
        let [left, right, bottom, top] = bounds;
        let clear_bin = bins
            && click
            && left == right
            && self.total.get(left as usize) == self.selected.get(left as usize);
        for i in 0..self.x.len() {
            let (x, y) = (self.x[i], self.y[i]);
            let hit = if bins {
                self.row_bin(i)
                    .is_some_and(|b| left <= b as f64 && b as f64 <= right)
            } else {
                left <= x && x <= right && bottom <= y && y <= top
            };
            if hit {
                self.mask[i] = if bins {
                    (!clear_bin) as u8
                } else if click {
                    1 - self.mask[i]
                } else {
                    1
                };
            } else if !append {
                self.mask[i] = 0;
            }
        }
        self.refresh();
    }
    pub fn counts(&self) -> (&[u32], &[u32]) {
        (&self.total, &self.selected)
    }
    /// Recompute statistics after a screen-space brush in project row order.
    pub fn set_selection(&mut self, bits: &[u8]) {
        self.mask.copy_from_slice(bits);
        self.refresh();
    }
    pub fn selection(&self) -> &[u8] {
        &self.mask
    }
    pub fn statistics(&self) -> &[f64] {
        &self.stats
    }
}

// One instance per dataset. JS writes only X, Y and mask. No allocator
// crossings or raw pointer arguments supplied by the host.
#[cfg(target_arch = "wasm32")]
mod wasm {
    use super::*;
    use std::cell::RefCell;
    thread_local! { static PLOT: RefCell<Plot> = RefCell::default(); }
    #[no_mangle]
    pub extern "C" fn allocate(n: usize, bins: usize) {
        PLOT.with(|p| *p.borrow_mut() = Plot::new(vec![0.; n], vec![0.; n], bins));
    }
    #[no_mangle]
    pub extern "C" fn offset(column: u32) -> usize {
        PLOT.with(|p| {
            let mut p = p.borrow_mut();
            match column {
                0 => p.x.input().as_mut_ptr() as usize,
                1 => p.y.input().as_mut_ptr() as usize,
                2 => p.mask.as_mut_ptr() as usize,
                3 => p.total.as_mut_ptr() as usize,
                4 => p.selected.as_mut_ptr() as usize,
                5 => p.stats.as_mut_ptr() as usize,
                _ => unreachable!(),
            }
        })
    }
    #[no_mangle]
    pub extern "C" fn initialize() {
        PLOT.with(|p| p.borrow_mut().initialize());
    }
    #[no_mangle]
    pub extern "C" fn refresh() {
        PLOT.with(|p| p.borrow_mut().refresh());
    }
    #[no_mangle]
    pub extern "C" fn brush(l: f64, r: f64, b: f64, t: f64, bins: bool, append: bool, click: bool) {
        PLOT.with(|p| p.borrow_mut().brush([l, r, b, t], bins, append, click));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cached_geometry_obeys_axis_changes_and_all_masks() {
        let mut p = Plot::new(vec![0.; 6], vec![1.; 6], 3);
        // The Wasm host writes into the allocated columns before initialize.
        p.x.input().copy_from_slice(&[f64::NAN, 0., 1., 2., 3., 4.]);
        p.y.input()
            .copy_from_slice(&[8., 4., 7., f64::NAN, 11., 13.]);
        p.initialize();
        for bits in 0..64 {
            let mask: Vec<_> = (0..6).map(|i| (bits >> i) & 1).collect();
            p.set_selection(&mask);
            let mut expected = [0; 3];
            let mut fits = [Moments::default(), Moments::default(), Moments::default()];
            for (i, &b) in mask.iter().enumerate() {
                let (x, y) = (p.x[i], p.y[i]);
                if let Some(bin) = p.bin(x) {
                    expected[bin] += b as u32;
                    if y.is_finite() {
                        fits[0].add(x, y);
                        fits[2 - b as usize].add(x, y);
                    }
                }
            }
            assert_eq!(p.counts().1, expected);
            for (pair, fit) in p.stats[4..].chunks(2).zip(fits) {
                for (&actual, want) in pair.iter().zip(fit.line()) {
                    assert_eq!(actual.to_bits(), want.to_bits());
                }
            }
        }
    }

    #[test]
    fn missing_and_edges() {
        let mut p = Plot::new(vec![0., 1., 2., f64::NAN], vec![1., f64::NAN, 5., 7.], 2);
        assert_eq!(p.counts().0, [1, 2]);
        assert_eq!(&p.statistics()[4..6], [2., 1.]);
        p.brush([1., 1., 0., 0.], true, false, true);
        assert_eq!(p.selection(), [0, 1, 1, 0]);
        assert_eq!(p.counts().1, [0, 2]);
        p.brush([1., 1., 0., 0.], true, false, true);
        assert_eq!(p.selection(), [0, 0, 0, 0]);
    }
    #[test]
    fn coincident_points_and_degenerate_fit() {
        let mut p = Plot::new(vec![1.; 3], vec![3., 3., 5.], 3);
        p.brush([1., 1., 3., 3.], false, false, false);
        assert_eq!(p.selection(), [1, 1, 0]);
        assert!(p.statistics()[6].is_nan());
        p.brush([1., 1., 5., 5.], false, true, false);
        assert_eq!(p.selection(), [1, 1, 1]);
    }
}
