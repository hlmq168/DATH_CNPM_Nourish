package com.dath.nourish.dto.response.foodrecord;

import java.math.BigDecimal;

/** Planned vs. actual intake for a record linked to a planned meal (FR-14). */
public record FoodRecordComparisonResponse(
        Long plannedMealId,
        String plannedFoodName,
        BigDecimal plannedCalories,
        BigDecimal actualCalories,
        BigDecimal calorieDifference) {
}
