package com.dath.nourish.dto.request.mealplan;

import java.math.BigDecimal;

import com.dath.nourish.enums.MealType;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/**
 * One food in a meal slot. {@code id} is the existing planned meal id when updating a plan
 * (keeps links from food records); leave it null for a new item.
 */
public record PlannedMealInput(
        Long id,

        @NotNull(message = "Meal slot is required.")
        MealType slot,

        @NotNull(message = "Food is required.")
        Long foodId,

        @NotNull(message = "Servings are required.")
        @Positive(message = "Servings must be greater than zero.")
        @DecimalMax(value = "20", message = "Servings must not exceed 20.")
        BigDecimal servings) {
}
