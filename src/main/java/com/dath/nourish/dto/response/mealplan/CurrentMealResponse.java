package com.dath.nourish.dto.response.mealplan;

import java.math.BigDecimal;

/** The planned meal that alternatives are being searched for. */
public record CurrentMealResponse(
        Long id,
        String slot,
        Long foodId,
        String name,
        BigDecimal servings,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
