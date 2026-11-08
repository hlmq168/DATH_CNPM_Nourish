package com.dath.nourish.service.nutrition;

import java.math.BigDecimal;

/**
 * Immutable calorie/macronutrient amounts (kcal and grams) used by the nutrition calculations.
 */
public record NutritionValues(BigDecimal calories, BigDecimal protein, BigDecimal carb, BigDecimal fat) {

    public static final NutritionValues ZERO =
            new NutritionValues(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);

    public NutritionValues plus(NutritionValues other) {
        return new NutritionValues(
                calories.add(other.calories),
                protein.add(other.protein),
                carb.add(other.carb),
                fat.add(other.fat));
    }
}
