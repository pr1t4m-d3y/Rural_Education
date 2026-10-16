"""
Core services: Eligibility Engine, Mastery Computation, Career Matching, Talent Flags.
These are pure functions with no network calls — they run from SQLite on device
and replicated here for the server-side computation path.
"""
from typing import Literal
import math

# ─── Eligibility Engine ──────────────────────────────────────────────────────

EligibilityResult = Literal["POTENTIALLY_ELIGIBLE", "NOT_ELIGIBLE", "NEED_MORE_INFO"]

def evaluate_eligibility(rules: dict, attrs: dict) -> tuple[EligibilityResult, list[str]]:
    """
    Three-valued deterministic logic.
    Returns (result, missing_fields).
    rules: JSON from opportunity record (e.g. {min_class, max_class, states, max_income_inr, categories, min_marks, gender_required})
    attrs: student profile attributes (may contain None for unknown)
    """
    not_eligible_reasons = []
    unknown_fields = []

    def check(rule_key: str, attr_key: str, comparator):
        val = attrs.get(attr_key)
        rule_val = rules.get(rule_key)
        if rule_val is None:
            return  # Rule doesn't apply
        if val is None:
            unknown_fields.append(attr_key)
            return
        if not comparator(val, rule_val):
            not_eligible_reasons.append(rule_key)

    check("min_class", "class_level", lambda v, r: v >= r)
    check("max_class", "class_level", lambda v, r: v <= r)
    check("states", "state", lambda v, r: v in r)
    check("max_income_inr", "family_income_inr", lambda v, r: v <= r)
    check("categories", "social_category", lambda v, r: v in r)
    check("min_marks_pct", "marks_pct", lambda v, r: v >= r)

    gender_req = rules.get("gender_required")
    if gender_req and gender_req != "any":
        g = attrs.get("gender")
        if g is None:
            unknown_fields.append("gender")
        elif g != gender_req:
            not_eligible_reasons.append("gender_required")

    if not_eligible_reasons:
        return "NOT_ELIGIBLE", []
    if unknown_fields:
        return "NEED_MORE_INFO", unknown_fields
    return "POTENTIALLY_ELIGIBLE", []


# ─── Mastery Computation ──────────────────────────────────────────────────────

def compute_mastery_score(attempts: list[dict]) -> float:
    """
    Recency-weighted mastery score 0–100.
    attempts: list of {is_correct, hint_used, created_at (ISO string)} sorted oldest→newest
    """
    if not attempts:
        return 0.0
    score = 0.0
    total_weight = 0.0
    n = len(attempts)
    for i, attempt in enumerate(attempts):
        weight = math.exp(0.3 * (i - n + 1))  # exponential recency
        correct = 1.0 if attempt.get("is_correct") else 0.0
        if attempt.get("hint_used"):
            correct *= 0.75  # penalty for hint
        score += weight * correct
        total_weight += weight
    return round((score / total_weight) * 100, 1)

def check_mastered(attempts: list[dict]) -> bool:
    """Mastered if last 2 consecutive correct attempts without hint."""
    recent = [a for a in attempts[-2:]]
    return (
        len(recent) == 2
        and all(a.get("is_correct") and not a.get("hint_used") for a in recent)
    )


# ─── Career Matching ──────────────────────────────────────────────────────────

CAREER_WEIGHTS = {
    "interest": 0.35,
    "tryit": 0.20,
    "skill": 0.15,
    "constraints": 0.20,
    "aspiration": 0.10,
}

