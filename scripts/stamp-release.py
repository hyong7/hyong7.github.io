"""Stamp deploy-time module and stylesheet URLs with one immutable revision."""

import argparse
from pathlib import Path
import re

# The site uses relative ES-module imports, not a bundler. Match only module
# declarations, literal dynamic imports and local HTML script/link references.
MODULE_PATH = r"(\.\.?/[^'\"\r\n?]+\.js)(?:\?[^'\"\r\n]*)?"
STATIC_IMPORT = re.compile(
    r"^([ \t]*(?:import|export)\s+(?:[^\r\n'\";]*?\bfrom\s+)?)(['\"])"
    + MODULE_PATH + r"\2", re.MULTILINE
)
DYNAMIC_IMPORT = re.compile(
    r"(\bimport\s*\(\s*)(['\"])" + MODULE_PATH + r"\2(?=\s*\))"
)
HTML_ASSET = re.compile(
    r"(<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*)(['\"])"
    r"((?![a-zA-Z][a-zA-Z\d+.-]*:|//|/)[^'\">\s?]+\.(?:js|css))"
    r"(?:\?[^'\">]*)?\2", re.IGNORECASE
)


def stamp(text, pattern, revision):
    return pattern.sub(
        lambda m: f"{m[1]}{m[2]}{m[3]}?v={revision}{m[2]}", text
    )


def stamp_js(text, revision):
    return stamp(stamp(text, STATIC_IMPORT, revision), DYNAMIC_IMPORT, revision)


def stamp_html(text, revision):
    return stamp(text, HTML_ASSET, revision)


def stamp_tree(root, revision):
    # Only the prepared Pages artifact is mutated; repository source stays clean.
    for path in root.rglob("*"):
        if not path.is_file() or path.suffix not in {".js", ".html"}:
            continue
        original = path.read_text(encoding="utf-8")
        updated = (stamp_js if path.suffix == ".js" else stamp_html)(
            original, revision
        )
        if updated != original:
            path.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("revision")
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{7,64}", args.revision):
        parser.error("revision must be a Git commit hash")
    if not args.root.is_dir():
        parser.error("artifact directory does not exist")
    stamp_tree(args.root, args.revision)
