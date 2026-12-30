use crate::{
    base::Base,
    model::{Data, Kind, Layout},
};
use objc2_app_kit::{NSView, NSWindowOcclusionState};
use std::sync::Arc;
use wgpu::{
    self as g,
    util::{BufferInitDescriptor, DeviceExt},
};
use winit::{
    raw_window_handle::{HasWindowHandle, RawWindowHandle},
    window::Window,
};

// Four vertices per point fit in a shared 16-bit index stream. Each GPU
// instance processes up to 16,384 consecutive rows instead of one.
const BATCH: u32 = (u16::MAX as u32 + 1) / 4;
const FOOTPRINTS: usize = 4096;

fn quad_indices() -> Vec<u16> {
    // Match the original triangle strip, including its winding and diagonal.
    (0..BATCH)
        .flat_map(|row| [0, 1, 2, 2, 1, 3].map(|j| (4 * row + j) as u16))
        .collect()
}

fn point_batches(rows: u32) -> impl Iterator<Item = (u32, std::ops::Range<u32>)> {
    let full = rows / BATCH;
    // first_instance keeps the tail's vertex IDs in the correct selection order.
    [(6 * BATCH, 0..full), (6 * (rows % BATCH), full..full + 1)]
        .into_iter()
        .filter(|(indices, instances)| *indices > 0 && !instances.is_empty())
}

pub struct Gpu {
    instance: g::Instance,
    adapter: g::Adapter,
    device: g::Device,
    queue: g::Queue,
    rows: g::Buffer,
    mask: g::Buffer,
    staging: Vec<u32>,
    reuse: bool,
    damage: Damage,
    changed: Vec<u32>,
    sparse: [g::RenderPipeline; 4],
    pub last_copies: std::cell::Cell<usize>,
    spatial: Option<SpatialBuffers>,
    layout: g::BindGroupLayout,
    backdrop: g::RenderPipeline,
    dots: g::RenderPipeline,
    highlights: g::RenderPipeline,
    quads: Option<g::Buffer>,
    brush: g::RenderPipeline,
    overlay: g::RenderPipeline,
    association: g::RenderPipeline,
}
// All diagnostic windows sample the same selection buffer as ordinary
// plots. Immutable LISA colors and normalized Moran coordinates are uploaded
// only on analysis or dataset changes, independent of pointer events.
struct SpatialBuffers {
    moran: g::Buffer,
    colors: g::Buffer,
}
impl SpatialBuffers {
    fn new(device: &g::Device, data: &Data) -> Option<Self> {
        let a = data.analysis.as_ref()?;
        let create = |label: &str, contents: &[u8]| {
            device.create_buffer_init(&BufferInitDescriptor {
                label: Some(label),
                contents,
                usage: g::BufferUsages::STORAGE,
            })
        };
        let rgb = |[r, g, b]: [u8; 3]| u32::from_le_bytes([r, g, b, 255]);
        let colors: Vec<[u32; 2]> = a
            .cluster_colors
            .iter()
            .zip(&a.significance_colors)
            .map(|(&c, &s)| [rgb(c), rgb(s)])
            .collect();
        assert_eq!(colors.len(), data.rows.len());
        assert_eq!(a.moran_rows.len(), data.rows.len());
        Some(Self {
            moran: create("Moran coordinates", bytemuck::cast_slice(&a.moran_rows)),
            colors: create("LISA colors", bytemuck::cast_slice(&colors)),
        })
    }
}

// Keep uniform values independent of the enumeration order in core.
fn shader_kind(kind: Kind) -> f32 {
    match kind {
        Kind::Map => 0.,
        Kind::Scatter => 1.,
        Kind::Histogram => 2.,
        Kind::Moran => 3.,
        Kind::Cluster => 4.,
        Kind::Significance => 5.,
    }
}
// Valid for a single render() call. Views share the immutable source data,
// theme, palette and selection. Camera transforms and per-window axes are
// part of the key, along with the content hash of every static texture.
#[derive(Clone, Copy, PartialEq)]
struct ImageKey {
    kind: Kind,
    spec: [u32; 4],
    layer: bool,
    overlay: bool,
    content: u64,
    physical: g::Extent3d,
    dpi: f32,
    size: [f32; 2],
    origin: [f32; 2],
    scale: [f32; 2],
}

impl ImageKey {
    fn source(
        self,
        images: &mut Vec<(Self, usize)>,
        index: usize,
        transferable: bool,
        brush: Option<[f32; 2]>,
    ) -> Option<usize> {
        if !transferable || brush.is_some() {
            return None;
        }
        if let Some((_, source)) = images.iter().find(|(k, _)| *k == self) {
            return Some(*source);
        }
        images.push((self, index));
        None
    }
}

// Accumulate changed slots once in *source* coordinates. Projection is
// different in each window. A selection recolors and resizes a mark in place;
// unaffected marks retain their relative order everywhere outside this box.
#[derive(Clone, Copy)]
struct Damage {
    min: [f32; 4],
    max: [f32; 4],
}
impl Default for Damage {
    fn default() -> Self {
        Self {
            min: [f32::INFINITY; 4],
            max: [f32::NEG_INFINITY; 4],
        }
    }
}
impl Damage {
    fn include(&mut self, row: [f32; 4]) {
        for (j, x) in row.into_iter().enumerate() {
            self.min[j] = self.min[j].min(x);
            self.max[j] = self.max[j].max(x);
        }
    }
    fn project(self, axes: [usize; 2], layout: Layout, dpi: f32, size: g::Extent3d) -> [u32; 4] {
        let mut r = [0; 4];
        for j in 0..2 {
            let a = axes[j];
            let start = (layout.origin[j] + layout.scale[j] * self.min[a]) * dpi;
            let end = (layout.origin[j] + layout.scale[j] * self.max[a]) * dpi;
            let limit = [size.width, size.height][j];
            // Include the larger highlight footprint. Round out to physical
            // 2x2 quads so derivative-based edge coverage stays independent.
            let pad = 3.0 * dpi + 2.;
            let l = (((start - pad).floor() as u32) & !1).min(limit);
            let h = (((end + pad).ceil() as u32).saturating_add(1) & !1).min(limit);
            r[j] = l;
            r[j + 2] = h.saturating_sub(l);
        }
        r
    }
}

pub struct View {
    pub window: Arc<Window>,
    surface: g::Surface<'static>,
    pub kind: Kind,
    pub scene: crate::model::Scene,
    pub layer: bool,
    pub cursor: [f32; 2],
    pub brush: crate::brush::Brush,
    pub legend: crate::map_legend::Legend,
    legend_layer: Option<(g::Texture, Option<tiny_skia::Pixmap>, u64)>,
    uniform: g::Buffer,
    resources: Option<g::BindGroup>,
    overlay: bool,
    content: u64,
    pub layout: Layout,
    retained: Option<g::Texture>,
    stencil: Option<g::TextureView>,
}
// Use an AppKit layer-hosting view. wgpu can render directly into a
// CAMetalLayer root instead of installing an observer sublayer per surface.
// AppKit owns the root after setLayer and releases it with the window.
#[cfg(target_os = "macos")]
fn host_metal_layer(window: &Window) {
    use objc2::{class, msg_send, rc::Retained, runtime::AnyObject};
    let RawWindowHandle::AppKit(handle) = window.window_handle().unwrap().as_raw() else {
        unreachable!()
    };
    // SAFETY: called only by winit on the main thread with a live NSView.
    // +new returns an owned CAMetalLayer (a CALayer subclass); -setLayer:
    // retains it. NSView requires setting the layer before wantsLayer.
    unsafe {
        let view = handle.ns_view.cast::<NSView>().as_ref();
        let layer: Retained<AnyObject> = msg_send![class!(CAMetalLayer), new];
        let _: () = msg_send![view, setLayer: &*layer];
        view.setWantsLayer(true);
    }
}

pub(crate) fn map_frame(data: &Data, kind: Kind, size: [f32; 2]) -> [f32; 2] {
    let top = crate::map_bar::height(kind);
    if top == 0. {
        return [size[0], (size[1] - 2. * Base::map_margin(kind, size, data)).max(1.)];
    }
    let left = crate::map_legend::panel_width(size[0], data.legend_width);
    let bottom = crate::map_bar::status_height(kind, data);
    [(size[0] - left - 34.).max(1.), (size[1] - top - bottom - 24.).max(1.)]
}

