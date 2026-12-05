-- Mock data for development only. Delete this file (and the two properties) before deploying.
-- Password for every account: Password123
-- INSERT IGNORE makes this safe to run on every startup.

INSERT IGNORE INTO `user` (user_id, user_name, email, password_hash, is_active) VALUES
(1, 'admin',           'admin@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', TRUE),
(2, 'user1',           'user1@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', TRUE),
(3, 'user2',           'user2@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', TRUE),
(4, 'user3',           'user3@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', FALSE);

INSERT IGNORE INTO admin (admin_id) VALUES (1);

INSERT IGNORE INTO end_user (end_user_id, admin_id, name, birth_date, gender, height, weight) VALUES
(2, 1, 'Nguyen Van A', '2004-05-10', 'MALE',   170, 65),
(3, 1, 'Tran Thi B',   '2001-11-23', 'FEMALE', 160, 52),
(4, 1, 'Tran Van C',   '1998-02-14', 'MALE',   175, 80);

-- Sample foods. Nutrition values are for ONE serving (serving_size serving_unit).
INSERT IGNORE INTO food (food_id, admin_id, food_name, serving_size, serving_unit, is_active, energy, protein, carb, fat) VALUES
(1,  1, 'Beef pho',                      500, 'g',  TRUE, 450, 25,  60,   12),
(2,  1, 'Broken rice with grilled pork', 400, 'g',  TRUE, 650, 30,  80,   22),
(3,  1, 'Banh mi with pork',             200, 'g',  TRUE, 420, 18,  50,   16),
(4,  1, 'Bun cha',                       450, 'g',  TRUE, 550, 28,  65,   20),
(5,  1, 'Grilled chicken breast',        100, 'g',  TRUE, 165, 31,  0,    3.6),
(6,  1, 'Grilled salmon fillet',         100, 'g',  TRUE, 206, 25,  0,    12),
(7,  1, 'Steamed white rice',            150, 'g',  TRUE, 195, 4,   43,   0.4),
(8,  1, 'Boiled egg',                    50,  'g',  TRUE, 78,  6.3, 0.6,  5.3),
(9,  1, 'Oatmeal with banana',           250, 'g',  TRUE, 300, 8,   54,   6),
(10, 1, 'Banana',                        118, 'g',  TRUE, 105, 1.3, 27,   0.4),
(11, 1, 'Apple',                         182, 'g',  TRUE, 95,  0.5, 25,   0.3),
(12, 1, 'Greek yogurt',                  170, 'g',  TRUE, 100, 17,  6,    0.7),
(13, 1, 'Mixed green salad',             150, 'g',  TRUE, 50,  2,   9,    0.5),
(14, 1, 'Tofu stir-fry with rice',       400, 'g',  TRUE, 520, 22,  70,   16),
(15, 1, 'Whole milk',                    244, 'ml', TRUE, 149, 7.7, 11.7, 7.9),
(16, 1, 'Fresh spring rolls',            200, 'g',  TRUE, 200, 10,  30,   4);

-- user1 already has goals and a few records so the progress dashboard has data to show.
-- user2 has neither, to demo the "create goals for the first time" flow.
INSERT IGNORE INTO nutrition_goal (goal_id, end_user_id, energy_target, protein_target, carb_target, fat_target, start_date, end_date, is_active, updated_at) VALUES
(1, 2, 2150, 120, 250, 70, CURDATE() - INTERVAL 7 DAY, NULL, TRUE, UTC_TIMESTAMP());

