"""Real Chromium layout checks without backend, network, or a static server.

Runs page HTML/CSS in a browser, inline styles, and injects representative
content. This validates horizontal overflow and desktop width at the combinations defined below, not data flow or interactive business logic.

    python tests/test_responsive_ui.py

Requires: pip install playwright && playwright install chromium
"""
from __future__ import annotations
import pathlib
import re
import shutil
import os
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1] / "frontend"
PAGES = {
    "home": ("pages/user/home/home.html", ".home-content"),
    "progress": ("pages/user/progress/progress.html", ".progress-content"),
    "profile": ("pages/user/profile/profile.html", ".profile-page"),
    "meal_plans": ("pages/user/meal_plan/manage_meal_plan.html", ".main-content"),
    "edit_plan": ("pages/user/meal_plan/manage_meal_plan_update.html", ".update-plan-page"),
    "record": ("pages/user/home/home_record_meal.html", ".record-meal-content"),
    "preferences": ("pages/user/profile/dietary_preferences.html", ".dietary-page"),
    "create_plan": ("pages/user/meal_plan/create_meal_plan.html", ".create-meal-plan-page"),
    "plan_details": ("pages/user/meal_plan/manage_meal_plan_details.html", ".manage-meal-plan-details-page .main-content"),
    "manual_record": ("pages/user/home/home_record_meal_manual.html", ".manual-record-content"),
    "goals": ("pages/user/profile/nutrition_goals.html", ".nutrition-goals-page"),
    "goals_recommended": ("pages/user/profile/nutrition_goals_stage2.html", ".nutrition-goals-stage2-page"),
    "goals_customize": ("pages/user/profile/nutrition_goals_stage3.html", ".nutrition-customize-page"),
    "goals_confirm": ("pages/user/profile/nutrition_goals_stage4.html", ".nutrition-confirmation-page"),
    "personal": ("pages/user/profile/personal_information.html", ".personal-info-page"),
    "login": ("pages/user/auth/login.html", ".auth-container"),
    "register": ("pages/user/auth/register.html", ".register-container"),
    "edit_record": ("pages/user/home/home_edit_record.html", ".edit-record-page"),
    "compare_record": ("pages/user/home/home_compare_meal.html", ".compare-page"),
}
WIDTHS = (320, 375, 768, 1024, 1440)


def inline_css(page_path):
    html = (ROOT / page_path).read_text(encoding="utf-8")
    def replace_css(m):
        filename = m.group(1)
        css = (ROOT / "css" / filename).read_text(encoding="utf-8")
        return f"<style data-source='{filename}'>\n{css}\n</style>"
    html = re.sub(r'<link\s+rel="stylesheet"\s+href="\.\./\.\./\.\./css/([^\"]+\.css)"\s*/?>',
                  replace_css, html)
    html = re.sub(r'<script\b[^>]*>.*?</script>', '', html, flags=re.DOTALL)
    html = re.sub(r'<link[^>]+fonts\.googleapis\.com[^>]*>', '', html)
    html = re.sub(r'<link[^>]+fonts\.gstatic\.com[^>]*>', '', html)
    return html


def run():
    failures = []
    checked = 0
    with sync_playwright() as pw:
        launch_options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
        executable = os.getenv("CHROMIUM_PATH") or shutil.which("chromium") or shutil.which("google-chrome")
        if executable:
            launch_options["executable_path"] = executable
        browser = pw.chromium.launch(**launch_options)
        try:
            for width in WIDTHS:
                context = browser.new_context(viewport={"width": width, "height": 900},
                                              device_scale_factor=1)
                for name, (url, selector) in PAGES.items():
                    page = context.new_page()
                    page.set_content(inline_css(url), wait_until="domcontentloaded")
                    # Representative generated day buttons/card contents independent of API.
                    if name == 'home':
                        page.evaluate("""() => {
                            document.querySelector('#weekStrip').innerHTML = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d,i) => `<button class='week-day'><span class='week-day-name'>${d}</span><span class='week-day-number'>${i+16}</span></button>`).join('');
                            document.querySelector('#mealRecordsContainer').innerHTML = `<article class='meal-record-card'><strong>Chicken rice bowl with vegetables and extra-long ingredient name</strong><p>650 kcal · 1 serving</p></article>`;
                        }""")
                    if name == 'progress':
                        page.evaluate("""() => {
                            document.querySelector('#summaryContent').hidden=false;
                            document.querySelector('#weeklyAverage').innerHTML='<p>Calories: 1,550 kcal</p><p>Protein: 82 g</p><p>Carbohydrates: 200 g</p><p>Fat: 51 g</p>';
                            document.querySelector('#dailyList').innerHTML='<p>Monday — 1,550 kcal</p>';
                        }""")
                    metrics = page.evaluate("""(selector) => {
                        const el = document.querySelector(selector), rect = el?.getBoundingClientRect();
                        return {scrollWidth: document.documentElement.scrollWidth,
                          width: rect?.width ?? 0, hidden: !!el && getComputedStyle(el).display === 'none',
                          css: !!document.querySelector('style[data-source="responsive.css"]')};
                    }""", selector)
                    checked += 1
                    if metrics['scrollWidth'] > width + 2:
                        failures.append(f"{width}px {name}: horizontal overflow {metrics['scrollWidth']}px")
                    if metrics['width'] < 100 or metrics['hidden']:
                        failures.append(f"{width}px {name}: content missing {metrics}")
                    if not metrics['css']:
                        failures.append(f"{width}px {name}: responsive.css missing")
                    if width == 1440 and name in ('home', 'progress', 'profile', 'edit_plan', 'create_plan', 'goals') and metrics['width'] < 650:
                        failures.append(f"{width}px {name}: still phone-only width {metrics['width']}")
                    if width in (375, 1440) and name in ('home', 'progress', 'profile', 'meal_plans'):
                        page.screenshot(path=f"/tmp/nourish_{name}_{width}.png", full_page=True)
                    page.close()
                context.close()
        finally:
            browser.close()
    print(f"Chromium responsive layout: {checked} page/viewport checks; failures={len(failures)}")
    for failure in failures:
        print('FAIL:', failure)
    if failures:
        raise SystemExit(1)

if __name__ == '__main__':
    run()
