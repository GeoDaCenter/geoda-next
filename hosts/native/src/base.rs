// Keep the decoded vectors and font across layer edits. Window textures
// are rebuilt on changes to the scene or viewport, never on a brush.
use crate::model::{Data, Kind, Layout, Scene};
use fontdue::Font;
use geoda_plot_core::tiles::{Basemap, BaseStyle, Line, TileView};
use std::cell::RefCell;
use std::fs;
use tiny_skia::{Color, FillRule, Paint, PathBuilder, Pixmap, Stroke, Transform};
// Electron supplies only static map controls, never dataset or layer names.
#[derive(serde::Deserialize, PartialEq)]
pub struct MapLabels {
    pub layers: String,
    pub selected: String,
    pub undo: String,
    pub invert: String,
    pub clear: String,
    pub command: String,
    pub ctrl: String,
}

pub struct Base {
    pub dark: bool,
    pub map_alpha: [u8; 2],
    pub zh: bool,
    pub labels: Option<MapLabels>,
    extent: [f64; 4],
    map: RefCell<(TileView, Basemap)>,
    style: Option<BaseStyle>,
    font: Font,
    online: Option<([f32;3], [f32;4], Pixmap)>,
}

impl Base {
    pub fn load(data: &Data) -> Self {
        let map = RefCell::new((data.tile_view(), data.tiles()));
        let font = std::env::var_os("GEODA_FONT")
            .into_iter()
            .chain(
                [
                    "/System/Library/Fonts/Supplemental/Arial.ttf",
                    "/System/Library/Fonts/Helvetica.ttc",
                    "C:/Windows/Fonts/arial.ttf",
                    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                    "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
                ]
                .map(Into::into),
            )
            .find_map(|path| Font::from_bytes(fs::read(path).ok()?, Default::default()).ok())
            .expect("No supported font. Set GEODA_FONT to the path of a TrueType font.");
        let labels = std::env::var("GEODA_MAP_LABELS").ok().and_then(|s| serde_json::from_str(&s).ok());
        Self { labels, map_alpha: [255, 80], zh: crate::enabled("GEODA_ZH"), dark: crate::enabled("GEODA_DARK"), extent: data.extent, style: data.base_style, map, font, online:None }
    }

    pub fn window_theme(&self) -> Option<winit::window::Theme> {
        use winit::window::Theme;
        Some(if self.dark { Theme::Dark } else { Theme::Light })
    }

    pub fn set_map(&mut self, extent: [f64; 4], style: Option<BaseStyle>) {
        // Transparency only affects the thematic overlay. Keep a decoded online
        // frame across opacity edits and subsequent legend or palette changes.
        let tiles = |s: BaseStyle| (s.source, s.labels, s.rivers, s.monochrome);
        if self.extent != extent || self.style.map(tiles) != style.map(tiles) {
            self.online=None;
            let view = TileView::new(extent, [0.5, 0.5, 1.], 0.);
            *self.map.get_mut() = (view, Basemap::in_view(extent, style, view));
            self.extent = extent;
        }
        self.style = style;
    }
    pub fn has_frame(&self,camera:[f32;3])->bool {
        self.online.as_ref().is_some_and(|(c,_,_)|*c==camera)
    }
    pub fn clear_frame(&mut self) {self.online=None;}

