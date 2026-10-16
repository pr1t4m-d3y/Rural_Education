"""Vazhi Hub: one-command reference server for the Vazhi app, teacher dashboard and partner portal.
Run: uvicorn app.main:app --host 0.0.0.0 --port 8000   |  Docs: /docs  |  Portal: /portal"""
import base64, hashlib, hmac, json, math, os, secrets, time, uuid
from typing import Any, Optional
from fastapi import Body, Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from . import ai, db, kb, voice

SECRET = os.environ.get("VAZHI_SECRET", "dev-secret-change-me").encode()
ADMIN_KEY = os.environ.get("VAZHI_ADMIN_KEY", "vazhi-admin")
FEE = 0.15
now = lambda: int(time.time())
TAGS = [dict(name=n, description=d) for n, d in [
 ("sync", "Idempotent offline-first sync with consent gating"), ("content", "Versioned content packs with ETags"), ("ai", "Grounded AI: retrieval first, LLM second, refusal when unsure"),
 ("voice", "Speech-to-text proxy with constrained option matching"), ("classes", "Facilitator mode: class codes, consent, heatmap, recommendations"),
 ("partners", "Partner onboarding and listings (schema.org JSON-LD)"), ("payments", "Test-mode payments with idempotency and 15% platform fee"), ("doorcard", "Student-owned Door Card as Open Badges"),
 ("impact", "Aggregate impact metrics with small-group suppression"), ("admin", "Moderation queue")]]
app = FastAPI(title="Vazhi Hub API", version="1.1.0", openapi_tags=TAGS, description=(
 "Open standards-based API for colleges, employers, NGOs and government systems. OAuth 2.0 client credentials (`/v1/oauth/token`), "
 "schema.org `JobPosting` / `EducationalOccupationalProgram` listings, Open Badges 2.0 credentials, and OpenAPI 3."))
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ---------- auth ----------
def sign(d: dict) -> str:
    b = base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
    return b + "." + hmac.new(SECRET, b.encode(), hashlib.sha256).hexdigest()
def unsign(tok: str) -> Optional[dict]:
    try:
        b, s = tok.split(".")
        if not hmac.compare_digest(s, hmac.new(SECRET, b.encode(), hashlib.sha256).hexdigest()): return None
        d = json.loads(base64.urlsafe_b64decode(b + "=" * (-len(b) % 4)))
        return d if d["exp"] > now() else None
    except Exception: return None
def admin(x_admin_key: str = Header(None)):
    if x_admin_key != ADMIN_KEY: raise HTTPException(401, "admin key required")
def partner_auth(authorization: str = Header(None), x_api_key: str = Header(None)):
    if authorization and authorization.lower().startswith("bearer "):
        d = unsign(authorization[7:])
        if d and "listings:write" in d.get("scope", ""): return d["sub"]
    if x_api_key:
        p = db.one("SELECT id FROM partners WHERE api_key=? AND status='approved'", x_api_key)
        if p: return p["id"]
    raise HTTPException(401, "partner token or API key required (approved partners only)")
def audit(actor, action, target): db.run("INSERT INTO audit(actor,action,target,at) VALUES(?,?,?,?)", actor, action, target, now())

@app.get("/health")
def health(): return {"ok": True, "llm": ai.provider() if os.environ.get("VAZHI_PROBE") else "lazy", "stt": "faster-whisper", "time": now()}
@app.get("/")
def root(): return RedirectResponse("/portal/")

# ---------- content (versioned, ETag) ----------
@app.get("/v1/content/manifest", tags=["content"])
def manifest(): return {"version": "1.1", "generated_at": now(), "packs": [{"id": k, "etag": kb.etag(k), "count": len(v)} for k, v in kb.CONTENT.items()]}
@app.get("/v1/content/{name}", tags=["content"])
def content(name: str, request: Request):
    if name not in kb.CONTENT: raise HTTPException(404)
    tag = kb.etag(name)
    if request.headers.get("if-none-match") == tag: return JSONResponse(None, status_code=304)
    return JSONResponse(kb.CONTENT[name], headers={"ETag": tag})

# ---------- sync ----------
def is_minor(birth_year): return birth_year is None or (time.gmtime().tm_year - birth_year) < 18
def mastery(rows):
    if not rows: return 0
    s = w = 0
    for i, a in enumerate(rows):
        wt = math.exp(0.3 * (i - len(rows) + 1)); s += wt * (1 if a["correct"] else 0); w += wt
    return round(s / w * 100)

