package com.dath.nourish.dto.request.mealplan;

import java.time.LocalDate;
import java.util.List;

import com.dath.nourish.enums.MealType;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /api/meal-plans/recommendations (UC-06, recommended method).
 * {@code mealSlots} defaults to breakfast, lunch, snack and dinner.
 */
public record GenerateRecommendationRequest(
        @NotNull(message = "Date is required.")
        LocalDate date,

        @Size(max = 4, message = "At most 4 meal slots can be requested.")
        List<@NotNull MealType> mealSlots) {
}