    pub fn frame(&mut self, camera:[f32;3], bounds:[f32;4], hex:&str) -> Result<(),String> {
        if hex.len()>16*1024*1024 || !bounds.iter().all(|n|n.is_finite()) ||
            bounds[2]<=0. || bounds[3]<=0. {return Err("Invalid frame".into());}
        let bytes:Vec<_>=hex.as_bytes().chunks_exact(2).filter_map(|pair|
            u8::from_str_radix(std::str::from_utf8(pair).ok()?,16).ok()).collect();
        let image=Pixmap::decode_png(&bytes).map_err(|_|"Invalid MapLibre image")?;
        self.online=Some((camera,bounds,image));
        Ok(())
    }
    #[cfg(test)]
    pub fn image(&self, k: Kind, l: Layout, dpi: f32, layer: bool, data: &Data) -> Pixmap {
        self.scene_image(k, l, dpi, layer, data, &Scene::default())
    }
    pub fn scene_image(
        &self,
        k: Kind,
        l: Layout,
        dpi: f32,
        layer: bool,
        data: &Data,
        scene: &Scene,
    ) -> Pixmap {
        let layer = layer && data.basemap();
        let max_count = *scene.totals(data).iter().max().unwrap();
        let moran = data.analysis.as_ref().filter(|_| k == Kind::Moran);
        let ext = moran.map(|a| [-a.range, a.range, -a.range, a.range]);
        let s = ext
            .as_ref()
            .map_or_else(|| data.plot.statistics(), |v| v.as_slice());
        // Auxiliary replay axes use normalized screen coordinates. Name
        // inverted quantities explicitly. Keep the primary scatter in
        // original data units, including the original vertical direction.
        let normalized = match scene.spec {
            [1, 2, 3, 0] => false,
            [1 | 2, ..] => true,
            _ => false,
        };
        let s = if normalized { &[0., 1., 1., 0.][..] } else { s };
        let number = |a: f64, b: f64, u: f32| {
            let v = a + (b - a) * f64::from(u);
            if v.abs() >= 1e5 || (b - a).abs() < 0.01 {
                format!("{v:.1e}")
            } else if (b - a).abs() > 100. {
                format!("{v:.0}")
            } else {
                format!("{v:.2}")
            }
        };
        let [w, h] = l.size;
        let mut pix = Pixmap::new((w * dpi).round() as u32, (h * dpi).round() as u32).unwrap();
        // Preview pans, resize and committed cameras all paint through here.
        // Keep the projected paths in dataset coordinates for every window.
        if k.is_map() && layer {
            let span = (f64::from(w / l.scale[0]) * self.extent[2])
                .max(f64::from(h / l.scale[1]) * self.extent[3]);
            let view = TileView::new(self.extent, data.camera, span);
            let mut cache = self.map.borrow_mut();
            if cache.0 != view {
                *cache = (view, Basemap::in_view(self.extent, self.style, view));
            }
        }
        let cache = self.map.borrow();
        let map = &cache.1;
        pix.fill(if k.is_map() && layer {
            let [r, g, b] = map.palette.water;
            Color::from_rgba8(r, g, b, 255)
        } else if k==Kind::Map {
            let [r,g,b]=data.theme.map_background_or(if self.dark { [20, 29, 39] } else { [255; 3] });
            Color::from_rgba8(r,g,b,255)
        } else if self.dark {
            Color::from_rgba8(20,29,39,255)
        } else {
            Color::WHITE
        });
        let mut labels = vec![];
        let mut draw = |paths: &[Line], land: bool, rgb: [u8; 3]| {
            let mut b = PathBuilder::new();
            for line in paths {
                for (i, p) in line.iter().enumerate() {
                    let [x, y] = if k.is_map() { l.point(*p) } else { *p };
                    if i == 0 {
                        b.move_to(x * dpi, y * dpi)
                    } else {
                        b.line_to(x * dpi, y * dpi)
                    }
                }
                if land {
                    b.close()
                }
            }
            let Some(path) = b.finish() else { return };
            let mut paint = Paint::default();
            if land {
                paint.set_color_rgba8(rgb[0], rgb[1], rgb[2], 255);
                pix.fill_path(
                    &path,
                    &paint,
                    FillRule::EvenOdd,
                    Transform::identity(),
                    None,
                );
            }
            paint.set_color_rgba8(rgb[0], rgb[1], rgb[2], 255);
            pix.stroke_path(
                &path,
                &paint,
                &Stroke {
                    width: 0.7 * dpi,
                    ..Default::default()
                },
                Transform::identity(),
                None,
            );
        };
        if k.is_map() {
            if layer {
                for paths in &map.land {
                    // Tile clipping edges do not represent national borders.
                    draw(paths, true, map.palette.land);
                }
                if let Some([roads,borders])=map.transport {
                    draw(&map.roads,false,roads);
                    draw(&map.borders,false,borders);
                }
                draw(&map.rivers, false, map.palette.river);
                let mut used: Vec<[f32; 3]> = vec![];
                let margin = Self::map_margin(k, l.size, data);
                let normalized = |x: f32, y: f32| {
                    [
                        (x - l.origin[0]) / l.scale[0],
                        (y - l.origin[1]) / l.scale[1],
                    ]
                };
                for (p, name) in &map.cities {
                    let [x, y] = l.point(*p);
                    let right = x + name
                        .chars()
                        .map(|c| self.font.metrics(c, 11. * dpi).advance_width.round() / dpi)
                        .sum::<f32>();
                    if x < 3.
                        || right > w - 3.
                        || y < 18.+crate::map_bar::height(k)
                        || y > h - 6. - margin
                        || (margin > 0. && y < 34.)
                        || used.iter().any(|[a, b, end]| {
                            x < end + 7. && right + 7. > *a && (b - y).abs() < 15.
                        })
                    {
                        continue;
                    }
                    // Avoid half-visible city labels under opaque diagnostics.
                    // The labels and polygons are cached together for the viewport.
                    let label = [normalized(x - 3., y - 12.), normalized(right + 3., y + 5.)];
                    if k.is_spatial()
                        && data.map_selectable()
                        && data.polygons.iter().any(|p| p.intersects(label))
                    {
                        continue;
                    }
                    labels.push((x, y, name.clone()));
                    used.push([x, y, right]);
                }
            }
        } else {
            for i in 0..=4 {
                let u = i as f32 / 4.;
                let [x, y] = l.point([u, 1. - u]);
                draw(
                    &[vec![[x, 32.], [x, h - 40.]], vec![[52., y], [w - 20., y]]],
                    false,
                    if self.dark { [52, 70, 89] } else { [218, 226, 234] },
                );
                labels.push((x - 9., h - 23., number(s[0], s[1], u)));
                if k == Kind::Scatter || moran.is_some() {
                    labels.push((6., y + 4., number(s[2], s[3], u)))
                } else {
                    labels.push((10., y + 4., format!("{:.0}", u * max_count as f32)))
                }
            }
            draw(
                &[vec![[52., 32.], [52., h - 40.], [w - 20., h - 40.]]],
                false,
                if self.dark { [151, 174, 196] } else { [68, 91, 111] },
            );
            if let Some(a) = moran {
                // All axes span [-range,range]. Clip the regression through
                // the origin to the frame even for |slope| greater than one.
                draw(
                    &[
                        vec![l.point([0., 0.5]), l.point([1., 0.5])],
                        vec![l.point([0.5, 0.]), l.point([0.5, 1.])],
                    ],
                    false,
                    if self.dark { [183, 206, 224] } else { [84, 113, 135] },
                );
                draw(&[moran_line(l, a.stats.moran)], false, if self.dark { [223, 142, 216] } else { [150, 62, 135] });
                labels.push((10., 18., format!("Moran’s I = {:.5}", a.stats.moran)));
                if w >= 285. {
                    labels.push((w - 140., 18., "Spatial lag of z".to_owned()));
                }
                labels.push((w / 2. - 24., h - 6., format!("z({})", a.config.field)));
            } else if normalized {
                let names = ["East", "South", "Litercy", "1−Crm_prs"];
                let [_, a, b, _] = scene.spec;
                let (a, b) = (names[a as usize], names[b as usize]);
                let x = if k == Kind::Histogram && a != b {
                    format!("({a} + {b}) / 2")
                } else {
                    a.to_owned()
                };
                let y = if k == Kind::Histogram { "Frequency" } else { b };
                labels.push((w * 0.5 - 2.8 * x.chars().count() as f32, h - 6., x));
                labels.push((16., 19., y.into()));
            } else {
                labels.push((w / 2. - 6., h - 6., data.theme.x.clone()));
                labels.push((
                    16.,
                    19.,
                    if k == Kind::Scatter {
                        data.theme.y.as_str()
                    } else {
                        "Frequency"
                    }
                    .into(),
                ));
            }
        }
        self.text(&mut pix, labels, dpi);
        if k.is_map() && layer {
            // Bounds are in world coordinates. Reproject the previous tiles
            // while the new camera is in flight. set_map invalidates style changes.
            if let Some((_,[x,y,dx,dy],frame))=&self.online {
                    let [u,v]=l.point([*x,*y]);
                    let sx=dpi*dx*l.scale[0]/frame.width() as f32;
                    let sy=dpi*dy*l.scale[1]/frame.height() as f32;
                    pix.draw_pixmap(0,0,frame.as_ref(),&tiny_skia::PixmapPaint{
                        quality:tiny_skia::FilterQuality::Bilinear,..Default::default()
                    },Transform::from_row(sx,0.,0.,sy,u*dpi,v*dpi),None);
            }
        }
        pix
    }