@app.post("/v1/sync", tags=["sync"])
def sync(body: dict = Body(...)):
    """Apply client outbox ops idempotently by op_id. Minors without a recorded guardian consent upload nothing personal."""
    prof = body.get("profile") or {}
    pid = prof.get("id")
    if not pid: raise HTTPException(400, "profile.id required")
    row = db.one("SELECT * FROM profiles WHERE id=?", pid)
    server_consent = row["consent"] if row else "guest"
    minor = is_minor(prof.get("birth_year"))
    if prof.get("consent") == "withdrawn" or server_consent == "withdrawn":
        db.run("INSERT INTO profiles(id,consent,updated) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET consent='withdrawn', name=NULL, avatar=NULL, updated=?", pid, "withdrawn", now(), now())
        db.run("DELETE FROM attempts WHERE profile_id=?", pid); db.run("DELETE FROM tryit WHERE profile_id=?", pid); db.run("DELETE FROM checklist WHERE profile_id=?", pid)
        return {"acked_op_ids": [], "blocked": "withdrawn", "consent": "withdrawn", "server_time": now(), "deletion": "done"}
    if minor and server_consent != "verified":
        db.run("INSERT OR IGNORE INTO profiles(id,consent,updated) VALUES(?,?,?)", pid, "guest", now())
        return {"acked_op_ids": [], "blocked": "consent", "consent": "guest", "server_time": now(),
                "message": "Waiting for guardian consent. Nothing was stored. Ask your teacher to record the guardian form."}
    db.run("""INSERT INTO profiles(id,name,avatar,class_level,birth_year,consent,role,updated) VALUES(?,?,?,?,?,?,?,?)
              ON CONFLICT(id) DO UPDATE SET name=excluded.name, avatar=excluded.avatar, class_level=excluded.class_level, birth_year=excluded.birth_year, role=excluded.role, updated=excluded.updated""",
           pid, prof.get("name"), prof.get("avatar"), prof.get("class_level"), prof.get("birth_year"), "verified" if (not minor or server_consent == "verified") else "guest", prof.get("role", "student"), now())
    acked = []
    for op in body.get("ops", [])[:50]:
        oid = op["op_id"]
        if db.one("SELECT 1 FROM ops WHERE op_id=?", oid): acked.append(oid); continue
        try: apply_op(pid, op)
        except Exception: continue
        db.run("INSERT INTO ops(op_id,profile_id,type,payload,created_local,applied_at) VALUES(?,?,?,?,?,?)", oid, pid, op["type"], json.dumps(op.get("payload")), op.get("created_at_local"), now())
        acked.append(oid)
    inbox = db.q("SELECT id,class_code,opp_id,reason,by,state FROM recs WHERE profile_id=? AND state='pending'", pid)
    answers = db.q("SELECT id,answer FROM doubts WHERE profile_id=? AND answer IS NOT NULL", pid)
    cls = db.one("SELECT code FROM members WHERE profile_id=?", pid)
    return {"acked_op_ids": acked, "server_time": now(), "consent": "verified" if (db.one("SELECT consent FROM profiles WHERE id=?", pid) or {}).get("consent") == "verified" else "guest", "recommendations": inbox, "doubt_answers": answers, "class_code": cls and cls["code"]}

