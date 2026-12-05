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
INSERT IGNORE INTO nutrition_profile (serving_size, serving_unit, energy, protein, carb, fat) VALUES
(500, 'g',  450, 25,  60,   12),
(400, 'g',  650, 30,  80,   22),
(200, 'g',  420, 18,  50,   16),
(450, 'g',  550, 28,  65,   20),
(100, 'g',  165, 31,  0,    3.6),
(100, 'g',  206, 25,  0,    12),
(150, 'g',  195, 4,   43,   0.4),
(50,  'g',  78,  6.3, 0.6,  5.3),
(250, 'g',  300, 8,   54,   6),
(118, 'g',  105, 1.3, 27,   0.4),
(182, 'g',  95,  0.5, 25,   0.3),
(170, 'g',  100, 17,  6,    0.7),
(150, 'g',  50,  2,   9,    0.5),
(400, 'g',  520, 22,  70,   16),
(244, 'ml', 149, 7.7, 11.7, 7.9),
(200, 'g',  200, 10,  30,   4);

INSERT IGNORE INTO food (food_id, admin_id, food_name, nutrition_profile_id, is_active) VALUES
(1,  1, 'Beef pho',                      (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=500 AND serving_unit='g' AND energy=450 AND protein=25 AND carb=60 AND fat=12), TRUE),
(2,  1, 'Broken rice with grilled pork', (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=400 AND serving_unit='g' AND energy=650 AND protein=30 AND carb=80 AND fat=22), TRUE),
(3,  1, 'Banh mi with pork',             (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=200 AND serving_unit='g' AND energy=420 AND protein=18 AND carb=50 AND fat=16), TRUE),
(4,  1, 'Bun cha',                       (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=450 AND serving_unit='g' AND energy=550 AND protein=28 AND carb=65 AND fat=20), TRUE),
(5,  1, 'Grilled chicken breast',        (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=100 AND serving_unit='g' AND energy=165 AND protein=31 AND carb=0 AND fat=3.6), TRUE),
(6,  1, 'Grilled salmon fillet',         (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=100 AND serving_unit='g' AND energy=206 AND protein=25 AND carb=0 AND fat=12), TRUE),
(7,  1, 'Steamed white rice',            (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=150 AND serving_unit='g' AND energy=195 AND protein=4 AND carb=43 AND fat=0.4), TRUE),
(8,  1, 'Boiled egg',                    (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=50 AND serving_unit='g' AND energy=78 AND protein=6.3 AND carb=0.6 AND fat=5.3), TRUE),
(9,  1, 'Oatmeal with banana',           (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=250 AND serving_unit='g' AND energy=300 AND protein=8 AND carb=54 AND fat=6), TRUE),
(10, 1, 'Banana',                        (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=118 AND serving_unit='g' AND energy=105 AND protein=1.3 AND carb=27 AND fat=0.4), TRUE),
(11, 1, 'Apple',                         (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=182 AND serving_unit='g' AND energy=95 AND protein=0.5 AND carb=25 AND fat=0.3), TRUE),
(12, 1, 'Greek yogurt',                  (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=170 AND serving_unit='g' AND energy=100 AND protein=17 AND carb=6 AND fat=0.7), TRUE),
(13, 1, 'Mixed green salad',             (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=150 AND serving_unit='g' AND energy=50 AND protein=2 AND carb=9 AND fat=0.5), TRUE),
(14, 1, 'Tofu stir-fry with rice',       (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=400 AND serving_unit='g' AND energy=520 AND protein=22 AND carb=70 AND fat=16), TRUE),
(15, 1, 'Whole milk',                    (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=244 AND serving_unit='ml' AND energy=149 AND protein=7.7 AND carb=11.7 AND fat=7.9), TRUE),
(16, 1, 'Fresh spring rolls',            (SELECT nutrition_profile_id FROM nutrition_profile WHERE serving_size=200 AND serving_unit='g' AND energy=200 AND protein=10 AND carb=30 AND fat=4), TRUE);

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

-- Records retain the exact profile used; nutrition totals are calculated from profile x servings.
INSERT IGNORE INTO food_record
    (record_id, end_user_id, food_id, nutrition_profile_id, planned_meal_id, food_name, meal_type, servings, consumed_at) VALUES
(1, 2, 9,  (SELECT nutrition_profile_id FROM food WHERE food_id=9),  NULL, 'Oatmeal with banana',           'BREAKFAST', 1,   @day2 + INTERVAL 7 HOUR),
(2, 2, 2,  (SELECT nutrition_profile_id FROM food WHERE food_id=2),  NULL, 'Broken rice with grilled pork', 'LUNCH',     1,   @day2 + INTERVAL 12 HOUR),
(3, 2, 12, (SELECT nutrition_profile_id FROM food WHERE food_id=12), NULL, 'Greek yogurt',                  'SNACK',     1,   @day2 + INTERVAL 16 HOUR),
(4, 2, 6,  (SELECT nutrition_profile_id FROM food WHERE food_id=6),  NULL, 'Grilled salmon fillet',         'DINNER',    1.5, @day2 + INTERVAL 19 HOUR),
(5, 2, 7,  (SELECT nutrition_profile_id FROM food WHERE food_id=7),  NULL, 'Steamed white rice',            'DINNER',    1,   @day2 + INTERVAL 19 HOUR),
(6, 2, 1,  (SELECT nutrition_profile_id FROM food WHERE food_id=1),  1, 'Beef pho',                'BREAKFAST', 1, @day1 + INTERVAL 7 HOUR),
(7, 2, 4,  (SELECT nutrition_profile_id FROM food WHERE food_id=4),  2, 'Bun cha',                 'LUNCH',     1, @day1 + INTERVAL 12 HOUR),
(8, 2, 14, (SELECT nutrition_profile_id FROM food WHERE food_id=14), 3, 'Tofu stir-fry with rice', 'DINNER',    1, @day1 + INTERVAL 19 HOUR);