def score_career(career: dict, profile: dict, tryit_signals: list[dict]) -> float:
    """
    Returns weighted match score 0.0–1.0 for a career given a student profile.
    career: {id, family, tags, skills_needed, time_to_income, has_stipend, is_vocational, is_stem, cost_range}
    profile: {interests, skills_claimed, constraints: {needs_income_in_years, can_study_years}, aspiration_tags}
    tryit_signals: [{career_family, reaction}]
    """
    scores = {}

    # Interest overlap
    interest_tags = set(profile.get("interests", []))
    career_tags = set(career.get("tags", []))
    scores["interest"] = len(interest_tags & career_tags) / max(len(career_tags), 1)

    # Try-it reaction signal
    reactions = {s["career_family"]: s["reaction"] for s in tryit_signals}
    reaction = reactions.get(career.get("family", ""))
    reaction_map = {"POSITIVE": 1.0, "NEUTRAL": 0.5, "NEGATIVE": 0.0}
    scores["tryit"] = reaction_map.get(reaction, 0.5)

    # Skill affinity
    claimed = set(t["tag"] for t in profile.get("skills_claimed", []))
    needed = set(career.get("skills_needed", []))
    scores["skill"] = len(claimed & needed) / max(len(needed), 1)

    # Constraint fit
    constraint_score = 0.5
    c = profile.get("constraints", {})
    needs_income = c.get("needs_income_in_years", 5)
    tti = career.get("time_to_income", 3)
    if needs_income is not None and tti is not None:
        diff = needs_income - tti
        constraint_score = min(1.0, max(0.0, 0.5 + diff * 0.1))
    scores["constraints"] = constraint_score

    # Aspiration match
    aspiration_tags = set(profile.get("aspiration_tags", []))
    scores["aspiration"] = 1.0 if career.get("family") in aspiration_tags else 0.3

    total = sum(CAREER_WEIGHTS[k] * v for k, v in scores.items())
    return round(total, 4)

def apply_diversity_reranking(scored: list[dict]) -> list[dict]:
    """
    Enforce diversity slots in final top-5:
    Slot 0: highest score
    Slot 1: best vocational
    Slot 2: best non-STEM
    Slot 3: best earn-sooner (stipend or tti<=2)
    Slot 4: best stretch (high aspiration)
    """
    if not scored:
        return []
    scored = sorted(scored, key=lambda x: x["score"], reverse=True)
    selected = []
    used_ids = set()

    def pick_best(condition):
        for c in scored:
            if c["career"]["id"] not in used_ids and condition(c["career"]):
                return c
        return None

    # Always pick top score
    top = scored[0]
    selected.append(top)
    used_ids.add(top["career"]["id"])

    slots = [
        lambda c: c.get("is_vocational"),
        lambda c: not c.get("is_stem"),
        lambda c: c.get("has_stipend") or c.get("time_to_income", 5) <= 2,
        lambda c: c.get("is_stretch"),
    ]

    for condition in slots:
        if len(selected) >= 5:
            break
        pick = pick_best(condition)
        if pick and pick["career"]["id"] not in used_ids:
            selected.append(pick)
            used_ids.add(pick["career"]["id"])

    # Fill remaining from top scores
    for c in scored:
        if len(selected) >= 5:
            break
        if c["career"]["id"] not in used_ids:
            selected.append(c)
            used_ids.add(c["career"]["id"])

    return selected[:5]


# ─── Talent Flag Rules ────────────────────────────────────────────────────────

def evaluate_talent_flags(
    mastery_records: list[dict],  # [{concept_id, score, consecutive_correct}]
    mastery_history: list[dict],  # [{concept_id, score, snapshot_at}]
    tryit_signals: list[dict],    # [{career_family, reaction, performance_band}]
    doubt_answers: int,
    all_scores: list[float],      # all students' scores for same concepts for ranking
) -> list[dict]:
    flags = []

    # GROWTH_SURGE: +30 mastery gain in 21 days
    for rec in mastery_records:
        old = next((h for h in mastery_history if h["concept_id"] == rec["concept_id"]), None)
        if old and rec["score"] - old["score"] >= 30:
            flags.append({"flag": "GROWTH_SURGE", "concept_id": rec["concept_id"], "gain": rec["score"] - old["score"]})

    # TOP_CONCEPT_MASTERY: top 10%
    if all_scores:
        threshold = sorted(all_scores, reverse=True)[max(0, int(len(all_scores) * 0.10) - 1)]
        top_concepts = [r for r in mastery_records if r["score"] >= threshold]
        for tc in top_concepts:
            flags.append({"flag": "TOP_CONCEPT_MASTERY", "concept_id": tc["concept_id"]})

    # PRACTICAL_APTITUDE: Try-it positive + high performance
    for sig in tryit_signals:
        if sig.get("reaction") == "POSITIVE" and sig.get("performance_band") == "HIGH":
            flags.append({"flag": "PRACTICAL_APTITUDE", "career_family": sig["career_family"]})

    # PEER_HELPER
    if doubt_answers >= 3:
        flags.append({"flag": "PEER_HELPER", "doubts_answered": doubt_answers})

    return flags
