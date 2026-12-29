//! Local indicators of spatial association (LISA).
//!
//! Use [`analyze`] for the linked Moran scatter plot and maps. The weights
//! manager sends interactive analysis and selection requests to [`actions::run`].
//! Saved projects use stable method names such as `lisa26` for local Moran's I.
//!
//! The numerical routines preserve dataset row order. Reordering neighbors or
//! changing the order of floating-point operations can change permutation ties.

pub mod actions;
mod clusters;
pub mod join_counts;
pub mod local_statistics;
mod moran;
pub mod neighbor_match;
mod permutations;

pub(crate) use moran::quadrant;
pub use moran::{analyze, analyze_with_progress, Analysis};
pub(crate) use permutations::{pseudo_p, Randik};
