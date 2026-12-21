"""One-time migration of a fitted spreg.Panel_RE_Error to a Rust study.

Run in the environment of the original fit. Never load an untrusted pickle.
The returned recipe contains optimizer and spectral state, no fitted outputs.
"""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np


def legacy_state(fit, weights):
    """Recover the spectral basis in the original spreg/LAPACK environment."""
    from spreg.panel_re import symmetrize

    if weights.n > 128 or weights.asymmetry(intrinsic=False):
        raise ValueError("Expected reciprocal support and at most 128 panel units")
    w = deepcopy(weights)
    if w.transform.upper() != 'R' or any(not row or len(set(row)) != 1 for row in w.weights.values()):
        raise ValueError("Use the original binary, row-standardized panel weights")
    _, vectors = np.linalg.eigh(symmetrize(w).toarray())
    return {'lambda':float(fit.lam), 'phi':float(fit.phi), 'eigenvectors':vectors.T.tolist()}


def verified_recipe(fit, weights, spec, dataset, study='target/release/examples/study'):
    """Verify the actual Rust replay before returning an archive for this dataset."""
    if spec['model'] not in ('Panel_RE_Error','panel_error_re_legacy'):
        raise ValueError("Expected a retired Panel_RE_Error study")
    saved = deepcopy(spec)
    saved['model'] = 'panel_error_re_legacy'
    saved['options']['legacy_state'] = legacy_state(fit, weights)
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)/'spec.json'
        path.write_text(json.dumps({'replay':saved},allow_nan=False))
        actual = json.loads(subprocess.check_output([study,dataset,path]))['replay']
    if not actual['solver']['archived']:
        raise ValueError("Expected archived spectral replay")
    for field, expected in [('beta',fit.betas.ravel()), ('vm',fit.vm), ('loglik',fit.logll)]:
        np.testing.assert_allclose(actual[field], expected, rtol=1e-8, atol=1e-9,
                                   equal_nan=False, err_msg=f'Cannot reproduce historical {field}')
    return saved
