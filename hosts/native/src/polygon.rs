use crate::model::Layout;
use geoda_plot_core::polygon::Polygon;
use tiny_skia::{FillRule, Paint, PathBuilder, Pixmap, Transform};
pub fn raster(parts: &[Polygon], layout: Layout, dpi: f32, width: u32, height: u32) -> Pixmap {
    let mut pix = Pixmap::new(width, height).unwrap();
    let mut paint = Paint::default();
    paint.anti_alias = false;
    for part in parts {
        let [r, g, b, _] = (part.slot as u32 + 1).to_le_bytes();
        paint.set_color_rgba8(r, g, b, 255);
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
        if let Some(p) = path.finish() {
            pix.fill_path(&p, &paint, FillRule::EvenOdd, Transform::identity(), None)
        }
    }
    pix
}
