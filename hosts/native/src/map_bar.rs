//! The map's own logical-pixel toolbar. Hit testing and painting share the same slots.
use crate::model::{Data, Kind};
use std::sync::OnceLock;
use tiny_skia::{Paint, Pixmap, PixmapPaint, Rect, Transform};

const TOOLS: [&str; 11] = [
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
];
const START: f32 = 5.;
const STEP: f32 = 30.;
pub fn height(kind: Kind) -> f32 {
    static ENABLED: OnceLock<bool> = OnceLock::new();
    if kind == Kind::Map && *ENABLED.get_or_init(|| crate::enabled("GEODA_MAP_BAR")) {
        58.
    } else {
        0.
    }
}
pub fn hit([x, y]: [f32; 2], data: &Data) -> Option<&'static str> {
    if !(0.0..34.).contains(&y) || x < START {
        return None;
    }
    let id = *TOOLS.get(((x - START) / STEP) as usize)?;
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
    rect(pix, 0., 0., width, 34., [248, 250, 252]);
    rect(pix, 0., 33., width, 1., [205, 218, 228]);
    let current = serde_json::to_value(data.map_tool).unwrap();
    for (i, icon) in icons.iter().enumerate() {
        let x = START + STEP * i as f32;
        let opacity = if hit([x, 16.], data).is_some() {
            1.
        } else {
            0.35
        };
        if current == TOOLS[i] || (TOOLS[i] == "baseOptions" && data.basemap()) {
            rect(pix, x + 1., 3., 28., 27., [212, 239, 235]);
            rect(pix, x + 1., 30., 28., 2., [0, 119, 113]);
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
            Transform::from_row(scale, 0., 0., scale, (x + 4.) * dpi, 5. * dpi),
            None,
        );
    }
    let colors = data.theme.metadata();
    if let Some(entries) = colors["legend"].as_array() {
        let step = 24. / entries.len().clamp(1, 8) as f32;
        for (i, e) in entries.iter().take(8).enumerate() {
            if let Some(rgb) = e["color"]
                .as_str()
                .and_then(|s| u32::from_str_radix(s.trim_start_matches('#'), 16).ok())
            {
                rect(
                    pix,
                    308. + step * i as f32,
                    9.,
                    step,
                    15.,
                    [(rgb >> 16) as u8, (rgb >> 8) as u8, rgb as u8],
                );
            }
        }
    }
    // Use the same assignments, display order and labels as Layers & style.
    // Keep the full legend there when a wide range of classes will not fit.
    rect(pix, 0., 34., width, 24., [255, 255, 255]);
    if let Some(entries) = colors["legend"].as_array() {
        let mut x = 9.;
        let mut labels = Vec::new();
        for j in 0..entries.len() {
            let i = colors["mapStyle"]["order"][j].as_u64().unwrap_or(j as u64) as usize;
            let Some(entry) = entries.get(i) else { continue };
            let title = format!("{} ({})", entry["label"].as_str().unwrap_or(""), entry["count"]);
            let step = 25. + title.chars().count() as f32 * 6.9;
            if x + step > width - 24. {
                labels.push((x, 50., format!("+{}", entries.len()-j)));
                break;
            }
            if let Some(rgb) = entry["color"].as_str().and_then(|s| u32::from_str_radix(s.trim_start_matches('#'),16).ok()) {
                rect(pix,x,40.,11.,11.,[(rgb>>16) as u8,(rgb>>8) as u8,rgb as u8]);
            }
            labels.push((x+15.,50.,title));
            x += step;
        }
        base.text(pix,labels,dpi);
    }
    let source = if data.basemap() && base.has_frame(data.camera) {
        "  ·  OpenFreeMap  ·  © OpenMapTiles  ·  © OpenStreetMap contributors"
    } else if data.basemap() {
        "  ·  Natural Earth"
    } else {
        ""
    };
    base.text(
        pix,
        vec![(341., 21., format!("{}{}", data.theme.field, source))],
        dpi,
    );
}

#[test]
fn toolbar_targets_do_not_overlap_the_map() {
    let d = crate::model::load(
        &std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo/Guerry.geojson"),
    )
    .unwrap();
    for (i, name) in TOOLS.iter().enumerate() {
        let x = START + STEP * (i as f32 + 0.5);
        assert_eq!(hit([x, 15.], &d), Some(*name));
        assert_eq!(hit([x, 34.], &d), None);
    }
    let mut pix = Pixmap::new(960, 320).unwrap();
    paint(&mut pix, 2., &d, &crate::Base::load(&d));
    assert_eq!(pix.pixel(25, 63).unwrap().red(), 0);
    assert_eq!(pix.pixel(25, 68).unwrap().alpha(), 255);
    assert_eq!(pix.pixel(25, 116).unwrap().alpha(), 0);
}
