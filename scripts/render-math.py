"""Compile LaTeX in HTML text nodes into native, accessible MathML.

This is a build-time step: pages need no client-side math library or network
request. Code, existing MathML, scripts and styles are left untouched.
"""

import argparse
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess

DELIMITERS = re.compile(r"(?<!\\)\\(?:\((?P<inline>.*?)\\\)|\[(?P<block>.*?)\\\])", re.S)
MATHML = re.compile(r"<math\b[^>]*>.*?</math>", re.S)
EXCLUDED = {"code", "pre", "script", "style", "textarea", "math", "svg", "template"}


class MathSource(HTMLParser):
    """Record formula offsets without rewriting surrounding HTML."""

    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.line_offsets = [0] + [m.end() for m in re.finditer("\n", source)]
        self.excluded = []
        self.start = None
        self.formulas = []
        self.feed(source)
        self.close()
        self.flush(len(source))

    def source_offset(self):
        line, column = self.getpos()
        return self.line_offsets[line - 1] + column

    def text(self):
        if not self.excluded and self.start is None:
            self.start = self.source_offset()

    def handle_data(self, data):
        self.text()

    def handle_entityref(self, name):
        self.text()

    def handle_charref(self, name):
        self.text()

    def flush(self, end=None):
        if self.start is None:
            return
        end = self.source_offset() if end is None else end
        for match in DELIMITERS.finditer(self.source, self.start, end):
            block = match.group("block") is not None
            tex = html.unescape(match.group("block" if block else "inline")).strip()
            if not tex:
                raise ValueError("Empty math expression")
            self.formulas.append((match.start(), match.end(), block, tex))
        self.start = None

    def handle_starttag(self, tag, attrs):
        self.flush()
        if tag in EXCLUDED:
            self.excluded.append(tag)

    def handle_endtag(self, tag):
        self.flush()
        if self.excluded and tag == self.excluded[-1]:
            self.excluded.pop()

    def handle_startendtag(self, tag, attrs):
        self.flush()

    def handle_comment(self, data):
        self.flush()

    def handle_decl(self, decl):
        self.flush()

    def handle_pi(self, data):
        self.flush()

    def unknown_decl(self, data):
        self.flush()


def pandoc(args, value):
    result = subprocess.run(
        ["pandoc", *args], input=value, text=True,
        capture_output=True, check=True,
    )
    return result.stdout


def render_math(formulas):
    # Use Pandoc's structured Math nodes rather than reparsing HTML as Markdown.
    # Query the installed Pandoc for its AST version.
    document = json.loads(pandoc(["-f", "markdown", "-t", "json"], ""))
    document["blocks"] = [
        {"t": "Para", "c": [{"t": "Math", "c": [
            {"t": "DisplayMath" if block else "InlineMath"}, tex
        ]}]}
        for _, _, block, tex in formulas
    ]
    output = pandoc(["-f", "json", "-t", "html5", "--mathml", "--wrap=none",
                     "--fail-if-warnings"], json.dumps(document))
    rendered = MATHML.findall(output)
    if len(rendered) != len(formulas):
        raise ValueError("Pandoc did not render every math expression")
    return rendered


def render_html(source):
    formulas = MathSource(source).formulas
    if not formulas:
        return source
    rendered = render_math(formulas)
    # Replace from the end so source offsets never shift.
    for (start, end, block, _), math in reversed(list(zip(formulas, rendered))):
        if block:
            math = '<div class="math-display">' + math + '</div>'
        source = source[:start] + math + source[end:]
    return source


def render_tree(root):
    for path in sorted(root.rglob("*.html")):
        source = path.read_text(encoding="utf-8")
        try:
            rendered = render_html(source)
        except (ValueError, subprocess.CalledProcessError) as exc:
            detail = getattr(exc, "stderr", None) or str(exc)
            raise RuntimeError(f"{path}: {detail}") from exc
        if rendered != source:
            path.write_text(rendered, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Prepared site directory")
    args = parser.parse_args()
    if not args.root.is_dir():
        parser.error("site directory does not exist")
    render_tree(args.root)
