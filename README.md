# Yung's terminal homepage

A standalone static homepage, with a profile, coursework index, and a small browser-based shell.

`index.html` is only the application host. `main.js` loads configuration files in `etc/`: `neofetch.json` defines profile information; `coursework.json` defines courses and their access status; `theme.json` owns colors, font family and ANSI palette; `shell.json` owns startup, username and metadata. `term/` owns rendering, scrolling and per-terminal resources; `wm/` handles window layout, focus, splitting and reader lifecycle; `styles/` contains CSS; `assets/` contains fonts, icons, the pure Tux renderer and the static biography signature. The shell maps these configuration files into the read-only virtual `/etc`. `bio` renders `content/profile.md` alongside a local character-art signature; `bio --stdout` and pipelines return the raw document.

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
`cd`, `help`, and `history` are shell builtins. The shell supports pipes,
quoted arguments, environment variable expansion, and GNU-style option
parsing. It is a browser shell implementing a subset of GNU/POSIX behavior,
not GNU Coreutils itself. `open ASSIGNMENT` (or `open URL`) displays a page in
the split pane, and bare `open` toggles the pane. Bare `test` is an alias
for that toggle; `test EXPRESSION` evaluates a condition. `tmux` opens an
interactive second shell with its own history and directory cursor inherited from the already-mounted filesystem; `tmux -c "open assignment-01"` launches a command
in its own pane, which closes when the command exits. The coursework picker
uses the same command. Press `Esc` in a shell pane or `Ctrl-b` then `x` to
close the second pane. `Ctrl-b` then `o` switches focus. This is a two-pane, browser-based tmux-style
implementation rather than the native tmux server.

By default, the startup command list in `etc/shell.json` runs `neofetch` then `tmux -c music`, leaving the original terminal available. Remove the second entry to start without the music pane.

`music` opens a random radio player. `etc/music.json` contains the track pool and
album art; `n` discovers another random track in the entire catalog, including unlinked tracks.
Automatic playback rotates only among tracks with linked audio, so discovering and attaching another track remains possible after the first attachment. Press
`f` to attach a local audio file to the current track for the browser session,
or configure an authorized `src` under `assets/music/`. No audio is bundled.

On narrow screens the split uses a vertical layout; the reader retains its keyboard controls for same-origin pages and offers an explicit open-in-tab fallback for external pages. Tux animation is mounted per terminal, suspended offscreen or under reduced-motion preferences, and disposed with its scrollback.

Run `npm test` to exercise the shell, radio policy, renderer lifecycle and MLP without a browser. The Pages workflow regenerates the content index and runs these tests before deployment; pull requests run tests without publishing.

The deployment stamps all local ES-module and stylesheet entry URLs with the same Git commit hash in the generated Pages artifact. Source files retain plain relative imports, and the published module graph no longer depends on manually maintained cache-busting versions. The reader applies that release key to same-origin HTML page navigation as well. The GitHub Pages source must be set to GitHub Actions so publishing cannot bypass the test job.

The MLP lab in `content/coursework/assignment-02.html` implements binary classification, mini-batch SGD and backpropagation in plain JavaScript. Its `mlp/` modules separate seeded data and feature transforms, the numerical network, experiment state, canvas rendering, and UI controls. The exercise uses independent training and test splits, live loss and activation maps, and configurable topology without external libraries.
