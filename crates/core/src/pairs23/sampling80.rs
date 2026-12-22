//! Classic MakeCorrRandSamp samples ordered pairs with replacement via
//! floor(U * (n-1)), excluding row n-1 and permitting self-pairs.
//! Default correlograms instead sample unique unordered pairs.
pub(super) use geoda_statistics::classic::LegacyDraws;
