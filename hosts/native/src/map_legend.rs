//! Store fractions of available travel, independent of screen size and DPI.
//! Hit testing and painting share the same logical-pixel rectangle.
use crate::{model::Data, Base};
use tiny_skia::{Paint, Pixmap, Rect, Transform};

const HEADER: f32 = 31.;
const ROW: f32 = 24.;
const TOP: f32 = crate::map_bar::HEIGHT;
type Point = [f32; 2];

#[derive(Default)]
pub struct Legend {
    pub position: Option<[f64; 2]>,
    pub rect: [f32; 4],
    pub dragging: Option<Point>,
    pub dirty: bool,
    pub revision: u64,
    bottom: f32,
    start: usize,
    rows: usize,
    order: Vec<usize>,
    click: Option<(std::time::Instant, Point, Option<usize>)>,
}
fn width(w: f32) -> f32 {
    (w * 0.22).clamp(150., 225.).min(w * 0.38)
}
impl Legend {
    pub fn inset(&self, w: f32) -> f32 {
        // Keep the camera projection identical when the sidebar floats.
        width(w)
    }
    fn measure(&mut self, [w, h]: Point) -> (Point, Point) {
        let available = (h - TOP - self.bottom).max(1.);
        self.rows =
            (((available - HEADER - 6.) / ROW).floor().max(1.) as usize).min(self.order.len());
        self.start = self.start.min(self.order.len() - self.rows);
        let height = (HEADER + ROW * self.rows as f32 + 6.).min(available);
        (
            [width(w), height],
            [(w - width(w)).max(0.), (available - height).max(0.)],
        )
    }
    fn fit(&mut self, size: Point) {
        let ([width, height], [dx, dy]) = self.measure(size);
        self.rect = match self.position {
            Some([x, y]) => [x as f32 * dx, TOP + y as f32 * dy, width, height],
            None => [0., TOP, width, (size[1] - TOP - self.bottom).max(1.)],
        };
    }
    pub fn contains(&self, [x, y]: Point) -> bool {
        let [l, t, w, h] = self.rect;
        x >= l && y >= t && x < l + w && y < t + h
    }
    pub fn item(&self, p: Point) -> Option<usize> {
        let y = p[1] - self.rect[1] - HEADER;
        if !self.contains(p) || y < 0. || y >= ROW * self.rows as f32 {
            return None;
        }
        self.order.get(self.start + (y / ROW) as usize).copied()
    }
    pub fn press(&mut self, p: Point) -> bool {
        if p[0] >= self.rect[0] + self.rect[2] - 28. && p[1] < self.rect[1] + HEADER {
            self.click = None;
            return true;
        }
        let now = std::time::Instant::now();
        let row = self.item(p);
        if let Some((time, last, old)) = self.click.take() {
            if time.elapsed().as_millis() < 420
                && row == old
                && (p[0] - last[0]).hypot(p[1] - last[1]) < 5.
            {
                self.dragging = None;
                return true;
            }
        }
        self.click = Some((now, p, row));
        if p[1] < self.rect[1] + HEADER {
            self.dragging = Some([p[0] - self.rect[0], p[1] - self.rect[1]]);
        }
        false
    }
    pub fn move_to(&mut self, p: Point, size: Point) {
        let Some(offset) = self.dragging else { return };
        if let Some((_, start, _)) = self.click {
            if (start[0] - p[0]).hypot(start[1] - p[1]) < 4. {
                return;
            }
        }
        self.click = None;
        let x = p[0] - offset[0];
        let y = p[1] - offset[1] - TOP;
        let (_, [dx, dy]) = self.measure(size);
        self.position = if x <= 16. && y <= 16. {
            None
        } else {
            Some([
                (x / dx.max(1.)).clamp(0., 1.) as f64,
                (y / dy.max(1.)).clamp(0., 1.) as f64,
            ])
        };
        self.fit(size);
        self.dirty = true;
    }
    pub fn scroll(&mut self, dy: f32) {
        self.start = (self.start as i32 - dy.signum() as i32)
            .clamp(0, (self.order.len() - self.rows) as i32) as usize;
        self.dirty = true;
    }
    pub fn paint(&mut self, pix: &mut Pixmap, dpi: f32, data: &Data, base: &Base) {
        if self.dragging.is_none() {
            self.position = data.legend_position;
        }
        self.bottom = crate::map_bar::status_height(crate::model::Kind::Map, data);
        self.revision = data.table.store.revision();
        let selected = data.theme.box_counts(data.table.store.bits());
        let theme = data.theme.metadata();
        let style = &theme["mapStyle"];
        let Some(entries) = theme["legend"].as_array() else {
            return;
        };
        self.order = (0..entries.len())
            .map(|j| style["order"][j].as_u64().unwrap_or(j as u64) as usize)
            .collect();
        self.fit([pix.width() as f32 / dpi, pix.height() as f32 / dpi]);
        self.dirty = false;
        let [x, y, w, h] = self.rect;
        let rgb = |s: &str| u32::from_str_radix(s.trim_start_matches('#'), 16).unwrap_or(0xffffff);
        let bg = rgb(style["background"].as_str().unwrap_or("#ffffff"));
        let light = (bg >> 16) * 30 + ((bg >> 8) & 255) * 59 + (bg & 255) * 11 > 14000;
        let mut rect = |x: f32, y: f32, w: f32, h: f32, rgb: u32| {
            let mut paint = Paint::default();
            paint.set_color_rgba8((rgb >> 16) as u8, (rgb >> 8) as u8, rgb as u8, 255);
            if let Some(r) = Rect::from_xywh(x * dpi, y * dpi, w * dpi, h * dpi) {
                pix.fill_rect(r, &paint, Transform::identity(), None);
            }
        };
        let edge = if self.position.is_some() { 1. } else { 0. };
        rect(x, y, w, h, 0xd6e2eb);
        rect(x + edge, y + edge, w - 1. - edge, h - edge * 2., bg);
        rect(
            x + edge,
            y + edge,
            w - 1. - edge,
            HEADER - 1. - edge,
            0xf4f8fb,
        );
        rect(x, y + HEADER - 1., w, 1., 0xdce6ed);
        for j in 0..3 {
            rect(x + 10., y + 11. + j as f32 * 4., 11., 1., 0x55748b);
            rect(x + w - 16., y + 10. + j as f32 * 4., 2., 2., 0x55748b);
        }
        if self.rows < entries.len() {
            let scale = (h - HEADER) / entries.len() as f32;
            rect(
                x + w - 5.,
                y + HEADER + scale * self.start as f32,
                3.,
                scale * self.rows as f32,
                0x7895ac,
            );
        }
        let title = base.fit_text(&data.theme.field, w - 54., dpi, 13., true);
        base.draw_label(
            pix,
            [x + 28., y + 20.],
            &title,
            dpi,
            13.,
            true,
            [33, 69, 96],
        );
        for (j, &i) in self
            .order
            .iter()
            .skip(self.start)
            .take(self.rows)
            .enumerate()
        {
            let Some(e) = entries.get(i) else { continue };
            let top = y + HEADER + ROW * j as f32;
            let n = selected
                .as_ref()
                .and_then(|counts| counts.get(i))
                .copied()
                .unwrap_or(0);
            let total = number(e["count"].as_u64().unwrap_or(0));
            let count = if n > 0 {
                format!("({}/{total})", number(n as u64))
            } else {
                format!("({total})")
            };
            let label = label(e["label"].as_str().unwrap_or(""), style, &data.theme.method);
            let tied = tied_count(e);
            let ties = if tied > 0 {
                format!("{tied} tied")
            } else {
                String::new()
            };
            let fill = rgb(e["color"].as_str().unwrap_or("#aaaabb"));
            let contrast = light || n > 0;
            if n > 0 {
                crate::map_bar::rounded(
                    pix,
                    dpi,
                    [x + 6., top + 2., w - 14., ROW - 3.],
                    4.,
                    0xffead8,
                );
            }
            // Match the Web swatch, with a subtle inset border.
            let border = if style["outlines"] == false {
                fill
            } else {
                style["outline"].as_str().map(rgb).unwrap_or_else(|| {
                    let mut darker = 0;
                    for shift in [0, 8, 16] {
                        darker |= ((((fill >> shift) & 255) * 9) / 10) << shift;
                    }
                    darker
                })
            };
            crate::map_bar::rounded(pix, dpi, [x + 10., top + 6., 14., 14.], 3., border);
            crate::map_bar::rounded(pix, dpi, [x + 11., top + 7., 12., 12.], 2., fill);
            let available = w - 38.;
            let width = |s| base.measure(s, dpi, 11., false);
            let gap = if tied > 0 { 6. } else { 0. };
            let details = width(&count) + gap + width(&ties);
            let wrap = base.measure(&label, dpi, 12., false) + 5. + details > available;
            let size = if wrap { 11. } else { 12. };
            let shown = base.fit_text(&label, available, dpi, size, false);
            let start = x + 29.;
            let (cx, cy) = if wrap {
                (start, top + 23.)
            } else {
                (
                    start + base.measure(&shown, dpi, size, false) + 5.,
                    top + 17.,
                )
            };
            base.draw_label(
                pix,
                [start, if wrap { top + 11. } else { cy }],
                &shown,
                dpi,
                size,
                false,
                if contrast {
                    [47, 70, 96]
                } else {
                    [255, 255, 255]
                },
            );
            let count = base.fit_text(&count, available, dpi, 11., false);
            base.draw_label(
                pix,
                [cx, cy],
                &count,
                dpi,
                11.,
                false,
                if contrast {
                    [98, 116, 141]
                } else {
                    [223, 234, 247]
                },
            );
            if tied > 0 {
                let tx = cx + width(&count) + gap;
                let text = base.fit_text(&ties, start + available - tx, dpi, 11., false);
                base.draw_label(
                    pix,
                    [tx, cy],
                    &text,
                    dpi,
                    11.,
                    false,
                    if contrast {
                        [128, 85, 53]
                    } else {
                        [255, 211, 154]
                    },
                );
            }
        }
    }
}

