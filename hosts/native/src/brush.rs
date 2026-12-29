//! One retained shape per viewport. Committed endpoints live in data
//! coordinates, so resizing keeps the same brush on the data.
//! Drag offsets use logical pixels relative to the initial press. Computing
//! each step from this snapshot avoids cumulative rounding and undo entries.
use crate::{model::Layout, App, Base, Kind, Mode};
use geoda_plot_core::{brushing::BrushShape, selection::SelectionStore};

use geoda_plot_core::map_navigation::{Gesture, MapTool};

use winit::keyboard::ModifiersState;

pub(super) fn pan_key(mac: bool) -> ModifiersState {
    if mac { ModifiersState::SUPER } else { ModifiersState::CONTROL }
}

pub(super) fn pan_shortcut(mods: ModifiersState) -> bool {
    mods == pan_key(cfg!(target_os = "macos"))
}

type Point = [f32; 2];
type Rect = [Point; 2];

fn normalized(layout: Layout, rect: Rect) -> Rect {
    rect.map(|p| std::array::from_fn(|j| (p[j] - layout.origin[j]) / layout.scale[j]))
}
fn ordered([a, b]: Rect) -> [f32; 4] {
    [
        a[0].min(b[0]),
        a[1].min(b[1]),
        a[0].max(b[0]),
        a[1].max(b[1]),
    ]
}

#[derive(Default)]
pub struct Brush {
    pub shape: BrushShape,
    retained: Option<Rect>,
    pub(super) navigation: Option<Rect>,
    pub(super) pan: Option<[f32; 3]>,
    pub(super) space: bool,
    // Defer a modified click until the pointer crosses the drag threshold.
    pending_pan: bool,
    drag: Option<Drag>,
}

struct Drag {
    press: Point,
    moving: Option<Rect>,
    preview: Option<Rect>,
    retain: bool,
}

impl Brush {
    pub fn pixels(&self, layout: Layout) -> Option<Rect> {
        if self.pan.is_some() { return None; }
        if !self.pending_pan && self.navigation.is_some() { return self.navigation; }
        if let Some(drag) = &self.drag {
            return drag.preview.or(drag.moving);
        }
        self.retained.map(|rect| rect.map(|p| layout.point(p)))
    }

    pub fn restored(mut self) -> Self {
        self.navigation = None;
        self.pan = None;
        self.space = false;
        self.pending_pan = false;
        self.drag = None;
        self
    }

    pub fn movable(&self, layout: Layout, p: Point) -> bool {
        match &self.drag {
            Some(drag) => drag.moving.is_some(),
            None => self.inside(layout, p).is_some(),
        }
    }

    fn inside(&self, layout: Layout, p: Point) -> Option<Rect> {
        self.pixels(layout)
            .filter(|&[a, b]| self.shape.region(a, b).movable(p))
    }

    fn begin(
        &mut self,
        store: &mut SelectionStore,
        layout: Layout,
        press: Point,
        mode: Mode,
    ) -> bool {
        let moving = self.inside(layout, press);
        // TemplateCanvas cancels Shift when dragging inside a brush.
        let mode = if moving.is_some() {
            Mode::Replace
        } else {
            mode
        };
        if store.begin(store.revision(), mode).is_err() {
            return false;
        }
        self.drag = Some(Drag {
            press,
            moving,
            preview: None,
            retain: true,
        });
        true
    }

    // Keep the historical replay's fixed anchor, final frame without an
    // overlay, and existing selection-store timing for benchmark continuity.
    pub fn scripted(&mut self, press: Point) {
        self.shape = BrushShape::Rectangle;
        self.drag = Some(Drag {
            press,
            moving: None,
            preview: None,
            retain: false,
        });
    }

    fn cancel(&mut self, store: &mut SelectionStore) -> bool {
        self.pending_pan = false;
        if self.navigation.take().is_some(){ return true; }
        if self.drag.take().is_none() {
            return false;
        }
        store.cancel().unwrap();
        true
    }

    pub fn active(&self) -> bool {
        self.drag.is_some() || self.navigation.is_some()
    }

