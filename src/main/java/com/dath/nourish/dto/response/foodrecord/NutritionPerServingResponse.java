package com.dath.nourish.dto.response.foodrecord;

import java.math.BigDecimal;

/** Nutrition values and serving basis captured by a food record. */
public record NutritionPerServingResponse(
        BigDecimal servingSize,
        String servingUnit,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
