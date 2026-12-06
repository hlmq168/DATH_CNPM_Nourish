package com.dath.nourish.dto.request.foodrecord;

import com.dath.nourish.enums.MealType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Body of POST /api/food-records: records a food selected from the food database.
 * {@code plannedMealId} optionally links the record to a planned meal for comparison;
 * {@code consumedAt} defaults to now.
 */
public record CreateFoodRecordRequest(
        @NotNull(message = "Meal type is required.")
        MealType mealType,

        @NotNull(message = "Food is required.")
        Long foodId,

        Long plannedMealId,

        @NotNull(message = "Servings are required.")
        @Positive(message = "Servings must be greater than zero.")
        @DecimalMax(value = "20", message = "Servings must not exceed 20.")
        BigDecimal servings,

        LocalDateTime consumedAt,

        // Explicit checkbox on a planned meal can create it as eaten.
        // Otherwise new records begin unchecked.
        Boolean eaten) {
    public CreateFoodRecordRequest(MealType mealType, Long foodId, Long plannedMealId,
                                   BigDecimal servings, LocalDateTime consumedAt) {
        this(mealType, foodId, plannedMealId, servings, consumedAt, null);
    }
}
