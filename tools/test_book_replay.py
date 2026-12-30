"""Regression checks for textbook archive replay and fresh UI verification."""
import importlib
import io
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory

from book_replay import RECORDED_UI, recorded_ui
from textbook_math import ordered_sum
from classroom_compute import RESULTS
from spatial_grid import grid
from multi_gate import read
from prepare import ROOT


class BookReplayTests(unittest.TestCase):
    def test_ordered_arithmetic(self):
        self.assertEqual(ordered_sum([1e16, 1.0, -1e16]), 0.0)
        self.assertEqual(grid(), read(ROOT / 'assets/demo/SpatialGrid.geojson'))

    def test_only_original_host_pair_can_use_old_expectations(self):
        for n in RECORDED_UI:
            gate = importlib.import_module(f'book{n}_gate')
            archive = RESULTS / f'book{n}'
            with self.subTest(batch=n), TemporaryDirectory() as tmp, redirect_stdout(io.StringIO()):
                stage = Path(tmp)
                for key in gate.NAMES:
                    name = key + '.json'
                    (stage / name).write_bytes((archive / name).read_bytes())
                for key in gate.IMAGES:
                    name = key + '.png'
                    (stage / name).symlink_to(archive / name)

                self.assertTrue(recorded_ui(stage, n))
                self.assertEqual(gate.verify(stage, replay=True), read(archive / f'book{n}.json'))
                with self.assertRaises(ValueError):
                    gate.verify(stage)

                for host in ('native', 'web'):
                    path = stage / f'{host}-visit{n}.json'
                    data = path.read_bytes()
                    # Keep the UI values identical so a host mismatch cannot mask a bad pin.
                    path.write_bytes(data + b'\n')
                    self.assertFalse(recorded_ui(stage, n))
                    with self.assertRaises(ValueError):
                        gate.verify(stage, replay=True)
                    path.write_bytes(data)


if __name__ == '__main__':
    unittest.main()
