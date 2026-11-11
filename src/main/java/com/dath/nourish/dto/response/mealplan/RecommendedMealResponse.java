package com.dath.nourish.dto.response.mealplan;

import java.math.BigDecimal;

/** One recommended food for a slot; nutrition values are for the given servings. */
public record RecommendedMealResponse(
        String slot,
        Long foodId,
        String name,
        BigDecimal servings,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
