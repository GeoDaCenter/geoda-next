//! Retired Panel_RE_Error. The likelihood filters means with the original
//! graph, but the final regression subtracts the symmetric graph filter.
//! Consequently the final fit depends on the actual eigenbasis, even its signs.
use super::*;
#[cfg(target_os = "macos")]
mod accelerate;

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

// A repeated eigenvalue determines a subspace, not ordered signed axes.
// Project the sorted unit axes into that subspace, removing earlier pivots.
// Select the longest projection, breaking numerical ties by unit index.
// The resulting orientation depends only on W and its unit order.
fn canonical_spectrum(a: &Matrix) -> Result<Spectrum, String> {
    let (mut eigenvalues, v) = spectrum(a, None)?;
    let n = v.len();
    let mut eigenvectors: Matrix = Vec::with_capacity(n);
    let mut start = 0;
    while start < n {
        let mut end = start + 1;
        while end < n && (eigenvalues[end] - eigenvalues[start]).abs() <= 1e-12 {
            end += 1;
        }
        let mut p: Matrix = (0..n)
            .map(|i| {
                (0..n)
                    .map(|j| v[start..end].iter().map(|q| q[i] * q[j]).sum())
                    .collect()
            })
            .collect();
        for value in &mut eigenvalues[start..end] {
            let mut pivot = 0;
            for i in 1..n {
                if p[i][i] > p[pivot][pivot] + 1e-12 {
                    pivot = i;
                }
            }
            let mut col = p[pivot].clone();
            let size = norm(&col);
            if size <= 1e-10 {
                return Err("Unstable legacy eigenspace".into());
            }
            for c in &mut col {
                *c /= size;
            }
            for (row, &x) in p.iter_mut().zip(&col) {
                for (val, &y) in row.iter_mut().zip(&col) {
                    *val -= x * y;
                }
            }
            if (value.abs() - 1.).abs() <= 1e-12 {
                *value = value.signum();
            }
            eigenvectors.push(col);
        }
        start = end;
    }
    Ok(Spectrum {
        eigenvalues,
        eigenvectors,
    })
}

// A change detector for archived optimizer parameters, not an integrity
// check. Use fixed-width units and canonical row order on every host.
// Reusable spectra are graph-only and intentionally have no data binding.
fn source_id(s: &Sample) -> String {
    let mut id = 0xcbf29ce484222325u64;
    let mut add = |value: u64| {
        for byte in value.to_le_bytes() {
            id = (id ^ u64::from(byte)).wrapping_mul(0x100000001b3);
        }
    };
    add(s.panel.rows.len() as u64);
    add(s.panel.periods as u64);
    add(s.x.len() as u64);
    for (unit, rows) in s.panel.rows.iter().enumerate() {
        let mut neighbors = s.units.neighbors[unit].clone();
        neighbors.sort_unstable();
        add(neighbors.len() as u64);
        for j in neighbors {
            add(j as u64);
        }
        let mut sorted = rows.clone();
        sorted.sort_unstable_by_key(|&i| s.panel.time[i]);
        for i in sorted {
            add(s.panel.time[i] as u64);
            for column in s.x.iter().map(Vec::as_slice).chain([s.y]) {
                let v = column[i];
                add(if v == 0. { 0 } else { v.to_bits() });
            }
        }
    }
    format!("v1-{id:016x}")
}

