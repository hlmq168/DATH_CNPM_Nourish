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