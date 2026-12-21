//! Retired Panel_RE_Error. The likelihood filters means with the original
//! graph, but the final regression subtracts the symmetric graph filter.
//! Consequently the final fit depends on the actual eigenbasis, even its signs.
use super::*;

fn spectrum(a: &Matrix, state: Option<&LegacyState>) -> Result<(Vec<f64>, Matrix), String> {
    let n = a.len();
    if let Some(s) = state {
        let v = &s.eigenvectors;
        if s.lambda.abs() >= 1.
            || !(0. ..=10000.).contains(&s.phi)
            || v.len() != n
            || v.iter().any(|r| r.len() != n)
        {
            return Err("Invalid archived RE parameters or basis shape".into());
        }
        let mut values = vec![];
        for (i, col) in v.iter().enumerate() {
            let av: Vec<_> = a.iter().map(|r| dot(r, col)).collect();
            let val = dot(col, &av);
            if (dot(col, col) - 1.).abs() > 1e-9
                || v[..i].iter().any(|r| dot(r, col).abs() > 1e-9)
                || norm(&minus(&av, val, col)) > 1e-9
                || values.last().is_some_and(|&p| p > val + 1e-9)
            {
                return Err("Archived RE basis does not match sorted spatial units".into());
            }
            values.push(val);
        }
        return Ok((values, v.clone()));
    }
    let mut diag = a.clone();
    let basis = crate::lesson_cluster::pca::jacobi(&mut diag, true)?;
    let mut eig: Vec<_> = basis
        .into_iter()
        .enumerate()
        .map(|(i, v)| (diag[i][i], v))
        .collect();
    eig.sort_by(|a, b| a.0.total_cmp(&b.0));
    // Use the same Rayleigh quotients as archived replay. This also
    // preserves the original ordering of repeated eigenvalues.
    Ok(eig
        .into_iter()
        .map(|(_, v)| {
            let av: Vec<_> = a.iter().map(|row| dot(row, &v)).collect();
            (dot(&v, &av), v)
        })
        .unzip())
}

pub(super) fn estimate(s: &Sample, state: Option<&LegacyState>) -> Result<Estimate, String> {
    let n = s.units.keys.len();
    let t = s.panel.periods as f64;
    let nt = s.y.len() as f64;
    let k = s.x.len();
    if n > 128 || s.units.numeric.is_some() || s.y.len() * k * k > 300000 {
        return Err(
            "Legacy RE requires binary support, at most 128 units and a small design".into(),
        );
    }
    let a = symmetric(s.units);
    let (eig, basis) = spectrum(&a, state)?;
    let mut terms = vec![];
    for col in s.x.iter().map(Vec::as_slice).chain([s.y]) {
        let means = s.panel.means(col);
        let within = s.panel.within(col, 1.);
        let lag = s.w.lag_vector(&within);
        let delta = minus(
            &a.iter().map(|r| dot(r, &means)).collect::<Vec<_>>(),
            1.,
            &s.units.lag_vector(&means),
        );
        let proj: Vec<_> = basis.iter().map(|v| dot(v, &means)).collect();
        terms.push((within, lag, delta, proj));
    }
    let fit = |l: f64, p: f64, final_fit: bool| {
        let mut design = vec![];
        for (within, lag, delta, proj) in &terms {
            let means: Vec<_> = eig
                .iter()
                .enumerate()
                .map(|(i, e)| {
                    let c = t * p * p + 1. / (1. - l * e).powi(2);
                    proj[i] / c.sqrt() + if final_fit { l * delta[i] } else { 0. }
                })
                .collect();
            let mut col = minus(within, l, lag);
            for (v, &i) in col.iter_mut().zip(&s.panel.unit) {
                *v += means[i];
            }
            design.push(col);
        }
        let y = design.pop().unwrap();
        let ls = least_squares(&design, &y)?;
        let u = minus(&y, 1., &linear(&design, &ls.beta));
        Ok::<_, String>((ls, u))
    };
    let objective = |l: f64, p: f64| {
        let (_, u) = fit(l, p, false)?;
        let jac = eig
            .iter()
            .map(|e| {
                let a = 1. - l * e;
                t * a.ln() - 0.5 * (t * p * p * a * a).ln_1p()
            })
            .sum::<f64>();
        Ok::<_, String>((jac - 0.5 * nt * dot(&u, &u).ln(), 0.))
    };
    let (l, p) = if let Some(s) = state {
        (s.lambda, s.phi)
    } else {
        // Profile log(1+phi), explicitly comparing the zero variance boundary.
        let profile = |l| {
            let (q, ll) = ml_options::bounded_interval(
                &|q| objective(l, q.exp_m1()),
                1e-8,
                0.,
                10001f64.ln(),
            )?;
            let zero = objective(l, 0.)?;
            Ok(if zero.0 >= ll { zero } else { (ll, q.exp_m1()) })
        };
        let (l, _) = ml_options::bounded(&profile, 1e-8)?;
        (l, profile(l)?.1)
    };
    let ll = objective(l, p)?.0 - 0.5 * nt * ((2. * std::f64::consts::PI).ln() + 1.);
    let (ls, u) = fit(l, p, true)?;
    let var = dot(&u, &u) / nt;
    let mut beta = ls.beta;
    beta.extend([l, p * p * var]);
    // All seven traces are diagonal sums in this same symmetric basis.
    let mut tr = [0.; 7];
    for e in eig {
        let b = 1. - l * e;
        let gamma = 2. * e / b;
        let vi = 1. / (t * p + 1. / (b * b));
        let sig = vi / (b * b);
        for (sum, v) in tr.iter_mut().zip([
            gamma,
            vi,
            sig,
            sig * gamma,
            sig * vi,
            sig * gamma * vi,
            sig * gamma * sig,
        ]) {
            *sum += v;
        }
    }
    let [g, v, z, sg, sv, sgv, sgs] = tr;
    let ab = t * sgv / (2. * var);
    let ac = ((t - 1.) * g + sgs) / (2. * var);
    let bc = t * sv / (2. * var * var);
    let info = vec![
        vec![((t - 1.) * g * g + sg * sg) / 2., ab, ac],
        vec![ab, (t * v / var).powi(2) / 2., bc],
        vec![ac, bc, ((t - 1.) * n as f64 + z * z) / (2. * var * var)],
    ];
    let cov = inverse(info)?;
    let mut vm = scaled(ls.inverse, var);
    for row in &mut vm {
        row.resize(k + 2, 0.);
    }
    for row in &cov[..2] {
        let mut v = vec![0.; k];
        v.extend_from_slice(&row[..2]);
        vm.push(v);
    }
    let extra = json!({"solver":{"method":"Panel_RE_Error","archived":state.is_some(),"phi":p},
    "legacy_state":{"lambda":l,"phi":p,"eigenvectors":basis},
    "loglik":ll,"e_filtered":u,"warnings":[if state.is_some(){
        "Replayed archived optimizer and spectral basis. Refit without legacy_state after changing the data."
    }else{
        "Portable profile fit. Historical SciPy stopping points and eigenvector orientations can differ."
    }]});
    Ok(Estimate {
        beta,
        vm,
        extra,
        parameters: vec!["lambda".into(), "sigma2_u".into()],
        sigma2: var,
    })
}
