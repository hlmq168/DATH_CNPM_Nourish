package com.dath.nourish.dto.request.mealplan;

import java.math.BigDecimal;

import com.dath.nourish.enums.MealType;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import com.dath.nourish.dto.request.foodrecord.NutritionInput;
import jakarta.validation.constraints.Positive;

/**
 * One food in a meal slot. {@code id} is the existing planned meal id when updating a plan
 * (keeps links from food records); leave it null for a new item.
 */
public record PlannedMealInput(
        Long id,

        @NotNull(message = "Meal slot is required.")
        MealType slot,

        // Either a database food ID or a user-defined food (not both).
        Long foodId,

        @NotNull(message = "Servings are required.")
        @Positive(message = "Servings must be greater than zero.")
        @DecimalMax(value = "20", message = "Servings must not exceed 20.")
        BigDecimal servings,

        @Size(max = 255)
        String customFoodName,

        @Valid NutritionInput manualNutrition) {
    public PlannedMealInput(Long id, MealType slot, Long foodId, BigDecimal servings) {
        this(id, slot, foodId, servings, null, null);
    }
}
