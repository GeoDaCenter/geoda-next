// Exercise actual window surface textures only in the optional diagnostic build.
use crate::model::Kind;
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
}
impl Capture {
    pub fn encode(
        device: &g::Device,
        encoder: &mut g::CommandEncoder,
        tex: &g::Texture,
        kind: Kind,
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
        }
    }
    pub fn check(
        self,
        device: &g::Device,
        selected: usize,
        strict_map: bool,
        dump: Option<(&str, usize)>,
    ) {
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
                if px[0] > 225 && (83..=117).contains(&px[1]) && px[2] < 53 {
                    orange += 1
                }
            }
        }
        // Hidden, translucent or occluded map features are tested separately
        // at known witness pixels instead of by a fixed orange pixel count.
        if !self.kind.is_map() || strict_map {
            assert_eq!(
                selected > 0,
                orange > 32,
                "wrong highlight pixels in {:?}",
                self.kind
            );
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
