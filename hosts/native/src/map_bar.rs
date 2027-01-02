//! The map's own logical-pixel toolbar. Hit testing and painting share the same slots.
use crate::model::{Data, Kind};
use std::sync::OnceLock;
use tiny_skia::{Paint, Pixmap, PixmapPaint, Rect, Transform};

pub const HEIGHT: f32 = 34.;
const TOOLS: [&str; 10] = [
    "select",
    "invert",
    "add",
    "layers",
    "zoomIn",
    "zoomOut",
    "pan",
    "fit",
    "baseOptions",
    "refresh",
];

// Match the three icon groups in the Web map.
fn slot(i: usize, width: f32) -> [f32; 2] {
    let gap = if width < 322. { 0. } else { 8. };
    let step = ((width - 12. - 2. * gap) / TOOLS.len() as f32).clamp(1., 29.);
    [6. + step * i as f32 + gap * (i / 4) as f32, step - 1.]
}

pub fn height(kind: Kind) -> f32 {
    static ENABLED: OnceLock<bool> = OnceLock::new();
    if kind == Kind::Map && *ENABLED.get_or_init(|| crate::enabled("GEODA_MAP_BAR")) {
        HEIGHT
    } else {
        0.
    }
}
const STATUS_HEIGHT: f32 = 32.;
pub fn status_height(kind: Kind, data: &Data) -> f32 {
    if height(kind) > 0. && data.theme.show_status() {
        STATUS_HEIGHT
    } else {
        0.
    }
}

pub fn on_status(kind: Kind, y: f32, h: f32, data: &Data) -> bool {
    let bar = status_height(kind, data);
    bar > 0. && y >= h - bar && y < h
}

fn status_buttons(w: f32) -> [(&'static str, &'static str, f32); 3] {
    let x = (w - 280.).clamp(70., 180.);
    [
        ("undo", "Undo", x),
        ("invert", "Invert", x + 47.),
        ("clear", "Clear", x + 94.),
    ]
}

pub fn status_hit(x: f32, w: f32, data: &Data) -> Option<&'static str> {
    status_buttons(w).into_iter().find_map(|(id, _, left)| {
        let enabled = id != "undo" || data.table.store.can_undo();
        (enabled && (left..left + 45.).contains(&x)).then_some(id)
    })
}

#[test]
fn pan_tip_names_the_platform_key() {
    for zh in [false, true] {
        assert!(pan_tip(true, zh).contains("Command"));
        assert!(pan_tip(false, zh).contains("Ctrl"));
    }
}

fn pan_tip(mac: bool, zh: bool) -> &'static str {
    match (mac, zh) {
        (true, false) => "Command + drag to pan",
        (false, false) => "Ctrl + drag to pan",
        (true, true) => "按住 Command 拖动平移",
        (false, true) => "按住 Ctrl 拖动平移",
    }
}

// The status bar shares the legend overlay, so a selection changes neither
// the projection nor the cached basemap.
pub fn paint_status(pix: &mut Pixmap, dpi: f32, data: &Data, base: &crate::Base) {
    paint_attribution(pix, dpi, data, base);
    if !data.theme.show_status() {
        return;
    }
    let w = pix.width() as f32 / dpi;
    let y = pix.height() as f32 / dpi - STATUS_HEIGHT;
    rounded(pix, dpi, [0., y, w, STATUS_HEIGHT], 0., if base.dark { 0x394d61 } else { 0xdce6ee });
    rounded(pix, dpi, [0., y + 1., w, STATUS_HEIGHT - 1.], 0., if base.dark { 0x1d2937 } else { 0xf7fafc });
    let buttons = status_buttons(w);
    let name = base.fit_text(&data.name, buttons[0].2 - 16., dpi, 12., true);
    base.draw_label(pix, [10., y + 20.], &name, dpi, 12., true, if base.dark { [193, 212, 229] } else { [56, 86, 110] });
    let zh = base.chinese();
    for (id, label, left) in buttons {
        let label = match (zh, id) {
            (true, "undo") => "撤销",
            (true, "invert") => "反选",
            (true, "clear") => "清除",
            _ => base.labels.as_ref().map_or(label, |l| match id {
                "undo" => &l.undo,
                "invert" => &l.invert,
                _ => &l.clear,
            }),
        };
        let ink = if status_hit(left, w, data).is_some() {
            if base.dark { [142, 215, 235] } else { [33, 89, 121] }
        } else {
            [143, 163, 178]
        };
        let size = if base.measure(label, dpi, 11., false) > 44. { 9. } else { 11. };
        let label = base.fit_text(label, 45., dpi, size, false);
        let x = left + (45. - base.measure(&label, dpi, size, false)) / 2.;
        base.draw_label(pix, [x, y + 20.], &label, dpi, size, false, ink);
    }
    let selected = crate::map_legend::number(data.table.store.count() as u64);
    let total = crate::map_legend::number(data.rows.len() as u64);
    let mut summary = if zh {
        format!("已选 {selected} / {total}")
    } else if let Some(labels) = &base.labels {
        format!("{} {selected} / {total}", labels.selected)
    } else {
        format!("{selected} / {total} selected")
    };
    let available = w - buttons[2].2 - 57.;
    if base.measure(&summary, dpi, 11., true) > available {
        summary = format!("{selected} / {total}");
    }
    let x = w - 10. - base.measure(&summary, dpi, 11., true);
    let mac = cfg!(target_os = "macos");
    let tip = base.labels.as_ref().map_or(pan_tip(mac, zh), |l| if mac { &l.command } else { &l.ctrl });
    let left = buttons[2].2 + 57.;
    let width = base.measure(tip, dpi, 11., false);
    if left + width + 12. <= x {
        base.draw_label(pix, [left, y + 20.], tip, dpi, 11., false,
            if base.dark { [174, 198, 218] } else { [75, 103, 126] });
    }
    base.draw_label(pix, [x, y + 20.], &summary, dpi, 11., true, if base.dark { [193, 212, 229] } else { [56, 86, 110] });
}

