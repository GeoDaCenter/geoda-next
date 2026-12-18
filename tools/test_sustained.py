import unittest
from sustained import analyze, memory_summary
from gate import trial_gate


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