// The rank spans are inclusive; a class can contain ties at both breaks.
fn tied_count(entry: &serde_json::Value) -> u64 {
    entry["ranks"]["ties"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|t| Some(t["last"].as_u64()?.checked_sub(t["first"].as_u64()?)? + 1))
        .sum()
}

pub(crate) fn number(n: u64) -> String {
    if n < 1000 {
        n.to_string()
    } else {
        format!("{},{:03}", number(n / 1000), n % 1000)
    }
}

fn label(s: &str, style: &serde_json::Value, method: &str) -> String {
    let sci = style["scientific"].as_bool() == Some(true);
    if method == "unique" || method.starts_with("custom:") || (!sci && style["precision"].is_null())
    {
        return s.into();
    }
    let digits = style["precision"].as_u64().unwrap_or(4).min(15) as usize;
    let mut label = String::new();
    let mut token = String::new();
    for c in s.chars().chain(std::iter::once(' ')) {
        if c.is_ascii_digit() || ".-+eE".contains(c) {
            token.push(c);
            continue;
        }
        if let Ok(v) = token.parse::<f64>() {
            label.push_str(&if sci {
                format!("{v:.digits$e}")
            } else {
                format!("{v:.digits$}")
            });
        } else {
            label.push_str(&token)
        }
        token.clear();
        label.push(c);
    }
    label.pop();
    label
}
#[test]
fn chicago_break_ties_match_web() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
    let data = crate::model::load(&root.join("Carjackings.geojson")).unwrap();
    let theme = data.theme.metadata();
    let rows = theme["legend"].as_array().unwrap();
    assert_eq!(
        rows.iter().map(tied_count).collect::<Vec<_>>(),
        [0, 0, 46, 12, 0]
    );
    assert_eq!(number(1412), "1,412");
}