    // Keep the fitted map centered with equal headroom above and below.
    // The overlay is cached with each surface; a brush only changes row flags.
    fn entries(k: Kind, data: &Data) -> Option<&[serde_json::Value]> {
        let a = data.analysis.as_ref()?;
        match k {
            Kind::Cluster => Some(&a.cluster_legend),
            Kind::Significance => Some(&a.significance_legend),
            _ => None,
        }
    }
    fn columns(width: f32) -> usize {
        ((width - 8.) / 124.).floor().max(1.) as usize
    }
    pub fn map_margin(k: Kind, size: [f32; 2], data: &Data) -> f32 {
        let Some(entries) = Self::entries(k, data) else {
            return 0.;
        };
        let margin = 5. + 15. * entries.len().div_ceil(Self::columns(size[0])) as f32;
        if size[1] >= 2. * margin + 80. {
            margin
        } else {
            0.
        }
    }
    pub fn legend(&self, k: Kind, l: Layout, dpi: f32, data: &Data) -> Option<Pixmap> {
        let a = data.analysis.as_ref()?;
        let [w, h] = l.size;
        let margin = Self::map_margin(k, l.size, data);
        if margin == 0. {
            return None;
        }
        let entries = Self::entries(k, data)?;
        let mut pix = Pixmap::new((w * dpi).round() as u32, (h * dpi).round() as u32)?;
        let mut rect = |x: f32, y: f32, w: f32, h: f32, rgb: [u8; 3]| {
            let mut paint = Paint::default();
            paint.set_color_rgba8(rgb[0], rgb[1], rgb[2], 255);
            if let Some(r) = tiny_skia::Rect::from_xywh(x * dpi, y * dpi, w * dpi, h * dpi) {
                pix.fill_rect(r, &paint, Transform::identity(), None);
            }
        };
        rect(0., 0., w, 20., if self.dark { [29, 41, 55] } else { [249, 251, 253] });
        rect(0., h - margin, w, margin, if self.dark { [29, 41, 55] } else { [249, 251, 253] });
        let mode = match k {
            _ if data.table.dataset().epsg == 0 => "No geometry",
            _ if !data.map_selectable() => "Layer hidden",
            Kind::Cluster => "LISA clusters",
            _ => "Significance",
        };
        let labels_text = if w >= 325. {
            format!(
                "{mode}    ·    α = {}    ·    {}    ·    {}",
                a.config.alpha, a.config.method, a.config.field
            )
        } else {
            format!("{mode}    ·    α = {}", a.config.alpha)
        };
        let mut labels = vec![(9., 14., labels_text)];
        let cols = Self::columns(w).min(entries.len()).max(1);
        let step = (w - 8.) / cols as f32;
        for (i, item) in entries.iter().enumerate() {
            let rgb = u32::from_str_radix(item["color"].as_str()?.strip_prefix('#')?, 16).ok()?;
            let [_, r, g, b] = rgb.to_be_bytes();
            let x = 8. + step * (i % cols) as f32;
            let y = h - margin + 4. + 15. * (i / cols) as f32;
            rect(x, y, 10., 10., [r, g, b]);
            let label = item["label"].as_str()?;
            let label = if label == "Not significant" {
                "Not sig."
            } else {
                label
            };
            labels.push((x + 14., y + 9., format!("{} ({})", label, item["count"])));
        }
        self.text(&mut pix, labels, dpi);
        Some(pix)
    }