def apply_op(pid, op):
    t, p, at = op["type"], op.get("payload") or {}, now()
    if t == "RECORD_ATTEMPT":
        db.run("INSERT OR IGNORE INTO attempts VALUES(?,?,?,?,?,?,?,?,?)", op["op_id"], pid, p["question_id"], p.get("concept_id"), p.get("option_id"), p.get("tag"), 1 if p.get("is_correct") else 0, p.get("time_taken_ms"), at)
    elif t == "RECORD_TRYIT":
        db.run("INSERT OR IGNORE INTO tryit VALUES(?,?,?,?,?,?)", op["op_id"], pid, p["family"], p["reaction"], p.get("performance_band"), at)
    elif t == "SAVE_CHECKLIST":
        db.run("INSERT OR IGNORE INTO checklist VALUES(?,?,?,?,?,?,?)", op["op_id"], pid, p["opportunity_id"], len(p.get("done", [])), p.get("status", "none"), 1 if p.get("remind") else 0, at)
    elif t == "SUBMIT_DOUBT":
        db.run("INSERT OR IGNORE INTO doubts VALUES(?,?,?,?,?,?,?)", p["id"], pid, p.get("classCode"), p.get("conceptId"), p.get("text"), None, at)
    elif t == "CLASS_CREATE":
        db.run("INSERT OR IGNORE INTO classes VALUES(?,?,?,?,?,?)", p["code"], p["name"], pid, p.get("teacher_name"), p["teacher_key"], at)
    elif t == "CLASS_JOIN":
        if db.one("SELECT 1 FROM classes WHERE code=?", p["code"]): db.run("INSERT OR IGNORE INTO members(code,profile_id) VALUES(?,?)", p["code"], pid)
    elif t == "CONSENT_ATTEST":
        c = db.one("SELECT * FROM classes WHERE code=?", p["code"])
        if not c or c["teacher_id"] != pid: raise PermissionError("only the class teacher can attest")
        db.run("UPDATE members SET attested=1, attested_by=?, attested_at=? WHERE code=? AND profile_id=?", pid, at, p["code"], p["profile_id"])
        db.run("INSERT INTO profiles(id,consent,consent_by,consent_at,updated) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET consent='verified', consent_by=?, consent_at=?", p["profile_id"], "verified", pid, at, at, pid, at)
        audit(pid, "consent.attest", p["profile_id"])
    elif t == "REC_CREATE":
        db.run("INSERT OR IGNORE INTO recs VALUES(?,?,?,?,?,?,?,?)", p["id"], p["code"], p["profile_id"], p["opp_id"], p["reason"], p["by"], "pending", at)
    elif t == "REC_ANSWER":
        db.run("UPDATE recs SET state=? WHERE id=? AND profile_id=?", p["state"], p["id"], pid)
    elif t == "DOUBT_ANSWER":
        d = db.one("SELECT class_code FROM doubts WHERE id=?", p["id"])
        if d and db.one("SELECT 1 FROM classes WHERE code=? AND teacher_id=?", d["class_code"], pid): db.run("UPDATE doubts SET answer=? WHERE id=?", p["answer"], p["id"])
    elif t == "ENROL":
        db.run("INSERT OR IGNORE INTO enrolments VALUES(?,?,?,?)", p["module_id"], pid, p.get("source", "free"), at)
    elif t == "PAYMENT":
        _pay({**p, "student_id": pid})
    elif t == "MODULE_PUBLISH":
        db.run("INSERT OR REPLACE INTO modules VALUES(?,?,?,?,?)", p["id"], pid, json.dumps(p), "pending", at)
    elif t == "LISTING_INTEREST":
        me = db.one("SELECT consent, birth_year FROM profiles WHERE id=?", pid)
        if me and (not is_minor(me.get("birth_year")) or me["consent"] == "verified"):
            db.run("INSERT OR IGNORE INTO interests VALUES(?,?,?,?,?)", op["op_id"], p["listing_id"], pid, "in-app", at)
            db.run("INSERT INTO events(kind,target,payload,at) VALUES(?,?,?,?)", "listing.interest", p["listing_id"], json.dumps({"listing_id": p["listing_id"], "total_interested": db.one("SELECT COUNT(*) n FROM interests WHERE listing_id=?", p["listing_id"])["n"]}), at)
    elif t in ("VIEW_CAREER", "DISCOVER_DONE", "SAVE_SIGNALS", "MENTOR_Q", "MENTOR_Q_APPROVE"):
        pass  # stored in ops for aggregate metrics only

# ---------- facilitator mode ----------
def class_auth(code: str, key: str):
    c = db.one("SELECT * FROM classes WHERE code=?", code)
    if not c or not hmac.compare_digest(c["teacher_key"], key or ""): raise HTTPException(401, "class code and teacher key required")
    return c
