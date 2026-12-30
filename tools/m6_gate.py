"""Local candidate gate. No publishing or changing existing file associations."""
from pathlib import Path
import json
import sys
import shutil
import subprocess
import tempfile
from benchmark import check, MASK_HASHES
from multi_gate import read, check_trials
from prepare import ROOT, digest
from sustained import save


def verify(out, multi):
    check_trials(multi)
    reports = {name: read(out/(name+".json")) for name in (
        "verified","m3","m4","m5","m6-start","teaching","ml-scale","cluster-scale","mac","offline")}
    for key,r in reports.items():
        check(r["passed"] is True, key + " failed")
    check(len(reports["verified"]["checkpoints"]) == 24, "Guerry")
    project = reports["m6-start"]
    teaching = reports["teaching"]
    model_report = reports["m5"]
    check(len(project["tests"])==7 and project["fixtureSHA256"]==digest(out/"Guerry-LISA.gdan"),
          "project recovery")
    check(model_report["numericPass"] and model_report["reverseLinks"] and model_report["desktopStudyWindows"]==9 and
          teaching["m5SHA256"] == project["m5SHA256"] == digest(out/"m5.json"), "M5 evidence")
    check(len(teaching["menu"])==13 and teaching["desktopIcons"]==13 and
          len(teaching["workflows"])==11 and len(teaching["negativeControls"])>=10, "teaching paths")
    ml, cluster = reports["ml-scale"], reports["cluster-scale"]
    check(ml["rows"]==ml["chrome"]["rows"]==cluster["rows"]==100000 and
          ml["links"]==398700 and ml["checked"]>=900000 and
          set(ml["chrome"]["hashes"])=={"ols","lag","error"} and
          cluster["models"]["ward"]["merges"]==99999 and
          cluster["models"]["kmeans"]["starts"]==150 and
          cluster["models"]["lowess"]["fitted"]==100000, "incomplete scale verification")
    for key in ("lag","error"):
        model = ml["models"][key]
        check(model["solver"]["approximate"] and model["solver"]["relative_residual"] < 1e-10 and
              abs(model["logdetError"])<1, "ML quality")
    check(reports["mac"]["corruptUpdateRejected"] and reports["mac"]["geolocation"]=="denied" and
          reports["mac"]["boots"]==["first","second","first"] and reports["offline"]["hits"]==0 and
          reports["offline"]["phases"]==["broken","outage","retry","outage"],"update or rollback")
    desk, web = read(out/"desktop.json"), read(out/"web.json")
    check(desk["device recovery"]==desk["map Paris"] and web["recovered"] and
          web["worker"]["restarts"]==3 and read(out/"fallback.json")==
          dict(blurRollback=True,tableMode=True,retry=True,resized=True,key="01"),"device loss or fallback")
    life = read(out/"lifecycle.json")
    check(life["visible"]==[1,6,12,24,1] and life["cycles"]==100 and
          0<life["last10"]<=life["first10"]*1.1,"window lifecycle")
    perf = read(out/"windows.json")
    baseline = read(ROOT/"docs/next/results/desktop-24.json")
    for key,sha in MASK_HASHES.items():
        row, prev = perf[key], baseline[key]
        check(row["maskSHA256"]==sha and row["frames"]==prev["frames"] and
              0<row["queueP50_ms"]<=17 and 0<row["queueP95_ms"]<=min(22,1.15*prev["queueP95_ms"]) and
              0<row["brush_MiB"]<=min(460,1.15*prev["brush_MiB"]) and row["peak_MiB"]<=520, key+" regression")
    result = dict(stage="M6",scope="Local macOS arm64 and Chrome WebGPU candidate",passed=True,
                  publicRelease=False, pending=["Developer ID and notarization","clean machine / other platforms",
                  "full redistribution and dependency audit","classroom user trials"],
                  evidence={k:digest(out/(k+".json")) for k in reports},
                  recovery=dict(guerryCheckpoints=24,device=True,workerRestarts=3,
                                lifecycle={k:v for k,v in life.items() if k!="footprintMiB"}),
                  legacyWorkloads=perf,multiSHA256=digest(multi/"multi.json"),summary=read(multi/"multi.json")["summary"])
    save(out/"m6.json",result)
    print("PASS local macOS + Chrome candidate")


def rehearse(out):
    # First internal classroom exercise uses a copy of the candidate's
    # bundled sample. No writes to the signed app or the original data.
    pilot = Path(tempfile.mkdtemp(dir=out,prefix="classroom-"))
    installed, = out.glob("mac-*/current/GeoDa Next.app")
    subprocess.run(["codesign","--verify","--deep","--strict",installed],check=True)
    data = installed/"Contents/Resources/app/assets/demo/Chicago.geojson"
    check(digest(data)==read(out/"m5.json")["sha256"],"packaged sample changed")
    for path in [data,ROOT/"tests/reference/teaching.json",out/"Guerry-LISA.gdan"]:
        shutil.copy2(path, pilot/path.name)
    result = subprocess.check_output([ROOT/"target/release/examples/study","Chicago.geojson","teaching.json"],cwd=pilot)
    check(json.loads(result)==read(out/"classroom.json"),"candidate rehearsal mismatch")
    save(out/"pilot.json",dict(stage="Internal classroom rehearsal",passed=True,
         m6SHA256=digest(out/"m6.json"),models=sorted(json.loads(result)),
         packagedChicagoSHA256=digest(data),usersEnrolled=0,distributed=False))
    print("PASS first classroom rehearsal",pilot)


if __name__=="__main__":
    out, multi = [Path(arg).resolve() for arg in sys.argv[1:]]
    verify(out,multi)
    rehearse(out)