    pub(crate) fn text(&self, pix: &mut Pixmap, labels: Vec<(f32, f32, String)>, dpi: f32) {
        self.text_color(pix, labels, dpi, if self.dark { [217,231,243] } else { [38,61,79] });
    }

    fn face(&self, bold: bool) -> &Font {
        static BOLD: std::sync::OnceLock<Option<Font>> = std::sync::OnceLock::new();
        if !bold { return &self.font; }
        BOLD.get_or_init(|| [
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf",
        ].iter().find_map(|p| Font::from_bytes(fs::read(p).ok()?, Default::default()).ok()))
        .as_ref().unwrap_or(&self.font)
    }

    // Load a system fallback only if a label needs a missing CJK glyph.
    // Width, truncation and rasterization must choose the same face.
    fn glyph_face(&self, c: char, bold: bool) -> &Font {
        let face = self.face(bold);
        if c < '\u{3000}' || face.lookup_glyph_index(c) != 0 {
            return face;
        }
        static CJK: std::sync::OnceLock<Option<Font>> = std::sync::OnceLock::new();
        CJK.get_or_init(|| [
            "/System/Library/Fonts/STHeiti Light.ttc",
            "/System/Library/Fonts/Supplemental/Songti.ttc",
            "C:/Windows/Fonts/msyh.ttc",
            "C:/Windows/Fonts/simsun.ttc",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
        ].iter().find_map(|p| Font::from_bytes(fs::read(p).ok()?, Default::default()).ok()))
        .as_ref().unwrap_or(face)
    }

