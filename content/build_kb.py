#!/usr/bin/env python3
"""One command to rebuild and validate all content, then copy it to the app and the hub.
    python3 content/build_kb.py            # build + validate + copy
Quality gates follow PRD 12.4: every record has a source, no orphan links, every wrong answer carries feedback."""
import json, os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
os.chdir(HERE)
for gen in ("kb_careers.py", "kb_opps.py"):
    subprocess.run([sys.executable, gen], check=True)
L = lambda n, d="kb": json.load(open(os.path.join(HERE, d, n + ".json"), encoding="utf8"))
careers, paths, opps, exams, lst, ment, parts = (L(x) for x in ("careers", "pathways", "opportunities", "exams", "listings", "mentors", "partners"))
qs = json.load(open(os.path.join(ROOT, "app/src/data/questions.json"), encoding="utf8")); concepts = json.load(open(os.path.join(ROOT, "app/src/data/concepts.json"), encoding="utf8"))
errs, warn = [], []
def need(c, m):
    if not c: errs.append(m)
ids = [x["id"] for x in careers + paths + opps + exams + lst + ment]
need(len(ids) == len(set(ids)), "duplicate ids")
cid = {c["id"] for c in careers}; fam = {c["family"] for c in careers}
for c in careers:
    need(c.get("alt") in cid, f"{c['id']} alt missing"); need(c.get("work") and c.get("note"), f"{c['id']} needs work+note")
    need(any(p["career_id"] == c["id"] for p in paths), f"{c['id']} has no pathway"); need(c["earn_block"].get("cost_inr") is not None, f"{c['id']} needs numeric earn fields")
    if not c.get("verified"): warn.append(f"{c['id']} unverified")
need(sum(1 for c in careers if c["is_vocational"]) >= 3 and sum(1 for c in careers if not c["is_stem"]) >= 3, "need vocational and non-STEM careers")
for p in paths: need(p["career_id"] in cid and len(p["steps"]) >= 2, f"{p['id']} bad")
for o in opps:
    need(o.get("apply_url", "").startswith("http") and o.get("source_url", "").startswith("http"), f"{o['id']} needs source and apply url")
    need(o.get("benefit"), f"{o['id']} needs a benefit line")
    for f in o.get("families", []): need(f == "*" or f in fam, f"{o['id']} unknown family {f}")
    if o.get("confidence") != "verified": warn.append(f"{o['id']} draft (not human verified)")
for x in exams: need(x.get("official_url", "").startswith("http"), f"{x['id']} needs url")
for l in lst:
    need(l["min_age"] >= 10, f"{l['id']} min_age < 10"); need(l["type"] not in ("internship", "apprenticeship") or l["min_age"] >= 14, f"{l['id']} job min age")
    for f in l["families"]: need(f == "*" or f in fam, f"{l['id']} unknown family {f}")
for m in ment:
    for f in m["families"]: need(f in fam, f"{m['id']} unknown family {f}")
con = {c["id"] for c in concepts}
for c in concepts: need(sum(1 for q in qs if q["concept_id"] == c["id"]) >= 2, f"{c['id']} needs 2+ questions (retry pair)")
for q in qs:
    need(q["concept_id"] in con and sum(1 for o in q["options"] if o["is_correct"]) == 1, f"{q['id']} needs exactly one correct option")
    for o in q["options"]:
        if not o["is_correct"]: need(o.get("misconception_id") and o.get("feedback") and o.get("example"), f"{q['id']}/{o['id']} wrong option needs tag, feedback, example")
print(f"careers {len(careers)} · pathways {len(paths)} · schemes {len(opps)} · exams {len(exams)} · listings {len(lst)} · mentors {len(ment)} · questions {len(qs)}")
print(f"{len(warn)} records still need human verification (shown to students as 'confirm on the official site').")
if errs:
    print("\nFAILED:\n - " + "\n - ".join(errs)); sys.exit(1)
for d in ("app/src/data", "server/data"):
    for n in ("careers", "pathways", "opportunities", "exams", "listings", "mentors", "partners"): shutil.copy(os.path.join(HERE, "kb", n + ".json"), os.path.join(ROOT, d, n + ".json"))
print("OK: validated and copied to app/src/data and server/data")
