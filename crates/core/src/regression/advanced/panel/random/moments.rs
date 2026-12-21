//! KKP two-step GMM for the random effects error model.
use super::*;
use gmm::optimize;

fn equations(
    p: &Panel,
    u: &[f64],
    wu: &[f64],
    wwu: &[f64],
    within: bool,
    trace: f64,
) -> [[f64; 4]; 3] {
    let project = |v: &[f64]| {
        let z = p.within(v, 1.);
        if within {
            z
        } else {
            minus(v, 1., &z)
        }
    };
    let a = project(u);
    let b = project(wu);
    let c = project(wwu);
    let d = (p.rows.len() * if within { p.periods - 1 } else { 1 }) as f64;
    [
        [2. * dot(u, &b) / d, -dot(wu, &b) / d, 1., dot(u, &a) / d],
        [
            2. * dot(wwu, &b) / d,
            -dot(wwu, &c) / d,
            trace,
            dot(wu, &b) / d,
        ],
        [
            (dot(u, &c) + dot(wu, &b)) / d,
            -dot(wu, &c) / d,
            0.,
            dot(u, &b) / d,
        ],
    ]
}

// Upper triangular square root of the inverse moment covariance.
// Accumulate one row of W'W at a time instead of materializing it.
fn full_weights(w: &Weights, trace: f64) -> Result<Matrix, String> {
    let n = w.keys.len();
    let mut row = vec![0.; n];
    let (mut t22, mut t23, mut t33) = (0., 0., 0.);
    let mut work = 0usize;
    for (i, ids) in w.neighbors.iter().enumerate() {
        let mut touched = Vec::new();
        for &j in ids {
            let other = &w.neighbors[j];
            work += other.len();
            if work > 50_000_000 {
                return Err("Full KKP weights exceed 50 million paths".into());
            }
            let a = w.weight(j, i);
            t33 += a * (a + w.weight(i, j));
            for &k in other {
                if row[k] == 0. {
                    touched.push(k);
                }
                row[k] += a * w.weight(j, k);
            }
        }
        for &j in ids {
            t23 += row[j] * (w.weight(i, j) + w.weight(j, i));
        }
        for j in touched {
            t22 += row[j] * row[j];
            row[j] = 0.;
        }
        debug_assert_eq!(row[i], 0.);
    }
    let n = n as f64;
    let tau = vec![
        vec![2., 2. * trace / n, 0.],
        vec![2. * trace / n, t22 / n, t23 / n],
        vec![0., t23 / n, t33 / n],
    ];
    let mut a = inverse(tau)?;
    for i in 0..3 {
        for j in i..3 {
            let v = a[i][j] - (0..i).map(|k| a[k][i] * a[k][j]).sum::<f64>();
            if i == j && !(v > 0.) {
                return Err("Invalid KKP moment covariance".into());
            }
            a[i][j] = if i == j { v.sqrt() } else { v / a[i][i] };
        }
        a[i][..i].fill(0.);
    }
    Ok(a)
}

pub(super) fn estimate(s: &Sample, full: bool) -> Result<Estimate, String> {
    let n = s.units.keys.len();
    let t = s.panel.periods;
    // A KKP regime intercept is an indicator, not a global constant.
    let ols = if s.x[0].iter().all(|v| *v == 1.) {
        coefficients(s.x, s.y)?.1
    } else {
        least_squares(s.x, s.y)?.beta
    };
    let u = minus(s.y, 1., &linear(s.x, &ols));
    let wu = s.w.lag_vector(&u);
    let wwu = s.w.lag_vector(&wu);
    let trace = s.units.squared_norm() / n as f64;
    let within = equations(s.panel, &u, &wu, &wwu, true, trace);
    let between = equations(s.panel, &u, &wu, &wwu, false, trace);
    let [lambda, sig] = optimize::solve_initial(within.to_vec())?;
    let means = s.panel.means(&minus(&u, lambda, &wu));
    let sig1 = dot(&means, &means) * t as f64 / n as f64;
    if !(sig > 0. && sig1 > 0.) {
        return Err("Degenerate KKP variance components".into());
    }
    let weight = if full {
        full_weights(s.units, trace)?
    } else {
        vec![vec![1., 0., 0.], vec![0., 1., 0.], vec![0., 0., 1.]]
    };
    let mut rows = [[0.; 5]; 6];
    for (block, (eq, factor)) in [
        (within, ((t - 1) as f64).sqrt() / sig),
        (between, 1. / sig1),
    ]
    .iter()
    .enumerate()
    {
        for i in 0..3 {
            for j in 0..3 {
                let a = factor * weight[i][j];
                let row = &mut rows[3 * block + i];
                for (k, col) in [0, 1, block + 2, 4].into_iter().enumerate() {
                    row[col] += a * eq[j][k];
                }
            }
        }
    }
    let scale = rows.iter().flatten().copied().fold(f64::INFINITY, f64::min);
    if !(scale < 0. && scale.is_finite()) {
        return Err("Invalid KKP moment scale".into());
    }
    for v in rows.iter_mut().flatten() {
        *v /= scale;
    }
    let [lam, v, v1] = optimize::minimize([lambda, sig, sig1], 3, |[l, a, b]| {
        let pars = [l, l * l, a, b];
        rows.iter()
            .map(|r| (r[4] - dot(&r[..4], &pars)).powi(2))
            .sum()
    })?;
    if !(v > 0. && v1 > 0.) {
        return Err("Nonpositive KKP variance estimate".into());
    }
    let theta = 1. - (v / v1).sqrt();
    let filter = |c: &[f64]| s.panel.within(&minus(c, lam, &s.w.lag_vector(c)), theta);
    let xs: Matrix = s.x.iter().map(|c| filter(c)).collect();
    let ys = filter(s.y);
    let ls = least_squares(&xs, &ys)?;
    let e = minus(&ys, 1., &linear(&xs, &ls.beta));
    let var = dot(&e, &e) / (ys.len() - s.x.len()) as f64;
    let u = minus(s.y, 1., &linear(s.x, &ls.beta));
    let mut beta = ls.beta;
    beta.extend([lam, v, v1]);
    let extra = json!({"e_filtered":minus(&u,lam,&s.w.lag_vector(&u)),
        "solver":{"method":"GM_ErrorRE","full_weights":full,"theta":theta},
        "warnings":["KKP provides standard errors only for the regression coefficients."]});
    Ok(Estimate {
        beta,
        vm: scaled(ls.inverse, var),
        parameters: vec!["lambda".into(), "sigma2_v".into(), "sigma2_1".into()],
        extra,
        sigma2: var,
    })
}