    pub(crate) fn chinese(&self) -> bool {
        self.zh && self.glyph_face('选', false).lookup_glyph_index('选') != 0
    }

    pub(crate) fn measure(&self, label: &str, dpi: f32, size: f32, bold: bool) -> f32 {
        label.chars().map(|c| self.glyph_face(c, bold).metrics(c, size * dpi).advance_width.round()).sum::<f32>() / dpi
    }

    pub(crate) fn fit_text(&self, label: &str, space: f32, dpi: f32, size: f32, bold: bool) -> String {
        let width = |c| self.glyph_face(c, bold).metrics(c, size * dpi).advance_width.round();
        let limit = space * dpi;
        let mut used = 0.;
        let mut end = 0;
        for (i, c) in label.char_indices() {
            used += width(c);
            if used > limit {
                return if limit < width('…') { String::new() } else { format!("{}…", &label[..end]) };
            }
            if used + width('…') <= limit { end = i + c.len_utf8(); }
        }
        label.to_owned()
    }

    pub(crate) fn text_color(&self, pix: &mut Pixmap, labels: Vec<(f32, f32, String)>, dpi: f32, ink: [u32;3]) {
        for (x, y, name) in labels {
            self.draw_label(pix, [x,y], &name, dpi, 11., false, ink);
        }
    }

    pub(crate) fn draw_label(&self, pix: &mut Pixmap, [x,y]: [f32;2], name: &str,
                             dpi: f32, size: f32, bold: bool, ink: [u32;3]) {
        let mut left = (x * dpi) as i32;
        for c in name.chars() {
            let (m, a) = self.glyph_face(c, bold).rasterize(c, size * dpi);
            for j in 0..m.height {
                for i in 0..m.width {
                    let u = left + i as i32 + m.xmin;
                    let v = (y * dpi) as i32 - m.height as i32 - m.ymin + j as i32;
                    let width = pix.width() as i32;
                    if u < 0 || v < 0 || u >= width || v >= pix.height() as i32 {
                        continue;
                    }
                    let idx = ((v * width + u) * 4) as usize;
                    let t = a[j * m.width + i] as u32;
                    for (ch, color) in ink.iter().enumerate() {
                        let z = &mut pix.data_mut()[idx + ch];
                        *z = ((*z as u32 * (255 - t) + color * t) / 255) as u8;
                    }
                }
            }
            left += m.advance_width.round() as i32;
        }
    }
}

