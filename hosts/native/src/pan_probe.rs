// Run in a dedicated window-probe build with GEODA_START_EMPTY=1 and
// GEODA_MAP_BAR=1. Feed TEST_PAN on stdin, then EXIT, without global input.
use super::*;
use geoda_plot_core::navigate33::MapTool;
use winit::event::DeviceId;

impl App {
    pub(super) fn probe_pan(&mut self, el: &ActiveEventLoop) {
        assert!(self.start_empty && self.views.is_empty());
        self.data = model::load(
            &PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo/ChicagoCCA.geojson"),
        )
        .unwrap();
        self.start_empty = false;
        self.base.set_map(self.data.extent, self.data.base_style);
        self.gpu.reload(&self.data);
        self.open(el, Kind::Map);
        self.link();
        let id = self.views[0].window.id();
        let dpi = self.views[0].window.scale_factor();
        let device_id = DeviceId::dummy();
        let at = |[x, y]: [f32; 2]| WindowEvent::CursorMoved {
            device_id,
            position: LogicalPosition::new(x, y).to_physical(dpi),
        };
        let left = |state| WindowEvent::MouseInput {
            device_id,
            state,
            button: MouseButton::Left,
        };
        let key = |state: ModifiersState| WindowEvent::ModifiersChanged(state.into());
        let modifier = brush::pan_key(cfg!(target_os = "macos"));
        let none = ModifiersState::empty();
        let send = |app: &mut App, event| app.window_event(el, id, event);
        let down = || left(ElementState::Pressed);
        let up = || left(ElementState::Released);
        let l = self.views[0].layout;
        let a = l.point([0.38, 0.35]);
        let b = l.point([0.59, 0.55]);
        // Normal selection, then start the shortcut inside its retained box.
        for e in [at(a), down(), at(b), up()] {
            send(self, e);
        }
        let saved = self.data.table.store.bits().to_vec();
        assert!(self.data.table.store.count() > 0 && self.data.table.store.count() < 77);
        let rev = self.data.table.store.revision();
        for mode in [
            MapTool::Select,
            MapTool::ZoomIn,
            MapTool::ZoomOut,
            MapTool::Pan,
        ] {
            self.data.map_tool = mode;
            let before = self.data.camera;
            let start = l.point([0.48, 0.47]);
            let end = [start[0] + 22., start[1] + 11.];
            let held = if mode == MapTool::Pan { none } else { modifier };
            for e in [
                at(start),
                key(held),
                down(),
                at(end),
                WindowEvent::RedrawRequested,
                key(none),
            ] {
                send(self, e);
                assert!(!self.data.table.store.is_active());
                assert_eq!(self.data.table.store.bits(), saved);
            }
            assert!(self.views[0].brush.pan.is_some());
            send(self, up());
            assert!(!self.views[0].brush.active());
            assert_eq!(self.data.map_tool, mode);
            assert_eq!(self.data.camera[2], before[2]);
            assert!((self.data.camera[0] - before[0] + 22. / l.scale[0]).abs() < 1e-5);
            assert_eq!(self.data.table.store.revision(), rev);
        }
        self.data.map_tool = MapTool::Select;
        let before = self.data.camera;
        for e in [
            at(a),
            key(modifier),
            down(),
            at(b),
            WindowEvent::Focused(false),
            up(),
        ] {
            send(self, e);
        }
        assert_eq!(self.data.camera, before);
        assert_eq!(self.data.table.store.bits(), saved);
        assert_eq!(self.mods, none);
        // A click without movement still toggles even when the key goes up first.
        let l = self.views[0].layout;
        let p = (2..18)
            .flat_map(|y| (2..18).map(move |x| [x as f32 / 20., y as f32 / 20.]))
            .map(|xy| l.point(xy))
            .find(|p| !self.data.hits(Kind::Map, l, *p, *p, true).is_empty())
            .unwrap();
        for e in [at(p), key(modifier), down(), key(none), up()] {
            send(self, e);
        }
        assert_ne!(self.data.table.store.bits(), saved);
        for e in [key(modifier), down(), up(), key(none)] {
            send(self, e);
        }
        assert_eq!(self.data.table.store.bits(), saved);
        for mode in [MapTool::ZoomIn, MapTool::ZoomOut] {
            self.data.map_tool = mode;
            let zoom = self.data.camera[2];
            for e in [at(a), down(), at(b), up()] {
                send(self, e);
            }
            assert_eq!(self.data.camera[2] > zoom, mode == MapTool::ZoomIn);
        }
        self.data.map_tool = MapTool::Select;
        self.data.camera = [0.5, 0.5, 1.];
        self.refresh_maps();
        for e in [at(a), down(), at(b), up()] {
            send(self, e);
        }
        assert_eq!(self.data.table.store.bits(), saved);
        self.gpu.wait();
        println!("PAN_OK {}", self.views[0].window_number(false));
    }
}
