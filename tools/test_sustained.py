import unittest
from sustained import analyze, memory_summary
from gate import trial_gate
from multi_gate import verify_windows


class Measurement(unittest.TestCase):
    @staticmethod
    def fixture():
        return dict(frames=3, rows=100000, visible=True, dpr=2, plot=[512, 256], maxPending=1,
                           samples=[dict(i=i, gpu=5, dom=6, start=1, count=1, hash=42) for i in range(3)],
                           final=[11])

    def analyze(self):
        return analyze(self.report, [(1, 42)]*3, [11], True)

    def test_superseded_input_keeps_its_wait(self):
        for missing in [True, False]:
            self.report = self.fixture()
            if missing:
                del self.report["samples"][1]
            else:
                self.report["samples"][1]["dom"] = None
            r = self.analyze()
            self.assertEqual(r["skipped"], 1)
            self.assertAlmostEqual(r["allInputsMs"]["max"], 6+1000/60, places=3)

    def test_rounded_timestamp_keeps_first_labeled_sample(self):
        tree = {i: [1 << 20, 0] for i in range(4)}
        names = dict(enumerate(["renderer", "browser", "native", "gpu-process"]))
        phases = {"ready": 0, "measure": 1.00004, "pause": 2.00004}
        samples = [(0, "ready", tree)]*8 + [(1+i/20, "measure", tree) for i in range(20)]
        samples += [(4.6, "pause", tree)]*8
        summary = memory_summary("desktop", 60, samples, phases, names)
        self.assertEqual(summary["memorySamples"], 20)
        self.assertEqual(summary["brushMiB"], 4)

    def test_bad_traces(self):
        for change in [dict(hash=19), dict(dom=None), dict(gpu=float("nan")), dict(i=1), dict(start=7)]:
            self.report = self.fixture()
            self.report["samples"][-1].update(change)
            with self.assertRaises(ValueError):
                self.analyze()
        for change in [dict(final=[10]), dict(visible=False), dict(plot=[500,256])]:
            self.report = self.fixture()
            self.report.update(change)
            with self.assertRaises(ValueError):
                self.analyze()

    def test_real_windows_only(self):
        surfaces = [[["Map", "Scatter", "Histogram"][i % 3],
                     *([1168, 656] if i == 1 else [570, 398])] for i in range(23)]
        worker = dict(wasm=True, dedicated=True, restarts=0, maxDepth=2)
        row = dict(osWindows=list(range(1,25)), surfaces=surfaces, worker=worker,
                   adapter="apple", architecture="metal-3")
        snapshots = {phase: {"123":row["osWindows"]} for phase in ("ready","measure","pause")}
        verify_windows("web", row, row, dict(windows=snapshots))
        for replacement in [[1], list(range(1,24)), [1]*24]:
            altered = {phase: {"123":replacement} for phase in snapshots}
            with self.assertRaises(ValueError):
                broken = dict(row, osWindows=replacement)
                verify_windows("web", broken, broken, dict(windows=altered))
        for mismatch in [dict(windows=dict(snapshots,pause={"123":[99]})),dict(windows=snapshots)]:
            with self.assertRaises(ValueError):
                trace = row if mismatch["windows"] != snapshots else dict(row, surfaces=surfaces[:-1])
                verify_windows("web", trace, row, mismatch)

    def test_m7_needs_faster_desktop_and_identical_workload(self):
        from copy import deepcopy
        from m7_gate import HISTORY, compare, read
        old = read(HISTORY)
        candidate = deepcopy(old)
        candidate["summary"]["desktop"].update(p95=11, skipped=0, delivered=10800)
        self.assertLess(compare(old, candidate)["desktop"]["p95"], 0)
        for field in ("rows", "sha256", "seconds", "hz", "surfaces", "finalCount"):
            with self.assertRaises(ValueError):
                compare(old, {**candidate, field: None})
        for patch in (dict(p95=18), dict(p95=41), dict(delivered=10799),
                      dict(skipped=826, delivered=9974)):
            broken = deepcopy(candidate)
            broken["summary"]["desktop"].update(patch)
            with self.assertRaises(ValueError):
                compare(old, broken)

    def test_no_advancement_for_invalid_runs(self):
        row = dict(host="web", inputs=3600, visible=True, duration=60, delivered=3600, skipped=0,
                   memorySamples=1100, brushMiB=420, peakMiB=500, blankMiB=100, incrementalMiB=320,
                   allInputsMs={"p95":11}, gpuMs={"p95":10}, finalMs=12,
                   worker=dict(wasm=True, dedicated=True, restarts=0, maxDepth=2))
        trial_gate(row)
        for patch in [dict(visible=False), dict(inputs=120), dict(duration=59), dict(delivered=0),
                      dict(memorySamples=0), dict(allInputsMs={"p95":34}), dict(finalMs=101),
                      dict(worker=dict(row["worker"], restarts=1))]:
            with self.assertRaises(ValueError):
                trial_gate(dict(row, **patch))


if __name__ == "__main__":
    unittest.main()
