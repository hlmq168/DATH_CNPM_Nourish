-- BACK UP your database before running this on an existing local Nourish schema.
-- New databases created with the current JPA entities do not need this script.
-- Existing consumed history should remain eaten. This is safe to run repeatedly.

SET @has_eaten = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'food_record' AND column_name = 'is_eaten'
);
SET @migrate_eaten_sql = IF(@has_eaten = 0,
    'ALTER TABLE food_record ADD COLUMN is_eaten BOOLEAN NOT NULL DEFAULT TRUE',
    'SELECT 1');
PREPARE migrate_eaten FROM @migrate_eaten_sql;
EXECUTE migrate_eaten;
DEALLOCATE PREPARE migrate_eaten;

-- Soft delete / edit flags used by Home (deleted planned meals stay hidden, edited records lose the PLANNED label).
SET @has_edited = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'food_record' AND column_name = 'is_edited'
);
SET @migrate_edited_sql = IF(@has_edited = 0,
    'ALTER TABLE food_record ADD COLUMN is_edited BOOLEAN NOT NULL DEFAULT FALSE',
    'SELECT 1');
PREPARE migrate_edited FROM @migrate_edited_sql;
EXECUTE migrate_edited;
DEALLOCATE PREPARE migrate_edited;

SET @has_deleted = (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'food_record' AND column_name = 'is_deleted'
);
SET @migrate_deleted_sql = IF(@has_deleted = 0,
    'ALTER TABLE food_record ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE',
    'SELECT 1');
PREPARE migrate_deleted FROM @migrate_deleted_sql;
EXECUTE migrate_deleted;
DEALLOCATE PREPARE migrate_deleted;

-- This column was NOT NULL in the earlier schema. Custom planned meals need it nullable.
ALTER TABLE planned_meal MODIFY COLUMN food_id BIGINT NULL;
