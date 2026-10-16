import sqlite3, os, threading
DB_PATH = os.environ.get("VAZHI_DB", os.path.join(os.path.dirname(__file__), "..", "vazhi.db"))
_local = threading.local()
SCHEMA = """
CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, name TEXT, avatar TEXT, class_level INT, birth_year INT, consent TEXT, consent_by TEXT, consent_at INT, role TEXT, class_code TEXT, updated INT);
CREATE TABLE IF NOT EXISTS ops(op_id TEXT PRIMARY KEY, profile_id TEXT, type TEXT, payload TEXT, created_local TEXT, applied_at INT);
CREATE TABLE IF NOT EXISTS attempts(op_id TEXT PRIMARY KEY, profile_id TEXT, question_id TEXT, concept_id TEXT, option_id TEXT, tag TEXT, correct INT, ms INT, at INT);
CREATE TABLE IF NOT EXISTS tryit(op_id TEXT PRIMARY KEY, profile_id TEXT, family TEXT, reaction TEXT, band TEXT, at INT);
CREATE TABLE IF NOT EXISTS checklist(op_id TEXT PRIMARY KEY, profile_id TEXT, opp_id TEXT, done INT, status TEXT, remind INT, at INT);
CREATE TABLE IF NOT EXISTS doubts(id TEXT PRIMARY KEY, profile_id TEXT, class_code TEXT, concept_id TEXT, text TEXT, answer TEXT, at INT);
CREATE TABLE IF NOT EXISTS classes(code TEXT PRIMARY KEY, name TEXT, teacher_id TEXT, teacher_name TEXT, teacher_key TEXT, created INT);
CREATE TABLE IF NOT EXISTS members(code TEXT, profile_id TEXT, attested INT DEFAULT 0, attested_by TEXT, attested_at INT, PRIMARY KEY(code, profile_id));
CREATE TABLE IF NOT EXISTS recs(id TEXT PRIMARY KEY, class_code TEXT, profile_id TEXT, opp_id TEXT, reason TEXT, by TEXT, state TEXT, at INT);
CREATE TABLE IF NOT EXISTS partners(id TEXT PRIMARY KEY, name TEXT, kind TEXT, district TEXT, contact TEXT, website TEXT, status TEXT, api_key TEXT, webhook_url TEXT, created INT);
CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY, org_id TEXT, data TEXT, status TEXT, created INT);
CREATE TABLE IF NOT EXISTS interests(id TEXT PRIMARY KEY, listing_id TEXT, profile_id TEXT, via TEXT, at INT);
CREATE TABLE IF NOT EXISTS modules(id TEXT PRIMARY KEY, owner_id TEXT, data TEXT, status TEXT, created INT);
CREATE TABLE IF NOT EXISTS payments(idem TEXT PRIMARY KEY, module_id TEXT, teacher_id TEXT, student_id TEXT, amount INT, fee INT, kind TEXT, state TEXT, at INT);
CREATE TABLE IF NOT EXISTS enrolments(module_id TEXT, student_id TEXT, source TEXT, at INT, PRIMARY KEY(module_id, student_id));
CREATE TABLE IF NOT EXISTS shares(token TEXT PRIMARY KEY, profile_id TEXT, data TEXT, expires INT, revoked INT DEFAULT 0, created INT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT, action TEXT, target TEXT, at INT);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, target TEXT, payload TEXT, delivered INT DEFAULT 0, at INT);
"""
def conn():
    c = getattr(_local, "c", None)
    if c is None:
        c = sqlite3.connect(DB_PATH, check_same_thread=False, timeout=20)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL")
        c.executescript(SCHEMA)
        _local.c = c
    return c
def q(sql, *a): return [dict(r) for r in conn().execute(sql, a).fetchall()]
def one(sql, *a):
    r = conn().execute(sql, a).fetchone()
    return dict(r) if r else None
def run(sql, *a):
    c = conn(); cur = c.execute(sql, a); c.commit(); return cur
