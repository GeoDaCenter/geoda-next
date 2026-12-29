use crate::model::{Data, Layout};
use geoda_plot_core::polygon::Polygon;
use tiny_skia::{FillRule, Paint, Path, PathBuilder, Pixmap, PixmapPaint, Stroke, Transform};

fn path(part: &Polygon, layout: Layout, dpi: f32) -> Option<Path> {
    let mut path = PathBuilder::new();
    for ring in &part.rings {
        for (i, p) in ring.iter().enumerate() {
            let [x, y] = layout.point(*p);
            if i == 0 {
                path.move_to(x * dpi, y * dpi)
            } else {
                path.line_to(x * dpi, y * dpi)
            }
        }
        path.close()
    }
    path.finish()
}

// Active polygons cache row IDs rather than colors to keep linked highlighting on the GPU.
pub fn raster(parts: &[Polygon], layout: Layout, dpi: f32, width: u32, height: u32) -> Pixmap {
    let mut pix = Pixmap::new(width, height).unwrap();
    let mut paint = Paint::default();
    paint.anti_alias = false;
    for part in parts {
        let [r, g, b, _] = (part.slot as u32 + 1).to_le_bytes();
        paint.set_color_rgba8(r, g, b, 255);
        if let Some(p) = path(part, layout, dpi) {
            pix.fill_path(&p, &paint, FillRule::EvenOdd, Transform::identity(), None)
        }
    }
    pix
}

fn static_layer(pix: &mut Pixmap, d: &Data, l: Layout, dpi: f32) {
    let mut fill = Paint::default();
    let mut outline = Paint::default();
    outline.set_color_rgba8(247, 250, 255, 255);
    for part in &d.polygons {
        if let Some(path) = path(part, l, dpi) {
            let [r, g, b] = d.theme.colors[part.slot];
            fill.set_color_rgba8(r, g, b, 255);
            pix.fill_path(&path, &fill, FillRule::EvenOdd, Transform::identity(), None);
            pix.stroke_path(
                &path,
                &outline,
                &Stroke::default(),
                Transform::identity(),
                None,
            );
        }
    }
    let radius = dpi * if d.rows.len() < 1000 { 4. } else { 1.65 };
    for (&[u, v, _, _], &[r, g, b]) in d.rows.iter().zip(&d.theme.colors) {
        if u < 0. || v < 0. {
            continue;
        }
        let [x, y] = l.point([u, v]).map(|x| x * dpi);
        if x < -radius
            || y < -radius
            || x > pix.width() as f32 + radius
            || y > pix.height() as f32 + radius
        {
            continue;
        }
        if let Some(path) = PathBuilder::from_circle(x, y, radius) {
            fill.set_color_rgba8(r, g, b, 255);
            pix.fill_path(&path, &fill, FillRule::Winding, Transform::identity(), None);
        }
    }
}

