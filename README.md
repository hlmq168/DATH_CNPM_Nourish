# Nourish

A food tracking and meal planning web application. Users set nutrition goals, get recommended meal plans, log what they actually eat, and track their progress. Admins manage user accounts and the food database.

## Tech stack

Java 21, Spring Boot 4.1, Spring Security (JWT), Spring Data JPA, MySQL, springdoc (Swagger UI), and a plain HTML/CSS/JS frontend.

## Prerequisites

- JDK 21
- MySQL 8+ (with MySQL Workbench or any SQL client)

## Setup

1. Open MySQL Workbench, connect to your local server, and create the database:

   ```sql
   CREATE DATABASE nourish;
   ```

   You don't need to create any tables. The app creates them on first start.

2. Copy `.env.example` to `.env` in the project root and fill in your MySQL username and password and a `JWT_SECRET`. `.env` is ignored by Git and must never be committed.

3. Start the app from the project root:

   - Windows: `.\mvnw spring-boot:run`
   - macOS / Linux: `./mvnw spring-boot:run`

The app runs on `http://localhost:8080`. API documentation is at `http://localhost:8080/swagger-ui.html`.

## Resetting your local database

If the app fails with schema errors, or test accounts don't work, your local tables are probably out of date. Run this in Workbench and restart the app:

```sql
DROP DATABASE nourish;
CREATE DATABASE nourish;
```

This deletes all local data.

### Existing databases and nutrition profiles

The food catalog and food records now reference reusable nutrition profiles. A newly created database needs no manual migration. This repository does not include a data-preserving migration for databases created with the previous schema. To reset a local/test database, drop and recreate the `nourish` database, then restart the app; this deletes all existing data. Do not use this reset procedure if you need to preserve existing records.

The `is_eaten` record status is added automatically when Hibernate updates the current schema. Existing records default to eaten so their history and nutrition totals are preserved. For a manually managed database, select the Nourish schema and run `db/migrate_add_food_record_eaten.sql`. This small migration does not replace the missing migration from the older, pre-profile schema.

## Development accounts

`src/main/resources/data.sql` creates these test accounts on startup, all with the password `Password123` (log in with the email or the username):

| Email | Username | Role |
|---|---|---|
| `admin@nourish.com` | `admin` | Admin |
| `user1@nourish.com` | `user1` | User |
| `user2@nourish.com` | `user2` | User |
| `user3@nourish.com` | `user3` | User (deactivated) |
`user1` has a nutrition goal, dietary preferences, meal plans for yesterday and today and food records for the past 6 days. `user2` has no goal, to demo the first-time goal setup. Seed dates are relative to the day the database is first created, so drop and recreate the database to get a fresh week of data.

## Frontend

The `frontend` folder is packaged as static files, so with the app running open `http://localhost:8080` (it redirects to the login page). Administrators are sent to `pages/admin/users.html` after logging in.

If the project folder path contains non-ASCII characters (e.g. Vietnamese), `mvnw spring-boot:run` may fail with `ClassNotFoundException`. Run `.\mvnw -DskipTests package` and then `java -jar target/nourish-0.0.1-SNAPSHOT.jar` instead.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login` |
| Profile (UC-03) | `GET/PATCH /api/users/me` |
| Dietary preferences (UC-04) | `GET/PATCH /api/users/me/dietary-preferences` |
| Nutrition goals (UC-05) | `GET/POST/PATCH /api/nutrition-goals`, `POST /api/nutrition-goals/recommendations` |
| Meal plans (UC-06, UC-07) | `POST /api/meal-plans/recommendations`, `GET/POST /api/meal-plans`, `GET/PATCH/DELETE /api/meal-plans/{planId}`, `POST /api/meal-plans/{planId}/apply`, `GET /api/meal-plans/{planId}/meals/{mealId}/alternatives`, `PATCH /api/meal-plans/{planId}/meals/{mealId}` |
| Foods and records (UC-08) | `GET /api/foods`, `GET /api/foods/{foodId}`, `GET/POST /api/food-records`, `POST /api/food-records/manual`, `GET/PATCH/DELETE /api/food-records/{recordId}` |
| Progress (UC-09) | `GET /api/nutrition/progress?from&to` |
| Admin (UC-10, UC-11) | `GET /api/admin/users`, `GET /api/admin/users/{userId}`, `PATCH /api/admin/users/{userId}/status`, `GET/POST /api/admin/foods`, `GET/PATCH/DELETE /api/admin/foods/{foodId}` |

### Business rules

- **Recommended nutrition goals**: BMR with the Mifflin-St Jeor equation (age and gender from the profile), times the activity factor (1.2 / 1.55 / 1.725 / 1.9); -500 kcal to lose weight, +300 kcal to gain, never below 1200 kcal (women) or 1500 kcal (others). Protein 1.8 g/kg (lose, gain) or 1.4 g/kg (maintain), at most 30% of calories; fat 25% of calories; carbohydrate the rest. Nothing is saved until the user accepts or customises the values.
- **Meal plan recommendations**: allergy and disliked foods are never used and preferred foods are favoured. Calories are split breakfast 25%, lunch 35%, snack 10%, dinner 30%; each slot gets the food and portion (0.5 to 2 servings) closest to its share and to the goal's protein ratio, then portions are adjusted until the day is within 5% of the target where possible.
- **Saving a meal plan** is rejected with `422 MEAL_PLAN_CONSTRAINT_VIOLATION` if it contains an allergy or disliked food or exceeds the calorie target by more than 10%.
- **Saved plans and days**: a plan created without a date is only saved to the list ("Not scheduled"); `POST /api/meal-plans/{planId}/apply` uses it on a day. Applying a plan that is already used on another day copies it, so each day keeps its own plan and records. Without a name, plans get numbered default names ("Recommended plan 2").
- **One active plan per day**: the plan applied to (or created for) a date becomes its active plan (shown on Home); deleting it re-activates the newest remaining plan of that date. Food records linked to a deleted plan are kept.
- **Admin**: accounts are deactivated rather than deleted (inactive users cannot log in, and admins cannot deactivate themselves); deleting a food deactivates it so existing records keep their values.

## November 2026 behaviour update

A Food Record can be **unchecked (not yet eaten)** or **checked (eaten)**. New
records default to unchecked. Checking only changes the `eaten` flag using
`PATCH /api/food-records/{recordId}/eaten` with `{ "eaten": true/false }`.
Only checked records affect daily nutrition and progress; deleting a record
is independent of its check state.

Both manual and recommended plans are now previewed locally and persisted only
after **Save plan**. A plan can contain catalog foods and user-defined foods
with nutrition values scoped to the plan. Draft records can be made for future
dates, but may not be checked until that day.

For an existing MySQL schema, **back up your data** and review
`db/migrate_existing_mysql.sql`; custom planned meals need a nullable
`planned_meal.food_id`. See `AUDIT_FIXES_DEMO_VI.md` for the detailed QA
checklist, demo script and known incomplete features. Run the lightweight
frontend regression check with `node tests/frontend_smoke.cjs`.


## Responsive UI and regression tests

See [UI_BACKEND_TEST_IMPROVEMENTS.md](UI_BACKEND_TEST_IMPROVEMENTS.md) for responsive layout improvements, the additional backend regression cases, WSL test commands, test results, and known limitations.
