# Yung's terminal homepage

A standalone static homepage, with a profile, coursework index, and a small browser-based shell.

`index.html` is only the application host. `main.js` loads configuration files in `etc/`: `neofetch.json` defines profile information; `coursework.json` defines courses and their access status; `theme.json` owns colors, font family and ANSI palette; `shell.json` owns startup, username and metadata. `term/` owns rendering, scrolling and per-terminal resources; `wm/` handles window layout, focus, splitting and reader lifecycle; `styles/` contains CSS; `assets/` contains fonts, icons, the pure Tux renderer and the static biography signature. The shell maps these configuration files into the read-only virtual `/etc`. `bio` opens a foreground TUI with `content/profile.md` and a local character-art signature; Esc returns to its shell. `bio --stdout` and pipelines return the raw document.

Documents live in `content/` and are mapped into `/home/yung` in the shell.
Edit `content/profile.md` for the profile, or replace `Not published yet.` with the external URL in the appropriate `content/coursework/<course-id>/assignment-*.md` file. Set the course status to `open-access` in `etc/coursework.json` to enable its assignment list. Existing published HTML URLs are unchanged. GitHub Pages generates the document index automatically on deployment.

To preview the published site locally, install [Pandoc](https://pandoc.org/) (on Arch Linux: `sudo pacman -S pandoc`), then prepare a copy of the static artifact so source documents remain untouched:

```sh
mkdir -p _site
cp index.html main.js .nojekyll _site/
cp -r assets bin content etc shell styles term wm _site/
python3 scripts/build-content-index.py _site/content
python3 scripts/render-math.py _site/content
python3 -m http.server --directory _site 8000
```

In coursework HTML, write LaTeX inline with `\(...\)` and display equations with `\[...\]` inside a block such as `<div class="equation">`. The Pages build compiles these to native MathML, preserving the source TeX in semantic annotations. Use ordinary HTML entity escapes for any literal ampersands or angle brackets within expressions. Formulas remain selectable and accessible, and no MathJax/KaTeX runtime, CDN, or network font is required. Code examples (`pre`/`code`) are intentionally not transformed. Run the same preparation commands again after editing source files.

Each command is an independent ES module under `bin/`. The read-only virtual
filesystem starts at `/` (configured in `etc/shell.json`), maps executable
commands to `/bin` and documents to `/home/yung`; `cd` or `cd ~` returns home.
`cd`, `help`, `history`, and `exit` are shell builtins. The shell supports pipes,
quoted arguments, environment variable expansion, and GNU-style option
parsing. It is a browser shell implementing a subset of GNU/POSIX behavior,
not GNU Coreutils itself. `open ASSIGNMENT` (or `open URL`) opens a full-height reader in the opposite column, temporarily covering any panes there without disposing them. Exiting restores those same panes, including their command and music state. Opening another assignment from the source column replaces the existing reader; it does not nest another layer. Bare `open` and `test` create an empty split; `test EXPRESSION` evaluates a condition.

`tmux` splits automatically: left/right at the first level, top/bottom within each column at the second (maximum four panes). `tmux -h` and `tmux -v` explicitly request the corresponding available direction. Each pane has a stable identity, its own command queue, history, inherited filesystem cursor and resource lifetime. `tmux -c "open assignment-01"` launches a transient command in its own pane. Ctrl-b then o or an arrow switches focus; x closes the focused pane; z toggles zoom; % or " splits horizontally or vertically. Esc closes a secondary shell, or exits its foreground program first. The last pane cannot close.

The startup layout in `etc/shell.json` runs `neofetch` in the original left pane and opens persistent right-top `bio` and right-bottom `music` panes. `startupPanes` declares a parent index (`from`) and command for each new pane; ordinary startup commands are still supported. Closing a pane expands neighboring panes without moving their DOM or reloading their readers.

`music` opens a random radio player. `etc/music.json` contains the track pool and
album art; `n` discovers another random track in the entire catalog, including unlinked tracks.
Automatic playback rotates only among tracks with linked audio, so discovering and attaching another track remains possible after the first attachment. Press
`f` to attach a local audio file to the current track for the browser session,
or configure an authorized `src` under `assets/music/`. No audio is bundled.

On narrow screens the pane order becomes a vertical stack; zoom a pane for more room. A one-shot CRT scan reveals the workspace and newly loaded readers (disabled with reduced-motion preferences); the reader retains keyboard controls for same-origin pages and offers an explicit open-in-tab fallback for external pages. Tux animation is mounted per terminal, suspended offscreen or under reduced-motion preferences, and disposed with its scrollback.

All foreground displays use `term/display.js`: `showDisplay` mounts a command's content and keys into the shared coursework-style frame, and `createDisplayFrame` supports embedded readers. The frame owns the optional header, scrollable content, terminal-style scrollbar, conditional jump-to-bottom, status bar, Close/Escape and optional Open in tab action. Commands provide their content and program-specific behavior through the template; no separate frame CSS or lifetime is needed. `term/scrollbar.js` implements the same scrollbar for the shell and displays. Same-origin iframe documents are bound to it; cross-origin documents cannot expose their native scrolling to the parent.

Run `npm test` to exercise the shell, radio policy, renderer lifecycle and MLP without a browser. The Pages workflow regenerates the content index and runs these tests before deployment; pull requests run tests without publishing.

The deployment stamps all local ES-module and stylesheet entry URLs with the same Git commit hash in the generated Pages artifact. Source files retain plain relative imports, and the published module graph no longer depends on manually maintained cache-busting versions. The reader applies that release key to same-origin HTML page navigation as well. The GitHub Pages source must be set to GitHub Actions so publishing cannot bypass the test job.

The MLP lab in `content/coursework/assignment-02.html` implements binary classification, mini-batch SGD and backpropagation in plain JavaScript. Its `mlp/` modules separate seeded data and feature transforms, the numerical network, experiment state, canvas rendering, and UI controls. The exercise uses independent training and test splits, live loss and activation maps, and configurable topology without external libraries.
