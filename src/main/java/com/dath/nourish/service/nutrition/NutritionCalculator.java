package com.dath.nourish.service.nutrition;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodRecord;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;

/**
 * Central place for all nutrition arithmetic (FR-13): per-serving values, portion scaling,
 * daily totals, averages and goal percentages. Everything is rounded to {@value #SCALE} decimals.
 */
@Component
public class NutritionCalculator {

    public static final int SCALE = 1;
    private static final BigDecimal KCAL_PER_GRAM_PROTEIN = BigDecimal.valueOf(4);
    private static final BigDecimal KCAL_PER_GRAM_CARB = BigDecimal.valueOf(4);
    private static final BigDecimal KCAL_PER_GRAM_FAT = BigDecimal.valueOf(9);
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /**
     * Nutrition of one serving of a food from the database.
     *
     * @throws ApiException NUTRITION_INFO_UNAVAILABLE when the food has no calorie value (UC-08, 6a)
     */
    public NutritionValues perServing(Food food) {
        if (food.getEnergy() == null) {
            throw new ApiException(ErrorCode.NUTRITION_INFO_UNAVAILABLE);
        }
        return new NutritionValues(food.getEnergy(), orZero(food.getProtein()),
                orZero(food.getCarb()), orZero(food.getFat()));
    }

    /** Nutrition of {@code servings} portions, given the values of one portion. */
    public NutritionValues forServings(NutritionValues perServing, BigDecimal servings) {
        return new NutritionValues(
                round(perServing.calories().multiply(servings)),
                round(perServing.protein().multiply(servings)),
                round(perServing.carb().multiply(servings)),
                round(perServing.fat().multiply(servings)));
    }

    /** Values stored on a food record (already multiplied by its servings). */
    public NutritionValues ofRecord(FoodRecord record) {
        return new NutritionValues(orZero(record.getEnergy()), orZero(record.getProtein()),
                orZero(record.getCarb()), orZero(record.getFat()));
    }

    /** Per-serving values of a record, used to recalculate when only the portion changes. */
    public NutritionValues perServingOfRecord(FoodRecord record) {
        BigDecimal servings = record.getServings();
        if (servings == null || servings.signum() <= 0) {
            throw new ApiException(ErrorCode.NUTRITION_INFO_UNAVAILABLE);
        }
        NutritionValues total = ofRecord(record);
        return new NutritionValues(
                divide(total.calories(), servings), divide(total.protein(), servings),
                divide(total.carb(), servings), divide(total.fat(), servings));
    }

    public NutritionValues sumOfRecords(Collection<FoodRecord> records) {
        NutritionValues total = NutritionValues.ZERO;
        for (FoodRecord record : records) {
            total = total.plus(ofRecord(record));
        }
        return round(total);
    }

    public NutritionValues average(NutritionValues total, int count) {
        if (count <= 0) {
            return NutritionValues.ZERO;
        }
        BigDecimal n = BigDecimal.valueOf(count);
        return new NutritionValues(divide(total.calories(), n), divide(total.protein(), n),
                divide(total.carb(), n), divide(total.fat(), n));
    }

    /** {@code actual / target * 100}, or {@code null} when there is no usable target. */
    public BigDecimal percentage(BigDecimal actual, BigDecimal target) {
        if (actual == null || target == null || target.signum() <= 0) {
            return null;
        }
        return actual.multiply(HUNDRED).divide(target, SCALE, RoundingMode.HALF_UP);
    }

    /** Energy implied by the macronutrients: 4 kcal/g protein and carbohydrate, 9 kcal/g fat. */
    public BigDecimal caloriesFromMacros(BigDecimal protein, BigDecimal carb, BigDecimal fat) {
        return round(orZero(protein).multiply(KCAL_PER_GRAM_PROTEIN)
                .add(orZero(carb).multiply(KCAL_PER_GRAM_CARB))
                .add(orZero(fat).multiply(KCAL_PER_GRAM_FAT)));
    }

    public BigDecimal round(BigDecimal value) {
        return value == null ? null : value.setScale(SCALE, RoundingMode.HALF_UP);
    }

    private NutritionValues round(NutritionValues v) {
        return new NutritionValues(round(v.calories()), round(v.protein()), round(v.carb()), round(v.fat()));
    }

    private static BigDecimal divide(BigDecimal value, BigDecimal by) {
        // Keep extra precision here; callers round the final figure.
        return value.divide(by, 6, RoundingMode.HALF_UP);
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