pub fn hit([x, y]: [f32; 2], width: f32, data: &Data) -> Option<&'static str> {
    if !(0.0..HEIGHT).contains(&y) {
        return None;
    }
    let index = (0..TOOLS.len()).find(|&i| {
        let [left, w] = slot(i, width);
        (left..left + w).contains(&x)
    })?;
    let id = TOOLS[index];
    let blocked = match id {
        "zoomIn" | "zoomOut" | "pan" => !data.map_selectable(),
        "baseOptions" | "fit" | "refresh" => !data
            .layers
            .iter()
            .any(|l| l.data.as_deref().unwrap_or(data).table.dataset().epsg != 0),
        "add" => data.layers.len() >= 20,
        _ => false,
    };
    (!blocked).then_some(id)
}

pub(crate) fn rounded(pix: &mut Pixmap, dpi: f32, [x, y, w, h]: [f32; 4], r: f32, rgb: u32) {
    let mut path = tiny_skia::PathBuilder::new();
    path.move_to(x + r, y);
    path.line_to(x + w - r, y);
    path.quad_to(x + w, y, x + w, y + r);
    path.line_to(x + w, y + h - r);
    path.quad_to(x + w, y + h, x + w - r, y + h);
    path.line_to(x + r, y + h);
    path.quad_to(x, y + h, x, y + h - r);
    path.line_to(x, y + r);
    path.quad_to(x, y, x + r, y);
    path.close();
    let mut paint = Paint::default();
    paint.set_color_rgba8((rgb >> 16) as u8, (rgb >> 8) as u8, rgb as u8, 255);
    pix.fill_path(
        &path.finish().unwrap(),
        &paint,
        tiny_skia::FillRule::Winding,
        Transform::from_scale(dpi, dpi),
        None,
    );
}

pub fn paint(pix: &mut Pixmap, dpi: f32, data: &Data, base: &crate::Base) {
    static ICONS: OnceLock<Vec<Pixmap>> = OnceLock::new();
    macro_rules! icons {
        ($($n:literal),+) => {vec![$(Pixmap::decode_png(include_bytes!(concat!("../../../assets/icons/24x24/",$n,".png"))).unwrap()),+]};
    }
    let icons = ICONS.get_or_init(|| {
        icons!(
            "select",
            "invert-selection",
            "add-layer",
            "layers",
            "zoom-in",
            "zoom-out",
            "pan",
            "fit",
            "basemap",
            "refresh"
        )
    });
    // Match MapToolbar's contrast(.72) brightness(1.45) on premultiplied RGBA.
    static NIGHT: OnceLock<Vec<Pixmap>> = OnceLock::new();
    let icons = if base.dark {
        NIGHT.get_or_init(|| {
            let mut toned = icons.clone();
            for icon in &mut toned {
                for px in icon.data_mut().chunks_exact_mut(4) {
                    let alpha = px[3] as f32;
                    for channel in &mut px[..3] {
                        *channel = ((*channel as f32 * 1.044 + alpha * 0.203).min(alpha)).round() as u8;
                    }
                }
            }
            toned
        })
    } else {
        icons
    };
    let rect = |p: &mut Pixmap, x: f32, y: f32, w: f32, h: f32, [r, g, b]: [u8; 3]| {
        let mut paint = Paint::default();
        paint.set_color_rgba8(r, g, b, 255);
        p.fill_rect(
            Rect::from_xywh(x * dpi, y * dpi, w * dpi, h * dpi).unwrap(),
            &paint,
            Transform::identity(),
            None,
        );
    };
    let width = pix.width() as f32 / dpi;
    rect(pix, 0., 0., width, HEIGHT, if base.dark { [29, 41, 55] } else { [248, 250, 252] });
    rect(pix, 0., HEIGHT - 1., width, 1., if base.dark { [57, 77, 97] } else { [205, 218, 228] });
    if width >= 322. {
        for i in [4, 8] {
            rect(
                pix,
                slot(i, width)[0] - 5.,
                7.,
                1.,
                20.,
                if base.dark { [83, 100, 118] } else { [178, 196, 207] },
            );
        }
    }
    let current = serde_json::to_value(data.map_tool).unwrap();
    for (i, icon) in icons.iter().enumerate() {
        let [x, w] = slot(i, width);
        let opacity = if hit([x, 16.], width, data).is_some() {
            1.
        } else {
            0.35
        };
        if current == TOOLS[i] || (TOOLS[i] == "baseOptions" && data.basemap()) {
            rounded(pix, dpi, [x, 3., w, 27.], 5., 0x648f91);
            rounded(pix, dpi, [x + 1., 4., w - 2., 25.], 4., if base.dark { 0x305862 } else { 0xd9f1ed });
        }
        let scale = dpi * 22. / icon.width() as f32;
        pix.draw_pixmap(
            0,
            0,
            icon.as_ref(),
            &PixmapPaint {
                quality: tiny_skia::FilterQuality::Bilinear,
                opacity,
                ..Default::default()
            },
            Transform::from_row(
                scale,
                0.,
                0.,
                scale,
                (x + (w - 22.) / 2.) * dpi,
                6. * dpi,
            ),
            None,
        );
    }
}

