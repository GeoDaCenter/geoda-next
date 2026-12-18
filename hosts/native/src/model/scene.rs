// Per-window axes for the opt-in, immutable 100k replay fixture only.
// Normal projects keep their own field domains and histogram from Plot.
use super::{Data, Kind, Layout};

#[derive(Default)]
pub struct Scene {
    pub spec: [u32; 4],
    slots: Vec<u8>,
    totals: [u32; 8],
    highlighted: [u32; 8],
}

impl Scene {
    pub fn replay(index: usize, kind: Kind, rows: &[[f32; 4]]) -> Self {
        let views: [[u32; 4]; 23] =
            serde_json::from_str(include_str!("../../../../tests/integration/views.json"))
                .expect("Invalid benchmark manifest");
        let spec = views[index];
        let [tag, a, b, c] = spec;
        assert_eq!(tag as usize, index % 3);
        assert_eq!(
            [Kind::Map, Kind::Scatter, Kind::Histogram][tag as usize],
            kind
        );
        if index == 1 {
            assert_eq!(spec, [1, 2, 3, 0], "Active brush axes changed");
        }
        if kind == Kind::Map {
            assert!(a >= 100 && b <= 100 && c <= 100);
        } else {
            assert!(a < 4 && b < 4 && c == 0);
        }
        let mut scene = Scene {
            spec,
            ..Self::default()
        };
        if kind == Kind::Histogram {
            scene.slots = rows
                .iter()
                .map(|row| {
                    let value = (row[a as usize] + row[b as usize]) * 0.5;
                    assert!((0.0..=1.0).contains(&value));
                    let bin = ((value * 8.) as usize).min(7);
                    scene.totals[bin] += 1;
                    bin as u8
                })
                .collect();
        }
        scene
    }

    pub fn apply(&self, kind: Kind, layout: &mut Layout) {
        let [_, zoom, cx, cy] = self.spec;
        if kind == Kind::Map && zoom > 0 {
            for (axis, center) in [cx, cy].iter().enumerate() {
                layout.scale[axis] *= zoom as f32 / 100.;
                layout.origin[axis] =
                    layout.size[axis] * 0.5 - layout.scale[axis] * *center as f32 / 100.;
            }
        }
    }

    pub fn scatter(&self) -> [usize; 2] {
        match self.spec {
            [1, x, y, _] => [x as usize, y as usize],
            _ => [2, 3],
        }
    }

    pub fn totals<'a>(&'a self, data: &'a Data) -> &'a [u32] {
        if self.slots.is_empty() {
            data.plot.counts().0
        } else {
            &self.totals
        }
    }

    // Plot retains the old mask until link() publishes the new selection.
    // Inspect each row once and update all seven pre-binned series only
    // when its membership changes. There is no second copy of the mask.
    pub fn update(mut series: [&mut Self; 7], old: &[u8], new: &[u8]) {
        assert_eq!(old.len(), new.len());
        for (slot, (&before, &after)) in old.iter().zip(new).enumerate() {
            if before == after {
                continue;
            }
            for scene in &mut series {
                let count = &mut scene.highlighted[scene.slots[slot] as usize];
                if after == 1 {
                    *count += 1;
                } else {
                    *count -= 1;
                }
            }
        }
    }

    // Recompute once on exit to catch drift independently of the fast path.
    pub fn validate(&self, bits: &[u8]) -> [u32; 8] {
        assert_eq!(bits.len(), self.slots.len());
        let mut counts = [0u32; 8];
        for (&bin, &bit) in self.slots.iter().zip(bits) {
            counts[bin as usize] += u32::from(bit);
        }
        assert_eq!(self.highlighted, counts);
        self.highlighted
    }

    pub fn histogram<'a>(&'a self, data: &'a Data) -> (&'a [u32], [u32; 8]) {
        if self.slots.is_empty() {
            let (total, selected) = data.plot.counts();
            (total, selected.try_into().unwrap())
        } else {
            (&self.totals, self.highlighted)
        }
    }
}

#[test]
fn independent_viewports_and_histograms() {
    // All four dimensions coincide, so every derived histogram must hit
    // the same boundaries, including exactly 1.0 in the final bin.
    let rows = [[0.0; 4], [0.125; 4], [0.875; 4], [1.0; 4]];
    let mut scenes = std::collections::HashSet::new();
    let mut maps = std::collections::HashSet::new();
    for i in 0..23 {
        let kind = [Kind::Map, Kind::Scatter, Kind::Histogram][i % 3];
        let scene = Scene::replay(i, kind, &rows);
        assert!(scenes.insert(scene.spec));
        let mut layout = Layout {
            size: [300., 200.],
            origin: [50., 50.],
            scale: [200., 100.],
        };
        scene.apply(kind, &mut layout);
        if kind == Kind::Map {
            assert!(maps.insert((
                layout.scale.map(f32::to_bits),
                layout.origin.map(f32::to_bits)
            )));
        } else {
            assert_eq!(layout.origin, [50., 50.]);
            assert_eq!(layout.scale, [200., 100.]);
        }
        if kind == Kind::Histogram {
            assert_eq!(scene.totals, [1, 1, 0, 0, 0, 0, 0, 2]);
        }
    }
    assert_eq!(maps.len(), 8);
}

#[test]
fn brush_delta_matches_full_recount_in_every_window() {
    let rows: Vec<_> = (0..1001)
        .map(|i| [1, 7, 17, 29].map(|k| ((i * k) % 1001) as f32 / 1000.))
        .collect();
    let mut scenes: [Scene; 7] =
        std::array::from_fn(|i| Scene::replay(i * 3 + 2, Kind::Histogram, &rows));
    let mut old = vec![0; rows.len()];
    for limit in [1001, 350, 350, 351, 130, 0, 1] {
        let new: Vec<_> = (0..rows.len())
            .map(|i| u8::from((i * 31) % 1001 < limit))
            .collect();
        Scene::update(scenes.each_mut(), &old, &new);
        for scene in &scenes {
            assert_eq!(scene.validate(&new).iter().sum::<u32>() as usize, limit);
        }
        old = new;
    }
}