@app.get("/v1/classes/{code}/dashboard", tags=["classes"])
def dashboard(code: str, x_teacher_key: str = Header(None)):
    """Heatmap, misconceptions, support alerts and strength flags. Only students with guardian consent recorded appear (audit-logged)."""
    c = class_auth(code, x_teacher_key); audit(c["teacher_id"], "dashboard.view", code)
    mem = db.q("SELECT m.profile_id, m.attested, p.name, p.avatar, p.consent FROM members m LEFT JOIN profiles p ON p.id=m.profile_id WHERE m.code=?", code)
    concept_ids = [x["id"] for x in kb.concepts]
    students, tags, flags, help_ = [], {}, [], []
    week = now() - 7 * 86400
    for m in mem:
        if not (m["attested"] or m["consent"] == "verified"):
            students.append(dict(id=m["profile_id"], name=m["name"] or "Student", consent=False, mastery={})); continue
        att = db.q("SELECT * FROM attempts WHERE profile_id=? ORDER BY at", m["profile_id"])
        mm = {cid: mastery([a for a in att if a["concept_id"] == cid]) for cid in concept_ids if any(a["concept_id"] == cid for a in att)}
        students.append(dict(id=m["profile_id"], name=m["name"], avatar=m["avatar"], consent=True, mastery=mm))
        for a in att:
            if not a["correct"] and a["tag"] and a["at"] >= week: tags[a["tag"]] = tags.get(a["tag"], 0) + 1
        for cid in concept_ids:
            r = [a for a in att if a["concept_id"] == cid]
            if sum(1 for a in r if not a["correct"]) >= 3 and mastery(r) < 80: help_.append(f"{m['name']} is stuck on {next(k['name_en'] for k in kb.concepts if k['id']==cid)}")
            if len(r) >= 4 and mastery(r) - mastery(r[:2]) >= 30: flags.append(dict(student=m["name"], rule="Growth surge", why=f"Mastery up {mastery(r)-mastery(r[:2])} points"))
        for t in db.q("SELECT * FROM tryit WHERE profile_id=? AND reaction='POSITIVE' AND band='HIGH'", m["profile_id"]):
            flags.append(dict(student=m["name"], rule="Practical aptitude", why=f"Enjoyed and did well in {t['family'].replace('_',' ')}"))
        if not att: help_.append(f"{m['name']} has not started. A short check-in may help.")
    return {"class": {"code": code, "name": c["name"]}, "concepts": [{"id": k["id"], "name": k["name_en"]} for k in kb.concepts], "students": students,
            "top_misconceptions": sorted(({"tag": k, "count": v} for k, v in tags.items()), key=lambda x: -x["count"])[:5], "needs_support": help_, "strengths": flags,
            "doubts": db.q("SELECT d.id,p.name,d.concept_id,d.text,d.answer FROM doubts d LEFT JOIN profiles p ON p.id=d.profile_id WHERE d.class_code=?", code)}
@app.post("/v1/classes/{code}/recommend", tags=["classes"])
def recommend(code: str, body: dict = Body(...), x_teacher_key: str = Header(None)):
    c = class_auth(code, x_teacher_key)
    m = db.one("SELECT * FROM members WHERE code=? AND profile_id=? AND attested=1", code, body["profile_id"])
    if not m: raise HTTPException(403, "guardian consent not recorded for this student")
    if db.one("SELECT COUNT(*) n FROM recs WHERE by=? AND at>?", c["teacher_name"], now() - 30 * 86400)["n"] >= 5: raise HTTPException(429, "monthly recommendation limit reached")
    rid = uuid.uuid4().hex[:10]
    db.run("INSERT INTO recs VALUES(?,?,?,?,?,?,?,?)", rid, code, body["profile_id"], body["opp_id"], body["reason"], c["teacher_name"], "pending", now())
    return {"id": rid}
@app.get("/v1/recommendations/{profile_id}", tags=["classes"])
def my_recs(profile_id: str): return db.q("SELECT * FROM recs WHERE profile_id=?", profile_id)
@app.post("/v1/classes/{code}/doubts/{doubt_id}/answer", tags=["classes"])
def answer_doubt(code: str, doubt_id: str, body: dict = Body(...), x_teacher_key: str = Header(None)):
    class_auth(code, x_teacher_key); db.run("UPDATE doubts SET answer=? WHERE id=? AND class_code=?", body["answer"], doubt_id, code); return {"ok": True}

# ---------- listings & partners ----------
def fmt_listing(r):
    d = json.loads(r["data"]); d["id"] = r["id"]; d["org_id"] = r["org_id"]; return d
def seed():
    if db.one("SELECT 1 FROM partners LIMIT 1"): return
    for p in kb.partners:
        db.run("INSERT INTO partners VALUES(?,?,?,?,?,?,?,?,?,?)", p["id"], p["name"], p["kind"], p["district"], "demo@example.org", None, "approved", "demo-key-" + p["id"], None, now())
    for l in kb.listings:
        db.run("INSERT INTO listings VALUES(?,?,?,?,?)", l["id"], l["org_id"], json.dumps(l), "approved", now())
