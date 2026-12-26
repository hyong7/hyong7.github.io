import importlib.util
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "render_math", ROOT / "scripts" / "render-math.py"
)
renderer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)


class MathSourceTests(unittest.TestCase):
    def test_only_visible_text_is_processed(self):
        source = (
            r'<p title="\(ignored\)">comparison \(\alpha &lt; \beta\)</p>'
            r'<!-- \(comment\) --><script>const x = "\(script\)";</script>'
            r'<style>/* \(style\) */</style><pre><code>\(example\)</code></pre>'
            r'<svg><text>\(svg\)</text></svg>'
            r'<math><annotation>\(already\)</annotation></math>'
            r'<div>\[\frac{1}{2}\]</div>'
        )
        formulas = renderer.MathSource(source).formulas
        self.assertEqual([(f[2], f[3]) for f in formulas], [
            (False, r"\alpha < \beta"), (True, r"\frac{1}{2}")
        ])
        for start, end, _, _ in formulas:
            self.assertRegex(source[start:end], r"^\\[\[(]")

    def test_plain_document_is_unchanged(self):
        source = '<p>No math &amp; no rewrite.</p>'
        self.assertEqual(renderer.render_html(source), source)

    def test_empty_expression_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "Empty"):
            renderer.MathSource(r"<p>\( \)</p>")

    def test_multiline_and_entity_offsets(self):
        source = '<p>中文 &amp; ' + r'\(x_1 &lt; 2\)' + '</p>\n<div>\n' + r'\[x^2\]' + '\n</div>'
        forms = renderer.MathSource(source).formulas
        self.assertEqual([source[f[0]:f[1]] for f in forms], [r'\(x_1 &lt; 2\)', r'\[x^2\]'])


@unittest.skipUnless(shutil.which("pandoc"), "Pandoc is required for math integration tests")
class MathRenderingTests(unittest.TestCase):
    def test_semantic_inline_and_display_math(self):
        source = r'<p>中文 \(x_1 &lt; 2\) 文本</p><div class="equation">\[\frac{a^2}{b}\]</div><code>\(sample\)</code>'
        result = renderer.render_html(source)
        self.assertIn('<math display="inline"', result)
        self.assertIn('<div class="math-display"><math display="block"', result)
        self.assertIn('<mfrac>', result)
        self.assertIn('<msup>', result)
        self.assertIn('<msub>', result)
        self.assertIn('encoding="application/x-tex"', result)
        self.assertIn(r'<code>\(sample\)</code>', result)
        self.assertEqual(renderer.render_html(result), result)

    def test_invalid_tex_fails_the_build(self):
        with self.assertRaises((ValueError, subprocess.CalledProcessError)):
            renderer.render_html(r'<p>\(\frac{1}\)</p>')

    def test_article_and_ui_are_preserved(self):
        path = ROOT / "content" / "coursework" / "assignment-02.html"
        source = path.read_text()
        result = renderer.render_html(source)
        ids = lambda s: re.findall(r'\bid="([^"]+)"', s)
        self.assertEqual(ids(source), ids(result))
        self.assertEqual(source.count("<canvas"), result.count("<canvas"))
        for control in ("linear-w1", "linear-w2", "linear-b", "lesson-phi",
                        "activation-z", "xor-x1", "xor-x2", "gradient-target",
                        "gradient-lr", "regularization", "probe-x", "probe-y"):
            self.assertRegex(result, rf'id="{control}" aria-label="[^"]+"')
        self.assertGreaterEqual(result.count('<math display="block"'), 15)
        self.assertGreaterEqual(result.count('<math display="inline"'), 30)
        self.assertIn('<mfrac>', result)
        self.assertIn('<msup>', result)
        self.assertIn('<msub>', result)
        self.assertEqual(renderer.MathSource(result).formulas, [])
        with TemporaryDirectory() as directory:
            copy = Path(directory) / path.name
            copy.write_text(source)
            renderer.render_tree(Path(directory))
            self.assertEqual(copy.read_text(), result)
            self.assertEqual(path.read_text(), source)
