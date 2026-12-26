import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

spec = importlib.util.spec_from_file_location(
    "stamp_release",
    Path(__file__).resolve().parents[1] / "scripts" / "stamp-release.py",
)
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class ReleaseStampTests(unittest.TestCase):
    def test_module_graph_uses_one_revision(self):
        source = (
            "import { x } from './one.js?v=old';\n"
            "import '../side.js';\n"
            'export { y } from "../other.js";\n'
            "const mod=import('./dynamic.js');\n"
            "const note = './unchanged.js';\n"
            "import fs from 'node:fs';\n"
        )
        result = release.stamp_js(source, "abcdef1")
        for path in ("./one.js", "../side.js", "../other.js", "./dynamic.js"):
            self.assertIn(path + "?v=abcdef1", result)
        self.assertNotIn("?v=old", result)
        self.assertIn("'./unchanged.js'", result)
        self.assertIn("'node:fs'", result)
        self.assertEqual(result, release.stamp_js(result, "abcdef1"))

    def test_html_stamps_local_entry_points_only(self):
        source = (
            '<script type="module" src="main.js"></script>'
            '<link href="../../styles/main.css?v=old" rel="stylesheet">'
            '<link href="https://example.org/external.css">'
            '<a href="content/report.html">Read</a>'
        )
        result = release.stamp_html(source, "abcdef1")
        self.assertIn("main.js?v=abcdef1", result)
        self.assertIn("../../styles/main.css?v=abcdef1", result)
        self.assertIn("https://example.org/external.css", result)
        self.assertIn("content/report.html", result)
        self.assertEqual(result, release.stamp_html(result, "abcdef1"))

    def test_artifact_stamps_nested_modules_without_touching_data(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "term").mkdir()
            (root / "index.html").write_text('<script src="main.js"></script>')
            (root / "main.js").write_text("import './term/view.js';")
            (root / "term" / "view.js").write_text("import '../assets/tux.js';")
            (root / "config.json").write_text('{"description":"./file.js"}')
            release.stamp_tree(root, "abcdef1")
            self.assertIn("?v=abcdef1", (root / "index.html").read_text())
            self.assertIn("view.js?v=abcdef1", (root / "main.js").read_text())
            self.assertIn("tux.js?v=abcdef1", (root / "term" / "view.js").read_text())
            self.assertEqual(
                (root / "config.json").read_text(), '{"description":"./file.js"}'
            )


if __name__ == "__main__":
    unittest.main()
