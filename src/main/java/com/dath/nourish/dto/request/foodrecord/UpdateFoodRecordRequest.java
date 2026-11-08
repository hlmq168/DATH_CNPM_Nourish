package com.dath.nourish.dto.request.foodrecord;

import com.dath.nourish.enums.MealType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Body of PATCH /api/food-records/{recordId}. Omitted (null) fields stay unchanged.
 * Nutrition is recalculated whenever the food, the manual nutrition or the servings change.
 * Send {@code foodId} to switch to a database food, or {@code manualNutrition}
 * (optionally with {@code customFoodName}) to switch to manually entered values; not both.
 */
public record UpdateFoodRecordRequest(
        MealType mealType,

        Long foodId,

        @Size(max = 255, message = "Food name must not exceed 255 characters.")
        String customFoodName,

        @Valid
        NutritionInput manualNutrition,

        @Positive(message = "Servings must be greater than zero.")
        @DecimalMax(value = "20", message = "Servings must not exceed 20.")
        BigDecimal servings,

        LocalDateTime consumedAt) {
}