// Raster edges of the union deliver the visual Only Map Boundary option,
// including holes and overlaps. The underlying features stay independent.
fn styled(
    pix: &mut Pixmap,
    d: &Data,
    l: Layout,
    dpi: f32,
    opacity: f32,
    style: &geoda_plot_core::layer_associations::Appearance,
) {
    let (w, h) = (pix.width(), pix.height());
    let mut one = Pixmap::new(w, h).unwrap();
    let mut paint = Paint::default();
    if !d.polygons.is_empty() {
        let ids = raster(&d.polygons, l, dpi, w, h);
        let id = |k: usize| {
            let p = ids.pixels()[k];
            (p.red() as usize) | ((p.green() as usize) << 8) | ((p.blue() as usize) << 16)
        };
        let width = w as usize;
        for (i, pixel) in one.pixels_mut().iter_mut().enumerate() {
            let slot = id(i);
            if slot == 0 {
                continue;
            }
            let different = |j| {
                if style.boundary {
                    id(j) == 0
                } else {
                    id(j) != slot
                }
            };
            let edge = style.visible
                && ((i % width > 0 && different(i - 1))
                    || (i % width + 1 < width && different(i + 1))
                    || (i >= width && different(i - width))
                    || (i + width < ids.pixels().len() && different(i + width)));
            if !edge && (opacity == 0. || style.boundary) {
                continue;
            }
            let [r, g, b] = if edge {
                style.outline
            } else {
                style.fill.unwrap_or(d.theme.colors[slot - 1])
            };
            *pixel = tiny_skia::ColorU8::from_rgba(
                r,
                g,
                b,
                if edge {
                    255
                } else {
                    (opacity * 255.).round() as u8
                },
            )
            .premultiply();
        }
    }
    let radius = dpi * style.radius.map(f32::from)
        .unwrap_or(if d.rows.len() < 1000 { 4. } else { 1.65 });
    let stroke = Stroke { width: dpi, ..Stroke::default() };
    if !style.boundary && (opacity > 0. || style.visible) {
        for (i, &[u, v, _, _]) in d.rows.iter().enumerate() {
            if u < 0. || v < 0. {
                continue;
            }
            let [x, y] = l.point([u, v]).map(|x| x * dpi);
            if let Some(path) = PathBuilder::from_circle(x, y, radius) {
                let [r, g, b] = style.fill.unwrap_or(d.theme.colors[i]);
                paint.set_color_rgba8(r, g, b, (opacity * 255.).round() as u8);
                one.fill_path(
                    &path,
                    &paint,
                    FillRule::Winding,
                    Transform::identity(),
                    None,
                );
                if style.visible {
                    let [r, g, b] = style.outline;
                    paint.set_color_rgba8(r, g, b, 255);
                    one.stroke_path(&path, &paint, &stroke, Transform::identity(), None);
                }
            }
        }
    }
    pix.draw_pixmap(
        0,
        0,
        one.as_ref(),
        &PixmapPaint::default(),
        Transform::identity(),
        None,
    );
}

// Inactive layers need no per-brush redraws. Split the stack around the active
// layer, keeping one premultiplied overlay irrespective of the number of layers.
pub fn composite(background: &mut Pixmap, d: &Data, l: Layout, dpi: f32) -> Option<Pixmap> {
    let (w, h) = (background.width(), background.height());
    let mut upper = None;
    let mut above = false;
    for layer in &d.layers {
        let Some(source) = &layer.data else {
            above = true;
            continue;
        };
        if !layer.visible
            || (layer.opacity <= 0.
                && !source
                    .appearance
                    .as_ref()
                    .is_some_and(|s| s.visible))
        {
            continue;
        }
        let dest = if above {
            upper.get_or_insert_with(|| Pixmap::new(w, h).unwrap())
        } else {
            &mut *background
        };
        if let Some(style) = &source.appearance {
            styled(dest, source, l, dpi, layer.opacity, style);
        } else if layer.opacity >= 1. {
            static_layer(dest, source, l, dpi);
        } else {
            // Apply opacity once to the full layer, including overlapping symbols.
            let mut one = Pixmap::new(w, h).unwrap();
            static_layer(&mut one, source, l, dpi);
            dest.draw_pixmap(
                0,
                0,
                one.as_ref(),
                &PixmapPaint {
                    opacity: layer.opacity,
                    ..Default::default()
                },
                Transform::identity(),
                None,
            );
        }
    }
    upper
}

pub fn active_opacity(d: &Data) -> f32 {
    d.map_opacity()
}

#[cfg(test)]
mod tests {
    use super::*;
    use geoda_plot_core::{dataset::Dataset, project::Edit};

    const LAYOUT: Layout = Layout {
        size: [24.; 2],
        origin: [0.; 2],
        scale: [24.; 2],
    };