    fn step(&mut self, layout: Layout, cursor: Point, release: bool) -> Option<(Rect, bool)> {
        let drag = self.drag.as_mut()?;
        let dx = cursor[0] - drag.press[0];
        let dy = cursor[1] - drag.press[1];
        let click = drag.preview.is_none() && dx.abs() + dy.abs() <= 2.;
        if click && (!release || drag.moving.is_some()) {
            return None;
        }
        let rect = if let Some(original) = drag.moving {
            original.map(|[x, y]| [x + dx, y + dy])
        } else {
            [drag.press, cursor]
        };
        if release {
            self.retained = (drag.retain && !click).then(|| normalized(layout, rect));
            self.drag = None;
        } else {
            drag.preview = Some(rect);
        }
        Some((rect, click))
    }
}

impl App {
    pub(super) fn reset_brushes(&mut self) {
        debug_assert!(!self.data.table.store.is_active());
        for v in &mut self.views {
            v.brush.navigation = None;
            v.brush.pending_pan = false;
            v.brush.pan = None;
            v.brush.retained = None;
        }
    }

    pub(super) fn press(&mut self, i: usize, mode: Mode) -> bool {
        let v = &mut self.views[i];
        if v.kind.is_map() {
            let margin = Base::map_margin(v.kind, v.layout.size, &self.data);
            if !self.data.map_selectable()
                || (margin > 0. && (v.cursor[1] < 20. || v.cursor[1] > v.layout.size[1] - margin))
            {
                return false;
            }
            let pan = v.brush.space || self.data.map_tool == MapTool::Pan;
            if !pan && pan_shortcut(self.mods) {
                if self.data.table.store.is_active() { return false; }
                v.brush.pending_pan = true;
                v.brush.navigation = Some([v.cursor, v.cursor]);
                return true;
            }
            if pan || self.data.map_tool != MapTool::Select {
                if self.data.table.store.is_active() {return false;}
                if pan {
                    v.brush.pan = Some(self.data.camera);
                    v.window.set_cursor(winit::window::CursorIcon::Grabbing);
                }
                v.brush.retained=None;
                v.brush.navigation=Some([v.cursor,v.cursor]);
                return true;
            }
        }
        if !v
            .brush
            .begin(&mut self.data.table.store, v.layout, v.cursor, mode)
        {
            return false;
        }
        v.window.request_redraw();
        true
    }

    pub(super) fn pointer(&mut self, i: usize, released: bool) {
        let v = &mut self.views[i];
        // Pointer-down owns the gesture, even if the key is released first.
        let shortcut_click = v.brush.pending_pan;
        if let Some([press, _]) = v.brush.navigation.filter(|_| shortcut_click) {
            let distance = (v.cursor[0] - press[0]).abs() + (v.cursor[1] - press[1]).abs();
            if distance <= 2. && !released { return; }
            v.brush.pending_pan = false;
            if distance > 2. {
                v.brush.pan = Some(self.data.camera);
                v.window.set_cursor(winit::window::CursorIcon::Grabbing);
            } else if self.data.map_tool == MapTool::Select {
                v.brush.navigation = None;
                if !v.brush.begin(&mut self.data.table.store, v.layout, press, Mode::Toggle) {
                    return;
                }
            }
        }
        if let Some([press,_])=v.brush.navigation {
            if v.brush.pan.is_some() {
                let mut camera = self.data.camera;
                let bounds = self.data.camera_bounds();
                for j in 0..2 {
                    camera[j] = (camera[j] - (v.cursor[j] - press[j]) / v.layout.scale[j]).clamp(bounds[j][0], bounds[j][1]);
                }
                if released {
                    self.data.camera = camera;
                    self.reset_brushes();
                    self.refresh_maps();
                    self.update_cursor(i);
                } else {
                    v.brush.pan = Some(camera);
                    v.window.request_redraw();
                }
                return;
            }
            if !released {
                v.brush.navigation=Some([press,v.cursor]);
                v.window.request_redraw();
                return;
            }
            v.brush.navigation=None;
            let click=(v.cursor[0]-press[0]).abs()+(v.cursor[1]-press[1]).abs()<=2.;
            let [a,b]=normalized(v.layout,[press,v.cursor]);
            let size = crate::gpu::map_frame(&self.data, v.kind, v.layout.size);
            let frame = Some(std::array::from_fn(|i| size[i] * self.data.camera[2] / v.layout.scale[i]));
            let reverse = shortcut_click || self.mods.shift_key() || self.mods.super_key() || self.mods.control_key();
            if self.data.navigate(Gesture {tool:self.data.map_tool,a,b,click,frame,reverse}).is_ok(){
                self.reset_brushes();
                self.refresh_maps();
            } else {v.window.request_redraw();}
            return;
        }
        let Some(([a, b], click)) = v.brush.step(v.layout, v.cursor, released) else {
            // An inside click without a drag must preserve a selection that
            // another linked view may have changed since this box was drawn.
            if released {
                self.cancel(i);
            }
            return;
        };
        let hits = self
            .data
            .shape_hits(v.kind, v.layout, a, b, click, v.brush.shape);
        self.data.calls += 1;
        if released {
            if v.kind.is_map() {
                self.data.table.store.finish_map(&hits, click).unwrap();
            } else {
                self.data.table.store.finish(&hits).unwrap();
            }
        } else {
            self.data.table.store.preview(&hits).unwrap();
        }
        // The rectangle can move even if the hit set and revision do not.
        self.link();
    }

