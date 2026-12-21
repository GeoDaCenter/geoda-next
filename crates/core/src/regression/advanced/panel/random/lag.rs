use super::*;

pub(super) fn estimate(s: &Sample, y_name: &str, epsilon: Option<f64>) -> Result<Estimate, String> {
    let (n, t, k) = (s.y.len(), s.panel.periods, s.x.len());
    let units = s.units.keys.len();
    let spectrum = lu::Exact::new(s.units)?;
    let mut rho = 0.1;
    let mut phi = 0.1;
    let mut b = coefficients(s.x, s.y)?.1;
    let wy = s.w.lag_vector(s.y);
    for it in 1..=100 {
        let old = phi;
        let e = minus(&minus(s.y, rho, &wy), 1., &linear(s.x, &b));
        // The conditional objective has SSE = within + phi² between.
        // Its derivative has one positive root, clipped to spreg's bounds.
        let within = s.panel.within(&e, 1.);
        let means = s.panel.means(&e);
        let between = dot(&means, &means) * t as f64;
        phi = if let Some(eps) = epsilon {
            let ss = dot(&within, &within);
            ml_options::bounded_interval(
                &|v| {
                    Ok((
                        units as f64 * v.ln() - 0.5 * n as f64 * (ss + v * v * between).ln(),
                        0.,
                    ))
                },
                eps,
                1e-8,
                1. - 1e-8,
            )?
            .0
        } else {
            (dot(&within, &within) / ((t - 1) as f64 * between))
                .sqrt()
                .clamp(1e-8, 1. - 1e-8)
        };
        let y = s.panel.within(s.y, 1. - phi);
        let x: Matrix = s.x.iter().map(|v| s.panel.within(v, 1. - phi)).collect();
        let w_y = s.w.lag_vector(&y);
        let f0 = least_squares(&x, &y)?;
        let f1 = least_squares(&x, &w_y)?;
        let e0 = minus(&y, 1., &linear(&x, &f0.beta));
        let e1 = minus(&w_y, 1., &linear(&x, &f1.beta));
        let score = |r: f64| {
            let u = minus(&e0, r, &e1);
            Ok::<_, String>(
                n as f64 * dot(&u, &e1) / dot(&u, &u) + t as f64 * spectrum.logdet(r)?.1,
            )
        };
        if let Some(eps) = epsilon {
            rho = ml_options::bounded_interval(
                &|r| {
                    let u = minus(&e0, r, &e1);
                    Ok((
                        t as f64 * spectrum.logdet(r)?.0 - 0.5 * n as f64 * dot(&u, &u).ln(),
                        0.,
                    ))
                },
                eps,
                -0.99,
                0.99,
            )?
            .0;
        } else {
            let (mut lo, mut hi) = (-0.99, 0.99);
            if score(lo)? <= 0. || score(hi)? >= 0. {
                return Err("No interior random effects lag optimum".into());
            }
            for _ in 0..50 {
                let m = (lo + hi) * 0.5;
                if score(m)? > 0. {
                    lo = m;
                } else {
                    hi = m;
                }
            }
            rho = (lo + hi) * 0.5;
        }
        b = minus(&f0.beta, rho, &f1.beta);
        if (old - phi).abs() >= 1e-7 {
            continue;
        }
        let u = minus(&e0, rho, &e1);
        let sse = dot(&u, &u);
        let var = sse / n as f64;
        let loglik =
            likelihood(n, sse) + t as f64 * spectrum.logdet(rho)?.0 + units as f64 * phi.ln();
        let xb = linear(&x, &b);
        let reduced = if let Some(eps) = epsilon {
            extensions::series(s.w, xb, rho, eps)?.0
        } else {
            extensions::reduced(s.w, xb, rho)?.0
        };
        let z = s.w.lag_vector(&reduced);
        let (tr, tr2) = if let lu::Exact::Sparse(plan) = &spectrum {
            plan.spatial(rho)?.traces(s.units, rho)?
        } else {
            let h = influence(s.units, rho)?;
            let mut tr = 0.;
            let mut tr2 = 0.;
            for (i, row) in h.iter().enumerate() {
                tr += row[i];
                for (j, a) in row.iter().enumerate() {
                    tr2 += a * (a + h[j][i]);
                }
            }
            (tr, tr2)
        };
        let mut info = vec![vec![0.; k + 3]; k + 3];
        for i in 0..k {
            for j in 0..k {
                info[i][j] = dot(&x[i], &x[j]) / var;
            }
            info[i][k] = dot(&x[i], &z) / var;
            info[k][i] = info[i][k];
        }
        info[k][k] = t as f64 * tr2 + dot(&z, &z) / var;
        info[k][k + 1] = -tr / var;
        info[k + 1][k] = info[k][k + 1];
        info[k][k + 2] = t as f64 * tr / var;
        info[k + 2][k] = info[k][k + 2];
        info[k + 1][k + 1] = units as f64 * (1. + 1. / phi.powi(2));
        // Preserve spreg BaseML_LagRE's different denominators here.
        info[k + 1][k + 2] = -(units as f64) / var.powi(2);
        info[k + 2][k + 1] = -(units as f64) / var;
        info[k + 2][k + 2] = n as f64 / (2. * var.powi(2));
        let varb = inverse(info[..k + 1].iter().map(|r| r[..k + 1].to_vec()).collect())?;
        let mut vm = inverse(info)?;
        vm.pop();
        for row in &mut vm {
            row.pop();
        }
        b.extend([rho, phi]);
        let extra = json!({"varb":varb,"solver":{"method":"ML_LagRE","iterations":it},"loglik":loglik,
            "transformed_predy":minus(&y,1.,&u),"transformed_residuals":u,
            "reduced":reduced,"reduced_error":minus(&y,1.,&reduced),
            "warnings":["Lag RE follows spreg’s asymmetric information matrix. Off-diagonal covariance entries can differ by direction."]});
        return Ok(Estimate {
            beta: b,
            vm,
            parameters: vec![format!("W_{y_name}"), "phi".into()],
            extra,
            sigma2: var,
        });
    }
    Err("Spatial lag random effects did not converge".into())
}