    fn sample(rgb: [u8; 3]) -> Data {
        let dataset = Dataset::from_geojson(br#"{"type":"FeatureCollection","features":[
            {"type":"Feature","properties":{"a":1,"b":2},"geometry":{"type":"Point","coordinates":[0,0]}},
            {"type":"Feature","properties":{"a":2,"b":3},"geometry":{"type":"Point","coordinates":[0,0]}}
        ]}"#).unwrap();
        let mut data = Data::new("sample".into(), dataset).unwrap();
        data.theme.colors.fill(rgb);
        data
    }

    fn add_inactive(active: &mut Data, layer: Data, opacity: f32) {
        let index = active.active();
        active.add(layer).unwrap();
        active.layers.last_mut().unwrap().opacity = opacity;
        active
            .edit(Edit {
                action: "activate".into(),
                index,
                value: serde_json::Value::Null,
            })
            .unwrap();
        assert_eq!(active.active(), index);
    }

    #[test]
    fn point_radius_and_outlines_on_transparent_fill() {
        let mut active = sample([255, 0, 0]);
        let mut points = sample([0, 255, 0]);
        points.appearance = Some(geoda_plot_core::layer_associations::Appearance {
            fill: None,
            outline: [0, 0, 255],
            visible: true,
            boundary: false,
            radius: Some(8),
        });
        add_inactive(&mut active, points, 0.);
        let mut bg = Pixmap::new(24, 24).unwrap();
        let ring = composite(&mut bg, &active, LAYOUT, 1.).unwrap();
        assert_eq!(ring.pixel(12, 12).unwrap().alpha(), 0);
        assert!(ring.pixel(19, 12).unwrap().blue() > 0);
        assert_eq!(ring.pixel(22, 12).unwrap().alpha(), 0);
        active.layers[1].opacity = 1.;
        let disk = composite(&mut bg, &active, LAYOUT, 1.).unwrap();
        assert_eq!(disk.pixel(18, 12).unwrap().green(), 255);
    }

    #[test]
    fn inactive_order_visibility_and_group_opacity() {
        let mut active = sample([255, 0, 0]);
        active.add(sample([0, 255, 0])).unwrap();
        active.layers[1].opacity = 0.25;
        add_inactive(&mut active, sample([0, 0, 255]), 0.5);
        let mut bg = Pixmap::new(24, 24).unwrap();
        let upper = composite(&mut bg, &active, LAYOUT, 1.).unwrap();
        assert_eq!(active_opacity(&active), 0.25);
        assert_eq!(bg.pixel(12, 12).unwrap().red(), 255);
        let center = upper.pixel(12, 12).unwrap();
        // Both points coincide. A single layer at 50% must stay 50%.
        assert!((127..=128).contains(&center.alpha()));
        assert_eq!(center.blue(), center.alpha());
        assert_eq!(center.red(), 0);

        active.layers[1].visible = false;
        assert_eq!(active_opacity(&active), 0.);
        active.layers[2].opacity = 0.;
        assert!(composite(&mut bg, &active, LAYOUT, 1.).is_none());
        active.layers.swap(0, 2);
        let mut bg = Pixmap::new(24, 24).unwrap();
        let upper = composite(&mut bg, &active, LAYOUT, 1.).unwrap();
        assert_eq!(bg.pixel(12, 12).unwrap().alpha(), 0);
        assert_eq!(upper.pixel(12, 12).unwrap().red(), 255);
        active.layers[2].visible = false;
        assert!(composite(&mut bg, &active, LAYOUT, 1.).is_none());
    }

    #[test]
    fn active_and_inactive_polygon_holes_match() {
        let mut data = sample([0, 80, 255]);
        for row in &mut data.rows {
            row[..2].fill(-1.);
        }
        let square = |a: f32, b: f32| vec![[a, a], [b, a], [b, b], [a, b], [a, a]];
        data.polygons
            .push(Polygon::new(0, vec![square(0., 1.), square(0.25, 0.75)]));
        let ids = raster(&data.polygons, LAYOUT, 1., 24, 24);
        let mut pix = Pixmap::new(24, 24).unwrap();
        static_layer(&mut pix, &data, LAYOUT, 1.);
        assert_eq!(ids.pixel(3, 3).unwrap().red(), 1);
        assert_eq!(pix.pixel(3, 3).unwrap().blue(), 255);
        assert_eq!(ids.pixel(12, 12).unwrap().alpha(), 0);
        assert_eq!(pix.pixel(12, 12).unwrap().alpha(), 0);
    }
}