    pub(super) fn cancel(&mut self, i: usize) {
        if self.views[i].brush.pan.take().is_some() {
            self.views[i].brush.navigation = None;
            self.update_cursor(i);
            self.views[i].preview_pan(&self.gpu, &self.data, &self.base);
            self.views[i].window.request_redraw();
            return;
        }
        if self.views[i].brush.cancel(&mut self.data.table.store) {
            self.link();
        }
    }

    pub(super) fn dismiss(&mut self, i: usize) -> bool {
        if self.views[i].brush.pan.is_some() {
            self.cancel(i);
            return true;
        }
        let brush = &mut self.views[i].brush;
        if !brush.cancel(&mut self.data.table.store) && brush.retained.is_none() {
            return false;
        }
        brush.retained = None;
        self.link();
        true
    }

    pub(super) fn escape(&mut self, i: usize) {
        if self.views[i].brush.navigation.is_some() {
            self.cancel(i);
        } else if self.views[i].kind.is_map() && self.data.map_tool!=MapTool::Select {
            self.data.map_tool=MapTool::Select;
            self.link();
        } else if self.data.table.store.is_active() {
            self.cancel(i);
        } else {
            let store = &mut self.data.table.store;
            store.clear(store.revision()).unwrap();
            self.views[i].brush.retained = None;
            self.link();
        }
    }

    pub(super) fn selection_menu(&mut self, i: usize) {
        // Preserve right-click dismissal of the outline without clearing
        // selections in any linked view. Histogram tools remain rectangular.
        self.dismiss(i);
        let v = &self.views[i];
        if v.kind == Kind::Histogram || self.data.table.store.is_active() {
            return;
        }
        println!(
            "GEODA_SELECTION_MENU {}",
            serde_json::json!({
                "epoch": self.epoch.to_string(),
                "window": u64::from(v.window.id()).to_string(),
                "shape": v.brush.shape, "map": v.kind.is_map(), "overview": v.kind == Kind::Scatter,
                "background": self.data.background,
            })
        );
    }

    pub(super) fn set_brush_shape(
        &mut self,
        window: &str,
        shape: BrushShape,
    ) -> Result<(), String> {
        let v = self
            .views
            .iter_mut()
            .find(|v| u64::from(v.window.id()).to_string() == window)
            .ok_or("The selected window has closed")?;
        if v.kind == Kind::Histogram || self.data.table.store.is_active() {
            return Err("Choose an idle map or scatter plot".into());
        }
        v.brush = Brush {
            shape,
            ..Default::default()
        };
        v.window.request_redraw();
        if v.kind.is_map() && self.data.map_tool!=MapTool::Select {
            self.data.map_tool=MapTool::Select;
            self.link();
        }
        Ok(())
    }

