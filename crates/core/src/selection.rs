//! The dataset owns one store. Inputs are immutable row slots, never sorted
//! positions. The host resolves keys and checks the gesture owner and epoch.
mod filter;
use std::{collections::VecDeque, fmt};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[derive(serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Replace,
    Add,
    Subtract,
    Toggle,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum SelectionError {
    StaleRevision,
    InvalidRow,
    Busy,
    NoGesture,
    NothingToUndo,
}

impl fmt::Display for SelectionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{self:?}")
    }
}
impl std::error::Error for SelectionError {}

type Outcome = Result<(), SelectionError>;
const HISTORY_LIMIT: usize = 32;

#[derive(serde::Deserialize)]
pub struct Brush {
    owner: u64,
    phase: String,
    base: String,
    mode: String,
    slots: Vec<usize>,
}

struct Gesture {
    owner: Option<u64>,
    mode: Mode,
    initial: Vec<u8>,
}

/// The live mask uses one byte per row for Plot and GPU staging. Undo
/// snapshots are packed low bit first, with zeros in unused tail bits.
pub struct SelectionStore {
    bits: Vec<u8>,
    count: usize,
    revision: u64,
    gesture: Option<Gesture>,
    history: VecDeque<Vec<u8>>,
}

impl SelectionStore {
    pub fn new(len: usize) -> Self {
        Self {
            bits: vec![0; len],
            count: 0,
            revision: 0,
            gesture: None,
            history: VecDeque::new(),
        }
    }

    pub fn bits(&self) -> &[u8] {
        &self.bits
    }

    pub fn count(&self) -> usize {
        self.count
    }

    pub fn revision(&self) -> u64 {
        self.revision
    }

    pub fn is_active(&self) -> bool {
        self.gesture.is_some()
    }

    pub fn can_undo(&self) -> bool {
        !self.is_active() && !self.history.is_empty()
    }

    fn check(&self, base: u64) -> Outcome {
        if self.is_active() {
            Err(SelectionError::Busy)
        } else if self.revision != base {
            Err(SelectionError::StaleRevision)
        } else {
            Ok(())
        }
    }

    fn remember(&mut self, before: &[u8]) {
        if self.history.len() == HISTORY_LIMIT {
            self.history.pop_front();
        }
        let packed = before
            .chunks(8)
            .map(|byte| {
                byte.iter()
                    .enumerate()
                    .fold(0, |mask, (i, value)| mask | (*value << i))
            })
            .collect();
        self.history.push_back(packed);
    }

    // Repeated hits refer to the initial value so toggle is idempotent
    // within one hit set, including multi-part geometries.
    fn hit(initial: &[u8], mode: Mode, indices: &[usize]) -> Result<Vec<u8>, SelectionError> {
        let mut next = if mode == Mode::Replace {
            vec![0; initial.len()]
        } else {
            initial.to_vec()
        };
        for &i in indices {
            let value = next.get_mut(i).ok_or(SelectionError::InvalidRow)?;
            *value = match mode {
                Mode::Replace | Mode::Add => 1,
                Mode::Subtract => 0,
                Mode::Toggle => initial[i] ^ 1,
            };
        }
        Ok(next)
    }

    fn publish(&mut self, next: Vec<u8>, commit: bool) {
        if self.bits == next {
            return;
        }
        self.count = next.iter().map(|&b| b as usize).sum();
        self.revision += 1;
        let before = std::mem::replace(&mut self.bits, next);
        if commit {
            self.remember(&before);
        }
    }

    pub fn apply(&mut self, base: u64, mode: Mode, indices: &[usize]) -> Outcome {
        self.check(base)?;
        let next = Self::hit(&self.bits, mode, indices)?;
        self.publish(next, true);
        Ok(())
    }

