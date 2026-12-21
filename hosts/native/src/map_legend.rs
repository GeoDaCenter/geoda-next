//! Store fractions of available travel, independent of screen size and DPI.
//! Hit testing and painting share the same logical-pixel rectangle.
use crate::{model::Data, Base};
use tiny_skia::{Paint, Pixmap, Rect, Transform};

const HEADER: f32 = 31.;
const ROW: f32 = 24.;
const TOP: f32 = 34.;
type Point = [f32; 2];

#[derive(Default)]
pub struct Legend {
    pub position: Option<[f64; 2]>,
    pub rect: [f32; 4],
    pub dragging: Option<Point>,
    pub dirty: bool,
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
        let available = (h - TOP).max(1.);
        self.rows = (((available - HEADER - 6.) / ROW).floor().max(1.) as usize).min(self.order.len());
        self.start = self.start.min(self.order.len() - self.rows);
        let height = (HEADER + ROW * self.rows as f32 + 6.).min(available);
        ([width(w), height], [(w - width(w)).max(0.), (available - height).max(0.)])
    }
    fn fit(&mut self, size: Point) {
        let ([width, height], [dx, dy]) = self.measure(size);
        self.rect = match self.position {
            Some([x, y]) => [x as f32 * dx, TOP + y as f32 * dy, width, height],
            None => [0., TOP, width, (size[1] - TOP).max(1.)],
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
            Some([(x / dx.max(1.)).clamp(0., 1.) as f64, (y / dy.max(1.)).clamp(0., 1.) as f64])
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
        rect(x + edge, y + edge, w - 1. - edge, HEADER - 1. - edge, 0xf4f8fb);
        rect(x, y + HEADER - 1., w, 1., 0xdce6ed);
        for j in 0..3 {
            rect(x + 10., y + 11. + j as f32 * 4., 11., 1., 0x55748b);
            rect(x + w - 16., y + 10. + j as f32 * 4., 2., 2., 0x55748b);
        }
        let mut rows = Vec::new();
        for (j, &i) in self
            .order
            .iter()
            .skip(self.start)
            .take(self.rows)
            .enumerate()
        {
            let Some(e) = entries.get(i) else { continue };
            let top = y + HEADER + ROW * j as f32;
            rect(
                x + 10.,
                top + 7.,
                13.,
                13.,
                rgb(e["color"].as_str().unwrap_or("#aaaabb")),
            );
            let count = format!("({})", e["count"]);
            let label = label(e["label"].as_str().unwrap_or(""), style, &data.theme.method);
            let space = w - 38. - base.text_width(&format!(" {count}"), dpi);
            let mut display = label.chars().take(64).collect::<String>();
            if display.len() < label.len() || base.text_width(&display, dpi) > space {
                let available = space - base.text_width("…", dpi);
                while !display.is_empty() && base.text_width(&display, dpi) > available {
                    display.pop();
                }
                display.push('…');
            }
            rows.push((
                x + 30.,
                top + 17.,
                format!("{display} {count}"),
            ));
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
        base.text(
            pix,
            vec![
                (
                    x + 28.,
                    y + 20.,
                    short(&data.theme.field, ((w - 50.) / 7.) as usize),
                ),
            ],
            dpi,
        );
        base.text_color(
            pix,
            rows,
            dpi,
            if light { [38, 61, 79] } else { [255, 255, 255] },
        );
    }
}
fn short(s: &str, n: usize) -> String {
    if s.chars().count() <= n {
        s.into()
    } else {
        format!(
            "{}…",
            s.chars().take(n.saturating_sub(1)).collect::<String>()
        )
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
fn legend_moves_and_preserves_class_ids() {
    let mut panel = Legend {
        order: vec![3, 1, 2, 0, 4, 5, 6],
        ..Default::default()
    };
    panel.fit([800., 190.]);
    assert_eq!(panel.item([30., 80.]), Some(3));
    panel.scroll(-1.);
    assert_eq!(panel.item([30., 80.]), Some(1));
    assert!(!panel.press([20., 50.]));
    panel.move_to([900., 800.], [800., 450.]);
    assert_eq!(panel.inset(800.), 176.);
    assert_eq!(panel.position, Some([1., 1.]));
    panel.fit([600., 360.]);
    assert!(panel.contains([599., 359.]));
    panel.fit([800., 450.]);
    assert!(panel.contains([780., 430.]));
    panel.move_to([20., 50.], [800., 450.]);
    assert_eq!(panel.inset(800.), 176.);
    assert_eq!(panel.position, None);
    panel.dragging = None;
    assert!(!panel.press([30., 80.]));
    assert!(panel.press([30., 80.]));
    assert_eq!(
        label(
            "≤ 2.691",
            &serde_json::json!({"precision":1}),
            "geoquantile"
        ),
        "≤ 2.7"
    );
}
