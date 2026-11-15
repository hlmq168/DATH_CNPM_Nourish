-- One-time migration for existing databases before running the nutrition-profile version.
-- Back up the database first. Run this against the existing "nourish" schema.

CREATE TABLE nutrition_profile (
    nutrition_profile_id BIGINT NOT NULL AUTO_INCREMENT,
    serving_size DECIMAL(19, 6) NOT NULL,
    serving_unit VARCHAR(20) NOT NULL,
    energy DECIMAL(19, 6) NULL,
    protein DECIMAL(19, 6) NOT NULL,
    carb DECIMAL(19, 6) NOT NULL,
    fat DECIMAL(19, 6) NOT NULL,
    PRIMARY KEY (nutrition_profile_id),
    CONSTRAINT uk_nutrition_profile_values
        UNIQUE (serving_size, serving_unit, energy, protein, carb, fat)
);

INSERT IGNORE INTO nutrition_profile (serving_size, serving_unit, energy, protein, carb, fat)
SELECT DISTINCT
    COALESCE(serving_size, 1),
    COALESCE(NULLIF(TRIM(serving_unit), ''), 'serving'),
    energy,
    COALESCE(protein, 0),
    COALESCE(carb, 0),
    COALESCE(fat, 0)
FROM food;

ALTER TABLE food
    ADD COLUMN nutrition_profile_id BIGINT NULL;

UPDATE food f
JOIN nutrition_profile p
  ON p.serving_size = COALESCE(f.serving_size, 1)
 AND p.serving_unit = COALESCE(NULLIF(TRIM(f.serving_unit), ''), 'serving')
 AND p.energy <=> f.energy
 AND p.protein = COALESCE(f.protein, 0)
 AND p.carb = COALESCE(f.carb, 0)
 AND p.fat = COALESCE(f.fat, 0)
SET f.nutrition_profile_id = p.nutrition_profile_id;

ALTER TABLE food_record
    ADD COLUMN nutrition_profile_id BIGINT NULL;

UPDATE food_record
SET servings = 1
WHERE servings IS NULL OR servings <= 0;

INSERT IGNORE INTO nutrition_profile (serving_size, serving_unit, energy, protein, carb, fat)
SELECT DISTINCT
    1,
    'serving',
    ROUND(energy / COALESCE(NULLIF(servings, 0), 1), 6),
    ROUND(COALESCE(protein, 0) / COALESCE(NULLIF(servings, 0), 1), 6),
    ROUND(COALESCE(carb, 0) / COALESCE(NULLIF(servings, 0), 1), 6),
    ROUND(COALESCE(fat, 0) / COALESCE(NULLIF(servings, 0), 1), 6)
FROM food_record;

UPDATE food_record r
JOIN nutrition_profile p
  ON p.serving_size = 1
 AND p.serving_unit = 'serving'
 AND p.energy <=> ROUND(r.energy / COALESCE(NULLIF(r.servings, 0), 1), 6)
 AND p.protein = ROUND(COALESCE(r.protein, 0) / COALESCE(NULLIF(r.servings, 0), 1), 6)
 AND p.carb = ROUND(COALESCE(r.carb, 0) / COALESCE(NULLIF(r.servings, 0), 1), 6)
 AND p.fat = ROUND(COALESCE(r.fat, 0) / COALESCE(NULLIF(r.servings, 0), 1), 6)
SET r.nutrition_profile_id = p.nutrition_profile_id;

ALTER TABLE food
    MODIFY nutrition_profile_id BIGINT NOT NULL,
    ADD CONSTRAINT fk_food_nutrition_profile
        FOREIGN KEY (nutrition_profile_id) REFERENCES nutrition_profile (nutrition_profile_id);

ALTER TABLE food_record
    MODIFY nutrition_profile_id BIGINT NOT NULL,
    ADD CONSTRAINT fk_food_record_nutrition_profile
        FOREIGN KEY (nutrition_profile_id) REFERENCES nutrition_profile (nutrition_profile_id);

ALTER TABLE food
    DROP COLUMN serving_size,
    DROP COLUMN serving_unit,
    DROP COLUMN energy,
    DROP COLUMN protein,
    DROP COLUMN carb,
    DROP COLUMN fat;

ALTER TABLE food_record
    DROP COLUMN energy,
    DROP COLUMN protein,
    DROP COLUMN carb,
    DROP COLUMN fat;
