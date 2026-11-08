package com.dath.nourish.dto.response.food;

import java.math.BigDecimal;

/** Nutrition of one serving ({@code servingSize} {@code servingUnit}) of a food. */
public record FoodResponse(
        Long id,
        String name,
        BigDecimal servingSize,
        String servingUnit,
        BigDecimal calories,
        BigDecimal proteinGrams,
        BigDecimal carbohydrateGrams,
        BigDecimal fatGrams) {
}