    /// Replay only a committed snapshot into a fresh row domain. The
    /// checkpoint is the starting state, not an undoable brush.
    pub fn restore(&mut self, slots: &[usize]) -> Outcome {
        self.check(0)?;
        if slots.windows(2).any(|p| p[0] >= p[1]) {
            return Err(SelectionError::InvalidRow);
        }
        self.publish(Self::hit(&self.bits, Mode::Replace, slots)?, false);
        Ok(())
    }

    pub fn clear(&mut self, base: u64) -> Outcome {
        self.apply(base, Mode::Replace, &[])
    }

    pub fn invert(&mut self, base: u64) -> Outcome {
        self.check(base)?;
        let next = self.bits.iter().map(|v| v ^ 1).collect();
        self.publish(next, true);
        Ok(())
    }

    pub fn undo(&mut self, base: u64) -> Outcome {
        self.check(base)?;
        let packed = self
            .history
            .pop_back()
            .ok_or(SelectionError::NothingToUndo)?;
        let next = (0..self.bits.len())
            .map(|i| (packed[i / 8] >> (i % 8)) & 1)
            .collect();
        self.publish(next, false);
        Ok(())
    }

    // A preview belongs to exactly one plot, survives intermediate revisions,
    // and is either committed once or rolled back on closing its window.
    pub fn brush(&mut self, b: Brush) -> Result<(), String> {
        let slots = &b.slots;
        if slots.len() > self.bits.len() || slots.iter().any(|&i| i >= self.bits.len()) {
            return Err("Invalid brush slots".into());
        }
        let mode = match b.mode.as_str() {
            "replace" => Mode::Replace,
            "add" => Mode::Add,
            "subtract" => Mode::Subtract,
            "toggle" => Mode::Toggle,
            _ => return Err("Invalid mode".into()),
        };
        let rev = b.base.parse().map_err(|_| "Invalid revision")?;
        let owns = self
            .gesture
            .as_ref()
            .is_some_and(|g| g.owner == Some(b.owner));
        match b.phase.as_str() {
            "start" => {
                self.begin(rev, mode).map_err(|e| e.to_string())?;
                self.gesture.as_mut().unwrap().owner = Some(b.owner);
                self.preview(slots)
            }
            "preview" if owns => self.preview(slots),
            "finish" if owns => self.finish(slots),
            "cancel" if owns => self.cancel(),
            "select" => self.apply(rev, mode, slots),
            _ => return Err("Inactive plot gesture".into()),
        }
        .map_err(|e| e.to_string())
    }

    pub fn begin(&mut self, base: u64, mode: Mode) -> Outcome {
        self.check(base)?;
        self.gesture = Some(Gesture {
            owner: None,
            mode,
            initial: self.bits.clone(),
        });
        Ok(())
    }

    pub fn preview(&mut self, indices: &[usize]) -> Outcome {
        let g = self.gesture.as_ref().ok_or(SelectionError::NoGesture)?;
        let next = Self::hit(&g.initial, g.mode, indices)?;
        self.publish(next, false);
        Ok(())
    }

    // TemplateCanvas::UpdateSelectionPoints toggles the hit even on an
    // unmodified click. Shift retains the other rows, Shift-drag adds.
    fn map_mask(initial: &[u8], mode: Mode, hits: &[usize], click: bool) -> Result<Vec<u8>, SelectionError> {
        if !click || !matches!(mode, Mode::Replace | Mode::Add) {
            return Self::hit(initial, mode, hits);
        }
        let mut next = Self::hit(initial, mode, hits)?;
        for &i in hits {
            next[i] = initial[i] ^ 1;
        }
        Ok(next)
    }

    pub fn finish_map(&mut self, hits: &[usize], click: bool) -> Outcome {
        if !click {
            return self.finish(hits);
        }
        let g = self.gesture.as_ref().ok_or(SelectionError::NoGesture)?;
        let next = Self::map_mask(&g.initial, g.mode, hits, true)?;
        self.publish(next, false);
        self.commit_gesture()
    }