-- Dates are relative to the first startup on an empty database.
-- The JDBC URL uses serverTimezone=UTC, so the app stores date-times in UTC; @day1/@day2 are the
-- local midnights of yesterday / the day before, converted to UTC, so the times below are local times.
SET @utc_offset_s = TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), NOW());
SET @day2 = CURDATE() - INTERVAL 2 DAY - INTERVAL @utc_offset_s SECOND;
SET @day1 = CURDATE() - INTERVAL 1 DAY - INTERVAL @utc_offset_s SECOND;
SET @day3 = CURDATE() - INTERVAL 3 DAY - INTERVAL @utc_offset_s SECOND;
SET @day4 = CURDATE() - INTERVAL 4 DAY - INTERVAL @utc_offset_s SECOND;
SET @day5 = CURDATE() - INTERVAL 5 DAY - INTERVAL @utc_offset_s SECOND;
SET @day6 = CURDATE() - INTERVAL 6 DAY - INTERVAL @utc_offset_s SECOND;

-- Food preferences. The key is (end_user_id, food_id), so each user can mark a given food only once.
-- user1: allergic to eggs, dislikes spring rolls. Neither food is in user1's seeded plans,
-- so the seed data doesn't violate its own constraints.
-- user2: dislikes bun cha (not in user2's plan).
INSERT IGNORE INTO food_preference (end_user_id, food_id, type) VALUES
(2, 8,  'ALLERGY'),         -- user1: Boiled egg
(2, 16, 'DISLIKED_FOOD'),   -- user1: Fresh spring rolls
(2, 5,  'PREFERRED_FOOD'),  -- user1: Grilled chicken breast
(3, 4,  'DISLIKED_FOOD'),   -- user2: Bun cha
(3, 6,  'PREFERRED_FOOD');  -- user2: Grilled salmon fillet

INSERT IGNORE INTO meal_plan (plan_id, end_user_id, name, plan_date, creation_type, status) VALUES
(1, 2, 'Yesterday plan',    CURDATE() - INTERVAL 1 DAY, 'RECOMMENDED', 'ACTIVE'),
(2, 2, 'Recommended plan',  CURDATE(),                  'RECOMMENDED', 'ACTIVE'),
(3, 3, 'My own plan',       CURDATE(),                  'MANUAL',      'ACTIVE');

INSERT IGNORE INTO planned_meal (plan_item_id, plan_id, food_id, meal_type, servings) VALUES
(1, 1, 1,  'BREAKFAST', 1),
(2, 1, 2,  'LUNCH',     1),
(3, 1, 6,  'DINNER',    1),
(4, 2, 1,  'BREAKFAST', 1),
(5, 2, 2,  'LUNCH',     1),
(6, 2, 12, 'SNACK',     1),
(7, 2, 10, 'SNACK',     1),
(8, 2, 14, 'DINNER',    1),
(9, 2, 7,  'DINNER',    1),
(10, 3, 10, 'BREAKFAST', 1);

-- energy/protein/carb/fat store the totals (per-serving values x servings).
INSERT IGNORE INTO food_record (record_id, end_user_id, food_id, planned_meal_id, food_name, meal_type, servings, consumed_at, energy, protein, carb, fat) VALUES
(1, 2, 9,  NULL, 'Oatmeal with banana',           'BREAKFAST', 1,   @day2 + INTERVAL 7 HOUR,  300, 8,    54, 6),
(2, 2, 2,  NULL, 'Broken rice with grilled pork', 'LUNCH',     1,   @day2 + INTERVAL 12 HOUR, 650, 30,   80, 22),
(3, 2, 12, NULL, 'Greek yogurt',                  'SNACK',     1,   @day2 + INTERVAL 16 HOUR, 100, 17,   6,  0.7),
(4, 2, 6,  NULL, 'Grilled salmon fillet',         'DINNER',    1.5, @day2 + INTERVAL 19 HOUR, 309, 37.5, 0,  18),
(5, 2, 7,  NULL, 'Steamed white rice',            'DINNER',    1,   @day2 + INTERVAL 19 HOUR, 195, 4,    43, 0.4),
(6, 2, 1,  1, 'Beef pho',                'BREAKFAST', 1, @day1 + INTERVAL 7 HOUR,  450, 25, 60, 12),
(7, 2, 4,  2, 'Bun cha',                 'LUNCH',     1, @day1 + INTERVAL 12 HOUR, 550, 28, 65, 20),
(8, 2, 14, 3, 'Tofu stir-fry with rice', 'DINNER',    1, @day1 + INTERVAL 19 HOUR, 520, 22, 70, 16);

-- More history for user1 (3 to 6 days ago) so the weekly progress chart has a full week.
INSERT IGNORE INTO food_record (record_id, end_user_id, food_id, planned_meal_id, food_name, meal_type, servings, consumed_at, energy, protein, carb, fat) VALUES
(9, 2, 3, NULL, 'Banh mi with pork', 'BREAKFAST', 1, @day3 + INTERVAL 7 HOUR, 420, 18, 50, 16),
(10, 2, 5, NULL, 'Grilled chicken breast', 'LUNCH', 2, @day3 + INTERVAL 12 HOUR, 330, 62, 0, 7.2),
(11, 2, 7, NULL, 'Steamed white rice', 'LUNCH', 1.5, @day3 + INTERVAL 12 HOUR, 292.5, 6, 64.5, 0.6),
(12, 2, 10, NULL, 'Banana', 'SNACK', 1, @day3 + INTERVAL 16 HOUR, 105, 1.3, 27, 0.4),
(13, 2, 1, NULL, 'Beef pho', 'DINNER', 1, @day3 + INTERVAL 19 HOUR, 450, 25, 60, 12),
(14, 2, 9, NULL, 'Oatmeal with banana', 'BREAKFAST', 1, @day4 + INTERVAL 7 HOUR, 300, 8, 54, 6),
(15, 2, 14, NULL, 'Tofu stir-fry with rice', 'LUNCH', 1, @day4 + INTERVAL 12 HOUR, 520, 22, 70, 16),
(16, 2, 12, NULL, 'Greek yogurt', 'SNACK', 1, @day4 + INTERVAL 16 HOUR, 100, 17, 6, 0.7),
(17, 2, 2, NULL, 'Broken rice with grilled pork', 'DINNER', 1, @day4 + INTERVAL 19 HOUR, 650, 30, 80, 22),
(18, 2, 11, NULL, 'Apple', 'SNACK', 1, @day4 + INTERVAL 21 HOUR, 95, 0.5, 25, 0.3),
(19, 2, 1, NULL, 'Beef pho', 'BREAKFAST', 1, @day5 + INTERVAL 7 HOUR, 450, 25, 60, 12),
(20, 2, 4, NULL, 'Bun cha', 'LUNCH', 1, @day5 + INTERVAL 12 HOUR, 550, 28, 65, 20),
(21, 2, 15, NULL, 'Whole milk', 'SNACK', 1, @day5 + INTERVAL 16 HOUR, 149, 7.7, 11.7, 7.9),
(22, 2, 6, NULL, 'Grilled salmon fillet', 'DINNER', 1.5, @day5 + INTERVAL 19 HOUR, 309, 37.5, 0, 18),
(23, 2, 13, NULL, 'Mixed green salad', 'DINNER', 1, @day5 + INTERVAL 19 HOUR, 50, 2, 9, 0.5),
(24, 2, 3, NULL, 'Banh mi with pork', 'BREAKFAST', 1, @day6 + INTERVAL 7 HOUR, 420, 18, 50, 16),
(25, 2, 2, NULL, 'Broken rice with grilled pork', 'LUNCH', 1, @day6 + INTERVAL 12 HOUR, 650, 30, 80, 22),
(26, 2, 10, NULL, 'Banana', 'SNACK', 1, @day6 + INTERVAL 16 HOUR, 105, 1.3, 27, 0.4),
(27, 2, 5, NULL, 'Grilled chicken breast', 'DINNER', 1.5, @day6 + INTERVAL 19 HOUR, 247.5, 46.5, 0, 5.4),
(28, 2, 7, NULL, 'Steamed white rice', 'DINNER', 1, @day6 + INTERVAL 19 HOUR, 195, 4, 43, 0.4);