    // Test coordinates are relative to plot axes or the map extent. Use
    // the same press, preview, release and rollback code as window events.
    pub(super) fn test_brush(&mut self, command: &str) {
        let mut words = command.split_whitespace().skip(1);
        let name = words.next().unwrap();
        let kind = match name {
            "MAP" => Kind::Map,
            "SCATTER" => Kind::Scatter,
            "BIN" | "HISTOGRAM" => Kind::Histogram,
            "MORAN" => Kind::Moran,
            "CLUSTER" => Kind::Cluster,
            "SIGNIFICANCE" => Kind::Significance,
            _ => panic!("Unknown brush view {name}"),
        };
        let i = self.views.iter().position(|v| v.kind == kind).unwrap();
        let phase = words.next().unwrap();
        if matches!(phase, "down" | "move" | "up") {
            let point = std::array::from_fn(|_| words.next().unwrap().parse().unwrap());
            let view = &mut self.views[i];
            view.cursor = view.layout.point(point);
            if view.brush.pan.is_some() {
                // Synthetic coordinates refer to the committed camera even
                // if the last redraw already presented a translated preview.
                view.cursor = crate::gpu::project_layout(&self.data, view.kind, view.layout.size).point(point);
            }
        }
        let seq = self.seq;
        match phase {
            "shape" => {
                let id = u64::from(self.views[i].window.id()).to_string();
                let shape =
                    serde_json::from_value(serde_json::json!(words.next().unwrap())).unwrap();
                self.set_brush_shape(&id, shape).unwrap();
            }
            "down" => {
                let mode = match words.next().unwrap_or("replace") {
                    "replace" => Mode::Replace,
                    "add" => Mode::Add,
                    "subtract" => Mode::Subtract,
                    "toggle" => Mode::Toggle,
                    _ => panic!("Unknown brush mode"),
                };
                assert!(self.press(i, mode));
            }
            "up" | "move" => {
                assert!(self.views[i].brush.active());
                self.pointer(i, phase == "up");
            }
            "cancel" => self.cancel(i),
            "clear" => self.escape(i),
            "dismiss" => {
                self.dismiss(i);
            }
            _ => panic!("Unknown brush phase {phase}"),
        }
        // A press or dismissal can change the outline without modifying
        // the selection. Capture fresh window IDs and pixels for those too.
        if seq == self.seq {
            self.link();
        }
        let v = &self.views[i];
        let rect = v
            .brush
            .pixels(v.layout)
            .map(|r| ordered(normalized(v.layout, r)));
        let keys: Vec<_> = self
            .selected_slots()
            .iter()
            .map(|&j| &self.data.table.dataset().keys[j])
            .collect();
        println!(
            "GEODA_BRUSH {}",
            serde_json::json!({"kind":name,"phase":phase,"active":v.brush.active(),"box":rect,"keys":keys})
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const L: Layout = Layout {
        size: [512., 512.],
        origin: [16., 32.],
        scale: [256., 128.],
    };

    fn saved() -> Brush {
        Brush {
            shape: BrushShape::Rectangle,
            retained: Some([[0.75, 0.5], [0.25, 0.25]]),
            navigation: None,
            pan: None,
            space: false,
            pending_pan: false,
            drag: None,
        }
    }

    #[test]
    fn temporary_pan_only_claims_the_platform_modifier_alone() {
        use ModifiersState as M;
        assert_eq!(pan_key(true), M::SUPER);
        assert_eq!(pan_key(false), M::CONTROL);
        let key = pan_key(cfg!(target_os = "macos"));
        assert!(pan_shortcut(key));
        for modifiers in [M::empty(), M::SHIFT, M::ALT, key | M::ALT, key | M::SHIFT, M::SUPER | M::CONTROL] {
            assert!(!pan_shortcut(modifiers));
        }
    }

    #[test]
    fn circle_and_line_keep_direction_and_preserve_linked_selection_on_cancel() {
        for shape in [BrushShape::Circle, BrushShape::Line] {
            let mut b = Brush {
                shape,
                ..Default::default()
            };
            let mut store = SelectionStore::new(3);
            assert!(b.begin(&mut store, L, [112., 64.], Mode::Replace));
            let start = [[112., 64.], [80., 96.]];
            assert_eq!(b.step(L, start[1], true), Some((start, false)));
            store.finish(&[0, 2]).unwrap();
            let middle = [96., 80.];
            assert!(b.movable(L, middle));
            assert_eq!(b.movable(L, [80., 64.]), shape == BrushShape::Circle);
            assert!(b.begin(&mut store, L, middle, Mode::Add));
            let shifted = [[144., 48.], [112., 80.]];
            assert_eq!(b.step(L, [128., 64.], false), Some((shifted, false)));
            store.preview(&[1]).unwrap();
            assert_eq!(store.bits(), &[0, 1, 0]);
            assert!(b.cancel(&mut store));
            assert_eq!(store.bits(), &[1, 0, 1]);
            assert_eq!(b.pixels(L), Some(start));
            assert!(b.begin(&mut store, L, middle, Mode::Subtract));
            assert_eq!(b.step(L, [128., 64.], true), Some((shifted, false)));
            store.finish(&[1]).unwrap();
            assert_eq!(b.pixels(L), Some(shifted));
            store.undo(store.revision()).unwrap();
            assert_eq!(store.bits(), &[1, 0, 1]);
        }
    }

    #[test]
    fn moving_reversed_box_preserves_offset_and_is_one_undo() {
        let mut store = SelectionStore::new(4);
        // Another linked view has selected a record outside this rectangle.
        store.restore(&[3]).unwrap();
        let mut b = saved();
        assert!(b.movable(L, [80., 64.]));
        assert!(!b.movable(L, [79., 64.]));
        assert!(b.begin(&mut store, L, [90., 77.], Mode::Add));
        for (i, p) in [[93., 78.], [86., 55.], [97., 56.]].into_iter().enumerate() {
            let delta = [p[0] - 90., p[1] - 77.];
            let expected = [[208., 96.], [80., 64.]].map(|[x, y]| [x + delta[0], y + delta[1]]);
            assert_eq!(b.step(L, p, false), Some((expected, false)));
            assert_eq!(b.pixels(L), Some(expected));
            store.preview(&[i]).unwrap();
            assert_eq!(store.count(), 1);
            assert_eq!(store.bits()[i], 1);
        }
        let moved = [[224., 120.], [96., 88.]];
        assert_eq!(b.step(L, [106., 101.], true), Some((moved, false)));
        store.finish(&[1, 2]).unwrap();
        assert_eq!(b.pixels(L), Some(moved));
        assert!(!b.active());
        store.undo(store.revision()).unwrap();
        assert_eq!(store.bits(), &[0, 0, 0, 1]);
        assert!(!store.can_undo());
    }

    #[test]
    fn cancelled_creation_and_inside_click_keep_box_and_selection() {
        let mut store = SelectionStore::new(3);
        store.restore(&[0, 2]).unwrap();
        let mut b = saved();
        let old = b.pixels(L);
        assert!(b.begin(&mut store, L, [100., 70.], Mode::Toggle));
        assert_eq!(b.step(L, [100., 70.], true), None);
        assert!(b.cancel(&mut store));
        assert_eq!(b.pixels(L), old);
        assert!(b.begin(&mut store, L, [72., 64.], Mode::Subtract));
        assert_eq!(b.pixels(L), None);
        assert!(b.step(L, [73., 65.], false).is_none());
        assert!(b.step(L, [75., 65.], false).is_some());
        store.preview(&[2]).unwrap();
        assert_eq!(store.bits(), &[1, 0, 0]);
        // A second window cannot steal the current gesture or cancel it.
        let mut other = Brush::default();
        assert!(!other.begin(&mut store, L, [90., 70.], Mode::Replace));
        assert!(!other.cancel(&mut store));
        assert!(b.cancel(&mut store));
        assert_eq!(store.bits(), &[1, 0, 1]);
        assert_eq!(b.pixels(L), old);
        assert!(!store.can_undo());
    }

    #[test]
    fn resize_and_device_recovery_reproject_the_last_committed_box() {
        let mut store = SelectionStore::new(2);
        let mut b = saved();
        assert!(b.begin(&mut store, L, [105., 81.], Mode::Replace));
        b.step(L, [125., 110.], false).unwrap();
        store.preview(&[1]).unwrap();
        store.cancel().unwrap();
        let recovered = b.restored();
        let bigger = Layout {
            origin: [50., 24.],
            scale: [512., 256.],
            size: [640., 360.],
        };
        assert!(!recovered.active());
        assert_eq!(recovered.pixels(bigger), Some([[434., 152.], [178., 88.]]));
    }

    #[test]
    fn new_click_removes_box_and_scripted_strokes_end_without_overlay() {
        let mut b = saved();
        let mut store = SelectionStore::new(2);
        assert!(b.begin(&mut store, L, [20., 20.], Mode::Replace));
        assert_eq!(b.step(L, [20., 20.], true), Some(([[20., 20.]; 2], true)));
        store.finish(&[]).unwrap();
        assert_eq!(b.pixels(L), None);
        b.scripted([10., 30.]);
        b.step(L, [50., 70.], false).unwrap();
        assert_eq!(b.pixels(L), Some([[10., 30.], [50., 70.]]));
        b.step(L, [50., 70.], true).unwrap();
        assert_eq!(b.pixels(L), None);
    }
}
