package com.dath.nourish.dto.response.foodrecord;

import java.math.BigDecimal;

/**
 * Planned vs. actual intake for a record linked to a planned meal (FR-14).
 * The planned values are for the planned servings; they are null when the planned food has no
 * nutrition data.
 */
public record FoodRecordComparisonResponse(
        Long plannedMealId,
        String plannedFoodName,
        BigDecimal plannedCalories,
        BigDecimal actualCalories,
        BigDecimal calorieDifference,
        BigDecimal plannedServings,
        BigDecimal plannedProteinGrams,
        BigDecimal plannedCarbohydrateGrams,
        BigDecimal plannedFatGrams,
        Long plannedFoodId) {
}