// Projects store the map center in common dataset coordinates. Recompute
// the per-window pan in logical pixels after resize, reload or device recovery.
pub(crate) fn project_layout(data: &Data, kind: Kind, size: [f32; 2]) -> Layout {
    let [cx, cy, zoom] = data.camera;
    let margin = Base::map_margin(kind, size, data);
    let top = crate::map_bar::height(kind);
    if top > 0. {
        // Match the main Web map's 17px horizontal and 12px vertical padding.
        // Resizing changes the inset. Moving the panel keeps the same projection.
        let left = crate::map_legend::panel_width(size[0], data.legend_width);
        let [_, _, dx, dy] = data.extent;
        let [w, h] = map_frame(data, kind, size).map(f64::from);
        let bottom = crate::map_bar::status_height(kind,data);
        let fit = (w / dx).min(h / dy);
        let scale = [(fit * dx) as f32 * zoom, (fit * dy) as f32 * zoom];
        return Layout {
            size,
            scale,
            origin: [
                (size[0] + left) * 0.5 - cx * scale[0],
                (size[1] + top - bottom) * 0.5 - cy * scale[1],
            ],
        };
    }
    let mut layout = data.layout(kind, [size[0], (size[1] - 2. * margin).max(1.)], [0., 0., zoom]);
    layout.size = size;
    layout.origin[1] += margin;
    if kind.is_map() {
        layout.origin[0] += (0.5 - cx) * layout.scale[0];
        layout.origin[1] += (0.5 - cy) * layout.scale[1];
    }
    layout
}

// Keep the map position under the cursor fixed unless it would pan beyond
// the limits of the common extent.
pub fn zoom_camera(mut camera: [f32; 3], layout: Layout, cursor: [f32; 2], dy: f32, bounds: [[f32;2];2], min_zoom: f32) -> [f32; 3] {
    let old = camera[2];
    use geoda_plot_core::map_navigation::MAX_ZOOM;
    let z = (old * (dy * 0.006).exp()).clamp(min_zoom, MAX_ZOOM);
    for j in 0..2 {
        let p = (cursor[j] - layout.origin[j]) / layout.scale[j] - camera[j];
        camera[j] = (camera[j] + p * (1. - old / z)).clamp(bounds[j][0], bounds[j][1]);
    }
    camera[2] = z;
    camera
}

impl View {
    pub fn native_id(&self) -> isize {
        self.window_number(true)
    }
    pub fn window_number(&self, require_unoccluded: bool) -> isize {
        let RawWindowHandle::AppKit(h) = self.window.window_handle().unwrap().as_raw() else {
            unreachable!()
        };
        // Called only from winit's main thread while the Arc keeps the view alive.
        let w = unsafe { h.ns_view.cast::<NSView>().as_ref() }
            .window()
            .unwrap();
        if w.isVisible()
            && (!require_unoccluded || w.occlusionState().contains(NSWindowOcclusionState::Visible))
        {
            w.windowNumber()
        } else {
            if !crate::enabled("GEODA_LINK_TEST") && !crate::enabled("GEODA_WINDOW_PROBE") {
                eprintln!(
                    "Window {:?} #{} visible={} occlusion={:?} position={:?}",
                    self.kind,
                    w.windowNumber(),
                    w.isVisible(),
                    w.occlusionState(),
                    self.window.outer_position()
                );
            }
            0
        }
    }
    pub fn configure(&mut self, gpu: &Gpu, data: &Data, base: &Base) {
        self.retained = None;
        self.stencil = None;
        let size = self.window.inner_size();
        if size.width < 1 || size.height < 1 {
            return;
        }
        let dpi = self.window.scale_factor() as f32;
        // A layer-hosting view owns the scale update when moving displays.
        #[cfg(target_os = "macos")]
        if let RawWindowHandle::AppKit(h) = self.window.window_handle().unwrap().as_raw() {
            // SAFETY: the live NSView owns the root installed by host_metal_layer.
            unsafe {
                let view = h.ns_view.cast::<NSView>().as_ref();
                let layer: objc2::rc::Retained<objc2::runtime::AnyObject> =
                    objc2::msg_send![view, layer];
                let _: () = objc2::msg_send![&*layer, setContentsScale: f64::from(dpi)];
            }
        }
        self.layout = project_layout(
            data,
            self.kind,
            [size.width as f32 / dpi, size.height as f32 / dpi],
        );
        self.scene.apply(self.kind, &mut self.layout);
        let mut config = self
            .surface
            .get_default_config(&gpu.adapter, size.width, size.height)
            .unwrap();
        config.format = g::TextureFormat::Bgra8Unorm;
        config.present_mode = g::PresentMode::Fifo;
        let transfers = g::TextureUsages::COPY_SRC | g::TextureUsages::COPY_DST;
        if self
            .surface
            .get_capabilities(&gpu.adapter)
            .usages
            .contains(transfers)
        {
            config.usage |= transfers;
        }
        #[cfg(feature = "pixel-probe")]
        if crate::enabled("GEODA_SMOKE") {
            config.usage |= g::TextureUsages::COPY_SRC;
        }
        self.surface.configure(&gpu.device, &config);
        self.paint_layers(gpu, data, base);
    }

    // Coalesce pointer events into one camera update per native redraw.
    // Moving the camera does not resize or reconfigure the Metal surface.
    pub fn preview_pan(&mut self, gpu: &Gpu, data: &Data, base: &Base) {
        self.retained = None;
        self.stencil = None;
        self.layout = project_layout(data, self.kind, self.layout.size);
        self.scene.apply(self.kind, &mut self.layout);
        self.paint_layers(gpu, data, base);
    }

    // Changing a legend never invalidates the data raster or the basemap.
    pub fn repaint_legend(&mut self, gpu: &Gpu, data: &Data, base: &Base) {
        let Some((texture, clean, signature)) = &self.legend_layer else { return };
        let mut pixels = clean.clone().unwrap_or_else(|| tiny_skia::Pixmap::new(texture.width(), texture.height()).unwrap());
        let dpi=self.window.scale_factor() as f32;
        self.legend.paint(&mut pixels, dpi, data, base);
        crate::map_bar::paint_status(&mut pixels, dpi, data, base);
        gpu.queue.write_texture(texture.as_image_copy(), pixels.data(), g::TexelCopyBufferLayout {
            offset: 0, bytes_per_row: Some(4 * texture.width()), rows_per_image: None,
        }, texture.size());
        self.content = image_signature(&signature.to_ne_bytes(), &[], Some(pixels.data()));
        self.retained = None;
        self.stencil = None;
    }

