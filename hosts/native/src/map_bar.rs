//! The map's own logical-pixel toolbar. Hit testing and painting share the same slots.
use crate::model::{Data, Kind};
use std::sync::OnceLock;
use tiny_skia::{Paint, Pixmap, PixmapPaint, Rect, Transform};

pub const HEIGHT: f32 = 68.;
const TITLE: f32 = 34.;
const TOOLS: [&str; 12] = [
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
    "legendOptions",
    "layers",
];

// Four tool groups, followed by a color ramp and the labeled layer controls.
fn slot(i: usize, width: f32) -> [f32; 2] {
    let compact = width < 452.;
    let step = if compact {
        ((width - 66.) / 11.).min(30.)
    } else {
        29.
    };
    let gap = if compact { 0. } else { 8. };
    let x = 6. + step * i as f32 + gap * (i / 4) as f32;
    match i {
        11 => [x + gap, if compact { 54. } else { 96. }],
        10 if !compact => [x, 34.],
        _ => [x, step - 1.],
    }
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

// The status bar shares the legend overlay, so a selection changes neither
// the projection nor the cached basemap.
pub fn paint_status(pix: &mut Pixmap, dpi: f32, data: &Data, base: &crate::Base) {
    if !data.theme.show_status() {
        return;
    }
    let w = pix.width() as f32 / dpi;
    let y = pix.height() as f32 / dpi - STATUS_HEIGHT;
    rounded(pix, dpi, [0., y, w, STATUS_HEIGHT], 0., 0xdce6ee);
    rounded(pix, dpi, [0., y + 1., w, STATUS_HEIGHT - 1.], 0., 0xf7fafc);
    let buttons = status_buttons(w);
    let name = base.fit_text(&data.name, buttons[0].2 - 16., dpi, 12., true);
    base.draw_label(pix, [10., y + 20.], &name, dpi, 12., true, [56, 86, 110]);
    for (_, label, left) in buttons {
        let ink = if status_hit(left, w, data).is_some() {
            [33, 89, 121]
        } else {
            [143, 163, 178]
        };
        let x = left + (45. - base.measure(label, dpi, 11., false)) / 2.;
        base.draw_label(pix, [x, y + 20.], label, dpi, 11., false, ink);
    }
    let selected = crate::map_legend::number(data.table.store.count() as u64);
    let total = crate::map_legend::number(data.rows.len() as u64);
    let mut summary = format!("{selected} / {total} selected");
    let available = w - buttons[2].2 - 57.;
    if base.measure(&summary, dpi, 11., true) > available {
        summary = format!("{selected} / {total}");
    }
    let x = w - 10. - base.measure(&summary, dpi, 11., true);
    base.draw_label(pix, [x, y + 20.], &summary, dpi, 11., true, [56, 86, 110]);
}

pub fn hit([x, y]: [f32; 2], width: f32, data: &Data) -> Option<&'static str> {
    if !(TITLE..HEIGHT).contains(&y) {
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
    let icons =
        ICONS.get_or_init(|| icons!("28", "29", "39", "40", "30", "31", "32", "33", "34", "36"));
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
    rect(pix, 0., 0., width, HEIGHT, [248, 250, 252]);
    rect(pix, 0., 0., width, TITLE - 1., [255, 255, 255]);
    rect(pix, 0., TITLE - 1., width, 1., [220, 230, 238]);
    rect(pix, 0., HEIGHT - 1., width, 1., [205, 218, 228]);
    base.draw_label(pix, [14., 22.], "Map", dpi, 14., true, [30, 67, 97]);
    let field = base.fit_text(&data.theme.field, width - 84., dpi, 12., true);
    let field_x = width - 14. - base.measure(&field, dpi, 12., true);
    base.draw_label(pix, [field_x, 21.], &field, dpi, 12., true, [85, 114, 139]);
    let [left, button] = slot(11, width);
    rounded(pix, dpi, [left, TITLE + 3., button, 27.], 5., 0xb8cdda);
    rounded(
        pix,
        dpi,
        [left + 1., TITLE + 4., button - 2., 25.],
        4.,
        0xffffff,
    );
    let label = if button < 90. {
        "Layers"
    } else {
        "Layers & style"
    };
    let x = left + (button - base.measure(label, dpi, 12., true)) / 2.;
    base.draw_label(pix, [x, TITLE + 21.], label, dpi, 12., true, [0, 108, 103]);
    if width >= 452. {
        for i in [4, 8] {
            rect(
                pix,
                slot(i, width)[0] - 5.,
                TITLE + 7.,
                1.,
                20.,
                [178, 196, 207],
            );
        }
    }
    let current = serde_json::to_value(data.map_tool).unwrap();
    for (i, icon) in icons.iter().enumerate() {
        let [x, w] = slot(i, width);
        let opacity = if hit([x, TITLE + 16.], width, data).is_some() {
            1.
        } else {
            0.35
        };
        if current == TOOLS[i] || (TOOLS[i] == "baseOptions" && data.basemap()) {
            rounded(pix, dpi, [x, TITLE + 3., w, 27.], 5., 0x648f91);
            rounded(pix, dpi, [x + 1., TITLE + 4., w - 2., 25.], 4., 0xd9f1ed);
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
                (TITLE + 6.) * dpi,
            ),
            None,
        );
    }
    let colors = data.theme.metadata();
    if let Some(entries) = colors["legend"].as_array() {
        let [ramp, span] = slot(10, width);
        let step = (span - 2.) / entries.len().clamp(1, 8) as f32;
        for (i, e) in entries.iter().take(8).enumerate() {
            if let Some(rgb) = e["color"]
                .as_str()
                .and_then(|s| u32::from_str_radix(s.trim_start_matches('#'), 16).ok())
            {
                rect(
                    pix,
                    ramp + 1. + step * i as f32,
                    TITLE + 9.,
                    step,
                    15.,
                    [(rgb >> 16) as u8, (rgb >> 8) as u8, rgb as u8],
                );
            }
        }
    }
    let source = if data.basemap() && base.has_frame(data.camera) {
        "OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors"
    } else if data.basemap() {
        "Natural Earth"
    } else {
        return;
    };
    let x = left + button + 10.;
    if base.measure(source, dpi, 11., false) <= width - x - 5. {
        base.draw_label(
            pix,
            [x, TITLE + 21.],
            source,
            dpi,
            11.,
            false,
            [65, 91, 112],
        );
    } else {
        // Keep the full attribution on narrow maps as a second line in the header.
        rect(pix, 0., 0., width, TITLE - 1., [255, 255, 255]);
        base.draw_label(pix, [12., 14.], "Map", dpi, 13., true, [30, 67, 97]);
        base.draw_label(pix, [field_x, 14.], &field, dpi, 12., true, [85, 114, 139]);
        base.draw_label(pix, [12., 28.], source, dpi, 9., false, [65, 91, 112]);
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
    for width in [342., 420., 452., 920.] {
        let mut end = 0.;
        for (i, name) in TOOLS.iter().enumerate() {
            let [left, w] = slot(i, width);
            assert!(left >= end && left + w <= width);
            end = left + w;
            let x = left + w / 2.;
            assert_eq!(hit([x, TITLE + 15.], width, &d), Some(*name));
            assert_eq!(hit([x, TITLE - 1.], width, &d), None);
            assert_eq!(hit([x, HEIGHT], width, &d), None);
        }
    }
    let mut pix = Pixmap::new(960, 320).unwrap();
    paint(&mut pix, 2., &d, &crate::Base::load(&d));
    assert_eq!(pix.pixel(25, 135).unwrap().alpha(), 255);
    assert_eq!(pix.pixel(25, 136).unwrap().alpha(), 0);
}