seed()
@app.post("/v1/partners/register", tags=["partners"])
def register(body: dict = Body(...)):
    pid = "org_" + uuid.uuid4().hex[:6]; key = "key_" + secrets.token_urlsafe(16)
    db.run("INSERT INTO partners VALUES(?,?,?,?,?,?,?,?,?,?)", pid, body["name"], body.get("kind", "ngo"), body.get("district"), body.get("contact"), body.get("website"), "pending", key, body.get("webhook_url"), now())
    return {"id": pid, "status": "pending", "api_key": key, "message": "An admin will verify your organisation. Your key works after approval."}
@app.post("/v1/oauth/token", tags=["partners"])
def token(grant_type: str = Form(...), client_id: str = Form(...), client_secret: str = Form(...), scope: str = Form("listings:read listings:write")):
    p = db.one("SELECT id FROM partners WHERE id=? AND api_key=? AND status='approved'", client_id, client_secret)
    if grant_type != "client_credentials" or not p: raise HTTPException(401, "invalid_client")
    return {"access_token": sign({"sub": p["id"], "scope": scope, "exp": now() + 3600}), "token_type": "bearer", "expires_in": 3600, "scope": scope}
@app.post("/v1/partners/listings", tags=["partners"])
def new_listing(body: dict = Body(...), org: str = Depends(partner_auth)):
    if body.get("min_age", 0) < 10: raise HTTPException(422, "min_age must be at least 10")
    if body["type"] in ("internship", "apprenticeship") and body.get("min_age", 0) < 14: raise HTTPException(422, "jobs and internships need min_age 14 or above")
    lid = "lst_" + uuid.uuid4().hex[:6]; body.setdefault("families", ["*"]); body["status"] = "pending"
    db.run("INSERT INTO listings VALUES(?,?,?,?,?)", lid, org, json.dumps(body), "pending", now())
    return {"id": lid, "status": "pending"}
@app.get("/v1/listings", tags=["partners"])
def get_listings(age: Optional[int] = None, district: Optional[str] = None, type: Optional[str] = None, family: Optional[str] = None):
    out = []
    for r in db.q("SELECT * FROM listings WHERE status='approved'"):
        d = fmt_listing(r)
        if age is not None and (age < d.get("min_age", 0) or (d.get("max_age") and age > d["max_age"])): continue
        if district and d.get("district") not in (district, "Online"): continue
        if type and d["type"] != type: continue
        if family and "*" not in d.get("families", []) and family not in d.get("families", []): continue
        org = db.one("SELECT name FROM partners WHERE id=?", r["org_id"]); d["org_name"] = org and org["name"]
        out.append(d)
    return out
@app.get("/v1/listings.jsonld", tags=["partners"])
def listings_ld():
    """Listings as schema.org JobPosting / EducationalOccupationalProgram so other portals can ingest them."""
    g = []
    for d in get_listings():
        base = {"@context": "https://schema.org", "identifier": d["id"], "name": d["title"], "description": d["description"], "hiringOrganization": {"@type": "Organization", "name": d["org_name"]},
                "jobLocation": {"@type": "Place", "address": {"@type": "PostalAddress", "addressRegion": d.get("district")}}, "educationRequirements": d.get("education"), "validThrough": d.get("deadline")}
        if d["type"] in ("apprenticeship", "internship"):
            g.append({**base, "@type": "JobPosting", "employmentType": "INTERN" if d["type"] == "internship" else "OTHER", "baseSalary": {"@type": "MonetaryAmount", "currency": "INR", "value": {"@type": "QuantitativeValue", "value": d.get("stipend") or 0, "unitText": "MONTH"}}})
        else:
            g.append({**base, "@type": "EducationalOccupationalProgram", "programType": d["type"], "provider": base["hiringOrganization"]})
    return g
@app.post("/v1/listings/{lid}/interest", tags=["partners"])
def interest(lid: str, body: dict = Body(...)):
    """Student interest. Partners only ever see counts; contact goes through the teacher or a guardian-consented request."""
    pid = body["profile_id"]; p = db.one("SELECT * FROM profiles WHERE id=?", pid)
    if not p or (is_minor(p.get("birth_year")) and p["consent"] != "verified"): raise HTTPException(403, "guardian consent required")
    db.run("INSERT OR IGNORE INTO interests VALUES(?,?,?,?,?)", uuid.uuid4().hex[:8], lid, pid, body.get("via", "in-app"), now())
    n = db.one("SELECT COUNT(*) n FROM interests WHERE listing_id=?", lid)["n"]
    db.run("INSERT INTO events(kind,target,payload,at) VALUES(?,?,?,?)", "listing.interest", lid, json.dumps({"listing_id": lid, "total_interested": n}), now())
    return {"ok": True}
