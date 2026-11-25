"""Dependency-free checks for mobile/tablet/desktop CSS wiring.

Static checks are NOT a substitute for browser visual regression.
Run: python -m unittest discover -s tests -p 'test_responsive_source.py'
"""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
CSS = ROOT / "frontend/css/responsive.css"
USER_PAGES = ROOT / "frontend/pages/user"

class ResponsiveSourceTest(unittest.TestCase):
    def setUp(self):
        self.css = CSS.read_text(encoding="utf-8")

    def test_all_implemented_user_pages_load_shared_overrides_last(self):
        pages = [p for p in USER_PAGES.rglob("*.html") if p.stat().st_size > 0]
        self.assertGreaterEqual(len(pages), 15)
        for page in pages:
            with self.subTest(page=page.name):
                text = page.read_text(encoding="utf-8")
                self.assertIn('href="../../../css/responsive.css"', text)
                self.assertLess(text.rfind('href="../../../css/responsive.css"'), text.index('</head>'))
                self.assertGreater(text.rfind('href="../../../css/responsive.css"'), text.index('href="../../../css/global.css"'))

    def test_real_breakpoints_present(self):
        for query in (r"@media (max-width: 359px)", r"@media (min-width: 768px)", r"@media (min-width: 1024px)"):
            self.assertIn(query, self.css)

    def test_desktop_content_width_is_not_fixed_to_phone_size(self):
        desktop = self.css.split("@media (min-width: 1024px)")[1]
        for selector in (".home-page .home-content", ".progress-page .progress-content", ".profile-page"):
            self.assertIn(selector, self.css)
        self.assertRegex(desktop, r"grid-template-columns:\s*minmax")
        self.assertRegex(self.css, r"\.home-page \.home-content, \.progress-page \.progress-content \{ max-width: 920px")
        self.assertIn("max-width: 1140px", desktop)

    def test_small_phone_week_cells_override_fixed_width(self):
        self.assertIn(".home-page .week-day { width: auto; min-width: 0", self.css)
        self.assertIn("repeat(7, minmax(0, 1fr))", self.css)

    def test_accessible_focus_and_reduced_motion(self):
        self.assertIn(":focus-visible", self.css)
        self.assertIn("prefers-reduced-motion", self.css)

if __name__ == '__main__':
    unittest.main()
