package com.dath.nourish.dto.request.foodrecord;

import com.dath.nourish.enums.MealType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Body of POST /api/food-records/manual: records a food that is not in the food database,
 * with nutrition per serving entered by the user (UC-08). Does not create a global food item.
 */
public record ManualFoodRecordRequest(
        @NotNull(message = "Meal type is required.")
        MealType mealType,

        @NotBlank(message = "Food name is required.")
        @Size(max = 255, message = "Food name must not exceed 255 characters.")
        String customFoodName,

        Long plannedMealId,

        @NotNull(message = "Servings are required.")
        @Positive(message = "Servings must be greater than zero.")
        @DecimalMax(value = "20", message = "Servings must not exceed 20.")
        BigDecimal servings,

        @NotNull(message = "Nutrition values are required.")
        @Valid
        NutritionInput manualNutrition,

        LocalDateTime consumedAt,

        Boolean eaten) {
    public ManualFoodRecordRequest(MealType mealType, String customFoodName, Long plannedMealId,
                                   BigDecimal servings, NutritionInput manualNutrition,
                                   LocalDateTime consumedAt) {
        this(mealType, customFoodName, plannedMealId, servings, manualNutrition, consumedAt, null);
    }
}