@app.get("/v1/partners/{pid}/summary", tags=["partners"])
def partner_summary(pid: str, org: str = Depends(partner_auth)):
    if org != pid: raise HTTPException(403)
    ls = [fmt_listing(r) | {"status": r["status"], "interested": db.one("SELECT COUNT(*) n FROM interests WHERE listing_id=?", r["id"])["n"]} for r in db.q("SELECT * FROM listings WHERE org_id=?", pid)]
    return {"listings": ls, "events": db.q("SELECT kind,target,payload,at FROM events WHERE target IN (SELECT id FROM listings WHERE org_id=?) ORDER BY id DESC LIMIT 20", pid)}
@app.get("/v1/mentors", tags=["partners"])
def get_mentors(family: Optional[str] = None): return [m for m in kb.mentors if not family or family in m["families"] or "*" in m["families"]]

# ---------- admin ----------
@app.get("/v1/admin/queue", tags=["admin"], dependencies=[Depends(admin)])
def queue():
    return {"partners": db.q("SELECT id,name,kind,district,status FROM partners WHERE status='pending'"), "listings": [fmt_listing(r) | {"status": r["status"]} for r in db.q("SELECT * FROM listings WHERE status='pending'")],
            "modules": [json.loads(r["data"]) | {"id": r["id"]} for r in db.q("SELECT * FROM modules WHERE status='pending'")]}
@app.post("/v1/admin/{kind}/{rid}/{decision}", tags=["admin"], dependencies=[Depends(admin)])
def decide(kind: str, rid: str, decision: str):
    tbl = {"partners": "partners", "listings": "listings", "modules": "modules"}.get(kind)
    if not tbl or decision not in ("approve", "reject"): raise HTTPException(400)
    db.run(f"UPDATE {tbl} SET status=? WHERE id=?", "approved" if decision == "approve" else "rejected", rid); audit("admin", f"{kind}.{decision}", rid)
    db.run("INSERT INTO events(kind,target,payload,at) VALUES(?,?,?,?)", f"{kind}.{decision}d", rid, "{}", now())
    return {"ok": True}

# ---------- modules & payments ----------
@app.post("/v1/modules", tags=["payments"])
def publish_module(body: dict = Body(...)):
    mid = body.get("id") or "mod_" + uuid.uuid4().hex[:6]; body["id"] = mid
    db.run("INSERT OR REPLACE INTO modules VALUES(?,?,?,?,?)", mid, body["owner_id"], json.dumps(body), "pending", now()); return {"id": mid, "status": "pending"}
@app.get("/v1/modules", tags=["payments"])
def list_modules(): return [json.loads(r["data"]) | {"id": r["id"]} for r in db.q("SELECT * FROM modules WHERE status='approved'")]
@app.post("/v1/payments/intents", tags=["payments"])
def pay(body: dict = Body(...)):
    """TEST MODE. Idempotent by key; a repeated callback creates no second enrolment. Minors need guardian approval."""
    return _pay(body)
def _pay(body):
    key = body["idempotency_key"]
    ex = db.one("SELECT * FROM payments WHERE idem=?", key)
    if ex: return {"state": ex["state"], "duplicate": True}
    if body.get("is_minor") and not body.get("guardian_approved"): raise HTTPException(403, "guardian approval required")
    amt = int(body["amount"]); fee = round(amt * FEE) if amt else 0
    db.run("INSERT INTO payments VALUES(?,?,?,?,?,?,?,?,?)", key, body["module_id"], body.get("teacher_id"), body["student_id"], amt, fee, body.get("kind", "module"), "paid", now())
    db.run("INSERT OR IGNORE INTO enrolments VALUES(?,?,?,?)", body["module_id"], body["student_id"], "paid", now())
    return {"state": "paid", "fee": fee, "teacher_gets": amt - fee, "duplicate": False, "test_mode": True}
