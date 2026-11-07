-- Mock data for development only. Delete this file (and the two properties) before deploying.
-- Password for every account: Password123
-- INSERT IGNORE makes this safe to run on every startup.

INSERT IGNORE INTO `user` (user_id, user_name, email, password_hash, is_active) VALUES
(1, 'Admin1',          'admin@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', TRUE),
(2, 'Nguyen Van A',    'user1@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', TRUE),
(3, 'Tran Thi B',      'user2@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', TRUE),
(4, 'Tran Van C',      'user3@nourish.com',   '$2a$10$MvHgpsUcEPuauMKdTjUEKeTGQU0/m1Eqzub3652R3ucWIYOQxz/9a', FALSE);

INSERT IGNORE INTO admin (admin_id) VALUES (1);

INSERT IGNORE INTO end_user (end_user_id, admin_id, birth_date, gender, height, weight) VALUES
(2, 1, '2004-05-10', 'MALE',   170, 65),
(3, 1, '2001-11-23', 'FEMALE', 160, 52),
(4, 1, '1998-02-14', 'MALE',   175, 80);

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

-- energy/protein/carb/fat store the totals (per-serving values x servings).
INSERT IGNORE INTO food_record (record_id, end_user_id, food_id, planned_meal_id, food_name, meal_type, servings, consumed_at, energy, protein, carb, fat) VALUES
(1, 2, 9,  NULL, 'Oatmeal with banana',           'BREAKFAST', 1,   @day2 + INTERVAL 7 HOUR,  300, 8,    54, 6),
(2, 2, 2,  NULL, 'Broken rice with grilled pork', 'LUNCH',     1,   @day2 + INTERVAL 12 HOUR, 650, 30,   80, 22),
(3, 2, 12, NULL, 'Greek yogurt',                  'SNACK',     1,   @day2 + INTERVAL 16 HOUR, 100, 17,   6,  0.7),
(4, 2, 6,  NULL, 'Grilled salmon fillet',         'DINNER',    1.5, @day2 + INTERVAL 19 HOUR, 309, 37.5, 0,  18),
(5, 2, 7,  NULL, 'Steamed white rice',            'DINNER',    1,   @day2 + INTERVAL 19 HOUR, 195, 4,    43, 0.4),
(6, 2, 1,  NULL, 'Beef pho',                      'BREAKFAST', 1,   @day1 + INTERVAL 7 HOUR,  450, 25,   60, 12),
(7, 2, 4,  NULL, 'Bun cha',                       'LUNCH',     1,   @day1 + INTERVAL 12 HOUR, 550, 28,   65, 20),
(8, 2, 14, NULL, 'Tofu stir-fry with rice',       'DINNER',    1,   @day1 + INTERVAL 19 HOUR, 520, 22,   70, 16);