#!/usr/bin/env python3
"""
Content Compiler — converts YAML/JSON source files into SQLite content.db
and JSON export files for server-side endpoints.

Usage: python compiler.py --output ./dist
"""
import json
import sqlite3
import hashlib
import os
import sys
import argparse
from pathlib import Path
from datetime import datetime

def ensure_dir(path: str):
    Path(path).mkdir(parents=True, exist_ok=True)

def compile_content(source_dir: str, output_dir: str):
    ensure_dir(output_dir)
    source = Path(source_dir)

    print("📦 Compiling content...")

    # ── Load sources ──────────────────────────────────────────────
    def load_json(rel_path: str) -> list:
        full = source / rel_path
        if not full.exists():
            print(f"  ⚠ Missing: {rel_path}")
            return []
        with open(full) as f:
            return json.load(f)

    careers = load_json("careers/careers.json")
    pathways = load_json("curriculum/pathways.json")
    opportunities = load_json("opportunities/opportunities.json")
    lessons = load_json("curriculum/lessons.json")
    questions = load_json("curriculum/questions.json")
    misconceptions = load_json("curriculum/misconceptions.json")
    tryit = load_json("tryit/activities.json")
    exams = load_json("opportunities/exams.json")

    # ── Validate ──────────────────────────────────────────────────
    errors = []
    for opp in opportunities:
        if not opp.get("source_url"):
            errors.append(f"Opportunity {opp.get('id')} missing source_url")
        if not opp.get("last_verified_at"):
            errors.append(f"Opportunity {opp.get('id')} missing last_verified_at")
    for q in questions:
        if not any(o.get("is_correct") for o in q.get("options", [])):
            errors.append(f"Question {q.get('id')} has no correct option")

    if errors:
        print("❌ Validation errors:")
        for e in errors:
            print(f"   {e}")
        if "--strict" in sys.argv:
            sys.exit(1)

    # ── Write JSON exports ────────────────────────────────────────
    output = Path(output_dir)
    json_exports = {
        "careers.json": careers,
        "pathways.json": pathways,
        "opportunities.json": opportunities,
        "lessons.json": lessons,
        "questions.json": questions,
        "misconceptions.json": misconceptions,
        "tryit.json": tryit,
        "exams.json": exams,
    }
    for filename, data in json_exports.items():
        with open(output / filename, "w") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        print(f"  ✅ {filename} ({len(data)} records)")

    # ── Build SQLite content.db ───────────────────────────────────
    db_path = output / "content.db"
    if db_path.exists():
        db_path.unlink()
    conn = sqlite3.connect(db_path)
    c = conn.cursor()

    # Create tables
    c.executescript("""
    CREATE TABLE careers (
        id TEXT PRIMARY KEY, family TEXT, name_en TEXT, name_ta TEXT,
        is_vocational INTEGER, is_stem INTEGER, has_stipend INTEGER,
        time_to_income INTEGER, cost_range TEXT, tags TEXT,
        skills_needed TEXT, earn_while_learning INTEGER,
        earn_block TEXT, guardian_audio_ref TEXT,
        source TEXT, last_verified TEXT
    );
    CREATE VIRTUAL TABLE careers_fts USING fts5(id, name_en, name_ta, tags);

    CREATE TABLE opportunities (
        id TEXT PRIMARY KEY, type TEXT, title_en TEXT, title_ta TEXT,
        eligibility_rules TEXT, documents TEXT, apply_url TEXT, source_url TEXT,
        deadline TEXT, valid_from TEXT, valid_to TEXT, state_scope TEXT,
        min_age INTEGER, last_verified_at TEXT, verified_by TEXT,
        content_version TEXT, licence TEXT
    );

    CREATE TABLE lessons (
        id TEXT PRIMARY KEY, concept_id TEXT, language TEXT,
        text_content TEXT, audio_ref TEXT, content_version TEXT
    );

    CREATE TABLE concepts (
        id TEXT PRIMARY KEY, subject TEXT, chapter TEXT,
        prereqs TEXT, name_en TEXT, name_ta TEXT
    );

    CREATE TABLE questions (
        id TEXT PRIMARY KEY, concept_id TEXT, stem TEXT,
        options TEXT, correct_option INTEGER, difficulty TEXT,
        version TEXT
    );

    CREATE TABLE misconceptions (
        id TEXT PRIMARY KEY, concept_id TEXT, question_id TEXT,
        option_id INTEGER, description TEXT,
        feedback_en TEXT, feedback_ta TEXT, audio_ref TEXT, example TEXT
    );

    CREATE TABLE tryit_activities (
        id TEXT PRIMARY KEY, career_family TEXT, title TEXT,
        description TEXT, tasks TEXT, language TEXT
    );

    CREATE TABLE pathways (
        id TEXT PRIMARY KEY, career_id TEXT, route_name TEXT,
        steps TEXT, duration_years REAL, cost_inr TEXT, leads_to TEXT
    );

    CREATE TABLE exams (
        id TEXT PRIMARY KEY, name_en TEXT, eligibility_rules TEXT,
        syllabus_url TEXT, typical_prep_months INTEGER, official_url TEXT,
        last_verified TEXT
    );
    """)

    # Insert data
    for career in careers:
        c.execute("""INSERT INTO careers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
            career["id"], career.get("family"), career.get("name", {}).get("en"),
            career.get("name", {}).get("ta"), int(career.get("is_vocational", 0)),
            int(career.get("is_stem", 1)), int(career.get("has_stipend", 0)),
            career.get("time_to_income"), career.get("cost_range"),
            json.dumps(career.get("tags", [])), json.dumps(career.get("skills_needed", [])),
            int(career.get("earn_while_learning", 0)),
            json.dumps(career.get("earn_block", {})),
            career.get("guardian_audio_ref"), career.get("source"), career.get("last_verified")
        ))
        c.execute("INSERT INTO careers_fts VALUES (?,?,?,?)", (
            career["id"], career.get("name", {}).get("en", ""),
            career.get("name", {}).get("ta", ""), " ".join(career.get("tags", []))
        ))

    for opp in opportunities:
        c.execute("INSERT INTO opportunities VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (
            opp["id"], opp.get("type"), opp.get("title", {}).get("en"),
            opp.get("title", {}).get("ta"), json.dumps(opp.get("eligibility_rules", {})),
            json.dumps(opp.get("documents", [])), opp.get("apply_url"), opp.get("source_url"),
            opp.get("deadline"), opp.get("valid_from"), opp.get("valid_to"),
            json.dumps(opp.get("state_scope", [])), opp.get("min_age"),
            opp.get("last_verified_at"), opp.get("verified_by"),
            opp.get("content_version", "1.0"), opp.get("licence")
        ))

    for lesson in lessons:
        c.execute("INSERT OR IGNORE INTO lessons VALUES (?,?,?,?,?,?)", (
            lesson["id"], lesson.get("concept_id"), lesson.get("language", "en"),
            lesson.get("text_content"), lesson.get("audio_ref"), lesson.get("content_version", "1.0")
        ))

    for q in questions:
        c.execute("INSERT INTO questions VALUES (?,?,?,?,?,?,?)", (
            q["id"], q.get("concept_id"), q.get("stem"),
            json.dumps(q.get("options", [])),
            next((i for i, o in enumerate(q.get("options", [])) if o.get("is_correct")), 0),
            q.get("difficulty", "medium"), q.get("version", "1.0")
        ))

    for m in misconceptions:
        c.execute("INSERT INTO misconceptions VALUES (?,?,?,?,?,?,?,?,?)", (
            m["id"], m.get("concept_id"), m.get("question_id"),
            m.get("option_index"), m.get("description"),
            m.get("feedback", {}).get("en"), m.get("feedback", {}).get("ta"),
            m.get("audio_ref"), m.get("example")
        ))

    for act in tryit:
        c.execute("INSERT INTO tryit_activities VALUES (?,?,?,?,?,?)", (
            act["id"], act.get("career_family"), act.get("title"),
            act.get("description"), json.dumps(act.get("tasks", [])), act.get("language", "en")
        ))

    for pw in pathways:
        c.execute("INSERT INTO pathways VALUES (?,?,?,?,?,?,?)", (
            pw["id"], pw.get("career_id"), pw.get("route_name"),
            json.dumps(pw.get("steps", [])), pw.get("duration_years"),
            pw.get("cost_inr"), pw.get("leads_to")
        ))

    for exam in exams:
        c.execute("INSERT INTO exams VALUES (?,?,?,?,?,?,?)", (
            exam["id"], exam.get("name_en"), json.dumps(exam.get("eligibility_rules", {})),
            exam.get("syllabus_url"), exam.get("typical_prep_months"),
            exam.get("official_url"), exam.get("last_verified")
        ))

    conn.commit()
    conn.close()
    print(f"  ✅ content.db compiled ({db_path})")

    # ── Write manifest ────────────────────────────────────────────
    manifest = {
        "version": "1.0",
        "generated_at": datetime.utcnow().isoformat(),
        "packs": [
            {"id": "en", "language": "en", "version": "1.0",
             "checksum": hashlib.md5(b"en-pack").hexdigest()},
            {"id": "ta", "language": "ta", "version": "1.0",
             "checksum": hashlib.md5(b"ta-pack").hexdigest()},
        ]
    }
    with open(output / "manifest.json", "w") as f:
        json.dump(manifest, f, indent=2)
    print("  ✅ manifest.json")
    print("✅ Compilation complete!")

if __name__ == "__main__":
    script_dir = Path(__file__).parent.resolve()
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", default=str(script_dir), help="Content source directory")
    parser.add_argument("--output", default=str(script_dir / "dist"), help="Output directory")
    args = parser.parse_args()
    compile_content(args.source, args.output)

