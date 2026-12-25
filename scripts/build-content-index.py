from pathlib import Path
import json
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else "content")
documents = sorted(
    p.relative_to(root).as_posix()
    for p in root.rglob("*")
    if p.is_file() and p.suffix.lower() in {".md", ".txt", ".html"}
)
(root / "manifest.json").write_text(
    json.dumps(documents, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
