# Nourish — Responsive UI & Backend Regression Tests

**Source used:** `DATH_CNPM_Nourish-feature-my-work(1).zip` (already includes the previous meal-record and meal-plan fixes).  
**Scope:** UI / responsive CSS, accessibility, and backend regression **tests**. No existing business rules, database schema, or API endpoint signatures were intentionally changed.

## 1. UI changes

- Added `frontend/css/responsive.css` **after** each page-specific stylesheet in all **19 implemented user pages**.
- **Small phones (320–359 px):** tightened padding, made the 7-day Home strip flexible instead of fixed 38 px cells, improved progress metric/chart-tab wrapping.
- **Tablet (768–1023 px):** wider content, more spacious nutrition summary, form panels, and centered bottom navigation.
- **Desktop (1024 px+):** two-column Home layout (nutrition overview and daily meals), two-column Progress summary, two-column Profile menu and Meal Plan list, wider editors.
- Refined card borders/shadows, interactive hover/focus states, minimum touch targets, and reduced-motion support.
- Added `aria-current="page"` to active navigation entries and live-region/status roles to key Home and Progress states.

The UI is still the **existing Nourish interface**, not a new design system or rewritten JavaScript application.

## 2. Backend test improvements (26 newly written test cases)

| File | New cases | Critical behavior |
|---|---:|---|
| `service/FoodRecordServiceTest.java` | 5 | Future meal defaults unchecked; future meal cannot be marked eaten; unchecked record can be deleted; manual edit preserves unchecked state; ownership check |
| `service/MealPlanServiceTest.java` | 3 | Manual custom meal can be saved without catalog food; manual fields required; cannot mix `foodId` and custom nutrition |
| `service/PreferenceServiceRegressionTest.java` | 5 | Reject allergy/dislike conflicts; partial update preserves untouched types; reclassification; missing catalog food; deduplication |
| `validation/RequestValidationRegressionTest.java` | 8 | Invalid servings, food ID, manual nutrition, missing manual name, `eaten` null, invalid plan item, 30-food limit, preference IDs |
| `common/exception/GlobalExceptionHandlerTest.java` | 5 | Expected 400, 401, 403, 404 and 422 error contracts |
| **Total** | **26** | Mockito/JUnit and Jakarta Bean Validation; no database dependency in these new classes |

All existing backend test cases were retained. A total of **84 `@Test` methods** are present under `src/test/java` after this change. This is a source count, not an execution result.

## 3. Checks performed in this environment

| Check | Result | What it means |
|---|---|---|
| Chromium responsive layout | **PASS: 95/95** | 19 nonempty user pages × 5 viewport widths (`320, 375, 768, 1024, 1440`); no detected horizontal overflow; key desktop panels are no longer 360 px wide |
| Responsive source tests | **PASS: 5/5** | Page stylesheet linking, media queries, adaptive Home week strip, desktop grid and accessibility CSS |
| Existing JS smoke test | **PASS** | Non-destructive uncheck, totals, draft cancellation, manual meal payload |
| JavaScript syntax | **PASS** | Checked all `.js` files using `node --check` |
| CSS parse | **PASS** | `responsive.css` has no top-level CSS syntax errors |
| `./mvnw test` | **NOT RUN** | Maven wrapper could not download its distribution (network restriction), so Java compilation and Java tests are **not verified** here |

### Limitations of responsive smoke test

`tests/test_responsive_ui.py` uses a real Chromium layout engine but inlines the HTML/CSS and injects representative UI content **without executing authenticated API flows**. It measures widths and overflow. It does **not** validate full production JavaScript behavior, real SVG/image rendering, touch interactions, Spring Boot or MySQL. Test these with the real running project before the defense.

## 4. How to run on Ubuntu / WSL

### A. UI tests

```bash
# In the repository root
node tests/frontend_smoke.cjs
python3 -m unittest discover -s tests -p 'test_responsive_source.py' -v

# Optional: actual Chromium layout smoke test
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/test_responsive_ui.py
```

If Chromium is installed separately, set `CHROMIUM_PATH=/usr/bin/chromium` before running. Screenshots for a few viewports are written to `/tmp/nourish_*.png`.

### B. Backend unit/regression tests (without MySQL)

```bash
# JDK 21 and network access for the first Maven wrapper download are required.
bash ./mvnw -Dtest='FoodRecordServiceTest,MealPlanServiceTest,PreferenceServiceRegressionTest,RequestValidationRegressionTest,GlobalExceptionHandlerTest,ProgressServiceTest' test
```

**Full integration/smoke suite:** provide a working MySQL connection, JWT secret, and `.env` values (see `.env.example`), then run:

```bash
bash ./mvnw test
```

`NourishApplicationTests.contextLoads()` is a Spring application-context test and uses the real datasource configuration; do not treat it as an isolated unit test.

### C. Manual verification on real frontend/backend

1. Home at 320 / 375 / 768 / 1366 px: calendar, record card checkbox, uncheck/edit/delete, floating `+`.
2. Meal Plans: draft Back must not save; add external food; dislike warning; Save and apply tomorrow.
3. Profile: preferences and nutrition goals; verify linked behavior in Home and Meal Plans.
4. Progress: unchecked records excluded; previous week and daily detail; calories, protein, carbs and fat charts.
5. Use the developer console and Network tab to confirm that endpoints respond successfully; repeat after page refresh.

**Outside current scope:** blank/unimplemented Profile subpages (Change Password, Settings, Help, Privacy, Terms), browser E2E against a running real database, and an automated Spring Boot integration suite. No claim is made that these features are complete.
