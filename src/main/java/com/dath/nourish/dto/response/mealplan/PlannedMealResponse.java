package com.dath.nourish.dto.response.mealplan;

import java.math.BigDecimal;

/** One food of a meal plan; nutrition values are for the planned servings. */
public record PlannedMealResponse(
        Long id,
        String slot,
        Long foodId,
        String foodName,
        BigDecimal servings,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
