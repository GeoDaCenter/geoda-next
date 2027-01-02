//! Native map layer tree. The row index is always derived from the current
//! paint order, topmost first. The project owns the active layer and selection.
use crate::{map_bar::rounded, model::Data, Base};
use tiny_skia::Pixmap;

const HEAD: f32 = 30.;
pub const ROW: f32 = 49.;
#[derive(Default)]
pub struct Tree {
    pub count: usize,
    pub collapsed: bool,
    first: usize,
    pub head: f32,
    rows: usize,
    pub rect: [f32; 4],
}
impl Tree {
    pub fn measure(&mut self, h: f32) -> f32 {
        // At the 185px window minimum keep one class and one layer
        // reachable even when the status bar is visible.
        let space = (h - 69.).min(h * 0.56);
        self.head = if space < HEAD + ROW && !self.collapsed {
            0.
        } else {
            HEAD
        };
        if self.count == 0 || space < self.head {
            self.rows = 0;
            return 0.;
        }
        self.rows = if self.collapsed {
            0
        } else {
            (((space - self.head) / ROW).floor() as usize).min(self.count)
        };
        self.first = self.first.min(self.count - self.rows);
        self.height()
    }
    pub fn height(&self) -> f32 {
        if self.count == 0 {
            0.
        } else {
            self.head + ROW * self.rows as f32
        }
    }
    pub fn contains(&self, [x, y]: [f32; 2]) -> bool {
        let [l, t, w, h] = self.rect;
        x >= l && x < l + w && y >= t && y < t + h
    }
    pub fn scroll(&mut self, dy: f32) {
        self.first = (self.first as i32 - dy.signum() as i32)
            .clamp(0, (self.count - self.rows) as i32) as usize;
    }
    pub fn hit(&self, [x, y]: [f32; 2]) -> (&'static str, usize) {
        let [l, t, w, _] = self.rect;
        let right = l + w - x;
        let offset = y - t - self.head;
        if offset < 0. {
            return (if right < 35. { "layers" } else { "toggle" }, 0);
        }
        let index = self.count - 1 - self.first - (offset / ROW) as usize;
        let dy = offset % ROW;
        let action = if dy < 25. {
            if x - l < 32. {
                "visible"
            } else if right < 33. {
                "layerOptions"
            } else {
                "activate"
            }
        } else if right < 32. {
            if index > 0 {
                "down"
            } else {
                ""
            }
        } else if right < 57. {
            if index + 1 < self.count {
                "up"
            } else {
                ""
            }
        } else {
            "fitlayer"
        };
        (action, index)
    }
    pub fn paint(&self, pix: &mut Pixmap, dpi: f32, d: &Data, base: &Base) {
        let [x, y, w, h] = self.rect;
        if h == 0. {
            return;
        }
        let (ink, muted, bg, edge, current) = if base.dark {
            (
                [220, 233, 244],
                [160, 186, 204],
                0x1d2937,
                0x394d61,
                0x194744,
            )
        } else {
            ([33, 69, 96], [87, 115, 138], 0xf4f8fb, 0xd6e2eb, 0xe6f5f1)
        };
        let text = |pix: &mut Pixmap,
                    left: f32,
                    top: f32,
                    s: &str,
                    width: f32,
                    size: f32,
                    bold: bool,
                    color| {
            let title = base.fit_text(s, width.max(0.), dpi, size, bold);
            base.draw_label(pix, [x + left, top], &title, dpi, size, bold, color);
        };
        if self.head > 0. {
            rounded(pix, dpi, [x + 1., y, w - 3., HEAD], 0., bg);
            rounded(pix, dpi, [x + 1., y, w - 3., 1.], 0., edge);
            let name = if base.chinese() { "图层" } else { base.labels.as_ref().map_or("Layers", |l| &l.layers) };
            let mark = if self.collapsed { ">" } else { "−" };
            text(
                pix,
                10.,
                y + 20.,
                &format!("{mark}  {name} ({})", self.count),
                w - 44.,
                13.,
                true,
                ink,
            );
            text(pix, w - 28., y + 17., "...", 19., 13., true, ink);
        }
        let counts = d.association_counts();
        for row in 0..self.rows {
            let i = self.count - 1 - self.first - row;
            let layer = &d.layers[i];
            let data = layer.data.as_deref().unwrap_or(d);
            let active = layer.data.is_none();
            let top = y + self.head + ROW * row as f32;
            rounded(
                pix,
                dpi,
                [x + 1., top, w - 3., ROW],
                0.,
                if active {
                    current
                } else if base.dark {
                    0x18222f
                } else {
                    0xffffff
                },
            );
            rounded(pix, dpi, [x + 1., top, w - 3., 1.], 0., edge);
            rounded(
                pix,
                dpi,
                [x + 12., top + 7., 13., 13.],
                3.,
                if layer.visible { 0x127b72 } else { 0x879cab },
            );
            if layer.visible {
                rounded(pix, dpi, [x + 15., top + 10., 7., 7.], 2., 0xffffff);
            } else {
                rounded(pix, dpi, [x + 13., top + 8., 11., 11.], 2., bg);
            }
            text(
                pix,
                32.,
                top + 18.,
                &data.name,
                w - 64.,
                12.,
                active,
                if layer.visible { ink } else { muted },
            );
            text(pix, w - 28., top + 15., "...", 19., 13., true, ink);
            // Connect the layer name to its selection count.
            rounded(pix, dpi, [x + 18., top + 23., 1., ROW - 34.], 0., edge);
            rounded(pix, dpi, [x + 18., top + 35., 9., 1.], 0., edge);
            let selected = counts
                .as_array()
                .and_then(|a| a.iter().find(|v| v["target"] == i))
                .and_then(|v| v["related"].as_u64())
                .unwrap_or(data.table.store.count() as u64);
            let label = if base.chinese() { "已选" } else { base.labels.as_ref().map_or("selected", |l| &l.selected) };
            let count = format!("{selected}/{}", data.rows.len());
            let summary = if w >= 193. {
                format!("{count} {label}")
            } else {
                count
            };
            text(pix, 32., top + 39., &summary, w - 92., 11., false, muted);
            for (left, up, enabled) in
                [(w - 51., true, i + 1 < self.count), (w - 26., false, i > 0)]
            {
                let color = if !enabled {
                    0x96a8b5
                } else if base.dark {
                    0x96d8d5
                } else {
                    0x176d6b
                };
                rounded(pix, dpi, [x + left + 5., top + 29., 2., 11.], 0., color);
                for a in 0..5 {
                    let off = a as f32;
                    let yy = top + if up { 29. + off } else { 38. - off };
                    for sign in [-1., 1.] {
                        rounded(
                            pix,
                            dpi,
                            [x + left + 5. + off * sign, yy, 2., 2.],
                            0.,
                            color,
                        );
                    }
                }
            }
        }
        if self.rows > 0 && self.rows < self.count {
            let step = (h - self.head) / self.count as f32;
            rounded(
                pix,
                dpi,
                [
                    x + w - 7.,
                    y + self.head + step * self.first as f32,
                    3.,
                    step * self.rows as f32,
                ],
                1.,
                0x7895ac,
            );
        }
    }
}
