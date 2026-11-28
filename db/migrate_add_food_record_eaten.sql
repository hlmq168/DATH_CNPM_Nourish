-- Existing records are historical consumed meals, so preserve their current status.
SET @has_eaten = (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'food_record'
      AND column_name = 'is_eaten'
);
SET @add_eaten_sql = IF(
    @has_eaten = 0,
    'ALTER TABLE food_record ADD COLUMN is_eaten BOOLEAN NOT NULL DEFAULT TRUE',
    'SELECT 1'
);
PREPARE add_eaten_column FROM @add_eaten_sql;
EXECUTE add_eaten_column;
DEALLOCATE PREPARE add_eaten_column;
