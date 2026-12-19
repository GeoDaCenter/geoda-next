//! TemplateCanvas::UpdateSelectionPoints treats the first press as the
//! center of a circle, or the first endpoint of a directed line. Positions
//! are logical screen pixels, before device pixel ratio scaling.
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Eq, PartialEq, Default, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum BrushShape {
    #[default]
    Rectangle,
    Circle,
    Line,
}

type Point = [f32; 2];

#[derive(Clone, Copy)]
pub struct Region {
    shape: BrushShape,
    a: Point,
    b: Point,
    dx: f32,
    dy: f32,
    length: f32,
}
impl BrushShape {
    pub fn region(self, a: Point, b: Point) -> Region {
        let [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        Region {
            shape: self,
            a,
            b,
            dx,
            dy,
            length: if self == Self::Rectangle {
                0.
            } else {
                dx.hypot(dy)
            },
        }
    }
}

impl Region {
    #[inline]
    pub fn contains(self, [x, y]: Point) -> bool {
        let [u, v] = [x - self.a[0], y - self.a[1]];
        let within = || {
            self.a[0].min(self.b[0]) <= x
                && x <= self.a[0].max(self.b[0])
                && self.a[1].min(self.b[1]) <= y
                && y <= self.a[1].max(self.b[1])
        };
        match self.shape {
            BrushShape::Rectangle => within(),
            BrushShape::Circle => u * u + v * v <= self.dx * self.dx + self.dy * self.dy,
            // Original GeoDa constrains centers to the endpoint rectangle,
            // then checks distance to the infinite line. This differs from
            // a capsule with rounded ends, especially for axis-aligned lines.
            BrushShape::Line => within() && (u * self.dy - v * self.dx).abs() <= 3. * self.length,
        }
    }

    pub fn movable(self, p: Point) -> bool {
        if self.shape != BrushShape::Line {
            return self.contains(p);
        }
        // Allow a 5 px grab target even for a horizontal or vertical line.
        // Grabbing an outline does not expand its hit area on observations.
        let [u, v] = [p[0] - self.a[0], p[1] - self.a[1]];
        let d = self.dx * self.dx + self.dy * self.dy;
        let t = if d == 0. {
            0.
        } else {
            ((u * self.dx + v * self.dy) / d).clamp(0., 1.)
        };
        (u - t * self.dx).hypot(v - t * self.dy) <= 5.
    }
}
