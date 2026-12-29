// Run in a dedicated window-probe build with GEODA_START_EMPTY=1 and
// GEODA_MAP_BAR=1. Feed TEST_PAN on stdin, then EXIT, without global input.
use super::*;
use geoda_plot_core::map_navigation::MapTool;
use winit::event::DeviceId;

impl App {
    pub(super) fn probe_layers(&mut self, el: &ActiveEventLoop, step: &str) {
        use geoda_plot_core::project::{DataEdit, Edit};
        let press = |app: &mut App, row: usize, offset: f32, dy: f32, button: MouseButton| {
            let v = &app.views[0];
            let id = v.window.id();
            let [x, y, w, _] = v.legend.tree.rect;
            let device_id = DeviceId::dummy();
            let p = LogicalPosition::new(
                x + if offset < 0. { w + offset } else { offset },
                y + v.legend.tree.head + row as f32 * crate::map_tree::ROW + dy,
            );
            let position = p.to_physical(v.window.scale_factor());
            app.window_event(
                el,
                id,
                WindowEvent::CursorMoved {
                    device_id,
                    position,
                },
            );
            for state in [ElementState::Pressed, ElementState::Released] {
                app.window_event(
                    el,
                    id,
                    WindowEvent::MouseInput {
                        device_id,
                        state,
                        button,
                    },
                );
            }
        };
        let click = |app: &mut App, row, offset, dy| press(app, row, offset, dy, MouseButton::Left);
        match step {
            "TEST_LAYERS_CURRENT" => press(self, 0, 51., 12., MouseButton::Right),
            "TEST_LAYERS_OTHER" => press(self, 1, 51., 12., MouseButton::Right),
            "TEST_LAYERS" => {
                assert!(self.start_empty && self.views.is_empty());
                self.data = model::load(
                    &PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                        .join("../../assets/demo/ChicagoCCA.geojson"),
                )
                .unwrap();
                let shape:DataEdit=serde_json::from_value(json!({"name":"ChicagoCCA Mean Centers","shape":{"kind":"derived","method":"mean","epsg":32616}})).unwrap();
                self.data.apply_data(shape).unwrap();
                assert_eq!(self.data.active(), 1);
                assert_eq!(self.data.appearance.as_ref().unwrap().outline, [255; 3]);
                assert_eq!(
                    self.data.theme.colors,
                    self.data.layers[0].data.as_ref().unwrap().theme.colors
                );
                self.start_empty = false;
                self.base.set_map(self.data.extent, self.data.base_style);
                self.gpu.reload(&self.data);
                self.open(el, Kind::Map);
                self.link();
            }
            "TEST_LAYERS_DOWN" => {
                let tree = &self.views[0].legend.tree;
                assert_eq!(tree.rect[3], tree.head + 2. * crate::map_tree::ROW);
                click(self, 0, 17., 12.);
                assert!(!self.data.layers[1].visible);
                click(self, 0, 17., 12.);
                assert!(self.data.layers[1].visible);
                click(self, 0, -20., 34.);
                assert_eq!(self.data.active(), 0);
            }
            "TEST_LAYERS_UP" => {
                click(self, 1, -45., 34.);
                assert_eq!(self.data.active(), 1);
                click(self, 1, 50., 11.);
                assert_eq!(self.data.active(), 0);
                assert_eq!(self.data.name, "ChicagoCCA");
            }
            "TEST_LAYERS_COLOR" => {
                self.data.edit(Edit{action:"appearance".into(),index:1,value:json!({"style":{"visible":true,"boundary":false,"outline":[252,0,102],"fill":null},"opacity":1})}).unwrap();
                self.data = Data::from_project(&self.data.save().unwrap()).unwrap();
                self.refresh(true);
                click(self, 0, 50., 11.);
                assert_eq!(self.data.active(), 1);
                assert_eq!(
                    self.data.appearance.as_ref().unwrap().outline,
                    [252, 0, 102]
                );
                assert_eq!(self.data.table.store.count(), 0);
            }
            "TEST_LAYERS_SELECT" => {
                let v = &self.views[0];
                let [x, y, _, _] = self.data.rows[0];
                let [x, y] = v.layout.point([x, y]);
                let id = v.window.id();
                let position = LogicalPosition::new(x, y).to_physical(v.window.scale_factor());
                let device_id = DeviceId::dummy();
                self.window_event(
                    el,
                    id,
                    WindowEvent::CursorMoved {
                        device_id,
                        position,
                    },
                );
                for state in [ElementState::Pressed, ElementState::Released] {
                    self.window_event(
                        el,
                        id,
                        WindowEvent::MouseInput {
                            device_id,
                            state,
                            button: MouseButton::Left,
                        },
                    );
                }
                assert_eq!(self.data.table.store.bits()[0], 1);
                click(self, 0, -20., 34.);
                click(self, 1, -45., 34.);
                assert_eq!(self.data.table.store.bits()[0], 1);
            }
            _ => panic!("invalid tree probe"),
        }
        self.gpu.wait();
        println!("TREE_OK {} {}", self.views[0].window_number(false), step);
    }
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