    fn paint_layers(&mut self, gpu: &Gpu, data: &Data, base: &Base) {
        let dpi = self.window.scale_factor() as f32;
        let mut pix = base.scene_image(self.kind, self.layout, dpi, self.layer, data, &self.scene);
        let mut upper = if self.kind.is_map() && self.kind.is_spatial() {
            base.legend(self.kind, self.layout, dpi, data)
        } else if self.kind == Kind::Map {
            crate::polygon::composite(&mut pix, data, self.layout, dpi)
        } else {
            None
        };
        let interactive = crate::map_bar::height(self.kind) > 0.;
        let clean = if interactive { upper.clone() } else { None };
        if interactive {
            crate::map_bar::paint(&mut pix,dpi,data,base);
            let layer=upper.get_or_insert_with(||tiny_skia::Pixmap::new(pix.width(),pix.height()).unwrap());
            self.legend.paint(layer,dpi,data,base);
            crate::map_bar::paint_status(layer,dpi,data,base);
        }
        self.overlay = upper.is_some();
        let upload = |pix: &tiny_skia::Pixmap, label: &str| {
            gpu.device.create_texture_with_data(
                &gpu.queue,
                &g::TextureDescriptor {
                    label: Some(label),
                    size: g::Extent3d {
                        width: pix.width(),
                        height: pix.height(),
                        depth_or_array_layers: 1,
                    },
                    mip_level_count: 1,
                    sample_count: 1,
                    dimension: g::TextureDimension::D2,
                    format: g::TextureFormat::Rgba8Unorm,
                    usage: g::TextureUsages::TEXTURE_BINDING,
                    view_formats: &[],
                },
                g::util::TextureDataOrder::LayerMajor,
                pix.data(),
            )
        };
        let bg = upload(&pix, "backdrop");
        // With no overlay the pass is omitted; aliasing the existing
        // texture keeps the common bind group layout without allocating.
        let overlay = upper.as_ref().map(|p| upload(p, "upper map layers"));
        let polygons = self.kind.is_map() && !data.polygons.is_empty();
        let mut ids = if polygons {
            crate::polygon::raster(&data.polygons, self.layout, dpi, pix.width(), pix.height())
        } else {
            tiny_skia::Pixmap::new(1, 1).unwrap()
        };
        let top=(crate::map_bar::height(self.kind)*dpi).round() as usize;
        if polygons && top>0 {
            let bytes=4*ids.width() as usize*top.min(ids.height() as usize);
            ids.data_mut()[..bytes].fill(0);
        }
        // Include every static shader input in equality even when two
        // windows have identical geometry. Only hash on configure.
        let signature = image_signature(pix.data(), ids.data(), None);
        self.content = image_signature(&signature.to_ne_bytes(), &[], upper.as_ref().map(|p| p.data()));
        let features = gpu.device.create_texture_with_data(
            &gpu.queue,
            &g::TextureDescriptor {
                label: Some("polygon slots"),
                size: g::Extent3d {
                    width: ids.width(),
                    height: ids.height(),
                    depth_or_array_layers: 1,
                },
                mip_level_count: 1,
                sample_count: 1,
                dimension: g::TextureDimension::D2,
                format: g::TextureFormat::Rgba8Uint,
                usage: g::TextureUsages::TEXTURE_BINDING,
                view_formats: &[],
            },
            g::util::TextureDataOrder::LayerMajor,
            ids.data(),
        );
        let spatial = gpu.spatial.as_ref();
        let coords = if self.kind == Kind::Moran {
            &spatial.expect("Moran window requires analysis").moran
        } else {
            &gpu.rows
        };
        // Non-spatial shaders never read the palette, so they may alias
        // the existing static coordinates without any extra storage.
        let palette = spatial.map_or(&gpu.rows, |a| &a.colors);
        self.resources = Some(
            gpu.device.create_bind_group(&g::BindGroupDescriptor {
                label: None,
                layout: &gpu.layout,
                entries: &[
                    g::BindGroupEntry {
                        binding: 0,
                        resource: coords.as_entire_binding(),
                    },
                    g::BindGroupEntry {
                        binding: 6,
                        resource: palette.as_entire_binding(),
                    },
                    g::BindGroupEntry {
                        binding: 1,
                        resource: gpu.mask.as_entire_binding(),
                    },
                    g::BindGroupEntry {
                        binding: 2,
                        resource: self.uniform.as_entire_binding(),
                    },
                    g::BindGroupEntry {
                        binding: 5,
                        resource: g::BindingResource::TextureView(
                            &overlay
                                .as_ref()
                                .unwrap_or(&bg)
                                .create_view(&Default::default()),
                        ),
                    },
                    g::BindGroupEntry {
                        binding: 4,
                        resource: g::BindingResource::TextureView(
                            &features.create_view(&Default::default()),
                        ),
                    },
                    g::BindGroupEntry {
                        binding: 3,
                        resource: g::BindingResource::TextureView(
                            &bg.create_view(&Default::default()),
                        ),
                    },
                ],
            }),
        );
        self.legend_layer = if interactive { overlay.map(|t| (t, clean, signature)) } else { None };
    }
}
fn image_signature(base: &[u8], ids: &[u8], overlay: Option<&[u8]>) -> u64 {
    use std::hash::{DefaultHasher, Hash, Hasher};
    let mut hash = DefaultHasher::new();
    (base, ids, overlay).hash(&mut hash);
    hash.finish()
}

// The first half is indexed by source slot (including polygon picking);
// the second half is a stable unselected/selected partition for the dot
// shader. This preserves blending order without transforming every point
// twice and discarding half of the vertices in each pass.
fn prepare_rows(staging: &mut Vec<u32>, bits: &[u8], colors: &[[u8; 3]], count: usize) {
    let n = bits.len();
    assert_eq!(colors.len(), n);
    staging.resize(2 * n, 0);
    let (mask, order) = staging.split_at_mut(n);
    let mut next = [0, n - count];
    for (i, ((&flag, &[r, g, b]), m)) in bits.iter().zip(colors).zip(mask).enumerate() {
        *m = u32::from_le_bytes([r, g, b, flag]);
        let cursor = &mut next[flag as usize];
        order[*cursor] = i as u32;
        *cursor += 1;
    }
    debug_assert_eq!(next, [n - count, n]);
}

