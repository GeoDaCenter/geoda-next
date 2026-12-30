import unittest
from sustained import analyze, memory_summary
from gate import trial_gate
from multi_gate import verify_windows


class DisplayTests(unittest.TestCase):
    def test_foreground_requires_exact_opt_in(self):
        from unittest.mock import patch
        import os
        from display_policy import require_display
        import benchmark, lifecycle, sustained
        with patch.dict(os.environ, {"GEODA_MULTI":"1", "GEODA_PERF_FULL":"1"}, clear=True):
            for value in ("", "0", "true"):
                os.environ["GEODA_ALLOW_24_WINDOWS"] = value
                with self.assertRaises(SystemExit):
                    benchmark.run(None, "map")
                with self.assertRaises(SystemExit):
                    sustained.profile(None, "desktop", 60, False)
                with self.assertRaises(SystemExit):
                    lifecycle.run(None)
            os.environ["GEODA_ALLOW_24_WINDOWS"] = "1"
            require_display()

    def test_default_does_not_schedule_foreground(self):
        from unittest.mock import patch
        import os, runpy, sys
        from prepare import ROOT
        with patch.dict(os.environ, {}, clear=True), patch.object(sys, "argv", ["perf_policy.py"]), \
             patch("subprocess.check_output", return_value=b"hosts/native/src/gpu.rs\0"), \
             patch("subprocess.run") as launch:
            runpy.run_path(str(ROOT / "tools/perf_policy.py"), run_name="__main__")
            launch.assert_called_once_with(["npm","test"], cwd=ROOT, check=True)

    def test_foreground_commands_are_blocked(self):
        import os, subprocess, sys
        from prepare import ROOT
        env = dict(os.environ, GEODA_ALLOW_24_WINDOWS="", GEODA_PERF_FULL="1")
        for args in (["tools/perf_policy.py", "--mode", "quick"],
                     ["tools/perf_policy.py", "--mode", "full"],
                     ["tools/perf_policy.py", "--release"]):
            p = subprocess.run([sys.executable, *args], cwd=ROOT, env=env, capture_output=True, text=True)
            self.assertNotEqual(p.returncode, 0)
            self.assertIn("GEODA_ALLOW_24_WINDOWS", p.stderr)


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

    def test_m8_rejects_copy_reuse_and_nonchanging_windows(self):
        from m8_gate import scene, distinct, VIEWS
        bins = [[1, 2, 3, 4, 5, 6, 7, 8] for _ in range(7)]
        sample = dict(copied=0, start=1, gpu=7, submitted=3, i=0, seq=8)
        trace = dict(views=VIEWS, histograms=bins, legacyDraw=False, samples=[sample],
                     gpuCompletion="queue-callback", maxGpuInFlight=1)
        scene(trace, "desktop", bins)
        scene(dict(trace, samples=[dict(sample, layers=16)]), "web", bins)
        with self.assertRaises(ValueError):
            scene(dict(trace, samples=[dict(sample, layers=15)]), "web", bins)
        for patch in (dict(views=[VIEWS[0]] * 23), dict(histograms=bins[:-1]),
                      dict(samples=[dict(sample, copied=19)]),
                      dict(samples=[sample, dict(sample, seq=10, i=1)]),
                      dict(samples=[dict(sample, submitted=8)]), dict(maxGpuInFlight=3),
                      dict(samples=[dict(sample, i=i, seq=i+8, gpu=36) for i in range(3)]), dict(pixels={}), dict(legacyDraw=True)):
            with self.assertRaises(ValueError):
                scene(dict(trace, **patch), "desktop", bins)
        distinct(range(23), range(1, 24))
        for broken in (range(22), range(23), [99] * 23, list(range(1, 23)) + [22]):
            with self.assertRaises(ValueError):
                distinct(range(23), broken)

    def test_m8_budget_regressions(self):
        from m8_gate import limits, check_results, CLASSROOM_REPORT, read
        ok = dict(p95=14, skipped=0, delivered=10800, finalMs=15, brushMiB=490)
        both = dict(desktop=ok, web=ok)
        repeats = dict(desktop=dict(ok, p95=7), web=ok)
        prior = read(CLASSROOM_REPORT)
        control = dict(allInputsMs=dict(p95=33))
        check_results(both, repeats, control, prior)
        for bad in (dict(p95=23), dict(skipped=109, delivered=10691), dict(finalMs=101)):
            with self.assertRaises(ValueError):
                limits(dict(web=dict(ok, **bad)))
        for key, bad in (("web", dict(p95=18)), ("desktop", dict(brushMiB=700))):
            with self.assertRaises(ValueError):
                check_results(both, {**repeats, key: dict(repeats[key], **bad)}, control, prior)

    def test_budget_counts_include_coalesced_deadlines(self):
        from m8_gate import periods
        samples = [dict(i=i, dom=8, gpu=10) for i in range(3600)]
        samples[3000]["dom"] = 36
        del samples[1199]
        data = periods(dict(samples=samples), 3600)
        self.assertEqual(data["overOneInterval"], 2)
        self.assertEqual(data["overTwoIntervals"], 1)
        self.assertGreater(data["first20s"]["max"], 26)
        self.assertEqual(data["last30s"]["max"], 36)

    def test_m8_detects_late_slowdown_hidden_by_medians(self):
        from m8_gate import stability
        samples = [dict(host=h, inputs=3600, skipped=0, finalMs=10,
                        first20s=dict(p95=15), last30s=dict(p95=15), allInputsMs=dict(p95=15))
                   for h in ("desktop", "web") for _ in range(3)]
        self.assertTrue(stability(samples)["web"]["stable"])
        for change in (dict(last30s=dict(p95=19)), dict(allInputsMs=dict(p95=18)),
                       dict(skipped=37), dict(finalMs=101)):
            result = stability(samples[:-1]+[dict(samples[-1], **change)])
            self.assertTrue(result["desktop"]["stable"])
            self.assertFalse(result["web"]["stable"])
        with self.assertRaises(ValueError):
            stability(samples[:2])

    def test_cost_policy(self):
        from perf_policy import choose
        self.assertEqual(choose(["docs/next/m8-rendering.md"]), "functional")
        self.assertEqual(choose(["apps/shared/Theme.tsx"]), "quick")
        self.assertEqual(choose(["hosts/native/src/gpu.rs", "README.md"]), "full")
        self.assertEqual(choose(["crates/core/src/selection.rs"]), "full")
        self.assertEqual(choose(["apps/web/renderer.wgsl"]), "full")
        self.assertEqual(choose([], release=True), "full")
        from perf_policy import decide
        gpu = "hosts/native/src/gpu.rs"
        old = dict(files={gpu: "v1"}, machine=["mac"])
        self.assertEqual(decide(None, {}, ["mac"]), "full")
        self.assertEqual(decide(old, {gpu: "v1"}, ["mac"]), "functional")
        self.assertEqual(decide(old, {gpu: "v1"}, ["mac"], True), "full")
        self.assertEqual(decide(old, {gpu: "v1"}, ["other"]), "full")
        self.assertEqual(decide(old, {gpu: "v2"}, ["mac"]), "full")
        self.assertEqual(decide(old, {}, ["mac"]), "full")
        self.assertEqual(decide(old, {gpu: "v1", "apps/shared/Advanced.tsx": "x"}, ["mac"]), "quick")
        self.assertEqual(choose(["crates/core/src/dataset.rs"]), "full")
        self.assertEqual(choose(["hosts/native/src/future.rs"]), "full")

    def test_m8_short_or_incomplete_evidence_cannot_advance(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from sustained import save
        from m8_stage import require, accept
        with TemporaryDirectory() as temp:
            out = Path(temp)
            save(out / "performance.json", dict(passed=True, full=False, trials=[{},{}]))
            with self.assertRaises(ValueError):
                accept(out, out)
            save(out / "m8.json", dict(passed=True, stage="M8", evidence={}))
            with self.assertRaises(ValueError):
                require(out)

    def test_resume_preserves_startup_and_rejects_measured_trials(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from sustained import save, preserve_startup

        with TemporaryDirectory() as temp:
            root = Path(temp)
            trial = root / "web-3"
            trial.mkdir()
            for phases, log in [({"load":1, "measure":2}, "PHASE load"),
                                ({"load":1}, "PHASE measure"), ({}, "")]:
                save(trial / "memory.json", {"phases":phases})
                (trial / "log").write_text(log)
                with self.assertRaises(ValueError):
                    preserve_startup(trial)
            save(trial / "memory.json", {"phases":{"load":1}})
            (trial / "log").write_text("PHASE load")
            preserve_startup(trial)
            failed, = root.glob("web-3-startup-*")
            self.assertEqual((failed / "log").read_text(), "PHASE load")
            trial.mkdir()
            save(trial / "memory.json", {"phases":{"load":1}})
            (trial / "log").write_text("PHASE load")
            save(trial / "trace.json", {})
            with self.assertRaises(ValueError):
                preserve_startup(trial)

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
