# Add a career (about 5 minutes)

1. Edit `content/kb_careers.py`. Add one row to the list `N` (id, family, name, flags, tags, skills, a plain-language description, a one-line honest note, cost and income numbers) and one route to `P` (3 steps with duration, cost and an official link).
2. Use tags from `app/src/talk.ts` (e.g. `farming`, `fixing`, `business`) so the guided conversation can match it.
3. Run `python3 content/build_kb.py`. It rebuilds the JSON, runs the quality gates (every career has a pathway, an alternative path, numeric earn data; every link points at a known family) and copies the files to the app and the hub.
4. Reload the app. The career appears in matching, the money timeline, Ask Vazhi and the hub's search. Nothing else to change.
