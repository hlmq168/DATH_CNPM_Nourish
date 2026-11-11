package com.dath.nourish.dto.response.mealplan;

import java.math.BigDecimal;

/**
 * A replacement candidate; nutrition values are for {@code servings}, chosen to match the
 * current meal's calories. {@code calorieDifference} = alternative - current.
 */
public record MealAlternativeResponse(
        Long foodId,
        String name,
        BigDecimal servings,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams,
        BigDecimal calorieDifference,
        boolean preferred) {
}
