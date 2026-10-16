# Add a scheme, scholarship or exam (about 5 minutes)

1. Edit `content/kb_opps.py`. Call `A(id, type, title, benefit, summary, rules, documents, apply_url, source_url, families)`.
2. Put the eligibility in `rules` using only these keys: `min_class`, `max_class`, `min_age`, `max_age`, `states`, `max_income_inr`, `categories`, `gender_required`, `min_marks_pct`. The engine is deterministic and three-valued: unknown never becomes "eligible".
3. Copy the rule values from the **official page**. Leave `last_verified_at` empty until a second person re-checks the page. Unverified records are shown to students as "Confirm on the official site".
4. Run `python3 content/build_kb.py`. The gate refuses records without an official apply link and source link.
5. Partners can also add listings themselves through the web portal or the API (`POST /v1/partners/listings`). An admin approves them before students see them, and listings respect minimum ages.
