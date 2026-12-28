//! Store fractions of available travel, independent of screen size and DPI.
//! Hit testing and painting share the same logical-pixel rectangle.
use crate::{model::Data, Base};
use tiny_skia::{Paint, Pixmap, Rect, Transform};

const HEADER: f32 = 31.;
fn row_height(width: f32) -> f32 {
    if width < 209. {
        38.
    } else {
        24.
    }
}

struct Resize {
    start: f32,
    width: f32,
    fixed: f32,
    left: bool,
    reset: bool,
}
const TOP: f32 = crate::map_bar::HEIGHT;
type Point = [f32; 2];

#[derive(Default)]
pub struct Legend {
    pub tree: crate::map_tree::Tree,
    pub position: Option<[f64; 2]>,
    pub rect: [f32; 4],
    pub dragging: Option<Point>,
    pub dirty: bool,
    pub width: Option<u16>,
    resize: Option<Resize>,
    last_edge: Option<(std::time::Instant, Point)>,
    pub revision: u64,
    bottom: f32,
    start: usize,
    rows: usize,
    order: Vec<usize>,
    click: Option<(std::time::Instant, Point, Option<usize>)>,
}
pub fn panel_width(w: f32, preferred: Option<u16>) -> f32 {
    if let Some(px) = preferred {
        return (px as f32).min(0.55 * w);
    }

    (w * 0.22).clamp(150., 225.).min(w * 0.38)
}
impl Legend {
    pub fn inset(&self, w: f32) -> f32 {
        // Keep the camera projection identical when the sidebar floats.
        panel_width(w, self.width)
    }
    fn left_handle(&self) -> bool {
        self.resize
            .as_ref()
            .map(|d| d.left)
            .unwrap_or_else(|| self.position.is_some_and(|p| p[0] > 0.5))
    }
    pub fn on_edge(&self, p: Point) -> bool {
        self.contains(p)
            && if self.left_handle() {
                p[0] < self.rect[0] + 7.
            } else {
                p[0] >= self.rect[0] + self.rect[2] - 7.
            }
    }
    pub fn resizing(&self) -> bool {
        self.resize.is_some()
    }
    pub fn end_resize(&mut self) -> bool {
        self.resize.take().is_some()
    }
    pub fn begin_resize(&mut self, p: Point, size: Point) {
        let now = std::time::Instant::now();
        let reset = self.last_edge.take().is_some_and(|(at, prev)| {
            at.elapsed().as_millis() < 420 && (prev[0] - p[0]).hypot(prev[1] - p[1]) < 5.
        });
        let left = self.left_handle();
        let width = self.rect[2];
        self.click = None;
        self.resize = Some(Resize {
            start: p[0],
            width,
            left,
            fixed: self.rect[0] + if left { width } else { 0. },
            reset,
        });
        if reset {
            self.width = None;
            self.fit(size);
            self.dirty = true;
        } else {
            self.last_edge = Some((now, p));
        }
    }
    pub fn resize_to(&mut self, x: f32, size: Point) {
        let Some(d) = &self.resize else { return };
        let delta = (x - d.start) * if d.left { -1. } else { 1. };
        if d.reset || (self.last_edge.is_some() && delta.abs() < 2.) {
            return;
        }
        self.last_edge = None;
        self.width = Some((d.width + delta).round().clamp(140., 480.) as u16);
        let width = self.inset(size[0]);
        if let Some(pos) = &mut self.position {
            let x = d.fixed - if d.left { width } else { 0. };
            pos[0] = (x / (size[0] - width).max(1.)).clamp(0., 1.) as f64;
        }
        self.fit(size);
        self.dirty = true;
    }
    fn measure(&mut self, [w, h]: Point) -> (Point, Point) {
        let available = (h - TOP - self.bottom).max(1.);
        let tree = self.tree.measure(available);
        let width = self.inset(w);
        let row = row_height(width);
        self.rows =
            (((available - tree - HEADER) / row).floor().max(0.) as usize).min(self.order.len());
        self.start = self.start.min(self.order.len() - self.rows);
        let height = (HEADER + row * self.rows as f32 + 6. + tree).min(available);
        (
            [width, height],
            [(w - width).max(0.), (available - height).max(0.)],
        )
    }
    fn fit(&mut self, size: Point) {
        let ([width, height], [dx, dy]) = self.measure(size);
        self.rect = match self.position {
            Some([x, y]) => [x as f32 * dx, TOP + y as f32 * dy, width, height],
            None => [0., TOP, width, (size[1] - TOP - self.bottom).max(1.)],
        };
        let [x,y,w,h] = self.rect;
        let tree = self.tree.height();
        self.tree.rect = [x, y+h-tree, w, tree];
    }
    pub fn contains(&self, [x, y]: Point) -> bool {
        let [l, t, w, h] = self.rect;
        x >= l && y >= t && x < l + w && y < t + h
    }
    pub fn item(&self, p: Point) -> Option<usize> {
        let y = p[1] - self.rect[1] - HEADER;
        let row = row_height(self.rect[2]);
        if !self.contains(p) || self.on_edge(p) || y < 0. || y >= row * self.rows as f32 {
            return None;
        }
        self.order.get(self.start + (y / row) as usize).copied()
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
        if self.dragging.is_none() && !self.resizing() {
            self.width = data.legend_width;
            self.position = data.legend_position;
        }
        self.bottom = crate::map_bar::status_height(crate::model::Kind::Map, data);
        self.tree.count = data.layers.len();
        self.revision = data.table.store.revision();
        let selected = data.theme.box_counts(data.table.store.bits());
        let theme = data.theme.metadata();
        let style = &theme["mapStyle"];
        let Some(entries) = theme["legend"].as_array() else {
            return;
        };
        let custom_labels = data.theme.method.strip_prefix("custom:").is_some_and(|title| {
            theme["profiles"].as_array().is_some_and(|profiles| {
                profiles.iter().any(|p| p["title"] == title && p["labels"].is_array())
            })
        });
        self.order = (0..entries.len())
            .map(|j| style["order"][j].as_u64().unwrap_or(j as u64) as usize)
            .collect();
        self.fit([pix.width() as f32 / dpi, pix.height() as f32 / dpi]);
        self.dirty = false;
        let [x, y, w, h] = self.rect;
        let rgb = |s: &str| u32::from_str_radix(s.trim_start_matches('#'), 16).unwrap_or(0xffffff);
        let bg = style["background"].as_str().map(rgb).unwrap_or(if base.dark { 0x18222f } else { 0xffffff });
        let light = (bg >> 16) * 30 + ((bg >> 8) & 255) * 59 + (bg & 255) * 11 > 14000;
        let mut rect = |x: f32, y: f32, w: f32, h: f32, rgb: u32| {
            let mut paint = Paint::default();
            paint.set_color_rgba8((rgb >> 16) as u8, (rgb >> 8) as u8, rgb as u8, 255);
            if let Some(r) = Rect::from_xywh(x * dpi, y * dpi, w * dpi, h * dpi) {
                pix.fill_rect(r, &paint, Transform::identity(), None);
            }
        };
        let edge = if self.position.is_some() { 1. } else { 0. };
        rect(x, y, w, h, if base.dark { 0x394d61 } else { 0xd6e2eb });
        rect(x + edge, y + edge, w - 1. - edge, h - edge * 2., bg);
        rect(
            x + edge,
            y + edge,
            w - 1. - edge,
            HEADER - 1. - edge,
            if base.dark { 0x1d2937 } else { 0xf4f8fb },
        );
        rect(x, y + HEADER - 1., w, 1., if base.dark { 0x394d61 } else { 0xdce6ed });
        for j in 0..3 {
            rect(x + 10., y + 11. + j as f32 * 4., 11., 1., if base.dark { 0xb6ccdd } else { 0x55748b });
            rect(x + w - 16., y + 10. + j as f32 * 4., 2., 2., if base.dark { 0xb6ccdd } else { 0x55748b });
        }
        let handle = if self.left_handle() {
            x + 1.
        } else {
            x + w - 4.
        };
        rect(
            handle,
            y + h * 0.5 - 15.,
            3.,
            30.,
            if self.resizing() { 0x007a78 } else { 0x9db5c6 },
        );
        if self.rows < entries.len() {
            let scale = (h - self.tree.rect[3] - HEADER).max(0.) / entries.len() as f32;
            rect(
                x + w - 8.,
                y + HEADER + scale * self.start as f32,
                3.,
                scale * self.rows as f32,
                0x7895ac,
            );
        }
        self.tree.paint(pix, dpi, data, base);
        let title = base.fit_text(&data.theme.field, w - 54., dpi, 13., true);
        base.draw_label(
            pix,
            [x + 28., y + 20.],
            &title,
            dpi,
            13.,
            true,
            if base.dark { [218, 236, 248] } else { [33, 69, 96] },
        );
        for (j, &i) in self
            .order
            .iter()
            .skip(self.start)
            .take(self.rows)
            .enumerate()
        {
            let Some(e) = entries.get(i) else { continue };
            let row = row_height(w);
            let top = y + HEADER + row * j as f32;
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
            let raw = e["label"].as_str().unwrap_or("");
            let label = if custom_labels {
                raw.to_owned()
            } else {
                label(raw, style, &data.theme.method)
            };
            let fill = rgb(e["color"].as_str().unwrap_or("#aaaabb"));
            let contrast = if n > 0 { !base.dark } else { light };
            if n > 0 {
                crate::map_bar::rounded(
                    pix,
                    dpi,
                    [x + 6., top + 2., w - 14., row - 3.],
                    4.,
                    if base.dark { 0x503326 } else { 0xffead8 },
                );
            }
            // Match the Web swatch, with a subtle inset border.
            let border = if style["outlines"] == false {
                fill
            } else {
                style["categoryOutlines"][i].as_str().filter(|s| !s.is_empty())
                    .or_else(|| style["outline"].as_str()).map(rgb).unwrap_or_else(|| {
                    let mut darker = 0;
                    for shift in [0, 8, 16] {
                        darker |= ((((fill >> shift) & 255) * 9) / 10) << shift;
                    }
                    darker
                })
            };
            crate::map_bar::rounded(
                pix,
                dpi,
                [x + 10., top + row / 2. - 6., 14., 14.],
                3.,
                border,
            );
            crate::map_bar::rounded(pix, dpi, [x + 11., top + row / 2. - 5., 12., 12.], 2., fill);
            let available = w - 38.;
            // Reserve the largest possible selection before brushing.
            let details = base.measure(&format!("({total}/{total})"), dpi, 11., false);
            let narrow = row > 24.;
            let wrap = narrow || base.measure(&label, dpi, 12., false) + 5. + details > available;
            let size = if wrap && !narrow { 11. } else { 12. };
            let shown = base.fit_text(&label, available, dpi, size, false);
            let start = x + 29.;
            let (cx, cy) = if wrap {
                (start, top + if narrow { 31. } else { 23. })
            } else {
                (
                    start + base.measure(&shown, dpi, size, false) + 5.,
                    top + 17.,
                )
            };
            base.draw_label(
                pix,
                [
                    start,
                    if narrow {
                        top + 15.
                    } else if wrap {
                        top + 11.
                    } else {
                        cy
                    },
                ],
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
        }
    }
}

// The rank spans are inclusive; a class can contain ties at both breaks.
#[cfg(test)]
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
    if method == "unique" {
        return s.into();
    }
    let precision = style["precision"].as_u64();
    let digits = precision.unwrap_or(3).min(15) as usize;
    let (prefix, s) = s.rsplit_once(" · ").map_or(("", s), |(prefix, interval)| {
        (&s[..prefix.len() + " · ".len()], interval)
    });
    let mut label = String::from(prefix);
    let mut token = String::new();
    for c in s.chars().chain(std::iter::once(' ')) {
        if c.is_ascii_digit() || ".-+eE".contains(c) {
            token.push(c);
            continue;
        }
        if let Ok(v) = token.parse::<f64>() {
            if sci {
                label.push_str(&format!("{v:.digits$e}"));
            } else {
                let formatted = format!("{v:.digits$}");
                let displayed = if precision.is_none() {
                    formatted.trim_end_matches('0').trim_end_matches('.')
                } else {
                    &formatted
                };
                label.push_str(if displayed == "-0" { "0" } else { displayed });
            }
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
fn automatic_precision_only_rounds_displayed_intervals() {
    let auto = serde_json::Value::Null;
    assert_eq!(label("[-0.0001, 12345.67891)", &auto, "geoquantile"), "[0, 12345.679)");
    assert_eq!(label("≤ 1.20004", &auto, "custom:Auto"), "≤ 1.2");
    assert_eq!(label("1.23456", &auto, "unique"), "1.23456");
    assert_eq!(label("1 SD · > 1.23456", &auto, "stddev"), "1 SD · > 1.235");
    assert_eq!(label("≤ 1.23456", &serde_json::json!({"precision":2}), "geoquantile"), "≤ 1.23");
}

#[test]
fn chicago_map_starts_with_tools_and_uses_compact_intervals() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
    let data = crate::model::load(&root.join("ChicagoCCA.geojson")).unwrap();
    let theme = data.theme.metadata();
    assert_eq!(data.theme.field, "2000_ASIAN");
    let rows = theme["legend"].as_array().unwrap();
    let labels: Vec<_> = rows
        .iter()
        .map(|row| {
            label(
                row["label"].as_str().unwrap(),
                &theme["mapStyle"],
                &data.theme.method,
            )
        })
        .collect();
    assert_eq!(
        labels,
        [
            "< 26.9",
            "[26.9, 125.5)",
            "[125.5, 742.1]",
            "(742.1, 2339.2]",
            "> 2339.2"
        ]
    );
    let counts: Vec<_> = rows
        .iter()
        .map(|row| row["count"].as_u64().unwrap())
        .collect();
    assert_eq!(counts, [15, 16, 15, 16, 15]);

    let base = Base::load(&data);
    let mut image = Pixmap::new(2296, 520).unwrap();
    let mut legend = Legend::default();
    crate::map_bar::paint(&mut image, 2., &data, &base);
    legend.paint(&mut image, 2., &data, &base);
    assert_eq!(legend.rect[1], 34.);
    assert_eq!(data.theme.metadata(), theme);
    if let Some(path) = std::env::var_os("GEODA_LEGEND_CAPTURE") {
        image.save_png(path).unwrap();
    }
}

#[test]
fn chicago_ties_remain_in_metadata_only() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
    let data = crate::model::load(&root.join("Carjackings.geojson")).unwrap();
    let theme = data.theme.metadata();
    let rows = theme["legend"].as_array().unwrap();
    assert_eq!(
        rows.iter().map(tied_count).collect::<Vec<_>>(),
        [0, 0, 46, 12, 0]
    );
    assert_eq!(number(1412), "1,412");
    // Only the class intervals and counts appear in either language.
    let mut base = Base::load(&data);
    let mut render = |zh| {
        base.zh = zh;
        let mut pix = Pixmap::new(1300, 800).unwrap();
        let mut panel = Legend::default();
        panel.paint(&mut pix, 2., &data, &base);
        assert_eq!(panel.rows, rows.len());
        let split = (panel.tree.rect[1] * 2.) as usize * pix.width() as usize * 4;
        (pix, split)
    };
    // The class intervals stay identical. The separate layer tree is localized.
    let (en, split) = render(false);
    let (zh, other_split) = render(true);
    assert_eq!(split, other_split);
    assert!(en.data()[..split] == zh.data()[..split]);
    assert!(en.data()[split..] != zh.data()[split..]);
    assert_eq!(data.theme.metadata(), theme);
}

#[test]
fn resize_hit_testing_reset_and_window_clamp() {
    let size = [750., 550.];
    let mut panel = Legend {
        order: vec![0, 1, 2, 3, 4],
        ..Default::default()
    };
    panel.fit(size);
    let y = TOP + HEADER + 30.;
    assert_eq!(panel.item([40., y]), Some(0));
    assert!(panel.on_edge([163., y]));
    assert_eq!(panel.item([163., y]), None);
    panel.begin_resize([163., y], size);
    panel.resize_to(283., size);
    panel.end_resize();
    assert_eq!(panel.width, Some(285));
    assert_eq!(panel.item([40., y]), Some(1));
    assert_eq!(panel.inset(400.), 220.);
    assert_eq!(panel.inset(750.), 285.);
    panel.position = Some([1., 0.]);
    panel.fit(size);
    assert!(panel.on_edge([467., y]));
    panel.begin_resize([467., y], size);
    panel.resize_to(437., size);
    panel.end_resize();
    assert_eq!(panel.rect[0] + panel.rect[2], 750.);
    assert_eq!(panel.width, Some(315));
    for _ in 0..2 {
        panel.begin_resize([436., y], size);
        panel.end_resize();
    }
    assert_eq!(panel.width, None);
    assert_eq!(panel.inset(750.), 165.);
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

#[test]
fn sidebar_resizes_and_scrolls_independently_of_legend() {
    for size in [[342.,185.],[465.,280.],[800.,500.],[1200.,950.]] {
        let mut panel = Legend { order:(0..20).collect(), bottom:32., ..Default::default() };
        panel.tree.count = 20;
        panel.fit(size);
        let [x,y,w,h]=panel.tree.rect;
        assert!(h >= 49. && y >= TOP + HEADER + row_height(w));
        assert_eq!(y+h, size[1]-32.);
        let first = [x+19.,y+panel.tree.head+12.];
        assert_eq!(panel.tree.hit(first),("visible",19));
        assert_eq!(panel.tree.hit([x+w-20.,first[1]+22.]),("down",19));
        assert!(panel.item(first).is_none());
        panel.tree.scroll(-1.);
        assert_eq!(panel.tree.hit(first),("visible",18));
        assert_eq!(panel.item([20.,TOP+HEADER+10.]),Some(0));
        panel.scroll(-1.);
        assert_eq!(panel.item([20.,TOP+HEADER+10.]),Some(1));
        assert_eq!(panel.tree.hit(first),("visible",18));
        panel.tree.collapsed=true;
        panel.fit(size);
        assert_eq!(panel.tree.rect[3],30.);
    }
}
