"""Knowledge base + retrieval (PRD 8.4). Every record keeps its source URL and last_verified date."""
import json, os, re, hashlib
from rank_bm25 import BM25Okapi
D = os.path.join(os.path.dirname(__file__), "..", "data")
def load(n):
    with open(os.path.join(D, n + ".json"), encoding="utf8") as f: return json.load(f)
careers, pathways, opps, exams = load("careers"), load("pathways"), load("opportunities"), load("exams")
lessons, concepts, questions = load("lessons"), load("concepts"), load("questions")
partners, listings, mentors = load("partners"), load("listings"), load("mentors")
CONTENT = {"careers": careers, "pathways": pathways, "opportunities": opps, "exams": exams, "lessons": lessons, "concepts": concepts,
           "questions": questions, "partners": partners, "listings": listings, "mentors": mentors}
def etag(name): return hashlib.sha256(json.dumps(CONTENT[name], sort_keys=True).encode()).hexdigest()[:16]

def rules_text(r):
    p = []
    if "min_class" in r: p.append(f"Class {r['min_class']} or above")
    if "max_class" in r: p.append(f"up to Class {r['max_class']}")
    if "min_age" in r: p.append(f"age {r['min_age']}+")
    if "max_age" in r: p.append(f"age up to {r['max_age']}")
    if "max_income_inr" in r: p.append(f"family income up to Rs {r['max_income_inr']}")
    if r.get("categories"): p.append("for " + "/".join(r["categories"]))
    if r.get("gender_required"): p.append(f"for {r['gender_required']} students")
    return ", ".join(p) or "no strict rule listed"

DOCS = []
for c in careers:
    e = c["earn_block"]
    DOCS.append(dict(id=c["id"], kind="career", title=c["name"]["en"], url=None, verified=c.get("last_verified"),
        text=f"{c['name']['en']}. {c.get('work','')} First income in {e.get('years_to_first_income')} years. Training cost {e.get('cost_of_training')}. Income {e.get('income_range')}. {'Stipend available.' if e.get('stipend_available') else ''} {c.get('note','')}"))
for o in opps:
    DOCS.append(dict(id=o["id"], kind="opportunity", title=o["title"]["en"], url=o["apply_url"], verified=o.get("last_verified_at"),
        text=f"{o['title']['en']}. {o.get('benefit','')} {o.get('summary','')} Who can apply: {rules_text(o['eligibility_rules'])}. Documents: {', '.join(o['documents'])}. {o.get('applies_when') or ''} Type {o['type']}.",
        rule=o["eligibility_rules"]))
for x in exams:
    DOCS.append(dict(id=x["id"], kind="exam", title=x["name"], url=x["official_url"], verified=None,
        text=f"{x['name']} conducted by {x['conducting_body']}. For class {x['target_class']}. Exam month: {x['exam_month']}. {x['scholarship_amount']}."))
for p in pathways:
    cn = next((c["name"]["en"] for c in careers if c["id"] == p["career_id"]), "")
    DOCS.append(dict(id=p["id"], kind="pathway", title=p["route_name"], url=None, verified=None,
        text=f"{p['route_name']} for {cn}. " + " ".join(f"Step {s['step']}: {s['title']}. {s['description']} Cost Rs {s['cost_inr']}." for s in p["steps"])))
for l in lessons:
    cn = next((c["name_en"] for c in concepts if c["id"] == l["concept_id"]), "")
    DOCS.append(dict(id=l["id"], kind="lesson", title=cn, url=None, verified=None, text=f"{cn}. {l['text_content']}"))
for l in listings:
    DOCS.append(dict(id=l["id"], kind="listing", title=l["title"], url=None, verified=None, text=f"{l['title']} {l['type']} in {l['district']}. Age {l['min_age']}+. {l['education']}. {l['description']} Demo listing."))
STOP = set("much get gives give tell me about many a an the of to in for is are can i my me you your and or on with what how do does which who when where it be at as by from this that about guide become steps step way need want".split())
SYN = {"earn": "income salary pay", "cost": "cost fee fees", "stipend": "salary pay", "scholarship": "scholarship money support", "loan": "loan money bank", "job": "job work career", "apprentice": "apprenticeship apprentice", "free": "free fee cost"}
def tok(t):
    out = []
    for w in re.findall(r"[a-z0-9]+", t.lower()):
        if w in STOP: continue
        out.append(w)
        if w in SYN: out += SYN[w].split()
    return out
_bm = BM25Okapi([tok(d["title"] + " " + d["title"] + " " + d["text"]) for d in DOCS])

def search(q, k=5, kinds=None):
    s = _bm.get_scores(tok(q))
    ranked = sorted(range(len(DOCS)), key=lambda i: -s[i])
    out = []
    for i in ranked:
        if kinds and DOCS[i]["kind"] not in kinds: continue
        if s[i] <= 0: break
        d = dict(DOCS[i]); qt = set(tok(q)); dt = set(tok(d["title"] + " " + d["text"]))
        d["coverage"] = len(qt & dt) / max(len(qt), 1)
        out.append((d, float(s[i])))
        if len(out) >= k: break
    return out