fn moran_line(l: Layout, slope: f64) -> Line {
    let u = 0.5 / slope.abs().max(1.);
    let v = u * slope;
    vec![
        l.point([(0.5 - u) as f32, (0.5 + v) as f32]),
        l.point([(0.5 + u) as f32, (0.5 - v) as f32]),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moran_slope_is_clipped_on_symmetric_non_square_axes() {
        let l = Layout {
            size: [300., 180.],
            origin: [10., 20.],
            scale: [200., 100.],
        };
        assert_eq!(moran_line(l, 0.5), vec![[10., 95.], [210., 45.]]);
        assert_eq!(moran_line(l, -2.), vec![[60., 20.], [160., 120.]]);
        assert_eq!(moran_line(l, 0.), vec![[10., 70.], [210., 70.]]);
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn chinese_map_status_has_glyphs() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let d = crate::model::load(&dir.join("Points.geojson")).unwrap();
        let mut base = Base::load(&d);
        base.zh = true;
        for c in "撤销反选清除已并列".chars() {
            assert_ne!(base.glyph_face(c, false).lookup_glyph_index(c), 0, "{c}");
        }
        assert_eq!(base.fit_text("反选", 45., 2., 11., false), "反选");
        let mut image = Pixmap::new(1160, 60).unwrap();
        crate::map_bar::paint_status(&mut image, 2., &d, &base);
        if let Some(path) = std::env::var_os("GEODA_STATUS_CAPTURE") {
            image.save_png(path).unwrap();
        }
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn translated_map_controls_fit_and_have_glyphs() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let data = crate::model::load(&dir.join("Points.geojson")).unwrap();
        let base = Base::load(&data);
        for code in ["es", "fr", "ru", "pt"] {
            let file = dir.join(format!("../../apps/shared/{code}.json"));
            let labels: serde_json::Value = serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap();
            for key in ["Undo", "Invert", "Clear", "Layers", "Selected", "Ctrl + drag to pan", "Command + drag to pan"] {
                let label = labels[key].as_str().unwrap();
                for c in label.chars() {
                    assert_ne!(base.glyph_face(c, false).lookup_glyph_index(c), 0, "{code}: {c}");
                }
                if matches!(key, "Undo" | "Invert" | "Clear") {
                    for dpi in [1., 2.] {
                        assert_eq!(base.fit_text(label, 45., dpi, 9., false), label);
                    }
                }
            }
        }
    }

    #[test]
    fn dark_paper_preserves_class_colors() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let d = crate::model::load(&dir.join("Points.geojson")).unwrap();
        let mut base = Base::load(&d);
        let layout = d.layout(Kind::Map, [858., 430.], [0., 0., 1.]);
        let theme = d.theme.metadata();
        base.dark = true;
        let mut image = base.image(Kind::Map, layout, 1., false, &d);
        assert!(image.data().chunks_exact(4).all(|px| px == [20, 29, 39, 255]));
        crate::map_bar::paint(&mut image, 1., &d, &base);
        assert_eq!(image.pixel(3, 3).unwrap().red(), 29);
        assert_eq!(d.theme.metadata(), theme);
    }

    #[test]
    fn pan_reloads_local_atlas_features_without_changing_the_dataset() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let mut d = crate::model::load(&dir.join("ChicagoCCA.geojson")).unwrap();
        let [ox, oy, dx, dy] = d.extent;
        let base = Base::load(&d);
        let has_city = |name| base.map.borrow().1.cities.iter().any(|(_, city)| city == name);
        for (name, lon, lat) in [("Seattle", -122.33, 47.61), ("Boston", -71.06, 42.36)] {
            assert!(!has_city(name));
            let [x, y] = crate::model::project([lon, lat]);
            d.camera = [((x - ox) / dx) as f32, ((y - oy) / dy) as f32, 1.];
            let layout = crate::gpu::project_layout(&d, Kind::Map, [1146., 893.]);
            base.image(Kind::Map, layout, 1., true, &d);
            assert!(has_city(name));
        }
        assert_eq!(d.extent, [ox, oy, dx, dy]);
    }

    #[test]
    fn offline_layers_and_frequency_labels() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let d = crate::model::load(&dir.join("Points.geojson")).unwrap();
        let mut b = Base::load(&d);
        {
            let map = &b.map.borrow().1;
            assert!(!map.cities.is_empty() && !map.land.is_empty() && !map.rivers.is_empty());
        }
        b.set_map([-1., -1., 0.1, 0.1], None);
        {
            let map = &b.map.borrow().1;
            assert!(map.land.is_empty() && map.rivers.is_empty() && map.cities.is_empty());
        }
        b.set_map(d.extent, None);
        for size in [[285., 199.], [858., 430.]] {
            let layout = |kind| d.layout(kind, size, [0., 0., 1.]);
            let hist = b.image(Kind::Histogram, layout(Kind::Histogram), 2., true, &d);
            let map = b.image(Kind::Map, layout(Kind::Map), 2., true, &d);
            let blank = b.image(Kind::Map, layout(Kind::Map), 2., false, &d);
            assert!(blank.data().iter().all(|&x| x == 255));
            assert!(map
                .pixels()
                .iter()
                .any(|p| p.blue().saturating_sub(p.red()) > 20));
            assert!(map.pixels().iter().any(|p| p.red() > 240 && p.blue() < 240));
            // Each tick has a visible label to the left of the plot area.
            for tick in 0..=4 {
                let y = layout(Kind::Histogram).point([0., tick as f32 / 4.])[1] as u32 * 2;
                assert!((y - 12..y + 10).any(|v| (14..98).any(|u| hist
                    .pixel(u, v)
                    .unwrap()
                    .red()
                    < 100)));
            }
        }
    }
}
