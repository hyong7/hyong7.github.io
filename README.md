# Yung's terminal homepage

A standalone static homepage, with a profile, coursework index, and a small browser-based shell.

Documents live in `content/` and are mapped into `/home/yung` in the shell.
Edit `content/profile.md` for the profile, or replace `Not published yet.` with the external URL in the appropriate `content/coursework/assignment-*.md` file. GitHub Pages generates the document index automatically on deployment.

To preview locally, run `python scripts/build-content-index.py` after adding or removing documents, then serve the repository with `python -m http.server` and open http://localhost:8000/.

Each command is an independent ES module under `bin/`. The read-only virtual
filesystem maps executable commands to `/bin` and documents to `/home/yung`;
`cd`, `help`, and `history` are shell builtins. The shell supports pipes,
quoted arguments, environment variable expansion, and GNU-style option
parsing. It is a browser shell implementing a subset of GNU/POSIX behavior,
not GNU Coreutils itself. The bare `test` command retains its homepage-specific
split-window behavior; `test EXPRESSION` evaluates a condition.

Run `npm test` to exercise the command modules without a browser.