impl Gpu {
    fn buffers(device: &g::Device, queue: &g::Queue, data: &Data) -> (g::Buffer, g::Buffer) {
        let rows = device.create_buffer_init(&BufferInitDescriptor {
            label: Some("rows"),
            contents: bytemuck::cast_slice(&data.rows),
            usage: g::BufferUsages::STORAGE,
        });
        // Only a styled map needs an extra word per row. Keep those
        // immutable edges beyond the brush upload and changed-slot stencil.
        let edges = data.theme.class_edges();
        let offset = 8 * data.rows.len() as u64 + 4 * FOOTPRINTS as u64;
        let mask = device.create_buffer(&g::BufferDescriptor {
            label: Some("selection"),
            // Two words per source row plus at most 4096 changed slots for
            // the incremental stencil. Larger changes use the scissor alone.
            size: offset + 4 * edges.as_ref().map_or(0, Vec::len) as u64,
            usage: g::BufferUsages::STORAGE | g::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        if let Some(edges) = edges {
            queue.write_buffer(&mask, offset, bytemuck::cast_slice(&edges));
        }
        (rows, mask)
    }
    pub fn reload(&mut self, data: &Data) {
        (self.rows, self.mask) = Self::buffers(&self.device, &self.queue, data);
        self.spatial = SpatialBuffers::new(&self.device, data);
    }
    pub fn new(data: &Data) -> Self {
        let instance = g::Instance::new(&g::InstanceDescriptor {
            backends: g::Backends::PRIMARY,
            ..Default::default()
        });
        let adapter = pollster::block_on(instance.request_adapter(&Default::default()))
            .expect("No compatible native graphics adapter");
        let (device, queue) =
            pollster::block_on(adapter.request_device(&Default::default(), None)).unwrap();
        eprintln!(
            "BACKEND wgpu {:?} {:?}",
            adapter.get_info().name,
            adapter.get_info().backend
        );
        let (rows, mask) = Self::buffers(&device, &queue, data);
        let spatial = SpatialBuffers::new(&device, data);
        let layout = device.create_bind_group_layout(&g::BindGroupLayoutDescriptor {
            label: None,
            entries: &[0, 1, 2, 3, 4, 5, 6].map(|i| g::BindGroupLayoutEntry {
                binding: i,
                visibility: g::ShaderStages::VERTEX_FRAGMENT,
                count: None,
                ty: if (3..=5).contains(&i) {
                    g::BindingType::Texture {
                        sample_type: if i == 4 {
                            g::TextureSampleType::Uint
                        } else {
                            g::TextureSampleType::Float { filterable: false }
                        },
                        view_dimension: g::TextureViewDimension::D2,
                        multisampled: false,
                    }
                } else {
                    g::BindingType::Buffer {
                        ty: if i == 2 {
                            g::BufferBindingType::Uniform
                        } else {
                            g::BufferBindingType::Storage { read_only: true }
                        },
                        has_dynamic_offset: false,
                        min_binding_size: None,
                    }
                },
            }),
        });
        let pl = device.create_pipeline_layout(&g::PipelineLayoutDescriptor {
            label: None,
            bind_group_layouts: &[&layout],
            push_constant_ranges: &[],
        });
        let module = device.create_shader_module(g::ShaderModuleDescriptor {
            label: Some("views"),
            source: g::ShaderSource::Wgsl(concat!(
                include_str!("view.wgsl"),
                include_str!("../../../apps/shared/association-lines.wgsl")
            ).into()),
        });
        let segments = [g::VertexBufferLayout {
            array_stride: 32,
            step_mode: g::VertexStepMode::Instance,
            attributes: &g::vertex_attr_array![0 => Float32x4, 1 => Float32x4],
        }];
        let quads = (!crate::enabled("GEODA_LEGACY_DRAW")).then(|| {
            let indices = quad_indices();
            device.create_buffer_init(&BufferInitDescriptor {
                label: Some("point quad indices"),
                contents: bytemuck::cast_slice(&indices),
                usage: g::BufferUsages::INDEX,
            })
        });
        let pipeline = |vert: &str, frag: &str, masked: bool| {
            let write = vert == "changed";
            let stencil_face = if write {
                g::StencilFaceState {
                    compare: g::CompareFunction::Always,
                    pass_op: g::StencilOperation::Replace,
                    ..Default::default()
                }
            } else {
                g::StencilFaceState {
                    compare: g::CompareFunction::Equal,
                    ..Default::default()
                }
            };
            device.create_render_pipeline(&g::RenderPipelineDescriptor {
                label: Some(frag),
                layout: Some(&pl),
                vertex: g::VertexState {
                    module: &module,
                    entry_point: Some(vert),
                    buffers: if vert=="association_vertex" {&segments} else {&[]},
                    compilation_options: Default::default(),
                },
                fragment: Some(g::FragmentState {
                    module: &module,
                    entry_point: Some(frag),
                    targets: &[Some(g::ColorTargetState {
                        format: g::TextureFormat::Bgra8Unorm,
                        blend: if frag == "backdrop" {
                            None
                        } else {
                            Some(g::BlendState::PREMULTIPLIED_ALPHA_BLENDING)
                        },
                        write_mask: if write {
                            g::ColorWrites::empty()
                        } else {
                            g::ColorWrites::ALL
                        },
                    })],
                    compilation_options: Default::default(),
                }),
                primitive: g::PrimitiveState {
                    topology: if matches!(vert, "batched" | "highlight" | "changed") {
                        g::PrimitiveTopology::TriangleList
                    } else {
                        g::PrimitiveTopology::TriangleStrip
                    },
                    ..Default::default()
                },
                depth_stencil: masked.then_some(g::DepthStencilState {
                    format: g::TextureFormat::Stencil8,
                    depth_write_enabled: false,
                    depth_compare: g::CompareFunction::Always,
                    bias: Default::default(),
                    stencil: g::StencilState {
                        front: stencil_face,
                        back: stencil_face,
                        read_mask: 1,
                        write_mask: u32::from(write),
                    },
                }),
                multisample: Default::default(),
                multiview: None,
                cache: None,
            })
        };
        let sparse = [
            pipeline("changed", "mark", true),
            pipeline("whole", "backdrop", true),
            pipeline("batched", "solid_dot", true),
            pipeline("highlight", "solid_dot", true),
        ];
        let make = |vert: &str, frag: &str| pipeline(vert, frag, false);
        let (backdrop, dots, brush, overlay) = (
            make("whole", "backdrop"),
            if quads.is_some() {
                make("batched", "solid_dot")
            } else {
                make("point", "dot")
            },
            make("whole", "brush"),
            make("whole", "over"),
        );
        let highlights = make("highlight", "solid_dot");
        let association = make("association_vertex","association_fragment");
        Self {
            instance,
            adapter,
            device,
            queue,
            layout,
            rows,
            mask,
            staging: Vec::new(),
            damage: Damage::default(),
            sparse,
            changed: Vec::new(),
            last_copies: std::cell::Cell::new(0),
            reuse: !crate::enabled("GEODA_DISTINCT"),
            spatial,
            backdrop,
            dots,
            quads,
            highlights,
            brush,
            overlay,
            association,
        }
    }
    pub fn view(&self, window: Window, kind: Kind, data: &Data, base: &Base) -> View {
        #[cfg(target_os = "macos")]
        host_metal_layer(&window);
        self.attach(Arc::new(window), kind, data, base, data.basemap())
    }

    pub fn watch(&self, proxy: winit::event_loop::EventLoopProxy<crate::Event>, generation: u64) {
        self.device
            .set_device_lost_callback(move |reason, message| {
                if reason == g::DeviceLostReason::Unknown {
                    eprintln!("Graphics device lost: {message}");
                    let _ = proxy.send_event(crate::Event::DeviceLost(generation));
                }
            });
    }

    pub fn restore(&self, v: View, data: &Data, base: &Base) -> View {
        // Release the old surface before binding the same native window.
        let (window, kind, layer) = (v.window.clone(), v.kind, v.layer);
        let mut v = v;
        let brush = std::mem::take(&mut v.brush).restored();
        drop(v);
        let mut view = self.attach(window, kind, data, base, layer);
        view.brush = brush;
        view
    }

    fn attach(
        &self,
        window: Arc<Window>,
        kind: Kind,
        data: &Data,
        base: &Base,
        layer: bool,
    ) -> View {
        let surface = self.instance.create_surface(window.clone()).unwrap();
        let uniform = self.device.create_buffer(&g::BufferDescriptor {
            label: None,
            size: 128,
            usage: g::BufferUsages::UNIFORM | g::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        let layout = project_layout(data, kind, [285., 199.]);
        let mut v = View {
            window,
            surface,
            uniform,
            kind,
            scene: Default::default(),
            retained: None,
            stencil: None,
            resources: None,
            overlay: false,
            content: 0,
            layer,
            brush: Default::default(),
            legend: Default::default(),
            legend_layer: None,
            cursor: [0.; 2],
            layout,
        };
        v.configure(self, data, base);
        v
    }
    pub fn upload(&mut self, data: &Data) {
        let store = &data.table.store;
        self.damage = Damage::default();
        self.changed.clear();
        if store.count() > 0
            && data.rows.len() >= 16_384
            && self.staging.len() >= 2 * data.rows.len()
        {
            for (i, (&mask, &b)) in self.staging.iter().zip(store.bits()).enumerate() {
                if mask >> 24 != b as u32 {
                    self.damage.include(data.rows[i]);
                    if self.changed.len() <= FOOTPRINTS {
                        self.changed.push(i as u32);
                    }
                }
            }
        }
        prepare_rows(
            &mut self.staging,
            store.bits(),
            &data.theme.colors,
            store.count(),
        );
        // Bit 24 remains the selection used by every view. Bit 25 is
        // exclusively for the current thematic map, never for statistics.
        if let Some(slots) = data.neighbor_slots() {
            for slot in slots { self.staging[slot] |= 2 << 24; }
        }
        if self.changed.len() <= FOOTPRINTS {
            self.staging.extend_from_slice(&self.changed);
        }
        self.queue
            .write_buffer(&self.mask, 0, bytemuck::cast_slice(&self.staging));
    }
    #[cfg(feature = "window-probe")]
    pub fn check_live_resources(&self, count: usize) {
        let report = self.instance.generate_report().unwrap();
        assert_eq!(report.surfaces.num_kept_from_user, count);
        assert_eq!(report.hub.bind_groups.num_kept_from_user, count);
        assert_eq!(
            report.hub.buffers.num_kept_from_user,
            count + 2 + usize::from(self.quads.is_some()) + 2 * usize::from(self.spatial.is_some())
        );
    }

    pub fn replay_queue(&self) -> (g::Device, g::Queue) {
        (self.device.clone(), self.queue.clone())
    }

    pub fn wait(&self) {
        self.device.poll(g::Maintain::Wait);
    }
    fn draw_view(
        &self,
        encoder: &mut g::CommandEncoder,
        texture: &g::Texture,
        v: &View,
        data: &Data,
        map_alpha: [u8; 2],
        dpi: f32,
        damage: Option<[u32; 4]>,
        overlay_brush: bool,
        association: Option<&g::Buffer>,
    ) {
        let l = v.layout;
        let rect = v.brush.pixels(l);
        let [[x, y], [u, w]] = rect.unwrap_or_default();
        let mut params = [0f32; 32];
        params[..16].copy_from_slice(&[
            l.size[0],
            l.size[1],
            l.origin[0],
            l.origin[1],
            l.scale[0],
            l.scale[1],
            dpi,
            shader_kind(v.kind),
            x.min(u),
            y.min(w),
            x.max(u),
            y.max(w),
            (data.table.store.count() > 0) as u8 as f32,
            // 2 keeps outlines independent of the active fill in multilayer maps.
            if data.polygons.is_empty() {
                0.
            } else if data.layers.len() > 1 && data.layers[data.active()].visible {
                2.
            } else {
                1.
            },
            1.,
            if v.kind.is_map() {
                crate::polygon::active_opacity(data)
            } else {
                1.
            },
        ]);
        // Dense points are already ordered with the selected slots last.
        // The suffix uses the same per-slot colors as the ordinary point pass.
        // The histogram count uniform is unused on these point views.
        let n = data.rows.len() as u32;
        let selected =
            if matches!(v.kind, Kind::Scatter | Kind::Map) && (1_000..=0xff_ffff).contains(&n) {
                data.table.store.count() as u32
            } else {
                0
            };
        params[14] = (n - selected) as f32;
        if v.kind == Kind::Scatter {
            let [a, b] = v.scene.scatter();
            params[16] = a as f32;
            params[17] = b as f32;
        }
        // Map views share the unused final four histogram slots with WebGPU.
        if v.kind == Kind::Map {
            params[16] = u8::from(data.theme.has_class_edges()) as f32;
            // Zero means no point stroke. All 24-bit colors plus one fit exactly in f32.
            params[17] = data.point_border().map_or(0., |[r,g,b]| {
                    (u32::from_le_bytes([r,g,b,0]) + 1) as f32
                });
            params[19] = crate::map_bar::status_height(v.kind,data);
            params[20..24].copy_from_slice(&v.legend.rect);
            params[26..28].copy_from_slice(&data.theme.selection_alpha_or(map_alpha));
            params[28..32].copy_from_slice(&data.theme.outline_uniform());
            if let Some(style)=data.neighbor_style(){
                params[24..26].copy_from_slice(&style.uniform());
            }
        }
        // Brush shape comes after the two axis slots.
        // A directed shape needs both endpoints, not a sorted bounding box.
        if v.kind != Kind::Histogram {
            use geoda_plot_core::brushing::BrushShape;
            let shape=if v.brush.navigation.is_some(){
                match data.map_tool {
                    geoda_plot_core::map_navigation::MapTool::Pan=>BrushShape::Line,
                    _=>BrushShape::Rectangle
                }
            } else {v.brush.shape};
            params[18] = match shape {
                BrushShape::Rectangle => 0.,
                BrushShape::Circle => 1.,
                BrushShape::Line => 2.,
            };
            if params[18] > 0. {
                params[8..12].copy_from_slice(&[x, y, u, w]);
            }
        }
        if v.kind == Kind::Histogram {
            let (total, selected) = v.scene.histogram(data);
            params[14] = *total.iter().max().unwrap() as f32;
            for i in 0..8 {
                params[16 + i] = total[i] as f32;
                params[24 + i] = selected[i] as f32
            }
        }
        self.queue
            .write_buffer(&v.uniform, 0, bytemuck::cast_slice(&params));
        // The brush can move even when all membership bits are unchanged.
        if damage.is_some_and(|r| r[2] == 0 || r[3] == 0) {
            return;
        }
        let target = texture.create_view(&Default::default());
        let mut pass = encoder.begin_render_pass(&g::RenderPassDescriptor {
            label: None,
            color_attachments: &[Some(g::RenderPassColorAttachment {
                view: &target,
                resolve_target: None,
                ops: g::Operations {
                    load: if damage.is_some() {
                        g::LoadOp::Load
                    } else {
                        g::LoadOp::Clear(g::Color::WHITE)
                    },
                    store: g::StoreOp::Store,
                },
            })],
            depth_stencil_attachment: damage.and(v.stencil.as_ref()).map(|view| {
                g::RenderPassDepthStencilAttachment {
                    view,
                    depth_ops: None,
                    stencil_ops: Some(g::Operations {
                        load: g::LoadOp::Clear(0),
                        store: g::StoreOp::Discard,
                    }),
                }
            }),
            timestamp_writes: None,
            occlusion_query_set: None,
        });
        if let Some([x, y, w, h]) = damage {
            pass.set_scissor_rect(x, y, w, h);
        }
        pass.set_bind_group(0, v.resources.as_ref().unwrap(), &[]);
        let sparse = damage.is_some() && v.stencil.is_some();
        if sparse {
            pass.set_stencil_reference(1);
            pass.set_pipeline(&self.sparse[0]);
            let indices = self.quads.as_ref().unwrap();
            pass.set_index_buffer(indices.slice(..), g::IndexFormat::Uint16);
            pass.draw_indexed(0..6 * self.changed.len() as u32, 0, 0..1);
        }
        pass.set_pipeline(if sparse {
            &self.sparse[1]
        } else {
            &self.backdrop
        });
        pass.draw(0..3, 0..1);
        // Preserve the toolbar over points, upper layers, associations and brush feedback.
        let top=(crate::map_bar::height(v.kind)*dpi).round() as u32;
        if top>0 {
            let [x,y,w,h]=damage.unwrap_or([0,0,texture.width(),texture.height()]);
            let start=y.max(top);
            if start>=y+h {return;}
            pass.set_scissor_rect(x,start,w,y+h-start);
        }
        if v.kind != Kind::Histogram && params[15] > 0. {
            pass.set_pipeline(if sparse { &self.sparse[2] } else { &self.dots });
            if let Some(indices) = &self.quads {
                pass.set_index_buffer(indices.slice(..), g::IndexFormat::Uint16);
                for (count, instances) in point_batches(n - selected) {
                    pass.draw_indexed(0..count, 0, instances);
                }
                if selected > 0 {
                    pass.set_pipeline(if sparse {
                        &self.sparse[3]
                    } else {
                        &self.highlights
                    });
                    for (count, instances) in point_batches(selected) {
                        pass.draw_indexed(0..count, 0, instances);
                    }
                }
            } else {
                pass.draw(0..4, 0..n);
            }
        }
        if v.overlay {
            pass.set_pipeline(&self.overlay);
            pass.draw(0..3, 0..1);
        }
        if let Some(buffer) = association.filter(|_| v.kind == Kind::Map) {
            if params[19]>0. {
                let [x,y,w,h]=damage.unwrap_or([0,0,texture.width(),texture.height()]);
                let start=y.max(top);
                let end=(y+h).min(texture.height().saturating_sub((params[19]*dpi).round() as u32));
                if start>=end {return;}
                pass.set_scissor_rect(x,start,w,end-start);
            }
            pass.set_pipeline(&self.association);
            pass.set_vertex_buffer(0,buffer.slice(..));
            pass.draw(0..4,0..(buffer.size()/32) as u32);
        }
        if rect.is_some() && overlay_brush {
            pass.set_pipeline(&self.brush);
            pass.draw(0..3, 0..1)
        }
    }
    pub fn render(
        &self,
        views: &mut [View],
        data: &mut Data,
        base: &Base,
        bench: bool,
        publish: bool,
    ) -> usize {
        // Point and polygon draws consume the uploaded store, not Plot's
        // regression or counts. Submit that work first. Always finish the
        // statistics before a histogram or the table observes this revision.
        let overlap = self.quads.is_some() && views.len() >= 9;
        let mut pending = publish;
        let mut encoder = self.device.create_command_encoder(&Default::default());
        #[cfg(feature = "pixel-probe")]
        let mut captures = Vec::new();
        #[cfg(feature = "pixel-probe")]
        let dump = if views.len() == 23 {
            crate::probe::dump_stage(data.calls)
        } else {
            None
        };
        // Avoid repeatedly switching between Metal render and blit passes.
        // All window-local redraws precede ordered transfers and readbacks.
        let mut blit = self.device.create_command_encoder(&Default::default());
        let mut copies = 0;
        let association = if views.iter().any(|v| v.kind == Kind::Map) {
            let lines = data.association_segments();
            (!lines.is_empty()).then(|| self.device.create_buffer_init(&BufferInitDescriptor {
                label: Some("associated features"),
                contents: bytemuck::cast_slice(&lines),
                usage: g::BufferUsages::VERTEX,
            }))
        } else { None };
        let mut frames: Vec<g::SurfaceTexture> = Vec::with_capacity(views.len());
        let mut images: Vec<(ImageKey, usize)> = Vec::new();
        for v in views {
            // Take before any early return. A skipped/minimized, copied or
            // reconfigured view must not reuse an older selection revision.
            let previous = v.retained.take();
            if pending && (!overlap || v.kind == Kind::Histogram) {
                data.plot.set_selection(data.table.store.bits());
                pending = false;
            }
            if !bench && v.window.is_minimized() == Some(true) {
                continue;
            }
            // Refresh class counts once the brush settles. The basemap stays cached.
            if v.legend_layer.is_some() && !data.table.store.is_active()
                && v.legend.revision != data.table.store.revision() {
                v.repaint_legend(self, data, base);
            }
            let frame = match v.surface.get_current_texture() {
                Ok(f) => f,
                Err(g::SurfaceError::Outdated | g::SurfaceError::Lost) if !bench => {
                    v.configure(self, data, base);
                    v.window.request_redraw();
                    continue;
                }
                Err(g::SurfaceError::Timeout) if !bench => {
                    v.window.request_redraw();
                    continue;
                }
                Err(e) => panic!("Surface error {e:?}"),
            };
            let l = v.layout;
            let dpi = v.window.scale_factor() as f32;
            let key = ImageKey {
                kind: v.kind,
                spec: v.scene.spec,
                layer: v.layer,
                overlay: v.overlay,
                content: v.content,
                physical: frame.texture.size(),
                dpi,
                size: l.size,
                origin: l.origin,
                scale: l.scale,
            };
            // A brush rectangle belongs to its own window. The first
            // unbrushed view renders normally. Reuse its pixels losslessly
            // in matching swapchains without retaining any drawable between frames.
            let source = key.source(
                &mut images,
                frames.len(),
                self.reuse
                    && frame
                        .texture
                        .usage()
                        .contains(g::TextureUsages::COPY_SRC | g::TextureUsages::COPY_DST),
                v.brush.pixels(l).map(|r| r[0]),
            );
            if let Some(i) = source {
                copies += 1;
                blit.copy_texture_to_texture(
                    frames[i].texture.as_image_copy(),
                    frame.texture.as_image_copy(),
                    key.physical,
                );
            } else if publish
                && self.quads.is_some()
                && matches!(v.kind, Kind::Map | Kind::Scatter)
                && data.table.store.count() > 0
                && data.rows.len() >= 16_384
                && data.polygons.is_empty()
                && !v.overlay
                && (v.kind != Kind::Map || (association.is_none() && data.neighbor_style().is_none()))
                && frame.texture.usage().contains(g::TextureUsages::COPY_DST)
                && key.physical.width as u64 * key.physical.height as u64 <= 2_000_000
            {
                let axes = if v.kind == Kind::Map {
                    [0, 1]
                } else {
                    v.scene.scatter()
                };
                let previous = previous.filter(|t| t.size() == key.physical);
                let damage = previous
                    .as_ref()
                    .map(|_| self.damage.project(axes, l, dpi, key.physical));
                let retained = previous.unwrap_or_else(|| {
                    self.device.create_texture(&g::TextureDescriptor {
                        label: Some("point view"),
                        size: key.physical,
                        dimension: g::TextureDimension::D2,
                        format: frame.texture.format(),
                        mip_level_count: 1,
                        sample_count: 1,
                        usage: g::TextureUsages::RENDER_ATTACHMENT | g::TextureUsages::COPY_SRC,
                        view_formats: &[],
                    })
                });
                // A tile-local stencil bounds dense overdraw by the actual
                // changed footprints, even if the enclosing box is very wide.
                // Use the full scissor when a broad brush changes many rows.
                if self.changed.len() > FOOTPRINTS {
                    v.stencil = None;
                } else if damage.is_some() && v.stencil.is_none() {
                    let mask = self.device.create_texture(&g::TextureDescriptor {
                        label: Some("changed point footprints"),
                        size: key.physical,
                        dimension: g::TextureDimension::D2,
                        format: g::TextureFormat::Stencil8,
                        mip_level_count: 1,
                        sample_count: 1,
                        usage: g::TextureUsages::RENDER_ATTACHMENT,
                        view_formats: &[],
                    });
                    v.stencil = Some(mask.create_view(&Default::default()));
                }
                self.draw_view(&mut encoder, &retained, v, data, base.map_alpha, dpi, damage, false, None);
                blit.copy_texture_to_texture(
                    retained.as_image_copy(),
                    frame.texture.as_image_copy(),
                    key.physical,
                );
                // The live brush belongs to the output texture only. Keeping it
                // out of the retained image also makes the initiating view eligible
                // for sparse updates and avoids leaving trails on cancellation.
                if v.brush.pixels(l).is_some() {
                    let target = frame.texture.create_view(&Default::default());
                    let mut brush = blit.begin_render_pass(&g::RenderPassDescriptor {
                        label: Some("live brush"),
                        color_attachments: &[Some(g::RenderPassColorAttachment {
                            view: &target,
                            resolve_target: None,
                            ops: g::Operations {
                                load: g::LoadOp::Load,
                                store: g::StoreOp::Store,
                            },
                        })],
                        depth_stencil_attachment: None,
                        timestamp_writes: None,
                        occlusion_query_set: None,
                    });
                    brush.set_bind_group(0, v.resources.as_ref().unwrap(), &[]);
                    brush.set_pipeline(&self.brush);
                    brush.draw(0..3, 0..1);
                }
                v.retained = Some(retained);
            } else {
                self.draw_view(&mut encoder, &frame.texture, v, data, base.map_alpha, dpi, None, true, association.as_ref());
            }
            #[cfg(feature = "pixel-probe")]
            if dump.is_some()
                || !bench
                    && crate::enabled("GEODA_SMOKE")
                    && (data.calls > 0 || crate::enabled("GEODA_LINK_TEST"))
                    && (frames.len() < 3 || v.kind.is_spatial())
            {
                captures.push(crate::probe::Capture::encode(
                    &self.device,
                    &mut blit,
                    &frame.texture,
                    v.kind,
                    v.layout,
                    v.legend.rect,
                    v.brush.pixels(v.layout).filter(|_| {
                        v.brush.shape == geoda_plot_core::brushing::BrushShape::Rectangle
                    }),
                    v.scene.scatter(),
                    dpi,
                    (dump.is_none() && v.kind == Kind::Map && data.layers.len() == 1
                        && !data.polygons.is_empty() && data.map_opacity() < 1.
                        && data.table.store.count() > 0)
                        .then(|| base.scene_image(v.kind, v.layout, dpi, v.layer, data, &v.scene)),
                ));
            }
            frames.push(frame);
            // The usual first pair is a map and a scatter plot. Keep the
            // copy sources alive and present all surfaces together as before.
            if overlap && matches!(frames.len(), 2 | 11) {
                self.queue.submit([encoder.finish()]);
                encoder = self.device.create_command_encoder(&Default::default());
            }
        }
        self.last_copies.set(copies);
        self.queue.submit([encoder.finish(), blit.finish()]);
        // With no histogram (including all windows minimized), there is
        // still a statistics consumer in the toolbar.
        if pending {
            data.plot.set_selection(data.table.store.bits());
        }
        #[cfg(feature = "pixel-probe")]
        for (i, capture) in captures.into_iter().enumerate() {
            let strict_map = data.layers.len() <= 1
                && data.table.dataset().epsg != 0
                && (data.map_opacity() == 1. || (!data.polygons.is_empty() && data.map_opacity() > 0.))
                && data.layers.iter().all(|l| l.visible && l.opacity == 1.);
            capture.check(
                &self.device,
                data,
                strict_map,
                dump.map(|stage| (stage, i)),
            )
        }
        let n = frames.len();
        for frame in frames {
            frame.present()
        }
        n
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn association_shaders_validate_for_both_hosts() {
        use g::naga::{front::wgsl, valid::*};
        for host in [include_str!("view.wgsl"), include_str!("../../../apps/web/renderer.wgsl")] {
            let source = format!("{host}{}", include_str!("../../../apps/shared/association-lines.wgsl"));
            let shader = wgsl::parse_str(&source).unwrap_or_else(|e|panic!("{}",e.emit_to_string(&source)));
            Validator::new(ValidationFlags::all(), Capabilities::empty())
                .validate(&shader)
                .unwrap();
        }
    }

    #[test]
    fn brush_shader_validates_without_a_window_or_device() {
        use g::naga::{front::wgsl, valid::*};
        let shader = wgsl::parse_str(include_str!("view.wgsl")).unwrap();
        Validator::new(ValidationFlags::all(), Capabilities::empty())
            .validate(&shader)
            .unwrap();
    }

    #[test]
    fn real_diagnostic_legends_moran_and_camera() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let mut data = crate::model::load(&dir.join("Guerry.geojson")).unwrap();
        data.analyze(
            serde_json::from_value(serde_json::json!({
                "field":"Litercy","method":"queen","seed":12345,"permutations":99,"alpha":0.05
            }))
            .unwrap(),
        )
        .unwrap();
        let base = Base::load(&data);
        let a = data.analysis.as_ref().unwrap();
        for size in [[384., 280.], [620., 363.]] {
            for (kind, legend) in [
                (Kind::Cluster, &a.cluster_legend),
                (Kind::Significance, &a.significance_legend),
            ] {
                let l = project_layout(&data, kind, size);
                assert_eq!(l.point([0.5, 0.5]), size.map(|n| n / 2.));
                let overlay = base.legend(kind, l, 2., &data).unwrap();
                assert_eq!(
                    overlay
                        .pixel(size[0] as u32, size[1] as u32)
                        .unwrap()
                        .alpha(),
                    0
                );
                assert!(legend.len() >= 2);
                for row in legend {
                    let color = u32::from_str_radix(
                        row["color"].as_str().unwrap().trim_start_matches('#'),
                        16,
                    )
                    .unwrap();
                    let [_, r, g, b] = color.to_be_bytes();
                    assert!(overlay.pixels().iter().any(|p| p.red() == r
                        && p.green() == g
                        && p.blue() == b
                        && p.alpha() == 255));
                }
                let [x, y] = crate::model::project([2.35, 48.855]);
                let [a, b, w, h] = data.extent;
                let paris = l.point([((x - a) / w) as f32, ((y - b) / h) as f32]);
                let hits = data.hits(kind, l, paris, paris, true);
                assert_eq!(hits.len(), 1);
                assert_eq!(data.table.dataset().keys[hits[0]], "75");
            }
            let l = project_layout(&data, Kind::Moran, size);
            let pix = base.image(Kind::Moran, l, 2., false, &data);
            let [x, y] = l
                .point([0.25, (0.5 + a.stats.moran * 0.25) as f32])
                .map(|v| (2. * v) as u32);
            assert!((y - 2..=y + 2).any(|v| {
                let p = pix.pixel(x, v).unwrap();
                p.red().saturating_sub(p.green()) > 25 && p.blue().saturating_sub(p.green()) > 25
            }));
        }
    }
    #[test]
    fn zoom_keeps_the_cursor_anchor_in_the_map_margin() {
        let layout = Layout {
            size: [100., 100.],
            origin: [10., 10.],
            scale: [80., 80.],
        };
        let fit = [0.5, 0.5, 1.];
        let c = zoom_camera(fit, layout, [0., 100.], 100., [[0.,1.];2], 1./16.);
        let offset = 0.625 * (1. - 1. / c[2]);
        assert_eq!([c[0], c[1]], [0.5 - offset, 0.5 + offset]);
    }

    #[test]
    fn chicago_wheel_and_gestures_reach_national_extent() {
        use geoda_plot_core::map_navigation::{Gesture, MapTool};
        use geoda_plot_core::tiles::Source;
        let file = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../assets/demo/ChicagoCCA.geojson");
        let mut d = crate::model::load(&file).unwrap();
        let size = [1146., 893.];
        let layout = |d: &Data| project_layout(d, Kind::Map, size);
        let key = d.table.dataset().keys[0].clone();
        d.table.rows("0", "replace", &[key]).unwrap();
        let mask = d.table.store.bits().to_vec();
        let mut base = Base::load(&d);
        let [ox, oy, dx, dy] = d.extent;
        let point = |lon, lat| {
            let [x, y] = crate::model::project([lon, lat]);
            [((x - ox) / dx) as f32, ((y - oy) / dy) as f32]
        };
        let local = d.tiles();
        assert!(!local.roads.is_empty());
        assert!(!local.cities.iter().any(|(_, name)| name == "Seattle"));
        let gesture = |tool, a, b| Gesture {
            tool,
            a,
            b,
            frame: None,
            click: a == b,
            reverse: false,
        };
        d.map_tool = MapTool::ZoomOut;
        for _ in 0..8 {
            d.navigate(gesture(d.map_tool, [0.5; 2], [0.5; 2])).unwrap();
        }
        assert_eq!(d.camera[2], 1. / 256.);
        let center = point(-115., 48.);
        d.map_tool = MapTool::Pan;
        d.navigate(gesture(d.map_tool, center, [0.5; 2])).unwrap();
        let l = layout(&d);
        for [lon, lat] in [
            [-124., 48.],
            [-67., 45.],
            [-81., 25.],
            [-157., 21.],
            [-165., 65.],
        ] {
            let [x, y] = l.point(point(lon, lat));
            assert!(
                x > 230. && x < size[0] && y > 34. && y < size[1] - 32.,
                "{lon} {lat} {x} {y}"
            );
        }
        for source in [Source::Atlas, Source::Earth, Source::Bright] {
            d.base_style.as_mut().unwrap().source = source;
            base.set_map(d.extent, d.base_style);
            let map = base.image(Kind::Map, l, 1., true, &d);
            let t = d.tiles();
            assert!(t
                .cities
                .iter()
                .any(|(_, name)| name == "Seattle" || name == "Los Angeles"));
            assert!(!t.rivers.is_empty());
            assert_eq!(!t.borders.is_empty(), source != Source::Earth);
            // A Pacific pixel and an inland pixel should have different fills.
            let pixel = |p| {
                let [x, y] = l.point(p);
                map.pixel(x as u32, y as u32).unwrap()
            };
            assert_ne!(pixel(point(-142., 34.)), pixel(point(-101., 37.)));
            let restored = crate::model::Data::from_project(&d.save().unwrap()).unwrap();
            assert_eq!(restored.camera, d.camera);
            assert_eq!(restored.base_style, d.base_style);
            assert_eq!(restored.table.store.bits(), mask);
        }
        d.background = false;
        let restored = Data::from_project(&d.save().unwrap()).unwrap();
        assert!(!restored.basemap());
        assert_eq!(restored.base_style, d.base_style);
        let blank = base.image(Kind::Map, l, 1., true, &d);
        assert!(blank.pixels().iter().all(|p| p == &blank.pixels()[0]));
        let cursor = l.point(center);
        let wide = zoom_camera(d.camera, l, cursor, -5000., d.camera_bounds(), d.min_zoom());
        assert_eq!(wide[2], d.min_zoom());
        d.camera = wide;
        assert_eq!(
            zoom_camera(
                wide,
                layout(&d),
                cursor,
                -100.,
                d.camera_bounds(),
                d.min_zoom()
            ),
            wide
        );
        d.camera = zoom_camera(
            wide,
            layout(&d),
            cursor,
            200.,
            d.camera_bounds(),
            d.min_zoom(),
        );
        assert!(d.camera[2] > wide[2]);
        let target = layout(&d).point(center);
        assert!((0..2).all(|j| (target[j] - cursor[j]).abs() < 0.01));
        assert_eq!(d.table.store.bits(), mask);
    }

    #[test]
    fn saved_map_center_survives_window_resize() {
        let f = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../assets/demo/Points.geojson");
        let mut d = crate::model::load(&f).unwrap();
        for size in [[285., 199.], [391., 798.], [909., 362.]] {
            d.camera = [0.27, 0.68, 3.75];
            let l = project_layout(&d, Kind::Map, size);
            let center = l.point([d.camera[0], d.camera[1]]);
            let top = crate::map_bar::height(Kind::Map);
            let bottom = crate::map_bar::status_height(Kind::Map,&d);
            if top > 0. {
                let left = crate::map_legend::Legend::default().inset(size[0]);
                let [w,h] = l.scale.map(|n| n/d.camera[2]);
                let extra = [size[0]-left-w-34.,size[1]-top-bottom-h-24.];
                assert!(extra.iter().all(|&d| d >= -0.001));
                assert!(extra.iter().any(|d| d.abs() < 0.001));
            }
            let anchor = [0.31, 0.66];
            let cursor = l.point(anchor);
            let scatter = project_layout(&d, Kind::Scatter, size);
            d.camera = zoom_camera(d.camera, l, cursor, 42., d.camera_bounds(), d.min_zoom());
            let zoomed = project_layout(&d, Kind::Map, size);
            for i in 0..2 {
                let top = crate::map_bar::height(Kind::Map);
                let left = if top > 0. {
                    crate::map_legend::Legend::default().inset(size[0])
                } else { 0. };
                assert!((center[i] - (size[i] + [left, top-bottom][i]) * 0.5).abs() < 1e-3);
                assert!((zoomed.point(anchor)[i] - cursor[i]).abs() < 1e-3);
                assert!(zoomed.scale[i] > l.scale[i]);
            }
            assert_eq!(
                project_layout(&d, Kind::Scatter, size).origin,
                scatter.origin
            );
        }
    }

    #[test]
    fn guerry_hits_after_adding_a_second_layer_and_zooming() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/demo");
        let mut d = crate::model::load(&dir.join("Points.geojson")).unwrap();
        let guerry = crate::model::load(&dir.join("Guerry.geojson")).unwrap();
        let pick = |data: &Data| {
            let [x, y] = crate::model::project([2.35, 48.855]);
            let [a, b, w, h] = data.extent;
            let l = project_layout(data, Kind::Map, [920., 610.]);
            let cursor = l.point([((x - a) / w) as f32, ((y - b) / h) as f32]);
            data.hits(Kind::Map, l, cursor, cursor, true)
        };
        let hits = pick(&guerry);
        assert_eq!(hits.len(), 1);
        d.add(guerry).unwrap();
        assert_eq!(d.extent, d.layers[0].data.as_ref().unwrap().extent);
        assert_eq!(pick(&d), hits);
        d.camera = [0.55, 0.3, 2.];
        assert_eq!(pick(&d), hits);
    }

    #[test]
    fn image_reuse_is_local_and_never_copies_a_brush() {
        let key = ImageKey {
            kind: Kind::Map,
            spec: [0; 4],
            layer: false,
            overlay: false,
            content: image_signature(&[1], &[2], None),
            physical: g::Extent3d {
                width: 570,
                height: 398,
                depth_or_array_layers: 1,
            },
            dpi: 2.,
            size: [285., 199.],
            origin: [0., 0.],
            scale: [285., 199.],
        };
        let mut images = vec![];
        assert_eq!(key.source(&mut images, 0, false, None), None);
        assert_eq!(key.source(&mut images, 1, true, Some([3., 4.])), None);
        assert!(images.is_empty());
        assert_eq!(key.source(&mut images, 2, true, None), None);
        assert_eq!(key.source(&mut images, 3, true, None), Some(2));
        assert_eq!(key.source(&mut images, 4, true, Some([7., 8.])), None);
        for variant in [
            ImageKey {
                spec: [1, 0, 0, 0],
                ..key
            },
            ImageKey {
                kind: Kind::Cluster,
                ..key
            },
            ImageKey {
                kind: Kind::Significance,
                ..key
            },
            ImageKey {
                kind: Kind::Moran,
                ..key
            },
            ImageKey { layer: true, ..key },
            ImageKey {
                overlay: true,
                ..key
            },
            ImageKey { dpi: 1., ..key },
            ImageKey {
                origin: [3., 5.],
                ..key
            },
            ImageKey {
                scale: [10., 30.],
                ..key
            },
            ImageKey {
                size: [10., 10.],
                ..key
            },
            ImageKey {
                physical: g::Extent3d {
                    width: 571,
                    ..key.physical
                },
                ..key
            },
            ImageKey {
                content: image_signature(&[3], &[2], None),
                ..key
            },
            ImageKey {
                content: image_signature(&[1], &[4], None),
                ..key
            },
            ImageKey {
                content: image_signature(&[1], &[2], Some(&[4])),
                ..key
            },
        ] {
            assert_eq!(variant.source(&mut images, 5, true, None), None);
        }
        assert_eq!(key.source(&mut vec![], 0, true, None), None);
    }

    #[test]
    fn batched_points_cover_every_row_once_in_strip_order() {
        let indices = quad_indices();
        assert_eq!(indices.last(), Some(&u16::MAX));
        assert!(include_str!("view.wgsl").contains(&format!("batch*{BATCH}u")));
        for n in [0, 1, 86, BATCH - 1, BATCH, BATCH + 1, 2 * BATCH, 100_000] {
            let mut row = 0;
            for (count, instances) in point_batches(n) {
                for batch in instances {
                    for corners in indices[..count as usize].chunks_exact(6) {
                        for (&vertex, corner) in corners.iter().zip([0, 1, 2, 2, 1, 3]) {
                            assert_eq!(batch * BATCH + u32::from(vertex) / 4, row);
                            assert_eq!(vertex % 4, corner);
                        }
                        row += 1;
                    }
                }
            }
            assert_eq!(row, n);
        }
    }

    #[test]
    fn upload_matches_both_blending_passes_and_preserves_polygon_ids() {
        let colors: Vec<_> = (0..8).map(|i| [i + 1, i + 3, 8 - i]).collect();
        let mut staging = Vec::new();
        for bits in 0u32..256 {
            let flags: Vec<_> = (0..8).map(|i| ((bits >> i) & 1) as u8).collect();
            prepare_rows(&mut staging, &flags, &colors, bits.count_ones() as usize);
            let mut expected: Vec<u32> = (0..8).collect();
            expected.sort_by_key(|i| flags[*i as usize]);
            assert_eq!(staging[8..], expected);
            for i in 0..8 {
                let [r, g, b] = colors[i];
                assert_eq!(staging[i].to_le_bytes(), [r, g, b, flags[i]]);
            }
        }
    }

    #[test]
    fn source_damage_tracks_projection_and_aa_across_independent_axes() {
        let mut d = Damage::default();
        let size = g::Extent3d {
            width: 570,
            height: 398,
            depth_or_array_layers: 1,
        };
        let layout = Layout {
            size: [285., 199.],
            scale: [250., 160.],
            origin: [15., 10.],
        };
        assert_eq!(d.project([0, 1], layout, 2., size)[2..], [0, 0]);
        d.include([0., 1., 0.5, 0.6]);
        d.include([0.1, 0.99, 0.501, 0.4]);
        assert_eq!(d.project([0, 1], layout, 2., size), [22, 328, 66, 20]);
        assert_eq!(d.project([3, 2], layout, 2., size), [222, 172, 116, 18]);
        d.include([1.5, 2., -1., -1.]);
        assert_eq!(d.project([0, 1], layout, 2., size), [22, 328, 548, 70]);
    }

    #[test]
    fn validate_native_shaders() {
        use wgpu::naga::{
            front::wgsl,
            valid::{Capabilities, ValidationFlags, Validator},
        };
        let shader = wgsl::parse_str(include_str!("view.wgsl")).unwrap();
        Validator::new(ValidationFlags::all(), Capabilities::empty())
            .validate(&shader)
            .unwrap();
        for entry in [
            "whole",
            "backdrop",
            "point",
            "batched",
            "dot",
            "solid_dot",
            "highlight",

            "changed",
            "mark",
            "over",
            "brush",
        ] {
            assert!(
                shader.entry_points.iter().any(|e| e.name == entry),
                "{entry}"
            );
        }
    }
}

#[cfg(test)]
mod association_probe;
