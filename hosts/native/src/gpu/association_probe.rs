//! Offscreen only. No winit event loop, window, swap chain or benchmark.
use super::*;
use geoda_plot_core::project::Edit;
use serde_json::json;

#[test]
#[ignore = "requires a Metal adapter"]
fn real_points_to_area_centroids_offscreen() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../assets/demo");
    let mut data = crate::model::load(&root.join("ChicagoCCA.geojson")).unwrap();
    data.add(crate::model::load(&root.join("Carjackings.geojson")).unwrap())
        .unwrap();
    data.edit(Edit {
        action: "associate".into(),
        index: 0,
        value: json!({
            "field":"area_num_1","associated":"Commu_Area","lines":true,"color":"#ff0000"
        }),
    })
    .unwrap();
    data.table
        .rows(
            "0",
            "replace",
            &["12243012".into(), "12130750".into(), "12012068".into()],
        )
        .unwrap();
    let glyphs = data.association_segments();
    assert_eq!(glyphs.len(), 1236);
    let gpu = Gpu::new(&data);
    let side = 1024;
    let size = g::Extent3d {
        width: side,
        height: side,
        depth_or_array_layers: 1,
    };
    let device = &gpu.device;
    let texture = |size, format, usage| {
        device.create_texture(&g::TextureDescriptor {
            label: None,
            size,
            mip_level_count: 1,
            sample_count: 1,
            dimension: g::TextureDimension::D2,
            format,
            usage,
            view_formats: &[],
        })
    };
    let sampled = |format| {
        texture(
            g::Extent3d {
                width: 1,
                height: 1,
                depth_or_array_layers: 1,
            },
            format,
            g::TextureUsages::TEXTURE_BINDING,
        )
        .create_view(&Default::default())
    };
    let color = sampled(g::TextureFormat::Rgba8Unorm);
    let ids = sampled(g::TextureFormat::Rgba8Uint);
    let output = texture(
        size,
        g::TextureFormat::Bgra8Unorm,
        g::TextureUsages::RENDER_ATTACHMENT | g::TextureUsages::COPY_SRC,
    );
    let mut uniform = [0f32; 32];
    let n = side as f32;
    uniform[0..7].copy_from_slice(&[n, n, 0., 0., n, n, 1.]);
    let uniforms = device.create_buffer_init(&BufferInitDescriptor {
        label: None,
        contents: bytemuck::cast_slice(&uniform),
        usage: g::BufferUsages::UNIFORM,
    });
    let lines = device.create_buffer_init(&BufferInitDescriptor {
        label: None,
        contents: bytemuck::cast_slice(&glyphs),
        usage: g::BufferUsages::VERTEX,
    });
    let resources = device.create_bind_group(&g::BindGroupDescriptor {
        label: None,
        layout: &gpu.layout,
        entries: &[0, 1, 2, 3, 4, 5, 6].map(|binding| g::BindGroupEntry {
            binding,
            resource: match binding {
                0 | 6 => gpu.rows.as_entire_binding(),
                1 => gpu.mask.as_entire_binding(),
                2 => uniforms.as_entire_binding(),
                4 => g::BindingResource::TextureView(&ids),
                _ => g::BindingResource::TextureView(&color),
            },
        }),
    });
    let read = device.create_buffer(&g::BufferDescriptor {
        label: None,
        size: u64::from(side * side * 4),
        usage: g::BufferUsages::COPY_DST | g::BufferUsages::MAP_READ,
        mapped_at_creation: false,
    });
    let mut encoder = device.create_command_encoder(&Default::default());
    {
        let mut pass = encoder.begin_render_pass(&g::RenderPassDescriptor {
            label: None,
            color_attachments: &[Some(g::RenderPassColorAttachment {
                view: &output.create_view(&Default::default()),
                resolve_target: None,
                ops: g::Operations {
                    load: g::LoadOp::Clear(g::Color::WHITE),
                    store: g::StoreOp::Store,
                },
            })],
            depth_stencil_attachment: None,
            timestamp_writes: None,
            occlusion_query_set: None,
        });
        pass.set_bind_group(0, &resources, &[]);
        pass.set_pipeline(&gpu.association);
        pass.set_vertex_buffer(0, lines.slice(..));
        pass.draw(0..4, 0..glyphs.len() as u32);
    }
    encoder.copy_texture_to_buffer(
        output.as_image_copy(),
        g::TexelCopyBufferInfo {
            buffer: &read,
            layout: g::TexelCopyBufferLayout {
                offset: 0,
                bytes_per_row: Some(side * 4),
                rows_per_image: Some(side),
            },
        },
        size,
    );
    gpu.queue.submit([encoder.finish()]);
    read.slice(..)
        .map_async(g::MapMode::Read, |result| result.unwrap());
    gpu.wait();
    let pixels = read.slice(..).get_mapped_range();
    let red = pixels
        .chunks_exact(4)
        .filter(|p| p[2] > 221 && p[0] < 35 && p[1] < 35)
        .count();
    let orange = pixels
        .chunks_exact(4)
        .filter(|p| p[2] > 245 && p[0] < 28 && (90..110).contains(&p[1]))
        .count();
    println!(
        "Native association segments={} red={red} orange={orange}",
        glyphs.len()
    );
    assert!(red > 0 && orange > 0);
}
