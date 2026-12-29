// Exercise actual window surface textures only in the optional diagnostic build.
use crate::model::{Data, Kind, Layout};
use wgpu as g;
// Only diagnostics capture the unselected surface and the first warmup
// brush. Preserve the original M7 filenames in the repeated-view test.
pub fn dump_stage(calls: u32) -> Option<&'static str> {
    if calls > 6
        || !crate::enabled("GEODA_MULTI")
        || std::env::var_os("GEODA_CAPTURE_MULTI").is_none()
    {
        return None;
    }
    match (crate::enabled("GEODA_HETERO"), calls) {
        (true, 0) => Some("before-"),
        (true, 1) => Some("after-"),
        // Opt-in independent pixel check only. Samples 2–6 are warmups.
        // Keep the historical probe, deadlines and measured frames intact.
        (true, 2) if crate::enabled("GEODA_CAPTURE_DAMAGE") => Some("wide-"),
        (true, 3) if crate::enabled("GEODA_CAPTURE_DAMAGE") => Some("first-delta-"),
        (true, 6) if crate::enabled("GEODA_CAPTURE_DAMAGE") => Some("last-delta-"),
        (false, 1) => Some(""),
        _ => None,
    }
}

pub struct Capture {
    buffer: g::Buffer,
    width: u32,
    height: u32,
    pitch: u32,
    kind: Kind,
    layout: Layout,
    legend: [f32; 4],
    brush: Option<[[f32; 2]; 2]>,
    scatter: [usize; 2],
    dpi: f32,
    base: Option<tiny_skia::Pixmap>,
}
impl Capture {
    pub fn encode(
        device: &g::Device,
        encoder: &mut g::CommandEncoder,
        tex: &g::Texture,
        kind: Kind,
        layout: Layout,
        legend: [f32; 4],
        brush: Option<[[f32; 2]; 2]>,
        scatter: [usize; 2],
        dpi: f32,
        base: Option<tiny_skia::Pixmap>,
    ) -> Self {
        let width = tex.width();
        let height = tex.height();
        let pitch = (width * 4).div_ceil(256) * 256;
        let buffer = device.create_buffer(&g::BufferDescriptor {
            label: Some("probe"),
            size: u64::from(height * pitch),
            usage: g::BufferUsages::COPY_DST | g::BufferUsages::MAP_READ,
            mapped_at_creation: false,
        });
        encoder.copy_texture_to_buffer(
            tex.as_image_copy(),
            g::TexelCopyBufferInfo {
                buffer: &buffer,
                layout: g::TexelCopyBufferLayout {
                    offset: 0,
                    bytes_per_row: Some(pitch),
                    rows_per_image: Some(height),
                },
            },
            tex.size(),
        );
        Self {
            buffer,
            width,
            height,
            pitch,
            kind,
            layout,
            legend,
            brush,
            scatter,
            dpi,
            base,
        }
    }
    pub fn check(
        self,
        device: &g::Device,
        data: &Data,
        strict_map: bool,
        dump: Option<(&str, usize)>,
    ) {
        let selected = data.table.store.count();
        let s = self.buffer.slice(..);
        s.map_async(g::MapMode::Read, |result| result.unwrap());
        device.poll(g::Maintain::Wait);
        let bytes = s.get_mapped_range();
        // Off the timed path. Compare unpadded raw pixels from a selected
        // warmup frame for each window against the independent redraw.
        if let Some((stage, i)) = dump {
            assert_eq!(selected == 0, stage == "before-");
            let dir = std::env::var_os("GEODA_CAPTURE_MULTI").unwrap();
            let raw: Vec<u8> = bytes
                .chunks_exact(self.pitch as usize)
                .flat_map(|row| row[..4 * self.width as usize].iter().copied())
                .collect();
            std::fs::write(
                std::path::Path::new(&dir).join(format!("{stage}window-{i:02}.bgra")),
                raw,
            )
            .unwrap();
            return;
        }
        let mut image = tiny_skia::Pixmap::new(self.width, self.height).unwrap();
        let mut orange = 0;
        for (row, out) in bytes
            .chunks(self.pitch as usize)
            .zip(image.data_mut().chunks_mut(4 * self.width as usize))
        {
            for (px, bgra) in out.chunks_exact_mut(4).zip(row.chunks_exact(4)) {
                px.copy_from_slice(&[bgra[2], bgra[1], bgra[0], bgra[3]]);
                // Red high-high and pink low-high are not selection orange.
                if highlight(px) {
                    orange += 1
                }
            }
        }
        // Verify class colors on polygon maps, independent of the plot highlight.
        if !self.kind.is_map() || strict_map {
            if self.kind.is_map() && !data.polygons.is_empty() {
                let colors = match self.kind {
                    Kind::Cluster => &data.analysis.as_ref().unwrap().cluster_colors,
                    Kind::Significance => &data.analysis.as_ref().unwrap().significance_colors,
                    _ => &data.theme.colors,
                };
                let mut ids = crate::polygon::raster(
                    &data.polygons,
                    self.layout,
                    self.dpi,
                    self.width,
                    self.height,
                );
                if self.kind == Kind::Map {
                    // Match view.wgsl in_map_controls. The composited controls cover the
                    // underlying map, so those pixels cannot serve as color witnesses.
                    let [left, top, width, height] = self.legend;
                    let footer = self.height as f32 / self.dpi - crate::map_bar::status_height(self.kind, data);
                    let header = crate::map_bar::height(self.kind);
                    for (i, id) in ids.data_mut().chunks_exact_mut(4).enumerate() {
                        let x = (i as u32 % self.width) as f32;
                        let y = (i as u32 / self.width) as f32;
                        let (x, y) = ((x + 0.5) / self.dpi, (y + 0.5) / self.dpi);
                        let panel = (left..left + width).contains(&x) && (top..top + height).contains(&y);
                        if y < header || y >= footer || panel || self.brush.is_some_and(|b| brush_edge(b, x, y)) {
                            id.fill(0);
                        }
                    }
                }
                let covered = polygon_match(
                    &ids,
                    image.data(),
                    data.table.store.bits(),
                    colors,
                    self.base.as_ref().map(|p| (p.data(), data.map_opacity())),
                );
                assert!(
                    covered > 0 || selected == 0,
                    "missing or misplaced polygon class colors"
                );
                eprintln!("PIXELS checked all {covered} polygon interior pixels");
            } else if self.kind.is_map() && selected > 0 {
                let colors = match self.kind {
                    Kind::Cluster => &data.analysis.as_ref().unwrap().cluster_colors,
                    Kind::Significance => &data.analysis.as_ref().unwrap().significance_colors,
                    _ => &data.theme.colors,
                };
                let mut visible = 0;
                let mut matched = 0;
                for (slot, row) in data.rows.iter().enumerate() {
                    if data.table.store.bits()[slot] == 0 || row[0] < 0. || row[1] < 0. { continue; }
                    let [x,y] = self.layout.point([row[0], row[1]]).map(|p| p*self.dpi);
                    if x < 0. || y < 0. || x >= self.width as f32 || y >= self.height as f32 { continue; }
                    visible += 1;
                    let p = image.pixel(x as u32, y as u32).unwrap();
                    // Selected centers blend at .94 opacity, including over a basemap.
                    if [p.red(),p.green(),p.blue()].iter().zip(colors[slot]).all(|(a,b)| a.abs_diff(b) <= 20) {
                        matched += 1;
                    }
                }
                assert!(visible == 0 || matched > 0, "no selected points retained their class color");
            } else if self.kind == Kind::Scatter && data.rows.len() >= 1000 && selected > 0 {
                // Dense plots use a 2.9px selected radius, too small for 32 solid
                // pixels. Check the actual selected centers instead of a global count.
                let [a, b] = self.scatter;
                for (slot, row) in data.rows.iter().enumerate() {
                    if data.table.store.bits()[slot] == 0 { continue; }
                    let [x, y] = self.layout.point([row[a], row[b]]).map(|p| p * self.dpi);
                    let p = image.pixel(x as u32, y as u32).expect("scatter center outside plot");
                    assert!(highlight(&[p.red(), p.green(), p.blue()]), "missing scatter highlight at {slot}");
                }
            } else if !self.kind.is_map() {
                assert_eq!(
                    selected > 0,
                    orange > 32,
                    "wrong highlight pixels in {:?}, orange={orange}",
                    self.kind
                );
            }
        }
        if let Ok(path) = std::env::var("GEODA_CAPTURE") {
            image
                .save_png(
                    std::path::Path::new(&path)
                        .join(format!("{}-{selected}.png", self.kind.title())),
                )
                .unwrap()
        }
        eprintln!("PIXELS {:?} selected={selected} orange={orange}", self.kind);
    }
}