pub(super) fn estimate(
    s: &Sample,
    state: Option<&LegacyState>,
    supplied: Option<&Spectrum>,
    profile: bool,
    portable: bool,
) -> Result<Estimate, String> {
    let n = s.units.keys.len();
    let t = s.panel.periods as f64;
    let nt = s.y.len() as f64;
    let k = s.x.len();
    if n > 128 || s.units.numeric.is_some() || s.y.len() * k * k > 300000 {
        return Err(
            "Legacy RE requires binary support, at most 128 units and a small design".into(),
        );
    }
    let source = source_id(s);
    if state
        .and_then(|s| s.source.as_ref())
        .is_some_and(|key| *key != source)
    {
        return Err("Archived Panel_RE_Error inputs changed. Refit without legacy_state".into());
    }
    let a = symmetric(s.units);
    // A graph-only decomposition has no information about Y, X or the fit.
    // Preserve the signed eigenvectors and endpoint rounding of the original
    // LAPACK implementation. Both influence this retired estimator.
    #[cfg(target_os = "macos")]
    let native = if !portable && !profile && state.is_none() && supplied.is_none() {
        accelerate::decompose(s.units)
    } else {
        None
    };
    #[cfg(not(target_os = "macos"))]
    let native: Option<Spectrum> = None;
    let canonical = (portable && supplied.is_none())
        .then(|| canonical_spectrum(&a))
        .transpose()?;
    let portable_basis = if portable {
        supplied.or(canonical.as_ref())
    } else {
        None
    };
    let spectral = if profile || portable {
        None
    } else {
        supplied.or(native.as_ref())
    };
    let (eig, basis) = if let Some(spec) = spectral.or(portable_basis) {
        let check = LegacyState {
            source: None,
            lambda: 0.,
            phi: 0.,
            eigenvectors: spec.eigenvectors.clone(),
        };
        let (values, basis) = spectrum(&a, Some(&check))?;
        if spec.eigenvalues.len() != n
            || values
                .iter()
                .zip(&spec.eigenvalues)
                .any(|(p, q)| (p - q).abs() > 1e-12)
        {
            return Err("Legacy spectrum does not match panel weights".into());
        }
        (values, basis)
    } else {
        spectrum(&a, state)?
    };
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
        // Use the LAPACK endpoint rounding only for the singular trial.
        // Fitted values, likelihood and replay use identical Rayleigh quotients.
        let trial = if l.abs() == 1. {
            spectral.map_or(&eig, |s| &s.eigenvalues)
        } else {
            &eig
        };
        let jac = trial
            .iter()
            .map(|e| {
                let a = 1. - l * e;
                let q = t * p * p * a * a;
                if portable {
                    t * libm::log(a) - 0.5 * libm::log1p(q)
                } else {
                    t * a.ln() - 0.5 * q.ln_1p()
                }
            })
            .sum::<f64>();
        let ss = dot(&u, &u);
        Ok::<_, String>((
            jac - 0.5 * nt * if portable { libm::log(ss) } else { ss.ln() },
            0.,
        ))
    };
    let (l, p) = if let Some(s) = state {
        (s.lambda, s.phi)
    } else if let Some(spec) = spectral {
        let search = gmm::optimize::legacy_re(|[l, p]| {
            if spec.eigenvalues.iter().any(|e| 1. - l * e <= 0.) {
                return f64::INFINITY;
            }
            objective(l, p).map_or(f64::INFINITY, |(ll, _)| -ll)
        });
        if native.is_some() && search.as_ref().map_or(true, |v| v[0].abs() >= 1.) {
            // A new system LAPACK must not remove the portable fit on graphs
            // where the historical line search has no usable interior step.
            let mut fit = estimate(s, None, None, true, false)?;
            fit.extra["warnings"].as_array_mut().unwrap().push(json!(
                "Legacy bounded search failed. Used the portable profile fit."
            ));
            return Ok(fit);
        }
        let [l, p] = search?;
        if l.abs() >= 1. {
            return Err("Legacy RE fit stopped on a singular boundary".into());
        }
        (l, p)
    } else {
        // Profile log(1+phi), explicitly comparing the zero variance boundary.
        let back = |q: f64| if portable { libm::expm1(q) } else { q.exp_m1() };
        let profile = |l| {
            let (q, ll) =
                ml_options::bounded_interval(&|q| objective(l, back(q)), 1e-8, 0., 10001f64.ln())?;
            let zero = objective(l, 0.)?;
            Ok(if zero.0 >= ll { zero } else { (ll, back(q)) })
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
    let mut extra = json!({"solver":{"method":"Panel_RE_Error","archived":state.is_some(),"spectral_search":spectral.is_some(),"phi":p},
    "legacy_state":{"source":source,"lambda":l,"phi":p,"eigenvectors":basis},
    "loglik":ll,"e_filtered":u,"warnings":[if state.is_some(){
        "Replayed archived optimizer and spectral basis. Refit without legacy_state after changing the data."
    }else if spectral.is_some(){
        "Legacy bounded optimizer. A singular trial can stop the search before the likelihood maximum. Use ML_ErrorRE for new studies."
    }else if portable && supplied.is_some(){
        "Refit the portable profile likelihood with the saved graph basis."
    }else if portable{
        "Canonical eigenspaces and profiled likelihood. Historical signed bases can yield different estimates."
    }else{
        "Portable profile fit. Historical SciPy stopping points and eigenvector orientations can differ."
    }]});
    if let Some(state) = state {
        extra["solver"]["source_checked"] = json!(state.source.is_some());
    }
    if portable {
        extra["solver"]["canonical_basis"] = json!(canonical.is_some());
        extra["solver"]["reused_basis"] = json!(supplied.is_some());
    }
    if let Some(spec) = spectral.or(portable_basis) {
        extra["legacy_spectrum"] = json!({"eigenvalues":spec.eigenvalues,"eigenvectors":basis});
    }
    Ok(Estimate {
        beta,
        vm,
        extra,
        parameters: vec!["lambda".into(), "sigma2_u".into()],
        sigma2: var,
    })
}