-- More history for user1 (3 to 6 days ago) so the weekly progress chart has a full week.
INSERT IGNORE INTO food_record
    (record_id, end_user_id, food_id, nutrition_profile_id, planned_meal_id, food_name, meal_type, servings, consumed_at) VALUES
(9,  2, 3,  (SELECT nutrition_profile_id FROM food WHERE food_id=3),  NULL, 'Banh mi with pork',            'BREAKFAST', 1,   @day3 + INTERVAL 7 HOUR),
(10, 2, 5,  (SELECT nutrition_profile_id FROM food WHERE food_id=5),  NULL, 'Grilled chicken breast',       'LUNCH',     2,   @day3 + INTERVAL 12 HOUR),
(11, 2, 7,  (SELECT nutrition_profile_id FROM food WHERE food_id=7),  NULL, 'Steamed white rice',           'LUNCH',     1.5, @day3 + INTERVAL 12 HOUR),
(12, 2, 10, (SELECT nutrition_profile_id FROM food WHERE food_id=10), NULL, 'Banana',                       'SNACK',    1,   @day3 + INTERVAL 16 HOUR),
(13, 2, 1,  (SELECT nutrition_profile_id FROM food WHERE food_id=1),  NULL, 'Beef pho',                     'DINNER',   1,   @day3 + INTERVAL 19 HOUR),
(14, 2, 9,  (SELECT nutrition_profile_id FROM food WHERE food_id=9),  NULL, 'Oatmeal with banana',          'BREAKFAST',1,   @day4 + INTERVAL 7 HOUR),
(15, 2, 14, (SELECT nutrition_profile_id FROM food WHERE food_id=14), NULL, 'Tofu stir-fry with rice',      'LUNCH',    1,   @day4 + INTERVAL 12 HOUR),
(16, 2, 12, (SELECT nutrition_profile_id FROM food WHERE food_id=12), NULL, 'Greek yogurt',                 'SNACK',    1,   @day4 + INTERVAL 16 HOUR),
(17, 2, 2,  (SELECT nutrition_profile_id FROM food WHERE food_id=2),  NULL, 'Broken rice with grilled pork','DINNER',   1,   @day4 + INTERVAL 19 HOUR),
(18, 2, 11, (SELECT nutrition_profile_id FROM food WHERE food_id=11), NULL, 'Apple',                        'SNACK',    1,   @day4 + INTERVAL 21 HOUR),
(19, 2, 1,  (SELECT nutrition_profile_id FROM food WHERE food_id=1),  NULL, 'Beef pho',                     'BREAKFAST',1,   @day5 + INTERVAL 7 HOUR),
(20, 2, 4,  (SELECT nutrition_profile_id FROM food WHERE food_id=4),  NULL, 'Bun cha',                      'LUNCH',    1,   @day5 + INTERVAL 12 HOUR),
(21, 2, 15, (SELECT nutrition_profile_id FROM food WHERE food_id=15), NULL, 'Whole milk',                   'SNACK',    1,   @day5 + INTERVAL 16 HOUR),
(22, 2, 6,  (SELECT nutrition_profile_id FROM food WHERE food_id=6),  NULL, 'Grilled salmon fillet',        'DINNER',   1.5, @day5 + INTERVAL 19 HOUR),
(23, 2, 13, (SELECT nutrition_profile_id FROM food WHERE food_id=13), NULL, 'Mixed green salad',            'DINNER',   1,   @day5 + INTERVAL 19 HOUR),
(24, 2, 3,  (SELECT nutrition_profile_id FROM food WHERE food_id=3),  NULL, 'Banh mi with pork',            'BREAKFAST',1,   @day6 + INTERVAL 7 HOUR),
(25, 2, 2,  (SELECT nutrition_profile_id FROM food WHERE food_id=2),  NULL, 'Broken rice with grilled pork','LUNCH',   1,   @day6 + INTERVAL 12 HOUR),
(26, 2, 10, (SELECT nutrition_profile_id FROM food WHERE food_id=10), NULL, 'Banana',                       'SNACK',   1,   @day6 + INTERVAL 16 HOUR),
(27, 2, 5,  (SELECT nutrition_profile_id FROM food WHERE food_id=5),  NULL, 'Grilled chicken breast',       'DINNER',  1.5, @day6 + INTERVAL 19 HOUR),
(28, 2, 7,  (SELECT nutrition_profile_id FROM food WHERE food_id=7),  NULL, 'Steamed white rice',           'DINNER',  1,   @day6 + INTERVAL 19 HOUR);