#[test]
fn legend_moves_and_preserves_class_ids() {
    let mut panel = Legend {
        order: vec![3, 1, 2, 0, 4, 5, 6],
        ..Default::default()
    };
    panel.fit([800., 224.]);
    assert_eq!(panel.item([30., TOP + HEADER + 10.]), Some(3));
    panel.scroll(-1.);
    assert_eq!(panel.item([30., TOP + HEADER + 10.]), Some(1));
    assert!(!panel.press([20., TOP + 16.]));
    panel.move_to([900., 800.], [800., 450.]);
    assert_eq!(panel.inset(800.), 176.);
    assert_eq!(panel.position, Some([1., 1.]));
    panel.fit([600., 360.]);
    assert!(panel.contains([599., 359.]));
    panel.fit([800., 450.]);
    assert!(panel.contains([780., 430.]));
    panel.move_to([20., TOP + 16.], [800., 450.]);
    assert_eq!(panel.inset(800.), 176.);
    assert_eq!(panel.position, None);
    panel.dragging = None;
    assert!(!panel.press([30., TOP + HEADER + 10.]));
    assert!(panel.press([30., TOP + HEADER + 10.]));
    assert_eq!(
        label(
            "≤ 2.691",
            &serde_json::json!({"precision":1}),
            "geoquantile"
        ),
        "≤ 2.7"
    );
}
