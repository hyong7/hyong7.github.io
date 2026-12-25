# Yung's terminal homepage

A standalone static homepage, with a profile, coursework index, and a small browser-based shell.

Documents live in `content/` and are mapped into `/home/yung` in the shell.
Edit `content/profile.md` for the profile, or replace `Not published yet.` with the external URL in the appropriate `content/coursework/assignment-*.md` file. GitHub Pages generates the document index automatically on deployment.

To preview locally, run `python scripts/build-content-index.py` after adding or removing documents, then serve the repository with `python -m http.server` and open http://localhost:8000/.