@app.get("/v1/teachers/{tid}/earnings", tags=["payments"])
def earnings(tid: str):
    rows = db.q("SELECT * FROM payments WHERE teacher_id=? AND state='paid'", tid)
    gross = sum(r["amount"] for r in rows); fee = sum(r["fee"] for r in rows)
    hold = sum(r["amount"] - r["fee"] for r in rows if r["at"] > now() - 7 * 86400)
    return {"enrolments": len(rows), "gross": gross, "platform_fee": fee, "net": gross - fee, "pending_hold": hold, "available": gross - fee - hold, "payments": rows[-20:], "fee_rate": FEE, "test_mode": True}

# ---------- AI ----------
@app.post("/v1/ai/ask", tags=["ai"])
def ai_ask(body: dict = Body(...)): return ai.ask(body["question"], body.get("record_ids"), body.get("language_code", "en"))
@app.post("/v1/ai/converse", tags=["ai"])
def ai_converse(body: dict = Body(...)): return ai.converse(body.get("history", []), body.get("profile"))
@app.post("/v1/ai/explain", tags=["ai"])
def ai_explain(body: dict = Body(...)): return ai.explain(body.get("type", "career"), body["record_id"], body.get("result"))
@app.get("/v1/ai/status", tags=["ai"])
def ai_status(): return {"provider": ai.provider(), "model": ai.MLX_ID if ai.provider() == "mlx" else os.environ.get("LLM_MODEL"), "docs_indexed": len(kb.DOCS)}

# ---------- voice ----------
@app.post("/v1/voice/stt", tags=["voice"])
async def stt(audio: UploadFile = File(...), language: str = Form("auto"), options: str = Form("[]")):
    """Push-to-talk audio -> text. If `options` is given, returns the best matching option and a confidence for the read-back rule (< 0.85 asks 'Did you say ...?')."""
    data = await audio.read()
    if len(data) > 2_000_000: raise HTTPException(413, "audio too long")
    try: text, conf, lang = voice.transcribe(data, language if language != "auto" else None, os.path.splitext(audio.filename or ".m4a")[1] or ".m4a")
    except RuntimeError: raise HTTPException(503, "speech model not available")
    except Exception: return {"transcript": "", "confidence": 0.0, "language": language, "match": None}
    if ai.distress(text): return {"transcript": "", "distress": True, "helplines": ai.HELPLINES, "confidence": 1.0}
    opts = json.loads(options); m = voice.match(text, opts) if opts else (None, 0)
    return {"transcript": ai.scrub(text), "confidence": conf, "language": lang, "match": {"id": m[0], "score": round(m[1], 2), "confirm": m[1] < 0.85} if m[0] else None}

# ---------- Door Card as Open Badges ----------
@app.post("/v1/doorcard/shares", tags=["doorcard"])
def share_card(body: dict = Body(...)):
    p = db.one("SELECT * FROM profiles WHERE id=?", body["profile_id"])
    if p and is_minor(p.get("birth_year")) and p["consent"] != "verified": raise HTTPException(403, "guardian consent required to share")
    tok = secrets.token_urlsafe(10)
    db.run("INSERT INTO shares VALUES(?,?,?,?,?,?)", tok, body["profile_id"], json.dumps(body), now() + int(body.get("days", 30)) * 86400, 0, now())
    return {"token": tok, "expires": now() + int(body.get("days", 30)) * 86400}
def live_share(tok):
    s = db.one("SELECT * FROM shares WHERE token=?", tok)
    if not s or s["revoked"] or s["expires"] < now(): raise HTTPException(404, "link expired or revoked")
    return s, json.loads(s["data"])
@app.get("/v1/doorcard/{tok}", tags=["doorcard"])
def get_card(tok: str, request: Request):
    s, d = live_share(tok); base = str(request.base_url).rstrip("/")
    issued = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(s["created"]))
    graph = []
    for sk in d.get("skills", []):
        sig = hmac.new(SECRET, f"{tok}:{sk['id']}".encode(), hashlib.sha256).hexdigest()[:24]
        graph.append({"@context": "https://w3id.org/openbadges/v2", "type": "Assertion", "id": f"{base}/v1/doorcard/{tok}#{sk['id']}", "recipient": {"type": "email", "hashed": True, "identity": "sha256$" + hashlib.sha256(s["profile_id"].encode()).hexdigest()},
            "badge": {"type": "BadgeClass", "id": f"{base}/v1/badges/{sk['id']}", "name": sk["name"], "description": "Mastered with two correct answers in a row without hints.", "criteria": {"narrative": "Misconception-aware practice on the Vazhi app."}, "issuer": {"type": "Issuer", "id": f"{base}/v1/issuer", "name": "Vazhi", "url": base}},
            "issuedOn": issued, "evidence": {"id": f"{base}/verify/{tok}"}, "verification": {"type": "hosted"}, "x-signature": sig})
    return {"student": {"name": d.get("name"), "class": d.get("class_level")}, "badges": graph, "tryit": d.get("tryit", []), "interests": d.get("careers", []), "endorsements": d.get("endorsements", []), "expires": s["expires"]}
