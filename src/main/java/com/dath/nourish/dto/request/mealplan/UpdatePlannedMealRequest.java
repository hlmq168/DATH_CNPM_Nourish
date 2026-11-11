package com.dath.nourish.dto.request.mealplan;

import java.math.BigDecimal;

import com.dath.nourish.enums.MealType;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Positive;

/**
 * Body of PATCH /api/meal-plans/{planId}/meals/{mealId}: replace the food of a planned meal
 * (e.g. with one of its alternatives), change its portion or move it to another slot.
 * Omitted (null) fields stay unchanged.
 */
public record UpdatePlannedMealRequest(
        Long foodId,

        @Positive(message = "Servings must be greater than zero.")
        @DecimalMax(value = "20", message = "Servings must not exceed 20.")
        BigDecimal servings,

        MealType slot) {
}