// Mirror the rectangular stroke in view.wgsl. The interior remains testable.
fn brush_edge([[a, b], [c, d]]: [[f32; 2]; 2], x: f32, y: f32) -> bool {
    let dx = (x - a.min(c)).min(a.max(c) - x);
    let dy = (y - b.min(d)).min(b.max(d) - y);
    (-0.5..0.6).contains(&dx.min(dy))
}

// Compare interior pixels to the actual layer palette, allowing a one-pixel
// boundary. The drag frame itself may cross a few pixels of any class.
fn polygon_match(
    ids: &tiny_skia::Pixmap,
    rgba: &[u8],
    flags: &[u8],
    colors: &[[u8; 3]],
    base: Option<(&[u8], f32)>,
) -> usize {
    let width = ids.width() as usize;
    let len = ids.data().len() / 4;
    let id = |p: usize| {
        let x = &ids.data()[4 * p..4 * p + 3];
        u32::from_le_bytes([x[0], x[1], x[2], 0]) as usize
    };
    let mut interior = 0;
    for (p, px) in rgba.chunks_exact(4).enumerate() {
        let v = id(p);
        if v == 0 {
            if highlight(px) {
                eprintln!("highlight outside polygon at {p}: {px:?}");
                return 0;
            }
            continue;
        }
        let selected = flags[v - 1] != 0;
        if !selected {
            continue;
        }
        if p >= width
            && p + width < len
            && p % width != 0
            && p % width != width - 1
            && [p - 1, p + 1, p - width, p + width]
                .iter()
                .all(|&q| id(q) == v)
        {
            let alpha = base.map_or(1., |(_, alpha)| alpha);
            for (ch, value) in colors[v - 1].into_iter().enumerate() {
                let background = base.map_or(255., |(bg, _)| bg[4 * p + ch] as f32);
                let expected = background * (1. - alpha) + value as f32 * alpha;
                if (px[ch] as f32 - expected).abs() > 1.5 {
                    eprintln!("pixel {p} slot {v}: {px:?} vs {:?} channel {ch} expected {expected}",colors[v-1]);
                    return 0;
                }
            }
            interior += 1;
        }
    }
    interior
}
fn highlight(px: &[u8]) -> bool {
    px[0] > 225 && (83..=117).contains(&px[1]) && px[2] < 53
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reversed_brush_only_masks_its_stroke() {
        let rect = [[6., 10.], [1., 3.]];
        assert!(brush_edge(rect, 1.5, 5.));
        assert!(brush_edge(rect, 6.5, 8.));
        assert!(!brush_edge(rect, 4., 4.));
        assert!(!brush_edge(rect, 5., 11.));
    }
    fn small_polygon_match(ids: &tiny_skia::Pixmap, rgba: &[u8], flags: &[u8]) -> usize {
        polygon_match(ids, rgba, flags, &[[25, 130, 160]], None)
    }
    #[test]
    fn small_selection_needs_actual_coverage() {
        let mut ids = tiny_skia::Pixmap::new(7, 7).unwrap();
        for y in 1..=5 {
            for x in 1..=5 {
                ids.data_mut()[4 * (7 * y + x)] = 1;
            }
        }
        let mut image = vec![0; 7 * 7 * 4];
        assert_eq!(small_polygon_match(&ids, &image, &[1]), 0);
        for y in 2..=4 {
            for x in 2..=4 {
                let pos = 4 * (7 * y + x);
                image[pos..pos + 4].copy_from_slice(&[25, 130, 160, 255]);
            }
        }
        assert_eq!(small_polygon_match(&ids, &image, &[1]), 9);
        let base = vec![255; image.len()];
        let blended: Vec<_> = image
            .iter()
            .map(|&x| ((x as u16 + 255) / 2) as u8)
            .collect();
        assert_eq!(polygon_match(&ids, &blended, &[1], &[[25, 130, 160]], Some((&base, 0.5))), 9);
        assert_eq!(polygon_match(&ids, &blended, &[1], &[[25, 130, 160]], Some((&base, 0.6))), 0);
        image[..4].copy_from_slice(&[255, 99, 19, 255]);
        assert_eq!(small_polygon_match(&ids, &image, &[1]), 0);
        image[..4].fill(0);
        image[4 * (7 * 3 + 3)] = 0;
        assert_eq!(small_polygon_match(&ids, &image, &[1]), 0);
    }
}