    /// Recompute using the release position even when no moves arrived.
    /// A failed final hit leaves the gesture available for cancel or retry.
    pub fn finish(&mut self, indices: &[usize]) -> Outcome {
        self.preview(indices)?;
        self.commit_gesture()
    }

    fn commit_gesture(&mut self) -> Outcome {
        let g = self.gesture.take().ok_or(SelectionError::NoGesture)?;
        if self.bits != g.initial {
            self.remember(&g.initial);
        }
        Ok(())
    }

    pub fn cancel(&mut self) -> Outcome {
        let g = self.gesture.take().ok_or(SelectionError::NoGesture)?;
        self.publish(g.initial, false);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::{Mode::*, SelectionError::*, *};

    fn check(s: &SelectionStore, mask: u8, rev: u64) {
        let expected: Vec<_> = (0..5).map(|i| (mask >> i) & 1).collect();
        assert_eq!(s.bits(), expected);
        assert_eq!(s.count(), mask.count_ones() as usize);
        assert_eq!(s.revision(), rev);
    }

    #[test]
    fn map_click_uses_press_mask_and_shift_drag_remains_additive() {
        let mut s = SelectionStore::new(5);
        s.apply(0, Replace, &[0, 1]).unwrap();
        s.begin(1, Add).unwrap();
        s.finish_map(&[1, 1, 2], true).unwrap();
        check(&s, 5, 2);
        s.begin(2, Add).unwrap();
        s.finish_map(&[0, 1], false).unwrap();
        check(&s, 7, 3);
        s.begin(3, Replace).unwrap();
        s.finish_map(&[1], true).unwrap();
        check(&s, 0, 4);
        s.undo(4).unwrap();
        check(&s, 7, 5);
    }

    #[test]
    fn contract_vectors_and_single_undo_for_shrinking_drag() {
        let mut s = SelectionStore::new(5);
        s.apply(0, Replace, &[1, 3]).unwrap();
        check(&s, 10, 1);
        s.begin(1, Add).unwrap();
        s.preview(&[0, 2]).unwrap();
        check(&s, 15, 2);
        s.preview(&[2]).unwrap();
        check(&s, 14, 3);
        s.finish(&[2]).unwrap();
        check(&s, 14, 3);
        // Sorted table starts with key e, which is original slot 4.
        for (mode, hit, mask) in [
            (Add, &[4][..], 30),
            (Subtract, &[2], 10),
            (Toggle, &[0, 1, 1], 13),
            (Toggle, &[0, 1, 2, 3, 4], 17),
            (Replace, &[], 0),
        ] {
            let rev = s.revision();
            s.apply(rev, mode, hit).unwrap();
            check(&s, mask, rev + 1);
            s.undo(rev + 1).unwrap();
            check(&s, 14, rev + 2);
        }
        s.apply(13, Add, &[]).unwrap();
        check(&s, 14, 13);
        s.undo(13).unwrap();
        check(&s, 10, 14);
    }

    #[test]
    fn failures_are_atomic_and_cancel_preserves_history() {
        let mut s = SelectionStore::new(5);
        assert_eq!(s.cancel(), Err(NoGesture));
        assert_eq!(s.finish(&[]), Err(NoGesture));
        assert_eq!(s.preview(&[]), Err(NoGesture));
        s.apply(0, Replace, &[2]).unwrap();
        assert_eq!(s.apply(1, Add, &[0, 5]), Err(InvalidRow));
        assert_eq!(s.undo(0), Err(StaleRevision));
        assert_eq!(s.begin(0, Add), Err(StaleRevision));
        check(&s, 4, 1);
        s.begin(1, Toggle).unwrap();
        assert!(!s.can_undo());
        s.preview(&[0, 2]).unwrap();
        assert_eq!(s.begin(2, Add), Err(Busy));
        assert_eq!(s.invert(2), Err(Busy));
        assert_eq!(s.clear(2), Err(Busy));
        assert_eq!(s.undo(2), Err(Busy));
        assert_eq!(s.finish(&[3, usize::MAX]), Err(InvalidRow));
        check(&s, 1, 2);
        s.cancel().unwrap();
        check(&s, 4, 3);
        assert!(s.can_undo());
        s.undo(3).unwrap();
        check(&s, 0, 4);
        assert_eq!(s.undo(4), Err(NothingToUndo));
    }

    #[test]
    fn release_uses_initial_mask_and_does_not_commit_a_round_trip() {
        let mut s = SelectionStore::new(5);
        s.begin(0, Replace).unwrap();
        s.finish(&[1]).unwrap();
        s.begin(1, Toggle).unwrap();
        s.preview(&[0]).unwrap();
        s.finish(&[1, 2]).unwrap();
        check(&s, 4, 3);
        s.begin(3, Subtract).unwrap();
        s.preview(&[2]).unwrap();
        s.finish(&[]).unwrap();
        check(&s, 4, 5);
        s.undo(5).unwrap();
        check(&s, 2, 6);
    }

    #[test]
    fn restore_is_atomic_sorted_and_not_undoable() {
        let mut s = SelectionStore::new(100_000);
        for invalid in [[1, 100_000], [2, 1], [2, 2]] {
            assert_eq!(s.restore(&invalid), Err(InvalidRow));
            assert_eq!((s.count(), s.revision()), (0, 0));
        }
        s.begin(0, Replace).unwrap();
        assert_eq!(s.restore(&[2]), Err(Busy));
        s.cancel().unwrap();
        let slots: Vec<_> = (0..100_000).step_by(2).collect();
        s.restore(&slots).unwrap();
        assert_eq!(s.count(), 50000);
        assert!(!s.can_undo());
        assert_eq!(s.restore(&[3]), Err(StaleRevision));
        s.clear(1).unwrap();
        s.undo(2).unwrap();
        assert!(s
            .bits()
            .iter()
            .enumerate()
            .all(|(i, &b)| b == (i % 2 == 0) as u8));
    }

    #[test]
    fn packed_snapshots_and_bounded_history() {
        for len in [0usize, 1, 85, 100_000, 100_003] {
            let mut s = SelectionStore::new(len);
            s.clear(0).unwrap();
            s.invert(0).unwrap();
            assert_eq!(s.count(), len);
            if len == 0 {
                assert_eq!(s.revision(), 0);
                assert!(!s.can_undo());
                continue;
            }
            s.clear(1).unwrap();
            let full = s.history.back().unwrap();
            assert_eq!(full.len(), len.div_ceil(8));
            if len % 8 != 0 {
                assert_eq!(*full.last().unwrap(), (1 << (len % 8)) - 1);
            }
            s.undo(2).unwrap();
            assert_eq!(s.bits(), vec![1; len]);
            s.undo(3).unwrap();
            assert_eq!(s.count(), 0);
        }
        let mut s = SelectionStore::new(1);
        for _ in 0..HISTORY_LIMIT + 3 {
            s.invert(s.revision()).unwrap();
        }
        for _ in 0..HISTORY_LIMIT {
            s.undo(s.revision()).unwrap();
        }
        assert_eq!(s.undo(s.revision()), Err(NothingToUndo));
    }
}

#[test]
fn plot_gesture_ownership_and_undo() {
    let mut store = SelectionStore::new(5);
    let msg = |owner, phase: &str, i| Brush {
        owner,
        phase: phase.into(),
        base: "0".into(),
        mode: "replace".into(),
        slots: vec![i],
    };
    store.brush(msg(4, "start", 1)).unwrap();
    assert!(store.brush(msg(3, "finish", 3)).is_err());
    store.brush(msg(4, "preview", 2)).unwrap();
    store.brush(msg(4, "finish", 4)).unwrap();
    assert_eq!(store.bits(), &[0, 0, 0, 0, 1]);
    store.undo(store.revision()).unwrap();
    assert_eq!(store.count(), 0);
    assert!(!store.can_undo());
    assert!(store.brush(msg(4, "start", 3)).is_err());
}