// Keep credits visible when the toolbar is too narrow to fit them beside the buttons.
fn paint_attribution(pix: &mut Pixmap, dpi: f32, data: &Data, base: &crate::Base) {
    let width = pix.width() as f32 / dpi;
    let source = if data.basemap() && base.has_frame(data.camera) {
        "OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors"
    } else if data.basemap() {
        "Natural Earth"
    } else {
        return;
    };
    let [left, button] = slot(TOOLS.len() - 1, width);
    let x = left + button + 10.;
    let ink = if base.dark { [183, 207, 221] } else { [65, 91, 112] };
    let paper = if base.dark { 0x1d2937 } else { 0xf8fafc };
    let size = base.measure(source, dpi, 11., false);
    if size <= width - x - 5. {
        rounded(pix, dpi, [x - 2., 5., size + 4., 23.], 0., paper);
        base.draw_label(pix, [x, 21.], source, dpi, 11., false, ink);
    } else {
        let y = pix.height() as f32 / dpi - status_height(Kind::Map, data) - 15.;
        let w = base.measure(source, dpi, 9., false) + 8.;
        let x = (width - w).max(0.);
        rounded(pix, dpi, [x, y, w, 15.], 0., paper);
        base.draw_label(pix, [x + 4., y + 11.], source, dpi, 9., false, ink);
    }
}

#[test]
fn map_footer_hit_targets_use_the_current_selection() {
    let mut data = crate::model::load(
        &std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../assets/demo/Carjackings.geojson"),
    )
    .unwrap();
    assert_eq!(status_height(Kind::Scatter, &data), 0.);
    assert_eq!(status_hit(status_buttons(420.)[0].2, 420., &data), None);
    data.table.store.invert(0).unwrap();
    for w in [342., 420., 920.] {
        for (id, _, left) in status_buttons(w) {
            assert_eq!(status_hit(left + 22., w, &data), Some(id));
            assert_eq!(status_hit(left + 46., w, &data), None);
        }
    }
}
#[test]
fn toolbar_targets_do_not_overlap_the_map() {
    let d = crate::model::load(
        &std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo/Guerry.geojson"),
    )
    .unwrap();
    assert_eq!(HEIGHT, 34.);
    assert_eq!(TOOLS.last(), Some(&"refresh"));
    assert_eq!(TOOLS.iter().filter(|&&id| id == "layers").count(), 1);
    assert!(!TOOLS.contains(&"legendOptions"));
    for width in [310., 342., 420., 452., 920.] {
        let mut end = 0.;
        for (i, name) in TOOLS.iter().enumerate() {
            let [left, w] = slot(i, width);
            assert!(left >= end && left + w <= width);
            end = left + w;
            let x = left + w / 2.;
            assert_eq!(hit([x, 15.], width, &d), Some(*name));
            assert_eq!(hit([x, -1.], width, &d), None);
            assert_eq!(hit([x, HEIGHT], width, &d), None);
        }
        assert_eq!(hit([end + 4., 15.], width, &d), None);
    }
    let mut pix = Pixmap::new(960, 320).unwrap();
    paint(&mut pix, 2., &d, &crate::Base::load(&d));
    assert_eq!(pix.pixel(25, 67).unwrap().alpha(), 255);
    assert_eq!(pix.pixel(25, 68).unwrap().alpha(), 0);
}
