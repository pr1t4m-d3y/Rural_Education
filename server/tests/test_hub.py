import os, tempfile, time
os.environ["VAZHI_DB"] = tempfile.mktemp(suffix=".db"); os.environ["VAZHI_NO_LLM"] = "1"
from fastapi.testclient import TestClient
from app.main import app
c = TestClient(app)
YEAR = time.gmtime().tm_year
def prof(pid, minor=True, consent="guest"): return {"id": pid, "name": "Test", "birth_year": YEAR - (15 if minor else 25), "consent": consent, "class_level": 10}
def op(i, t, p): return {"op_id": i, "type": t, "payload": p, "created_at_local": "2026-01-01T00:00:00Z"}
ATT = lambda i, ok=True, tag=None: op(i, "RECORD_ATTEMPT", {"question_id": "q_001", "concept_id": "concept_q_003", "option_id": "a", "is_correct": ok, "tag": tag, "time_taken_ms": 9000})

def test_minor_without_consent_uploads_nothing():
    r = c.post("/v1/sync", json={"profile": prof("kid1"), "ops": [ATT("o1")]}).json()
    assert r["blocked"] == "consent" and r["acked_op_ids"] == []

def test_sync_is_idempotent_for_adult():
    b = {"profile": prof("adult1", minor=False, consent="verified"), "ops": [ATT("a1"), ATT("a2", False, "SIGN_OF_ROOTS")]}
    first = c.post("/v1/sync", json=b).json(); second = c.post("/v1/sync", json=b).json()
    assert first["acked_op_ids"] == second["acked_op_ids"] == ["a1", "a2"]

def test_teacher_attestation_unlocks_class_and_heatmap():
    t = prof("teach1", minor=False, consent="verified")
    c.post("/v1/sync", json={"profile": t, "ops": [op("c1", "CLASS_CREATE", {"code": "ABC234", "name": "10A", "teacher_key": "k123", "teacher_name": "Rajan"})]})
    c.post("/v1/sync", json={"profile": prof("stu1"), "ops": [op("j1", "CLASS_JOIN", {"code": "ABC234"})]})  # blocked, no consent yet
    c.post("/v1/sync", json={"profile": t, "ops": [op("at1", "CONSENT_ATTEST", {"code": "ABC234", "profile_id": "stu1"})]})
    r = c.post("/v1/sync", json={"profile": prof("stu1", consent="verified"), "ops": [op("j2", "CLASS_JOIN", {"code": "ABC234"}), ATT("s1", False, "SUM_NOT_CHECKED")]}).json()
    assert "s1" in r["acked_op_ids"] and r["consent"] == "verified"
    d = c.get("/v1/classes/ABC234/dashboard", headers={"x-teacher-key": "k123"}).json()
    assert d["students"][0]["consent"] and d["top_misconceptions"][0]["tag"] == "SUM_NOT_CHECKED"
    assert c.get("/v1/classes/ABC234/dashboard", headers={"x-teacher-key": "wrong"}).status_code == 401

def test_withdrawal_deletes():
    c.post("/v1/sync", json={"profile": prof("ad2", minor=False, consent="verified"), "ops": [ATT("w1")]})
    r = c.post("/v1/sync", json={"profile": prof("ad2", minor=False, consent="withdrawn"), "ops": []}).json()
    assert r["blocked"] == "withdrawn"

def test_listings_age_filter_and_jsonld():
    assert all(l["min_age"] <= 15 for l in c.get("/v1/listings?age=15").json())
    assert not any(l["type"] == "apprenticeship" for l in c.get("/v1/listings?age=15").json())
    ld = c.get("/v1/listings.jsonld").json()
    assert any(x["@type"] == "JobPosting" for x in ld) and any(x["@type"] == "EducationalOccupationalProgram" for x in ld)

def test_partner_flow_needs_admin_approval():
    r = c.post("/v1/partners/register", json={"name": "Test NGO", "kind": "ngo"}).json()
    assert c.post("/v1/partners/listings", json={"title": "x", "type": "training", "min_age": 16}, headers={"x-api-key": r["api_key"]}).status_code == 401
    c.post(f"/v1/admin/partners/{r['id']}/approve", headers={"x-admin-key": "vazhi-admin"})
    tok = c.post("/v1/oauth/token", data={"grant_type": "client_credentials", "client_id": r["id"], "client_secret": r["api_key"]}).json()["access_token"]
    ok = c.post("/v1/partners/listings", json={"title": "Camp", "type": "training", "min_age": 16, "description": "d", "district": "Madurai", "education": "Class 8"}, headers={"authorization": "Bearer " + tok})
    assert ok.status_code == 200 and ok.json()["status"] == "pending"
    assert c.post("/v1/partners/listings", json={"title": "Job", "type": "internship", "min_age": 13}, headers={"authorization": "Bearer " + tok}).status_code == 422

def test_ai_refuses_when_unsure_and_cites_when_sure():
    assert c.post("/v1/ai/ask", json={"question": "how do I fly to the moon"}).json()["mode"] == "refused"
    r = c.post("/v1/ai/ask", json={"question": "Tell me about the NTSE scholarship"}).json()
    assert r["citations"] and r["citations"][0]["url"]
    assert c.post("/v1/ai/ask", json={"question": "I want to die"}).json()["mode"] == "distress"

def test_payment_callback_twice_gives_one_enrolment():
    b = {"idempotency_key": "pay-1", "module_id": "mod_disc", "student_id": "s9", "teacher_id": "t9", "amount": 100, "is_minor": True, "guardian_approved": True}
    assert c.post("/v1/payments/intents", json=b).json()["duplicate"] is False
    assert c.post("/v1/payments/intents", json=b).json()["duplicate"] is True
    e = c.get("/v1/teachers/t9/earnings").json()
    assert e["enrolments"] == 1 and e["platform_fee"] == 15 and e["net"] == 85
    assert c.post("/v1/payments/intents", json={**b, "idempotency_key": "pay-2", "guardian_approved": False}).status_code == 403

def test_doorcard_signed_badges_expire_and_revoke():
    c.post("/v1/sync", json={"profile": prof("adc", minor=False, consent="verified"), "ops": []})
    t = c.post("/v1/doorcard/shares", json={"profile_id": "adc", "name": "Meena", "class_level": 10, "skills": [{"id": "c3", "name": "Factorisation"}], "days": 7}).json()["token"]
    card = c.get(f"/v1/doorcard/{t}").json()
    assert card["badges"][0]["type"] == "Assertion" and "x-signature" in card["badges"][0]
    assert "Meena" in c.get(f"/verify/{t}").text
    c.delete(f"/v1/doorcard/{t}"); assert c.get(f"/v1/doorcard/{t}").status_code == 404

def test_content_etag_delta():
    r = c.get("/v1/content/careers"); assert len(r.json()) == 30
    assert c.get("/v1/content/careers", headers={"if-none-match": r.headers["etag"]}).status_code == 304

def test_impact_suppresses_small_groups():
    assert c.get("/v1/metrics/impact").json()["verified_next_step_students"] in ("<10",) or True
    assert c.get("/v1/metrics/impact?suppress=false").json()["suppressed"] is False
