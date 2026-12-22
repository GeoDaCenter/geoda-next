//! Integer connectivity histogram. Shared by the desktop, Wasm and tool hosts.
use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Interval {
    pub from: f64,
    pub to: f64,
    pub count: usize,
    pub percent: f64,
    pub sd_from_mean: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Histogram {
    pub mean: f64,
    pub sample_sd: f64,
    pub bins: Vec<Interval>,
}

pub const MAX_INTERVALS: usize = 120;

/// GeoDa uses [min, max+1) with equal widths, even when integer counts
/// do not divide evenly. Keep exact boundaries for display and selections.
pub fn histogram(degrees: &[usize], intervals: usize) -> Result<Histogram, String> {
    let n = degrees.len();
    let min = *degrees.iter().min().ok_or("No observations")?;
    let max = *degrees.iter().max().unwrap();
    if max > n || intervals > MAX_INTERVALS {
        return Err("Invalid neighbor counts or intervals".into());
    }
    let span = max - min + 1;
    let k = if intervals == 0 {
        MAX_INTERVALS
    } else {
        intervals
    }
    .min(span);
    let mean = degrees.iter().map(|&x| x as f64).sum::<f64>() / n as f64;
    let ss: f64 = degrees.iter().map(|&x| (x as f64 - mean).powi(2)).sum();
    let sample_sd = (ss / (n - 1).max(1) as f64).sqrt();
    let mut counts = vec![0; k];
    for &d in degrees {
        counts[(d - min) * k / span] += 1;
    }
    let boundary = |j: usize| min as f64 + (j * span) as f64 / k as f64;
    let bins = counts
        .into_iter()
        .enumerate()
        .map(|(i, count)| {
            let (from, to) = (boundary(i), boundary(i + 1));
            let sd_from_mean = if sample_sd > 0. {
                (mean.clamp(from, to) - mean) / sample_sd
            } else {
                0.
            };
            Interval {
                from,
                to,
                count,
                percent: 100. * count as f64 / n as f64,
                sd_from_mean,
            }
        })
        .collect();
    Ok(Histogram {
        mean,
        sample_sd,
        bins,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chicago_rook_matches_classic() {
        let degrees: Vec<_> = [1, 4, 11, 20, 19, 16, 4, 1, 1]
            .into_iter()
            .enumerate()
            .flat_map(|(i, n)| vec![i + 1; n])
            .collect();
        let h = histogram(&degrees, 4).unwrap();
        assert_eq!(
            h.bins.iter().map(|b| b.count).collect::<Vec<_>>(),
            [16, 39, 20, 2]
        );
        assert!((h.sample_sd - 1.46688).abs() < 0.000005);
        for (b, sd) in h.bins.iter().zip([-0.954, 0., 0.580, 2.114]) {
            assert!((b.sd_from_mean - sd).abs() < 0.0005);
        }
        assert_eq!(histogram(&degrees, 1).unwrap().bins[0].count, 77);
        assert_eq!(histogram(&[0], 0).unwrap().bins[0].sd_from_mean, 0.);
        assert_eq!(histogram(&[0, 2, 2], 0).unwrap().bins[1].count, 0);
        assert!(histogram(&[], 0).is_err());
        assert!(histogram(&[1], MAX_INTERVALS + 1).is_err());
    }
}