@app.delete("/v1/doorcard/{tok}", tags=["doorcard"])
def revoke(tok: str): db.run("UPDATE shares SET revoked=1 WHERE token=?", tok); return {"revoked": True}
@app.get("/verify/{tok}", response_class=HTMLResponse, include_in_schema=False)
def verify_page(tok: str, request: Request):
    try: card = get_card(tok, request)
    except HTTPException: return HTMLResponse("<body style='font-family:system-ui;padding:40px'><h2>This Door Card link has expired or was revoked.</h2></body>", 404)
    chips = "".join(f"<li>{b['badge']['name']} <small>✔ signed</small></li>" for b in card["badges"]) or "<li>Building skills</li>"
    en = "".join(f"<li>{e}</li>" for e in card["endorsements"]) or "<li>None yet</li>"
    return f"""<meta name=viewport content='width=device-width,initial-scale=1'><body style="font-family:system-ui;background:#FFF8EF;margin:0;padding:24px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:24px;padding:28px;box-shadow:0 8px 30px #7a5b2b22">
<div style="color:#0F766E;font-weight:800">VAZHI · VERIFIED DOOR CARD</div><h1 style="margin:6px 0">{card['student']['name']}</h1><div style="color:#6b7280">Class {card['student']['class']}</div>
<h3>Verified skills</h3><ul>{chips}</ul><h3>Teacher endorsements</h3><ul>{en}</ul><p style="color:#6b7280;font-size:13px">Open Badges 2.0 credentials. Marks, income and category are never shown. Link expires {time.strftime('%d %b %Y', time.gmtime(card['expires']))}.</p></div></body>"""

# ---------- impact (north star) ----------
@app.get("/v1/metrics/impact", tags=["impact"])
def impact(suppress: bool = True):
    """North star: students with a verified next step in 30 days. Sponsor view suppresses groups smaller than 10."""
    since = now() - 30 * 86400
    ids = {r["profile_id"] for r in db.q("SELECT profile_id FROM ops WHERE type='ENROL' AND applied_at>?", since)}
    ids |= {r["profile_id"] for r in db.q("SELECT profile_id FROM checklist WHERE at>? AND (status='applied' OR (done>=1 AND remind=1))", since)}
    ids |= {r["profile_id"] for r in db.q("SELECT profile_id FROM recs WHERE state='accepted' AND at>?", since)}
    students = db.one("SELECT COUNT(*) n FROM profiles WHERE consent='verified'")["n"]
    views = db.q("SELECT profile_id, payload FROM ops WHERE type='VIEW_CAREER'")
    voc = {v["profile_id"] for v in views if (next((c for c in kb.careers if c["id"] == json.loads(v["payload"]).get("career_id")), {}) or {}).get("is_vocational") or not (next((c for c in kb.careers if c["id"] == json.loads(v["payload"]).get("career_id")), {}) or {}).get("is_stem", True)}
    secs = [json.loads(r["payload"]).get("seconds") for r in db.q("SELECT payload FROM ops WHERE type='DISCOVER_DONE'")]
    secs = [s for s in secs if s]
    def f(n): return "<10" if suppress and n < 10 else n
    return {"verified_next_step_students": f(len(ids)), "active_students": f(students), "explored_vocational_or_non_stem": f(len(voc)),
            "median_seconds_to_first_careers": sorted(secs)[len(secs) // 2] if secs and (not suppress or len(secs) >= 10) else None,
            "attempts": f(db.one("SELECT COUNT(*) n FROM attempts")["n"]), "suppressed": suppress, "window_days": 30}
@app.get("/v1/audit", tags=["admin"], dependencies=[Depends(admin)])
def get_audit(): return db.q("SELECT * FROM audit ORDER BY id DESC LIMIT 100")

PORTAL = os.path.join(os.path.dirname(__file__), "..", "portal")
if os.path.isdir(PORTAL): app.mount("/portal", StaticFiles(directory=PORTAL, html=True), name="portal")
